/**
 * In-memory MongoDB-compatible store used ONLY for tests.
 *
 * Production always uses the official `mongodb` driver via mongo.js. This
 * module implements the small subset of the driver surface that the
 * application uses so the test suite can exercise REAL MongoDB query/update
 * semantics (filters, operators, sorting, paging, aggregate, upserts) without
 * requiring an external Atlas instance or installing any new package.
 *
 * It is never loaded by production code: mongo.js selects it only when
 * MONGODB_TEST_MODE=1.
 */

const databases = new Map();

function clone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(clone);
  const out = {};
  for (const key of Object.keys(value)) out[key] = clone(value[key]);
  return out;
}

function getPath(doc, path) {
  if (path in doc) return doc[path];
  if (!path.includes('.')) return undefined;
  return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), doc);
}

function setPath(doc, path, value) {
  const parts = path.split('.');
  let cur = doc;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    if (cur[part] == null || typeof cur[part] !== 'object') cur[part] = {};
    cur = cur[part];
  }
  cur[parts[parts.length - 1]] = value;
}

function unsetPath(doc, path) {
  const parts = path.split('.');
  let cur = doc;
  for (let i = 0; i < parts.length - 1; i += 1) {
    cur = cur?.[parts[i]];
    if (cur == null) return;
  }
  delete cur[parts[parts.length - 1]];
}

function testField(actual, condition) {
  if (condition === null) return actual === null;
  if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
    return Object.entries(condition).every(([op, expected]) => {
      switch (op) {
        case '$eq': return actual === expected;
        case '$ne': return actual !== expected;
        case '$gt': return actual > expected;
        case '$gte': return actual >= expected;
        case '$lt': return actual < expected;
        case '$lte': return actual <= expected;
        case '$in': return Array.isArray(expected) && expected.includes(actual);
        case '$nin': return Array.isArray(expected) && !expected.includes(actual);
        case '$exists': return expected ? actual !== undefined : actual === undefined;
        case '$regex': {
          const re = expected instanceof RegExp ? expected : new RegExp(String(expected));
          return typeof actual === 'string' && re.test(actual);
        }
        case '$type': {
          if (expected === 'string') return typeof actual === 'string';
          if (expected === 'number') return typeof actual === 'number';
          if (expected === 'array') return Array.isArray(actual);
          return actual != null;
        }
        case '$size': return Array.isArray(actual) && actual.length === expected;
        case '$all': return Array.isArray(actual) && expected.every((v) => actual.includes(v));
        case '$elemMatch': return Array.isArray(actual) && actual.some((v) => matches(v, expected));
        case '$not': return !testField(actual, expected);
        default: return false;
      }
    });
  }
  if (Array.isArray(condition)) {
    return Array.isArray(actual) && condition.every((v) => actual.includes(v));
  }
  return actual === condition;
}

function matches(doc, filter) {
  if (!filter || typeof filter !== 'object') return true;
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$and') return Array.isArray(condition) && condition.every((f) => matches(doc, f));
    if (key === '$or') return Array.isArray(condition) && condition.some((f) => matches(doc, f));
    if (key === '$nor') return Array.isArray(condition) && !condition.some((f) => matches(doc, f));
    return testField(getPath(doc, key), condition);
  });
}

function applyUpdate(doc, update, isInsert = false) {
  const next = clone(doc);
  const keys = Object.keys(update || {});
  if (!keys.some((k) => k.startsWith('$'))) {
    return { ...clone(update), _id: next._id };
  }
  for (const [op, fields] of Object.entries(update)) {
    for (const [path, value] of Object.entries(fields || {})) {
      switch (op) {
        case '$set': setPath(next, path, value); break;
        case '$setOnInsert': if (isInsert) setPath(next, path, value); break;
        case '$unset': unsetPath(next, path); break;
        case '$inc': setPath(next, path, (getPath(next, path) || 0) + value); break;
        case '$min': if (getPath(next, path) === undefined || value < getPath(next, path)) setPath(next, path, value); break;
        case '$max': if (getPath(next, path) === undefined || value > getPath(next, path)) setPath(next, path, value); break;
        case '$push': {
          const arr = getPath(next, path);
          if (Array.isArray(arr)) arr.push(value);
          else setPath(next, path, [value]);
          break;
        }
        case '$addToSet': {
          const arr = getPath(next, path);
          if (Array.isArray(arr)) { if (!arr.includes(value)) arr.push(value); }
          else setPath(next, path, [value]);
          break;
        }
        case '$pull': {
          const arr = getPath(next, path);
          if (Array.isArray(arr)) setPath(next, path, arr.filter((v) => !matches(v, value)));
          break;
        }
        default: break;
      }
    }
  }
  return next;
}

function makeCursor(items) {
  let data = items;
  let skipN = 0;
  let limitN = null;
  let sortSpec = null;
  const cursor = {
    sort(spec) { sortSpec = spec; return cursor; },
    skip(n) { skipN = n; return cursor; },
    limit(n) { limitN = n; return cursor; },
    projection() { return cursor; },
    async toArray() {
      let result = [...data];
      if (sortSpec) {
        const entries = Object.entries(sortSpec);
        result.sort((a, b) => {
          for (const [path, dir] of entries) {
            const av = getPath(a, path);
            const bv = getPath(b, path);
            if (av === bv) continue;
            const cmp = av == null ? -1 : bv == null ? 1 : av < bv ? -1 : 1;
            return cmp * (dir === -1 || dir === 'desc' ? -1 : 1);
          }
          return 0;
        });
      }
      if (skipN) result = result.slice(skipN);
      if (limitN != null) result = result.slice(0, limitN);
      return result.map(clone);
    },
    async forEach(fn) { (await cursor.toArray()).forEach(fn); },
    async count() { return (await cursor.toArray()).length; },
    [Symbol.asyncIterator]() {
      let index = 0;
      let arr = null;
      return {
        async next() {
          if (!arr) arr = await cursor.toArray();
          if (index >= arr.length) return { done: true };
          return { value: arr[index++], done: false };
        },
      };
    },
  };
  return cursor;
}

function makeCollection(name) {
  const docs = [];
  let seq = 0;

  const collection = {
    collectionName: name,
    find(filter = {}, options = {}) {
      return makeCursor(docs.filter((d) => matches(d, filter)));
    },
    async findOne(filter = {}, options = {}) {
      const hit = docs.find((d) => matches(d, filter));
      return hit ? clone(hit) : null;
    },
    async insertOne(doc) {
      const copy = clone(doc);
      if (copy._id == null) copy._id = `mem-${name}-${++seq}`;
      docs.push(copy);
      return { acknowledged: true, insertedId: copy._id };
    },
    async insertMany(list) {
      const ids = [];
      for (const doc of list) ids.push((await collection.insertOne(doc)).insertedId);
      return { acknowledged: true, insertedIds: ids };
    },
    async updateOne(filter, update, options = {}) {
      const idx = docs.findIndex((d) => matches(d, filter));
      if (idx === -1) {
        if (options.upsert) {
          const base = {};
          for (const [k, v] of Object.entries(filter || {})) if (!k.startsWith('$')) setPath(base, k, v);
          const inserted = applyUpdate(base, update, true);
          if (inserted._id == null) inserted._id = `mem-${name}-${++seq}`;
          docs.push(inserted);
          return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedId: inserted._id };
        }
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
      }
      docs[idx] = applyUpdate(docs[idx], update);
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    async updateMany(filter, update, options = {}) {
      let matched = 0;
      for (let i = 0; i < docs.length; i += 1) {
        if (matches(docs[i], filter)) { docs[i] = applyUpdate(docs[i], update); matched += 1; }
      }
      if (matched === 0 && options.upsert) return collection.updateOne(filter, update, options);
      return { acknowledged: true, matchedCount: matched, modifiedCount: matched };
    },
    async replaceOne(filter, replacement, options = {}) {
      return collection.updateOne(filter, replacement, options);
    },
    async deleteOne(filter = {}) {
      const idx = docs.findIndex((d) => matches(d, filter));
      if (idx === -1) return { acknowledged: true, deletedCount: 0 };
      docs.splice(idx, 1);
      return { acknowledged: true, deletedCount: 1 };
    },
    async deleteMany(filter = {}) {
      let deleted = 0;
      for (let i = docs.length - 1; i >= 0; i -= 1) {
        if (matches(docs[i], filter)) { docs.splice(i, 1); deleted += 1; }
      }
      return { acknowledged: true, deletedCount: deleted };
    },
    async countDocuments(filter = {}) { return docs.filter((d) => matches(d, filter)).length; },
    async estimatedDocumentCount() { return docs.length; },
    async distinct(field, filter = {}) {
      const set = new Set(docs.filter((d) => matches(d, filter)).map((d) => getPath(d, field)));
      return [...set];
    },
    async aggregate(pipeline = []) {
      let data = docs.map(clone);
      for (const stage of pipeline) {
        const [op, spec] = Object.entries(stage)[0];
        switch (op) {
          case '$match': data = data.filter((d) => matches(d, spec)); break;
          case '$sort': {
            const entries = Object.entries(spec);
            data.sort((a, b) => {
              for (const [path, dir] of entries) {
                const av = getPath(a, path); const bv = getPath(b, path);
                if (av === bv) continue;
                return (av < bv ? -1 : 1) * (dir === -1 ? -1 : 1);
              }
              return 0;
            });
            break;
          }
          case '$limit': data = data.slice(0, spec); break;
          case '$skip': data = data.slice(spec); break;
          case '$project': {
            data = data.map((d) => {
              const out = {};
              for (const [k, v] of Object.entries(spec)) {
                if (v === 1 || v === true) setPath(out, k, getPath(d, k));
              }
              return out;
            });
            break;
          }
          case '$group': {
            const groups = new Map();
            for (const d of data) {
              const id = typeof spec._id === 'string' ? getPath(d, spec._id) : spec._id;
              if (!groups.has(id)) groups.set(id, { _id: id });
              const g = groups.get(id);
              for (const [field, expr] of Object.entries(spec)) {
                if (field === '_id') continue;
                if (expr && expr.$sum != null) {
                  g[field] = (g[field] || 0) + (typeof expr.$sum === 'string' ? Number(getPath(d, expr.$sum) || 0) : 1);
                } else if (expr && expr.$count != null) {
                  g[field] = (g[field] || 0) + 1;
                }
              }
            }
            data = [...groups.values()];
            break;
          }
          default: break;
        }
      }
      return makeCursor(data);
    },
    async createIndex() { return 'memory-index'; },
    async listIndexes() { return makeCursor([]); },
    async drop() { docs.length = 0; },
  };
  return collection;
}

export function getMemoryDatabase(name = 'studlyf-test') {
  if (!databases.has(name)) {
    const collections = new Map();
    databases.set(name, {
      collection(collName) {
        if (!collections.has(collName)) collections.set(collName, makeCollection(collName));
        return collections.get(collName);
      },
      async command(cmd) {
        if (cmd && cmd.ping === 1) return { ok: 1 };
        return { ok: 1 };
      },
      listCollections() {
        return makeCursor([...collections.keys()].map((n) => ({ name: n, type: 'collection' })));
      },
      createCollection(n) { return this.collection(n); },
      listIndexes() { return makeCursor([]); },
    });
  }
  return databases.get(name);
}

export function resetMemoryDatabases() {
  databases.clear();
}
