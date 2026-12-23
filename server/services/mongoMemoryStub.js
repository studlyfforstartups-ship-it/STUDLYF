/**
 * Minimal in-memory MongoDB Db API stub used ONLY by local SQL-engine and
 * persistence tests when no MongoDB Atlas instance is configured.
 * Production always uses the real `mongodb` driver via gridfsStorage.js.
 */

function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([key, cond]) => {
    const value = doc[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      if ('$in' in cond) return cond.$in.some((v) => value === v || String(value) === String(v));
      if ('$ne' in cond) return value !== cond.$ne;
      throw new Error(`Unsupported stub operator: ${Object.keys(cond).join(',')}`);
    }
    return value === cond || (cond !== null && String(value) === String(cond));
  });
}

import fs from 'node:fs';

export class MemoryCollection {
  constructor(name, rows = [], onMutate = null) {
    this.name = name;
    this.docs = new Map();
    this.onMutate = onMutate;
    for (const row of rows) {
      const doc = { ...row };
      const id = doc._id ?? doc.id ?? doc.user_id ?? doc.email;
      doc._id = String(id);
      this.docs.set(doc._id, doc);
    }
  }
  _save() { if (this.onMutate) this.onMutate(); }
  async createIndex() { return this.name; }
  find(filter = {}) {
    const arr = Array.from(this.docs.values()).filter((d) => matchesFilter(d, filter));
    return { toArray: async () => arr.map((d) => ({ ...d })) };
  }
  async countDocuments(filter = {}) {
    return Array.from(this.docs.values()).filter((d) => matchesFilter(d, filter)).length;
  }
  async findOne(filter = {}) {
    const arr = Array.from(this.docs.values()).filter((d) => matchesFilter(d, filter));
    return arr[0] ? { ...arr[0] } : null;
  }
  async insertOne(doc) {
    const key = String(doc._id);
    if (this.docs.has(key)) {
      const err = new Error('E11000 duplicate key');
      err.code = 11000;
      throw err;
    }
    this.docs.set(key, { ...doc });
    this._save();
    return { insertedId: key };
  }
  async replaceOne(filter, doc) {
    const key = String(doc._id ?? filter._id);
    if (!this.docs.has(key)) return { matchedCount: 0, modifiedCount: 0 };
    this.docs.set(key, { ...doc });
    this._save();
    return { matchedCount: 1, modifiedCount: 1 };
  }
  async updateOne(filter, update) {
    const key = String(filter._id);
    const current = this.docs.get(key);
    if (!current) return { matchedCount: 0, modifiedCount: 0 };
    this.docs.set(key, { ...current, ...(update.$set || {}) });
    this._save();
    return { matchedCount: 1, modifiedCount: 1 };
  }
  async deleteOne(filter) {
    const key = String(filter._id);
    const deleted = this.docs.delete(key) ? 1 : 0;
    if (deleted) this._save();
    return { deletedCount: deleted };
  }
}

export class MemoryMongoDb {
  constructor(initial = {}, persistFile = null) {
    this.persistFile = persistFile;
    this.collections = new Map();
    for (const [name, rows] of Object.entries(initial)) {
      this.collections.set(name, new MemoryCollection(name, rows, () => this.save()));
    }
  }
  save() {
    if (this.persistFile) {
      fs.writeFileSync(this.persistFile, JSON.stringify(this.snapshot()));
    }
  }
  collection(name) {
    if (!this.collections.has(name)) {
      this.collections.set(name, new MemoryCollection(name, [], () => this.save()));
    }
    return this.collections.get(name);
  }
  async command(cmd) {
    if (cmd?.ping) return { ok: 1 };
    return { ok: 1 };
  }
  listCollections() {
    const items = Array.from(this.collections.keys()).map((name) => ({ name, type: 'collection' }));
    return { toArray: async () => items };
  }
  snapshot() {
    const out = {};
    for (const [name, coll] of this.collections) {
      out[name] = Array.from(coll.docs.values()).map((d) => ({ ...d }));
    }
    return out;
  }
}
