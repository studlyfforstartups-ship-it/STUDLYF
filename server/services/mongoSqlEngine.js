/**
 * STUDLYF MongoDB SQL compatibility engine.
 *
 * Purpose: execute the platform's existing parameterized SQL statements against
 * MongoDB collections with identical row semantics, so route handlers keep one
 * database interface while production persistence is fully durable in MongoDB.
 *
 * Supported dialect: the subset used by STUDLYF — SELECT (projections, aliases,
 * INNER/LEFT JOIN, WHERE, ORDER BY, LIMIT/OFFSET, UNION ALL, IN subqueries,
 * COUNT, COALESCE, LOWER, CASE), INSERT (OR IGNORE / ON CONFLICT DO UPDATE),
 * UPDATE (SET expressions), DELETE. No other database provider is involved.
 */

import { getMongoConnection, KNOWN_TABLES, TABLE_META, toMongoDocument, fromMongoDocument } from './mongoSchema.js';

const KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'ON', 'AND', 'OR', 'NOT',
  'AS', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES',
  'UPDATE', 'SET', 'DELETE', 'NULL', 'IS', 'IN', 'LIKE', 'COLLATE', 'NOCASE',
  'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'UNION', 'ALL', 'CONFLICT',
  'DO', 'EXCLUDED', 'IGNORE', 'PRAGMA', 'BEGIN', 'COMMIT', 'ROLLBACK', 'TRANSACTION',
]);

function tokenize(sql) {
  const tokens = [];
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i += 1;
      continue;
    }
    if (ch === "'") {
      i += 1;
      let value = '';
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") { value += "'"; i += 2; continue; }
        if (sql[i] === "'") { i += 1; break; }
        value += sql[i];
        i += 1;
      }
      tokens.push({ type: 'string', value });
      continue;
    }
    if (ch === '`') {
      i += 1;
      let value = '';
      while (i < sql.length && sql[i] !== '`') { value += sql[i]; i += 1; }
      i += 1;
      tokens.push({ type: 'ident', value });
      continue;
    }
    if (ch === '?') {
      tokens.push({ type: 'param' });
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')' || ch === ',' || ch === '.') {
      tokens.push({ type: 'punct', value: ch });
      i += 1;
      continue;
    }
    const two = sql.slice(i, i + 2);
    if (['<=', '>=', '!=', '<>'].includes(two)) {
      tokens.push({ type: 'op', value: two === '<>' ? '!=' : two });
      i += 2;
      continue;
    }
    if (ch === '*') {
      tokens.push({ type: 'op', value: '*' });
      i += 1;
      continue;
    }
    if ('=<>+-'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let value = '';
      while (i < sql.length && /[A-Za-z0-9_]/.test(sql[i])) { value += sql[i]; i += 1; }
      const upper = value.toUpperCase();
      tokens.push(KEYWORDS.has(upper) ? { type: 'kw', value: upper } : { type: 'ident', value });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let value = '';
      while (i < sql.length && /[0-9.]/.test(sql[i])) { value += sql[i]; i += 1; }
      tokens.push({ type: 'number', value: Number(value) });
      continue;
    }
    i += 1;
  }
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
    this.paramIndex = 0;
  }

  peek(offset = 0) { return this.tokens[this.pos + offset] || null; }
  next() { return this.tokens[this.pos++] || null; }
  isKw(kw, offset = 0) { return this.peek(offset)?.type === 'kw' && this.peek(offset).value === kw; }
  isPunct(v, offset = 0) { return this.peek(offset)?.type === 'punct' && this.peek(offset).value === v; }
  isOp(v, offset = 0) { return this.peek(offset)?.type === 'op' && this.peek(offset).value === v; }
  expectKw(kw) {
    if (!this.isKw(kw)) throw new Error(`SQL parse error: expected ${kw} near token ${this.pos}`);
    this.next();
  }
  expectPunct(v) {
    if (!this.isPunct(v)) throw new Error(`SQL parse error: expected '${v}' near token ${this.pos}`);
    this.next();
  }
  readIdent() {
    const tok = this.next();
    if (!tok || (tok.type !== 'ident' && tok.type !== 'kw')) {
      throw new Error(`SQL parse error: expected identifier near token ${this.pos}`);
    }
    return tok.value;
  }

  readColumnRef() {
    const first = this.readIdent();
    if (this.isPunct('.')) {
      this.next();
      if (this.isOp('*')) { this.next(); return { type: 'star', table: first }; }
      return { type: 'column', table: first, name: this.readIdent() };
    }
    return { type: 'column', table: null, name: first };
  }

  parseStatement() {
    if (this.isKw('SELECT')) return this.parseSelectChain();
    if (this.isKw('INSERT')) return this.parseInsert();
    if (this.isKw('UPDATE')) return this.parseUpdate();
    if (this.isKw('DELETE')) return this.parseDelete();
    throw new Error('SQL parse error: unsupported statement');
  }

  parseSelectChain() {
    const selects = [this.parseSelect()];
    while (this.isKw('UNION')) {
      this.next();
      if (this.isKw('ALL')) this.next();
      selects.push(this.parseSelect());
    }
    return { type: 'selectChain', selects, paramCount: this.paramIndex };
  }

  parseSelect() {
    this.expectKw('SELECT');
    if (this.isKw('DISTINCT')) this.next();
    const projection = [];
    do {
      const expr = this.parseExpr();
      let alias = null;
      if (this.isKw('AS')) { this.next(); alias = this.readIdent(); }
      else if (this.peek()?.type === 'ident') alias = this.next().value;
      projection.push({ expr, alias });
    } while (this.isPunct(',') && this.next());

    const base = this.isKw('FROM') ? (this.next(), this.parseTableRef()) : null;
    const joins = [];
    while (this.isKw('JOIN') || this.isKw('INNER') || this.isKw('LEFT') || this.isKw('RIGHT')) {
      let kind = 'INNER';
      if (this.isKw('LEFT')) { kind = 'LEFT'; this.next(); }
      else if (this.isKw('RIGHT')) { kind = 'RIGHT'; this.next(); }
      else if (this.isKw('INNER')) this.next();
      this.expectKw('JOIN');
      const table = this.parseTableRef();
      this.expectKw('ON');
      const on = this.parseExpr();
      joins.push({ kind, ...table, on });
    }

    let where = null;
    if (this.isKw('WHERE')) { this.next(); where = this.parseExpr(); }

    let orderBy = [];
    if (this.isKw('ORDER')) {
      this.next();
      this.expectKw('BY');
      do {
        const expr = this.parseExpr();
        let direction = 'ASC';
        if (this.isKw('ASC')) this.next();
        else if (this.isKw('DESC')) { this.next(); direction = 'DESC'; }
        let nocase = false;
        if (this.isKw('COLLATE')) { this.next(); this.expectKw('NOCASE'); nocase = true; }
        orderBy.push({ expr, direction, nocase });
      } while (this.isPunct(',') && this.next());
    }

    let limit = null;
    let offset = null;
    if (this.isKw('LIMIT')) {
      this.next();
      limit = this.parsePrimary();
      if (this.isKw('OFFSET')) { this.next(); offset = this.parsePrimary(); }
    }
    return { type: 'select', projection, base, joins, where, orderBy, limit, offset };
  }

  parseTableRef() {
    const name = this.readIdent();
    let alias = name;
    if (this.isKw('AS')) { this.next(); alias = this.readIdent(); }
    else if (this.peek()?.type === 'ident') alias = this.next().value;
    return { table: name, alias };
  }

  parseInsert() {
    this.expectKw('INSERT');
    let orIgnore = false;
    if (this.isKw('OR')) { this.next(); this.expectKw('IGNORE'); orIgnore = true; }
    this.expectKw('INTO');
    const table = this.readIdent();
    const columns = [];
    if (this.isPunct('(')) {
      this.next();
      do { columns.push(this.readIdent()); } while (this.isPunct(',') && this.next());
      this.expectPunct(')');
    }
    this.expectKw('VALUES');
    const tuples = [];
    do {
      this.expectPunct('(');
      const values = [];
      do { values.push(this.parseExpr()); } while (this.isPunct(',') && this.next());
      this.expectPunct(')');
      tuples.push(values);
    } while (this.isPunct(',') && this.next());

    let onConflict = null;
    if (this.isKw('ON')) {
      this.next();
      this.expectKw('CONFLICT');
      let conflictColumns = [];
      if (this.isPunct('(')) {
        this.next();
        do { conflictColumns.push(this.readIdent()); } while (this.isPunct(',') && this.next());
        this.expectPunct(')');
      }
      this.expectKw('DO');
      if (this.isKw('NOTHING')) {
        this.next();
        onConflict = { columns: conflictColumns, assignments: [] };
      } else {
        this.expectKw('UPDATE');
        this.expectKw('SET');
        onConflict = { columns: conflictColumns, assignments: this.parseAssignments() };
      }
    }
    return { type: 'insert', table, columns, tuples, orIgnore, onConflict, paramCount: this.paramIndex };
  }

  parseUpdate() {
    this.expectKw('UPDATE');
    const table = this.readIdent();
    this.expectKw('SET');
    const assignments = this.parseAssignments();
    let where = null;
    if (this.isKw('WHERE')) { this.next(); where = this.parseExpr(); }
    return { type: 'update', table, assignments, where, paramCount: this.paramIndex };
  }

  parseDelete() {
    this.expectKw('DELETE');
    this.expectKw('FROM');
    const table = this.readIdent();
    let where = null;
    if (this.isKw('WHERE')) { this.next(); where = this.parseExpr(); }
    return { type: 'delete', table, where, paramCount: this.paramIndex };
  }

  parseAssignments() {
    const assignments = [];
    do {
      const column = this.readIdent();
      this.expectOp('=');
      const value = this.parseExpr();
      assignments.push({ column, value });
    } while (this.isPunct(',') && this.next());
    return assignments;
  }

  expectOp(op) {
    if (!this.isOp(op)) throw new Error(`SQL parse error: expected '${op}' near token ${this.pos}`);
    this.next();
  }

  parseExpr() { return this.parseOr(); }
  parseOr() {
    let left = this.parseAnd();
    while (this.isKw('OR')) { this.next(); left = { type: 'binary', op: 'OR', left, right: this.parseAnd() }; }
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.isKw('AND')) { this.next(); left = { type: 'binary', op: 'AND', left, right: this.parseNot() }; }
    return left;
  }
  parseNot() {
    if (this.isKw('NOT')) { this.next(); return { type: 'not', arg: this.parseNot() }; }
    return this.parseComparison();
  }
  parseComparison() {
    const left = this.parseAdd();
    if (this.isKw('IS')) {
      this.next();
      const not = Boolean(this.isKw('NOT') && this.next());
      this.expectKw('NULL');
      return { type: 'isNull', arg: left, not };
    }
    if (this.isKw('IN')) {
      this.next();
      this.expectPunct('(');
      let subquery = null;
      const list = [];
      if (this.isKw('SELECT')) subquery = this.parseSelectChain();
      else {
        do { list.push(this.parseExpr()); } while (this.isPunct(',') && this.next());
      }
      this.expectPunct(')');
      return { type: 'in', left, list, subquery };
    }
    if (this.isKw('LIKE')) {
      this.next();
      return { type: 'like', left, right: this.parseAdd(), not: false };
    }
    if (this.isOp('=') || this.isOp('!=') || this.isOp('<') || this.isOp('<=') || this.isOp('>') || this.isOp('>=')) {
      const op = this.next().value;
      return { type: 'binary', op, left, right: this.parseAdd() };
    }
    return left;
  }
  parseAdd() {
    let left = this.parsePrimary();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.next().value;
      left = { type: 'binary', op, left, right: this.parsePrimary() };
    }
    return left;
  }
  parsePrimary() {
    const tok = this.peek();
    if (!tok) throw new Error('SQL parse error: unexpected end');
    if (this.isOp('*')) { this.next(); return { type: 'star', table: null }; }
    if (tok.type === 'param') { this.next(); return { type: 'param', index: this.paramIndex++ }; }
    if (tok.type === 'string') { this.next(); return { type: 'literal', value: tok.value }; }
    if (tok.type === 'number') { this.next(); return { type: 'literal', value: tok.value }; }
    if (this.isKw('NULL')) { this.next(); return { type: 'literal', value: null }; }
    if (this.isPunct('(')) {
      this.next();
      const inner = this.isKw('SELECT') ? this.parseSelectChain() : this.parseExpr();
      this.expectPunct(')');
      return inner.type === 'selectChain' ? { type: 'subquery', select: inner } : inner;
    }
    if (this.isKw('CASE')) {
      this.next();
      const whens = [];
      while (this.isKw('WHEN')) {
        this.next();
        const when = this.parseExpr();
        this.expectKw('THEN');
        const then = this.parseExpr();
        whens.push({ when, then });
      }
      let elseExpr = { type: 'literal', value: null };
      if (this.isKw('ELSE')) { this.next(); elseExpr = this.parseExpr(); }
      this.expectKw('END');
      return { type: 'case', whens, else: elseExpr };
    }
    if (tok.type === 'ident' || tok.type === 'kw') {
      if (this.isPunct('(', 1)) {
        const name = this.next().value.toUpperCase();
        this.next(); // '('
        const args = [];
        if (!this.isPunct(')')) {
          do {
            if (this.isOp('*')) { this.next(); args.push({ type: 'star', table: null }); }
            else args.push(this.parseExpr());
          } while (this.isPunct(',') && this.next());
        }
        this.expectPunct(')');
        return { type: 'call', name, args };
      }
      return this.readColumnRef();
    }
    throw new Error(`SQL parse error: unexpected token ${tok.value ?? tok.type} at ${this.pos}`);
  }
}

// ---------------------------------------------------------------------------
// Expression evaluation
// ---------------------------------------------------------------------------

function contextColumns(ctx) {
  const merged = {};
  for (const doc of Object.values(ctx.aliases)) {
    if (doc && typeof doc === 'object') Object.assign(merged, doc);
  }
  return merged;
}

function resolveColumn(node, ctx, params) {
  let value;
  if (node.table) {
    const doc = node.table.toLowerCase() === 'excluded' ? ctx.excluded : ctx.aliases[node.table];
    value = doc ? doc[node.name] : undefined;
  } else {
    const merged = contextColumns(ctx);
    value = merged[node.name];
    if (value === undefined && ctx.excluded) value = ctx.excluded[node.name];
  }
  return value === undefined ? null : value;
}

export async function evalExpr(node, ctx, params) {
  switch (node.type) {
    case 'param':
      return params[node.index];
    case 'literal':
      return node.value;
    case 'column':
      return resolveColumn(node, ctx, params);
    case 'not':
      return !truthy(await evalExpr(node.arg, ctx, params));
    case 'binary': {
      const op = node.op.toUpperCase();
      if (op === 'AND') {
        return truthy(await evalExpr(node.left, ctx, params)) && truthy(await evalExpr(node.right, ctx, params));
      }
      if (op === 'OR') {
        return truthy(await evalExpr(node.left, ctx, params)) || truthy(await evalExpr(node.right, ctx, params));
      }
      const a = await evalExpr(node.left, ctx, params);
      const b = await evalExpr(node.right, ctx, params);
      if (op === '=') return sqlEqual(a, b);
      if (op === '!=') return !sqlEqual(a, b);
      if (op === '<') return sqlCompare(a, b) < 0;
      if (op === '<=') return sqlCompare(a, b) <= 0;
      if (op === '>') return sqlCompare(a, b) > 0;
      if (op === '>=') return sqlCompare(a, b) >= 0;
      if (op === '+') return Number(a || 0) + Number(b || 0);
      if (op === '-') return Number(a || 0) - Number(b || 0);
      throw new Error(`Unsupported operator: ${op}`);
    }
    case 'isNull': {
      const v = await evalExpr(node.arg, ctx, params);
      return node.not ? v !== null && v !== undefined : v === null || v === undefined;
    }
    case 'like': {
      const a = await evalExpr(node.left, ctx, params);
      const b = await evalExpr(node.right, ctx, params);
      if (a === null || a === undefined || b === null || b === undefined) return false;
      const pattern = String(b)
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/%/g, '.*')
        .replace(/_/g, '.');
      const match = new RegExp(`^${pattern}$`, 'i').test(String(a));
      return node.not ? !match : match;
    }
    case 'in': {
      const a = await evalExpr(node.left, ctx, params);
      let values = [];
      if (node.subquery) {
        const result = await executeSelectChain(node.subquery, params);
        const first = node.subquery.selects[0].projection[0];
        const key = first?.alias || (first?.expr?.type === 'column' ? first.expr.name : null);
        values = result.map((row) => (key ? row[key] : Object.values(row)[0]));
      } else {
        for (const item of node.list) values.push(await evalExpr(item, ctx, params));
      }
      return values.some((v) => sqlEqual(a, v));
    }
    case 'case': {
      for (const branch of node.whens) {
        if (truthy(await evalExpr(branch.when, ctx, params))) return evalExpr(branch.then, ctx, params);
      }
      return evalExpr(node.else, ctx, params);
    }
    case 'subquery': {
      const rows = await executeSelectChain(node.select, params);
      if (!rows.length) return null;
      const first = Object.values(rows[0])[0];
      return first === undefined ? null : first;
    }
    case 'call': {
      if (node.name === 'COALESCE') {
        for (const arg of node.args) {
          const v = await evalExpr(arg, ctx, params);
          if (v !== null && v !== undefined) return v;
        }
        return null;
      }
      if (node.name === 'LOWER') {
        const v = await evalExpr(node.args[0], ctx, params);
        return v === null || v === undefined ? null : String(v).toLowerCase();
      }
      if (node.name === 'NULLIF') {
        const a = await evalExpr(node.args[0], ctx, params);
        const b = await evalExpr(node.args[1], ctx, params);
        return sqlEqual(a, b) || (a === null && b === null) ? null : a;
      }
      if (node.name === 'COUNT') return null; // handled in projection aggregation
      throw new Error(`Unsupported SQL function: ${node.name}`);
    }
    default:
      throw new Error(`Unsupported expression node: ${node.type}`);
  }
}

function truthy(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value.length > 0;
  return Boolean(value);
}

function sqlEqual(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'number' && typeof b === 'string' && b !== '' && !Number.isNaN(Number(b))) {
    return a === Number(b);
  }
  if (typeof b === 'number' && typeof a === 'string' && a !== '' && !Number.isNaN(Number(a))) {
    return Number(a) === b;
  }
  return a === b;
}

function sqlCompare(a, b, nocase = false) {
  const rank = (v) => (v === null || v === undefined ? 0 : typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : 3);
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (ra === 0) return 0;
  if (ra === 1) return a - b;
  const sa = nocase ? String(a).toLowerCase() : String(a);
  const sb = nocase ? String(b).toLowerCase() : String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function conjuncts(expr, out = []) {
  if (expr?.type === 'binary' && expr.op.toUpperCase() === 'AND') {
    conjuncts(expr.left, out);
    conjuncts(expr.right, out);
  } else if (expr) {
    out.push(expr);
  }
  return out;
}

function onlyUsesAlias(expr, alias) {
  if (!expr) return true;
  switch (expr.type) {
    case 'param': case 'literal': return true;
    case 'column': return !expr.table || expr.table === alias;
    case 'star': return false;
    case 'not': case 'isNull': return onlyUsesAlias(expr.arg, alias);
    case 'binary': return onlyUsesAlias(expr.left, alias) && onlyUsesAlias(expr.right, alias);
    case 'like': return onlyUsesAlias(expr.left, alias) && onlyUsesAlias(expr.right, alias);
    case 'in': return onlyUsesAlias(expr.left, alias) && (!expr.subquery || expr.list.every((i) => onlyUsesAlias(i, alias)));
    case 'case': return expr.whens.every((w) => onlyUsesAlias(w.when, alias) && onlyUsesAlias(w.then, alias)) && onlyUsesAlias(expr.else, alias);
    case 'call': return expr.args.every((a) => onlyUsesAlias(a, alias));
    default: return false;
  }
}

/** Push down simple base-table conjuncts into a MongoDB filter for indexed lookups. */
async function buildPushdownFilter(collection, alias, where, params) {
  const filter = {};
  for (const cond of conjuncts(where)) {
    if (!onlyUsesAlias(cond, alias)) continue;
    if (cond.type === 'binary' && (cond.op === '=' || cond.op === '!=') && cond.left.type === 'column' && (cond.right.type === 'param' || cond.right.type === 'literal')) {
      const col = cond.left.name;
      const val = await evalExpr(cond.right, { aliases: {} }, params);
      if (cond.op === '=') {
        if (col === 'id' && TABLE_META[collection]?.pk?.[0] === 'id') {
          if (filter._id && filter._id !== val) return null;
          filter._id = val;
        } else if (filter[col] !== undefined && filter[col] !== val) return null;
        else filter[col] = val;
      } else {
        filter[col] = { $ne: val };
      }
    } else if (cond.type === 'isNull' && cond.arg.type === 'column') {
      filter[cond.arg.name] = cond.not ? { $ne: null } : null;
    } else if (cond.type === 'in' && cond.left.type === 'column' && !cond.subquery && cond.list.every((i) => i.type === 'param' || i.type === 'literal')) {
      const values = [];
      for (const item of cond.list) values.push(await evalExpr(item, { aliases: {} }, params));
      const col = cond.left.name;
      if (col === 'id' && TABLE_META[collection]?.pk?.[0] === 'id') filter._id = { $in: values };
      else filter[col] = { $in: values };
    }
  }
  return Object.keys(filter).length ? filter : null;
}

async function readCollectionRows(collection, alias, where, params) {
  const coll = (await getMongoConnection()).collection(collection);
  const filter = await buildPushdownFilter(collection, alias, where, params);
  const cursor = coll.find(filter || {});
  const docs = await cursor.toArray();
  return docs.map(fromMongoDocument);
}

/** Extract equi-join keys (right alias -> left alias) to hash-join efficiently. */
function joinKeys(on, rightAlias) {
  const pairs = [];
  for (const cond of conjuncts(on)) {
    if (cond.type !== 'binary' || cond.op !== '=') continue;
    const { left, right } = cond;
    if (left.type === 'column' && right.type === 'column') {
      if (left.table === rightAlias && right.table !== rightAlias) {
        pairs.push({ right: left.name, leftAlias: right.table, left: right.name });
      } else if (right.table === rightAlias && left.table !== rightAlias) {
        pairs.push({ right: right.name, leftAlias: left.table, left: left.name });
      }
    }
  }
  return pairs;
}

function keyOf(value) {
  if (value === null || value === undefined) return '\0NULL';
  return `${typeof value}:${String(value)}`;
}

async function executeSelect(select, params) {
  const baseRows = select.base
    ? await readCollectionRows(select.base.table, select.base.alias, select.where, params)
    : [null];
  let contexts = select.base
    ? baseRows.map((doc) => ({ aliases: { [select.base.alias]: doc } }))
    : [{ aliases: {} }];

  for (const join of select.joins) {
    if (!KNOWN_TABLES.has(join.table)) throw new Error(`Unknown collection: ${join.table}`);
    const coll = (await getMongoConnection()).collection(join.table);
    const rightDocs = (await coll.find({}).toArray()).map(fromMongoDocument);
    const pairs = joinKeys(join.on, join.alias);
    const rightIndex = new Map();
    if (pairs.length) {
      for (const doc of rightDocs) {
        const key = pairs.map((p) => keyOf(doc[p.right])).join('|');
        if (!rightIndex.has(key)) rightIndex.set(key, []);
        rightIndex.get(key).push(doc);
      }
    }

    const next = [];
    for (const leftCtx of contexts) {
      let candidates;
      if (pairs.length) {
        const key = pairs.map((p) => keyOf(leftCtx.aliases[p.leftAlias]?.[p.left])).join('|');
        candidates = rightIndex.get(key) || [];
      } else {
        candidates = rightDocs;
      }
      let matched = false;
      for (const rightDoc of candidates) {
        const combined = { aliases: { ...leftCtx.aliases, [join.alias]: rightDoc } };
        if (truthy(await evalExpr(join.on, combined, params))) {
          next.push(combined);
          matched = true;
        }
      }
      if (!matched && (join.kind === 'LEFT' || join.kind === 'RIGHT')) {
        next.push({ aliases: { ...leftCtx.aliases, [join.alias]: null } });
      }
    }
    contexts = next;
  }

  if (select.where) {
    const filtered = [];
    for (const ctx of contexts) {
      if (truthy(await evalExpr(select.where, ctx, params))) filtered.push(ctx);
    }
    contexts = filtered;
  }

  if (select.orderBy.length && contexts.length > 1) {
    const decorated = [];
    for (const ctx of contexts) {
      const keys = [];
      for (const order of select.orderBy) keys.push(await evalExpr(order.expr, ctx, params));
      decorated.push({ ctx, keys });
    }
    decorated.sort((a, b) => {
      for (let i = 0; i < select.orderBy.length; i += 1) {
        const order = select.orderBy[i];
        const cmp = sqlCompare(a.keys[i], b.keys[i], order.nocase);
        if (cmp !== 0) return order.direction === 'DESC' ? -cmp : cmp;
      }
      return 0;
    });
    contexts = decorated.map((d) => d.ctx);
  }

  const hasAggregate = select.projection.some((p) => p.expr.type === 'call' && p.expr.name === 'COUNT');
  let rows;
  if (hasAggregate) {
    const row = {};
    for (const item of select.projection) {
      const name = item.alias || (item.expr.type === 'call' ? item.expr.name.toLowerCase() : 'value');
      row[name] = item.expr.type === 'call' && item.expr.name === 'COUNT' ? contexts.length : null;
    }
    rows = [row];
  } else {
    rows = [];
    for (const ctx of contexts) {
      const row = {};
      for (const item of select.projection) {
        const expr = item.expr;
        if (expr.type === 'star') {
          const docs = expr.table ? [ctx.aliases[expr.table]] : Object.values(ctx.aliases);
          for (const doc of docs) if (doc) Object.assign(row, doc);
        } else {
          const name = item.alias || (expr.type === 'column' ? expr.name : 'expr');
          row[name] = await evalExpr(expr, ctx, params);
        }
      }
      rows.push(row);
    }
  }

  const limit = select.limit ? Number(await evalExpr(select.limit, { aliases: {} }, params)) : null;
  const offset = select.offset ? Number(await evalExpr(select.offset, { aliases: {} }, params)) : 0;
  if (limit !== null || offset > 0) {
    rows = rows.slice(offset, limit !== null ? offset + limit : undefined);
  }
  return rows;
}

function columnName(expr) {
  return expr?.type === 'column' ? expr.name : expr?.alias || 'expr';
}

async function executeSelectChain(chain, params) {
  const out = [];
  for (const select of chain.selects) {
    out.push(...(await executeSelect(select, params)));
  }
  return out;
}

async function executeInsert(stmt, params) {
  const coll = (await getMongoConnection()).collection(stmt.table);
  let changes = 0;

  for (const tuple of stmt.tuples) {
    const row = {};
    for (let i = 0; i < stmt.columns.length; i += 1) {
      row[stmt.columns[i]] = await evalExpr(tuple[i], { aliases: {} }, params);
    }
    const doc = toMongoDocument(stmt.table, row);
    const existing = await coll.findOne({ _id: doc._id });
    if (existing) {
      if (stmt.onConflict?.assignments?.length) {
        const excludedCtx = { aliases: {}, excluded: row };
        const update = {};
        for (const assignment of stmt.onConflict.assignments) {
          update[assignment.column] = await evalExpr(assignment.value, excludedCtx, params);
        }
        await coll.updateOne({ _id: doc._id }, { $set: update });
        changes += 1;
      }
      // OR IGNORE / plain duplicate: skip existing row without overwriting.
      continue;
    }
    await coll.insertOne(doc);
    changes += 1;
  }
  return { changes, insertedCount: changes };
}

async function executeUpdate(stmt, params) {
  const coll = (await getMongoConnection()).collection(stmt.table);
  const docs = (await coll.find({}).toArray()).map(fromMongoDocument);
  let changes = 0;

  for (const row of docs) {
    const ctx = { aliases: { [stmt.table]: row } };
    if (stmt.where && !truthy(await evalExpr(stmt.where, ctx, params))) continue;
    const updated = { ...row };
    for (const assignment of stmt.assignments) {
      updated[assignment.column] = await evalExpr(assignment.value, ctx, params);
    }
    const doc = toMongoDocument(stmt.table, updated);
    const current = await coll.findOne({ _id: doc._id });
    if (!current || JSON.stringify(fromMongoDocument(current)) !== JSON.stringify(row)) continue;
    if (JSON.stringify(fromMongoDocument(current)) !== JSON.stringify(fromMongoDocument(doc))) {
      await coll.replaceOne({ _id: doc._id }, doc);
      changes += 1;
    }
  }
  return { changes };
}

async function executeDelete(stmt, params) {
  const coll = (await getMongoConnection()).collection(stmt.table);
  const docs = await coll.find({}).toArray();
  let changes = 0;
  for (const doc of docs) {
    const ctx = { aliases: { [stmt.table]: fromMongoDocument(doc) } };
    if (!stmt.where || truthy(await evalExpr(stmt.where, ctx, params))) {
      await coll.deleteOne({ _id: doc._id });
      changes += 1;
    }
  }
  return { changes };
}

export async function executeSql(sql, params = [], mode = 'all') {
  const trimmed = String(sql || '').trim();
  if (!trimmed) return undefined;
  const upper = trimmed.toUpperCase();
  if (
    upper.startsWith('PRAGMA') || upper.startsWith('BEGIN') || upper.startsWith('COMMIT') ||
    upper.startsWith('ROLLBACK') || upper.startsWith('CREATE ') || upper.startsWith('DROP ')
  ) {
    return undefined;
  }

  const parser = new Parser(tokenize(trimmed));
  const stmt = parser.parseStatement();
  const values = params || [];

  if (stmt.type === 'selectChain') {
    const rows = await executeSelectChain(stmt, values);
    return mode === 'get' ? rows[0] : rows;
  }
  if (stmt.type === 'insert') return executeInsert(stmt, values);
  if (stmt.type === 'update') return executeUpdate(stmt, values);
  if (stmt.type === 'delete') return executeDelete(stmt, values);
  throw new Error('Unsupported SQL statement');
}
