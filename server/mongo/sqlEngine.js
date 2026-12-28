import { getTableDefaults } from './schema.js';
import { primaryKeyField } from './keys.js';

/**
 * MongoDB-backed SQL compatibility engine.
 *
 * Executes the exact SQLite SQL subset used by STUDLYF server routes against
 * MongoDB collections (one collection per former SQLite table). Row `_id` equals
 * the table's stable string primary key so existing IDs and references are
 * preserved verbatim.
 *
 * This is an internal adapter: application routes keep their existing queries.
 */

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------
function tokenize(sql) {
  const tokens = [];
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (ch === "'") {
      let val = '';
      i++;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") { val += "'"; i += 2; continue; }
        if (sql[i] === "'") { i++; break; }
        val += sql[i++];
      }
      tokens.push({ type: 'literal', value: val });
      continue;
    }
    if (ch === '`' || ch === '"') {
      const quote = ch;
      let val = '';
      i++;
      while (i < sql.length && sql[i] !== quote) val += sql[i++];
      i++;
      tokens.push({ type: 'ident', value: val });
      continue;
    }
    if (ch === '?') { tokens.push({ type: 'param', value: '?' }); i++; continue; }
    if (ch === '@') {
      let name = '';
      i++;
      while (i < sql.length && /[\w]/.test(sql[i])) name += sql[i++];
      tokens.push({ type: 'named', value: name });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < sql.length && /[0-9.]/.test(sql[i])) num += sql[i++];
      tokens.push({ type: 'literal', value: num.includes('.') ? Number(num) : Number(num) });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let word = '';
      while (i < sql.length && /[A-Za-z0-9_$]/.test(sql[i])) word += sql[i++];
      tokens.push({ type: 'word', value: word });
      continue;
    }
    const two = sql.slice(i, i + 2);
    if (['!=', '<>', '<=', '>=', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    tokens.push({ type: 'op', value: ch });
    i++;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Expression parser (precedence climbing)
// ---------------------------------------------------------------------------
class ExprParser {
  constructor(tokens, state) { this.t = tokens; this.p = 0; this.state = state; }
  peek(offset = 0) { return this.t[this.p + offset]; }
  next() { return this.t[this.p++]; }
  isWord(w) { const x = this.peek(); return x && x.type === 'word' && x.value.toUpperCase() === w; }
  isOp(o) { const x = this.peek(); return x && x.type === 'op' && x.value === o; }
  consumeWord(w) { if (this.isWord(w)) { this.p++; return true; } return false; }
  consumeOp(o) { if (this.isOp(o)) { this.p++; return true; } return false; }
  expectOp(o) { if (!this.consumeOp(o)) throw new Error(`SQL parse: expected '${o}' near ${JSON.stringify(this.peek())}`); }

  parseExpr() { return this.parseOr(); }
  parseOr() {
    let node = this.parseAnd();
    while (this.consumeWord('OR')) node = { kind: 'or', left: node, right: this.parseAnd() };
    return node;
  }
  parseAnd() {
    let node = this.parseNot();
    while (this.consumeWord('AND')) node = { kind: 'and', left: node, right: this.parseNot() };
    return node;
  }
  parseNot() {
    if (this.consumeWord('NOT')) return { kind: 'not', arg: this.parseNot() };
    return this.parseComparison();
  }
  parseComparison() {
    let node = this.parseAdditive();
    while (true) {
      const t = this.peek();
      if (!t) break;
      if (t.type === 'op' && ['=', '!=', '<>', '<', '>', '<=', '>='].includes(t.value)) {
        this.p++;
        node = { kind: 'cmp', op: t.value, left: node, right: this.parseAdditive() };
        continue;
      }
      if (t.type === 'word' && ['IS', 'IN', 'LIKE'].includes(t.value.toUpperCase())) {
        const w = t.value.toUpperCase();
        this.p++;
        if (w === 'IS') {
          const neg = this.consumeWord('NOT');
          this.consumeWord('NULL');
          node = { kind: 'isNull', arg: node, neg };
          continue;
        }
        if (w === 'IN') {
          this.expectOp('(');
          const list = [];
          if (this.peek()?.type === 'word' && this.peek().value.toUpperCase() === 'SELECT') {
            list.push({ kind: 'subquery', query: parseSelect(this.t, this.p, this.state) });
            // Move parser past subquery tokens
            this.p = findMatchingParenEnd(this.t, this.p - 1) + 1;
          } else {
            while (!this.isOp(')') && this.peek()) {
              list.push(this.parseExpr());
              this.consumeOp(',');
            }
            this.expectOp(')');
          }
          node = { kind: 'in', arg: node, list };
          continue;
        }
        if (w === 'LIKE') node = { kind: 'like', left: node, right: this.parseAdditive() };
        continue;
      }
      break;
    }
    return node;
  }
  parseAdditive() {
    let node = this.parsePrimary();
    while (this.isOp('+') || this.isOp('-') || this.isOp('||')) {
      const op = this.next().value;
      node = { kind: 'binary', op, left: node, right: this.parsePrimary() };
    }
    return node;
  }
  parsePrimary() {
    const t = this.peek();
    if (!t) throw new Error('SQL parse: unexpected end of expression');
    if (this.consumeOp('(')) {
      const node = this.parseExpr();
      this.expectOp(')');
      return node;
    }
    if (this.consumeOp('*')) return { kind: 'literal', value: 1 };
    if (this.consumeWord('CASE')) {
      const whens = [];
      while (this.consumeWord('WHEN')) {
        const cond = this.parseExpr();
        this.consumeWord('THEN');
        whens.push({ cond, value: this.parseExpr() });
      }
      let elseVal = null;
      if (this.consumeWord('ELSE')) elseVal = this.parseExpr();
      this.consumeWord('END');
      return { kind: 'case', whens, elseVal };
    }
    if (t.type === 'literal') { this.p++; return { kind: 'literal', value: t.value }; }
    if (t.type === 'param') { this.p++; return { kind: 'param', index: this.state.paramIndex++ }; }
    if (t.type === 'named') { this.p++; return { kind: 'named', name: t.value }; }
    if (t.type === 'word') {
      const upper = t.value.toUpperCase();
      if (upper === 'NULL') { this.p++; return { kind: 'literal', value: null }; }
      if (upper === 'CURRENT_TIMESTAMP') { this.p++; return { kind: 'literal', value: new Date().toISOString() }; }
      if (this.peek(1)?.type === 'op' && this.peek(1).value === '(') {
        this.p += 2;
        const args = [];
        while (!this.isOp(')') && this.peek()) { args.push(this.parseExpr()); this.consumeOp(','); }
        this.expectOp(')');
        return { kind: 'func', name: upper, args };
      }
      this.p++;
      if (this.consumeOp('.')) {
        const col = this.next();
        return { kind: 'col', table: t.value, name: col.value };
      }
      return { kind: 'col', table: null, name: t.value };
    }
    throw new Error(`SQL parse: unexpected token ${JSON.stringify(t)}`);
  }
}

function findMatchingParenEnd(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    if (tokens[i].type === 'op' && tokens[i].value === '(') depth++;
    else if (tokens[i].type === 'op' && tokens[i].value === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new Error('SQL parse: unmatched parenthesis');
}

function parseExpression(tokens, start = 0, state = { paramIndex: 0 }) {
  const ep = new ExprParser(tokens.slice(start), state);
  return ep.parseExpr();
}

// ---------------------------------------------------------------------------
// Statement parsing
// ---------------------------------------------------------------------------
function splitTopLevel(tokens, separator) {
  const parts = [];
  let cur = [];
  let depth = 0;
  for (const t of tokens) {
    if (t.type === 'op' && t.value === '(') depth++;
    if (t.type === 'op' && t.value === ')') depth--;
    if (depth === 0 && (
      (separator === ',' && t.type === 'op' && t.value === ',') ||
      (t.type === 'word' && t.value.toUpperCase() === separator.toUpperCase())
    )) {
      parts.push(cur); cur = [];
    } else cur.push(t);
  }
  if (cur.length) parts.push(cur);
  return parts;
}

function parseFromPart(tokens, state) {
  let p = 0;
  const first = tokens[p++];
  if (!first || first.type !== 'word') throw new Error('SQL parse: expected table name');
  let table = first.value;
  let alias = null;
  if (tokens[p]?.type === 'word' && !['JOIN', 'LEFT', 'INNER', 'WHERE', 'ORDER', 'LIMIT', 'UNION'].includes(tokens[p].value.toUpperCase())) {
    alias = tokens[p++].value;
  }
  if (tokens[p]?.type === 'op' && tokens[p].value === ',') {
    // Implicit cross join (rare)
    p++;
    const rest = parseFromPart(tokens.slice(p), state);
    return { table, alias: alias || table, joins: [{ type: 'CROSS', ...rest, on: { kind: 'literal', value: 1 } }] };
  }
  const joins = [];
  while (tokens[p]) {
    let type = 'INNER';
    if (tokens[p].type === 'word' && ['LEFT', 'INNER', 'CROSS'].includes(tokens[p].value.toUpperCase())) {
      type = tokens[p++].value.toUpperCase();
      if (type === 'LEFT' && tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'JOIN') { type = 'LEFT'; p++; }
      else if (type === 'INNER' && tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'JOIN') { p++; }
    } else if (tokens[p].type === 'word' && tokens[p].value.toUpperCase() === 'JOIN') p++;
    else break;
    const jt = tokens[p++];
    if (!jt || jt.type !== 'word') throw new Error('SQL parse: expected join table');
    let jAlias = jt.value;
    if (tokens[p]?.type === 'word' && !['ON', 'WHERE', 'ORDER', 'LIMIT', 'JOIN', 'LEFT', 'INNER', 'UNION'].includes(tokens[p].value.toUpperCase())) {
      jAlias = tokens[p++].value;
    }
    let on = { kind: 'literal', value: 1 };
    if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'ON') {
      p++;
      let depth = 0;
      const start = p;
      while (p < tokens.length) {
        const v = tokens[p];
        if (v.type === 'op' && v.value === '(') depth++;
        else if (v.type === 'op' && v.value === ')') {
          if (depth === 0) break;
          depth--;
        } else if (depth === 0 && v.type === 'word' && ['WHERE', 'ORDER', 'LIMIT', 'JOIN', 'LEFT', 'INNER', 'UNION'].includes(v.value.toUpperCase())) break;
        p++;
      }
      on = parseExpression(tokens.slice(start, p), 0, state);
    }
    joins.push({ type, table: jt.value, alias: jAlias, on });
  }
  return { table, alias: alias || table, joins };
}

function parseSelect(tokens, start = 0, state = { paramIndex: 0 }) {
  let p = start;
  const expectWord = (w) => {
    if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === w) { p++; return true; }
    return false;
  };
  if (!expectWord('SELECT')) throw new Error('SQL parse: expected SELECT');
  const distinct = expectWord('DISTINCT');
  const columns = [];
  while (p < tokens.length) {
    let depth = 0;
    const colStart = p;
    while (p < tokens.length) {
      const t = tokens[p];
      if (t.type === 'op' && t.value === '(') depth++;
      else if (t.type === 'op' && t.value === ')') depth--;
      if (depth === 0 && t.type === 'op' && t.value === ',') break;
      if (depth === 0 && t.type === 'word' && ['FROM', 'WHERE', 'ORDER', 'LIMIT', 'UNION'].includes(t.value.toUpperCase())) break;
      p++;
    }
    const chunk = tokens.slice(colStart, p);
    let alias = null;
    if (chunk.length >= 3 && chunk[chunk.length - 2].type === 'word' && chunk[chunk.length - 2].value.toUpperCase() === 'AS') {
      alias = chunk.pop().value; chunk.pop();
    } else if (chunk.length >= 2 && chunk[chunk.length - 1].type === 'word' && !['NULL', 'END'].includes(chunk[chunk.length - 1].value.toUpperCase())
      && (chunk[chunk.length - 2].type === 'word' || chunk[chunk.length - 2].type === 'op' && chunk[chunk.length - 2].value === ')')) {
      alias = chunk.pop().value;
    }
    let expr;
    let star = false;
    let starTable = null;
    const bareStar =
      chunk.length === 1 && chunk[0].type === 'op' && chunk[0].value === '*' ||
      chunk.length === 3 && chunk[0].type === 'word' && chunk[1].type === 'op' && chunk[1].value === '.' && chunk[2].type === 'op' && chunk[2].value === '*';
    if (bareStar) {
      star = true;
      starTable = chunk.length === 3 ? chunk[0].value : null;
      expr = { kind: 'col', table: starTable, name: '*' };
    } else {
      expr = parseExpression(chunk, 0, state);
    }
    columns.push({ expr, alias, star, starTable });
    if (tokens[p]?.type === 'op' && tokens[p].value === ',') { p++; continue; }
    break;
  }
  if (!expectWord('FROM')) {
    return {
      kind: 'select', distinct, columns,
      from: { table: '__dual', alias: '__dual', joins: [] },
      where: null, orderBy: [], limit: null, unionAll: null,
    };
  }
  const fromStart = p;
  let depth = 0;
  while (p < tokens.length) {
    const t = tokens[p];
    if (t.type === 'op' && t.value === '(') depth++;
    else if (t.type === 'op' && t.value === ')') depth--;
    if (depth === 0 && t.type === 'word' && ['WHERE', 'ORDER', 'LIMIT', 'UNION'].includes(t.value.toUpperCase())) break;
    p++;
  }
  const from = parseFromPart(tokens.slice(fromStart, p), state);
  let where = null;
  if (expectWord('WHERE')) {
    const wStart = p;
    depth = 0;
    while (p < tokens.length) {
      const t = tokens[p];
      if (t.type === 'op' && t.value === '(') depth++;
      else if (t.type === 'op' && t.value === ')') depth--;
      if (depth === 0 && t.type === 'word' && ['ORDER', 'LIMIT', 'UNION'].includes(t.value.toUpperCase())) break;
      p++;
    }
    where = parseExpression(tokens.slice(wStart, p), 0, state);
  }
  let orderBy = [];
  if (expectWord('ORDER')) {
    expectWord('BY');
    while (p < tokens.length) {
      const oStart = p;
      while (p < tokens.length && !(tokens[p].type === 'op' && tokens[p].value === ',')) {
        if (tokens[p].type === 'word' && ['LIMIT', 'UNION'].includes(tokens[p].value.toUpperCase())) break;
        p++;
      }
      const chunk = tokens.slice(oStart, p);
      let dir = 'ASC';
      if (chunk.length >= 2 && chunk[chunk.length - 1].type === 'word' && ['ASC', 'DESC'].includes(chunk[chunk.length - 1].value.toUpperCase())) {
        dir = chunk.pop().value.toUpperCase();
      }
      orderBy.push({ expr: parseExpression(chunk, 0, state), desc: dir === 'DESC' });
      if (tokens[p]?.type === 'op' && tokens[p].value === ',') { p++; continue; }
      break;
    }
  }
  let limit = null;
  if (expectWord('LIMIT')) {
    const l = tokens[p++];
    limit = l ? Number(l.value) : null;
  }
  let unionAll = null;
  if (expectWord('UNION')) { expectWord('ALL'); unionAll = parseSelect(tokens, p, state); }
  return { kind: 'select', distinct, columns, from, where, orderBy, limit, unionAll };
}

function parseInsert(tokens, state) {
  let p = 1;
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'INTO') p++;
  const table = tokens[p++].value;
  let ignore = false;
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'OR') {
    p++;
    if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'IGNORE') { ignore = true; p++; }
  }
  const cols = [];
  if (tokens[p]?.type === 'op' && tokens[p].value === '(') {
    p++;
    while (tokens[p]?.type !== 'op' || tokens[p].value !== ')') {
      cols.push(tokens[p++].value);
      if (tokens[p]?.type === 'op' && tokens[p].value === ',') p++;
    }
    p++;
  }
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'VALUES') p++;
  const rows = [];
  while (tokens[p]?.type === 'op' && tokens[p].value === '(') {
    p++;
    const vals = [];
    let depth = 0;
    let start = p;
    while (p < tokens.length) {
      const t = tokens[p];
      if (t.type === 'op' && t.value === '(') depth++;
      else if (t.type === 'op' && t.value === ')') { if (depth === 0) break; depth--; }
      if (depth === 0 && t.type === 'op' && t.value === ',') { vals.push(parseExpression(tokens.slice(start, p), 0, state)); p++; start = p; continue; }
      p++;
    }
    if (p > start) vals.push(parseExpression(tokens.slice(start, p), 0, state));
    p++;
    rows.push(vals);
    if (tokens[p]?.type === 'op' && tokens[p].value === ',') p++;
    else break;
  }
  let onConflict = ignore ? { target: [], action: 'NOTHING', updates: [] } : null;
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'ON') {
    p++;
    if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'CONFLICT') {
      p++;
      const target = [];
      if (tokens[p]?.type === 'op' && tokens[p].value === '(') {
        p++;
        while (tokens[p]?.type !== 'op' || tokens[p].value !== ')') {
          target.push(tokens[p++].value);
          if (tokens[p]?.type === 'op' && tokens[p].value === ',') p++;
        }
        p++;
      }
      p++; // DO
      const action = tokens[p++].value.toUpperCase(); // UPDATE or NOTHING
      const updates = [];
      if (action === 'UPDATE' && tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'SET') {
        p++;
        const parts = splitTopLevel(tokens.slice(p), ',');
        for (const part of parts) {
          let i = 0;
          const name = part[i++].value;
          if (part[i]?.type === 'op' && part[i].value === '=') i++;
          updates.push({ name, expr: parseExpression(part.slice(i), 0, state) });
        }
      }
      onConflict = { target, action, updates };
    }
  }
  return { kind: 'insert', table, cols, rows, onConflict };
}

function parseUpdate(tokens, state) {
  let p = 1;
  const table = tokens[p++].value;
  const alias = tokens[p]?.type === 'word' && !['SET', 'WHERE'].includes(tokens[p].value.toUpperCase()) ? tokens[p++].value : table;
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() !== 'SET') p++;
  if (tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'SET') p++;
  const parts = splitTopLevel(tokens.slice(p), 'WHERE');
  const setTokens = parts[0];
  const whereTokens = parts[1] || [];
  const updates = [];
  for (const part of splitTopLevel(setTokens, ',')) {
    let i = 0;
    const name = part[i++].value;
    if (part[i]?.type === 'op' && part[i].value === '=') i++;
    updates.push({ name, expr: parseExpression(part.slice(i), 0, state) });
  }
  const where = whereTokens.length ? parseExpression(whereTokens, 0, state) : { kind: 'literal', value: 1 };
  return { kind: 'update', table, alias, updates, where };
}

function parseDelete(tokens, state) {
  let p = 2; // DELETE FROM
  const table = tokens[p++].value;
  const alias = tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() !== 'WHERE' ? tokens[p++].value : table;
  const whereTokens = tokens[p]?.type === 'word' && tokens[p].value.toUpperCase() === 'WHERE' ? tokens.slice(p + 1) : [];
  const where = whereTokens.length ? parseExpression(whereTokens, 0, state) : { kind: 'literal', value: 1 };
  return { kind: 'delete', table, alias, where };
}

export function parseSql(sql) {
  const tokens = tokenize(sql);
  const state = { paramIndex: 0 };
  const first = tokens[0]?.value?.toUpperCase();
  if (first === 'SELECT') return parseSelect(tokens, 0, state);
  if (first === 'INSERT') return parseInsert(tokens, state);
  if (first === 'UPDATE') return parseUpdate(tokens, state);
  if (first === 'DELETE') return parseDelete(tokens, state);
  throw new Error(`Unsupported SQL statement: ${sql.slice(0, 80)}`);
}

// ---------------------------------------------------------------------------
// Expression evaluation
// ---------------------------------------------------------------------------
function rowValue(row, node, aliasMap) {
  if (!node) return null;
  switch (node.kind) {
    case 'literal': return node.value;
    case 'param': return row.__params[node.index];
    case 'named': return row.__named[node.name];
    case 'col': {
      const alias = node.table ? aliasMap[node.table] : null;
      if (node.table === 'excluded') {
        return row.__excluded ? row.__excluded[node.name] ?? null : null;
      }
      if (node.table && alias) {
        const key = `${alias}.${node.name}`;
        return key in row ? row[key] : null;
      }
      if (`${row.__alias}.${node.name}` in row) return row[`${row.__alias}.${node.name}`];
      if (node.name in row) return row[node.name];
      for (const a of Object.values(aliasMap)) {
        if (`${a}.${node.name}` in row) return row[`${a}.${node.name}`];
      }
      return null;
    }
    case 'func': {
      const args = node.args.map((a) => evalExpr(a, row, aliasMap));
      if (node.name === 'COALESCE') return args.find((v) => v !== null && v !== undefined) ?? null;
      if (node.name === 'SUBSTR') {
        const s = String(args[0] ?? '');
        const start = Math.max(1, Number(args[1]) || 1);
        const len = args[2] !== undefined ? Number(args[2]) : undefined;
        return len !== undefined ? s.slice(start - 1, start - 1 + len) : s.slice(start - 1);
      }
      if (node.name === 'COUNT') return row.__count ?? 1;
      if (node.name === 'LOWER') return String(args[0] ?? '').toLowerCase();
      if (node.name === 'UPPER') return String(args[0] ?? '').toUpperCase();
      if (node.name === 'LENGTH') return String(args[0] ?? '').length;
      if (node.name === 'NULLIF') return sqlEquals(args[0], args[1]) ? null : args[0];
      throw new Error(`Unsupported SQL function: ${node.name}`);
    }
    case 'case': {
      for (const w of node.whens) if (truthy(evalExpr(w.cond, row, aliasMap))) return evalExpr(w.value, row, aliasMap);
      return node.elseVal ? evalExpr(node.elseVal, row, aliasMap) : null;
    }
    default: return evalExpr(node, row, aliasMap);
  }
}

function sqlCompare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  const na = Number(a); const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== 'boolean' && typeof b !== 'boolean') {
    return na < nb ? -1 : na > nb ? 1 : 0;
  }
  const sa = String(a); const sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function sqlEquals(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'boolean') a = a ? 1 : 0;
  if (typeof b === 'boolean') b = b ? 1 : 0;
  if (typeof a === 'number' || typeof b === 'number') {
    const na = Number(a); const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na === nb;
  }
  return String(a) === String(b);
}

function truthy(v) {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
  return true;
}

function likeToRegex(pattern) {
  const escaped = String(pattern ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

export function evalExpr(node, row, aliasMap = {}) {
  if (!node) return true;
  switch (node.kind) {
    case 'or': return truthy(evalExpr(node.left, row, aliasMap)) || truthy(evalExpr(node.right, row, aliasMap)) ? 1 : 0;
    case 'and': return truthy(evalExpr(node.left, row, aliasMap)) && truthy(evalExpr(node.right, row, aliasMap)) ? 1 : 0;
    case 'not': return truthy(evalExpr(node.arg, row, aliasMap)) ? 0 : 1;
    case 'cmp': {
      const l = evalExpr(node.left, row, aliasMap);
      const r = evalExpr(node.right, row, aliasMap);
      if (l === null || r === null) return false;
      switch (node.op) {
        case '=': return sqlEquals(l, r) ? 1 : 0;
        case '!=': case '<>': return !sqlEquals(l, r) ? 1 : 0;
        case '<': return sqlCompare(l, r) < 0 ? 1 : 0;
        case '>': return sqlCompare(l, r) > 0 ? 1 : 0;
        case '<=': return sqlCompare(l, r) <= 0 ? 1 : 0;
        case '>=': return sqlCompare(l, r) >= 0 ? 1 : 0;
        default: throw new Error(`Unsupported comparison: ${node.op}`);
      }
    }
    case 'isNull': {
      const v = evalExpr(node.arg, row, aliasMap);
      const isNull = v === null || v === undefined;
      return (node.neg ? !isNull : isNull) ? 1 : 0;
    }
    case 'in': {
      const v = evalExpr(node.arg, row, aliasMap);
      const values = [];
      for (const item of node.list) {
        if (item.kind === 'inValues') values.push(...item.values);
        else values.push(evalExpr(item, row, aliasMap));
      }
      return values.some((x) => sqlEquals(x, v)) ? 1 : 0;
    }
    case 'like': {
      const v = evalExpr(node.left, row, aliasMap);
      const p = evalExpr(node.right, row, aliasMap);
      return v !== null && p !== null && likeToRegex(p).test(String(v)) ? 1 : 0;
    }
    case 'binary': {
      const l = evalExpr(node.left, row, aliasMap);
      const r = evalExpr(node.right, row, aliasMap);
      if (node.op === '||') return `${l ?? ''}${r ?? ''}`;
      if (node.op === '+') return Number(l || 0) + Number(r || 0);
      if (node.op === '-') return Number(l || 0) - Number(r || 0);
      throw new Error(`Unsupported binary op: ${node.op}`);
    }
    default: return rowValue(row, node, aliasMap);
  }
}

function normalizeParam(v) {
  if (v === true) return 1;
  if (v === false) return 0;
  return v;
}

// ---------------------------------------------------------------------------
// Mongo SQL engine
// ---------------------------------------------------------------------------
export class MongoSqlEngine {
  constructor(client, dbName, options = {}) {
    this.client = client;
    this.db = client.db(dbName);
    this.session = null;
    this.debug = Boolean(options.debug);
  }

  col(name) { return this.db.collection(name); }

  async findDocs(table, where, params, named, alias = table) {
    const docs = table === '__dual'
      ? [{}]
      : await this.col(table).find({}, this.session ? { session: this.session } : {}).toArray();
    if (!where) return docs.map((d) => ({ ...d, __alias: alias, __params: params, __named: named }));
    const aliasMap = { [alias]: alias };
    return docs.filter((d) => truthy(evalExpr(where, { ...d, __alias: alias, __params: params, __named: named }, aliasMap)));
  }

  async executeSelect(stmt, params, named, context = {}) {
    const from = stmt.from;
    const aliasMap = {};
    const baseRows = await this.findDocs(from.table, null, params, named, from.alias);
    aliasMap[from.alias] = from.alias;
    let rows = baseRows.map((d) => ({
      ...d,
      __alias: from.alias,
      __params: params,
      __named: named,
      ...Object.fromEntries(
        Object.keys(d)
          .filter((k) => k !== '_id' && !k.startsWith('__'))
          .map((k) => [`${from.alias}.${k}`, d[k]])
      ),
    }));
    // Resolve IN (SELECT ...) subqueries to literal value lists before sync evaluation.
    const resolveSubqueries = async (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.kind === 'subquery') {
        const res = await this.executeSelect(node.query, params, named);
        node.kind = 'inValues';
        node.values = res.rows.map((r) => Object.values(r)[0]);
        delete node.query;
        return;
      }
      for (const v of Object.values(node)) {
        if (Array.isArray(v)) for (const item of v) await resolveSubqueries(item);
        else if (v && typeof v === 'object') await resolveSubqueries(v);
      }
    };
    await resolveSubqueries(stmt.where);
    for (const j of from.joins) await resolveSubqueries(j.on);

    for (const j of from.joins) {
      const rightDocs = await this.findDocs(j.table, null, params, named, j.alias);
      aliasMap[j.alias] = j.alias;
      const next = [];
      for (const left of rows) {
        let matched = false;
        for (const rd of rightDocs) {
          const combined = {
            ...left,
            ...Object.fromEntries(Object.keys(rd).filter((k) => k !== '_id').map((k) => [`${j.alias}.${k}`, rd[k]])),
          };
          combined.__alias = from.alias;
          if (truthy(evalExpr(j.on, { ...combined, __params: params, __named: named }, aliasMap))) {
            next.push(combined);
            matched = true;
          }
        }
        if (!matched && j.type === 'LEFT') {
          next.push({ ...left, __params: params, __named: named });
        }
      }
      rows = next;
    }

    if (stmt.where) {
      rows = rows.filter((r) => truthy(evalExpr(stmt.where, r, aliasMap)));
    }

    if (stmt.orderBy?.length) {
      rows.sort((a, b) => {
        for (const o of stmt.orderBy) {
          const av = evalExpr(o.expr, a, aliasMap);
          const bv = evalExpr(o.expr, b, aliasMap);
          const c = sqlCompare(av, bv);
          if (c !== 0) return o.desc ? -c : c;
        }
        return 0;
      });
    }

    const project = (r) => {
      const out = {};
      for (const colDef of stmt.columns) {
        if (colDef.star) {
          if (colDef.starTable) {
            for (const [k, v] of Object.entries(r)) {
              if (k.startsWith(`${colDef.starTable}.`)) out[k.slice(colDef.starTable.length + 1)] = v;
            }
          } else {
            for (const [k, v] of Object.entries(r)) {
              if (!k.startsWith('__') && !k.includes('.')) out[k] = v;
            }
            for (const a of Object.values(aliasMap)) {
              for (const [k, v] of Object.entries(r)) {
                if (k.startsWith(`${a}.`)) out[k.slice(a.length + 1)] = v;
              }
            }
          }
        } else {
          const key = colDef.alias || (colDef.expr.kind === 'col' ? colDef.expr.name : 'expr');
          out[key] = evalExpr(colDef.expr, r, aliasMap);
        }
      }
      return out;
    };

    const hasAggregate = stmt.columns.some((c) => c.expr?.kind === 'func' && c.expr.name === 'COUNT');
    if (hasAggregate) {
      const context = rows[0] || { __params: params, __named: named, __alias: from.alias };
      rows = [{ ...context, __count: rows.length }];
    }

    let projected = rows.map(project);
    if (stmt.distinct) {
      const seen = new Set();
      projected = projected.filter((r) => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
    }
    if (stmt.limit !== null && stmt.limit !== undefined) projected = projected.slice(0, stmt.limit);
    if (stmt.unionAll) {
      const other = await this.executeSelect(stmt.unionAll, params, named, context);
      projected = projected.concat(other.rows);
      if (stmt.unionAll.limit !== null && stmt.unionAll.limit !== undefined) {
        projected = projected.slice(0, stmt.unionAll.limit);
      }
    }
    return { rows: projected };
  }

  async executeInsert(stmt, params, named) {
    let count = 0;
    const insertedIds = [];
    const defaults = getTableDefaults()[stmt.table] || {};
    for (const vals of stmt.rows) {
      const doc = { ...defaults };
      stmt.cols.forEach((c, i) => { doc[c] = evalExpr(vals[i], { __params: params, __named: named }); });
      const keyField = primaryKeyField(stmt.table);
      const _id = doc._id || (keyField && doc[keyField] !== undefined ? String(doc[keyField]) : undefined);
      if (!_id) throw new Error(`Mongo insert: missing primary key for ${stmt.table}`);
      doc._id = _id;
      if (keyField) doc[keyField] = _id;
      if (stmt.onConflict?.action === 'NOTHING') {
        const res = await this.col(stmt.table).updateOne({ _id }, { $setOnInsert: doc }, { upsert: true, ...(this.session ? { session: this.session } : {}) });
        if (res.upsertedCount) { count++; insertedIds.push(_id); }
        continue;
      }
      if (stmt.onConflict?.action === 'UPDATE') {
        const existing = await this.col(stmt.table).findOne({ _id });
        if (existing) {
          const $set = {};
          for (const u of stmt.onConflict.updates) {
            $set[u.name] = evalExpr(u.expr, { ...existing, __excluded: doc, __params: params, __named: named }, {});
          }
          await this.col(stmt.table).updateOne({ _id }, { $set }, this.session ? { session: this.session } : {});
          continue;
        }
      }
      await this.col(stmt.table).insertOne(doc, this.session ? { session: this.session } : {});
      count++;
      insertedIds.push(_id);
    }
    return { changes: count, insertedIds, lastInsertRowid: insertedIds[insertedIds.length - 1] || null };
  }

  async executeUpdate(stmt, params, named) {
    const docs = await this.findDocs(stmt.table, stmt.where, params, named, stmt.alias);
    let changes = 0;
    for (const d of docs) {
      const $set = {};
      for (const u of stmt.updates) {
        $set[u.name] = evalExpr(u.expr, { ...d, __params: params, __named: named }, { [stmt.alias]: stmt.alias });
      }
      await this.col(stmt.table).updateOne({ _id: d._id }, { $set }, this.session ? { session: this.session } : {});
      changes++;
    }
    return { changes };
  }

  async executeDelete(stmt, params, named) {
    const docs = await this.findDocs(stmt.table, stmt.where, params, named, stmt.alias);
    if (!docs.length) return { changes: 0 };
    const res = await this.col(stmt.table).deleteMany({ _id: { $in: docs.map((d) => d._id) } }, this.session ? { session: this.session } : {});
    return { changes: res.deletedCount };
  }

  async runSql(sql, params = [], named = {}) {
    const stmt = parseSql(sql);
    if (stmt.kind === 'select') return this.executeSelect(stmt, params.map(normalizeParam), named);
    if (stmt.kind === 'insert') return this.executeInsert(stmt, params.map(normalizeParam), named);
    if (stmt.kind === 'update') return this.executeUpdate(stmt, params.map(normalizeParam), named);
    if (stmt.kind === 'delete') return this.executeDelete(stmt, params.map(normalizeParam), named);
    throw new Error('Unknown SQL statement');
  }

  /** High-level collection access for migration, indexes, and integrity checks. */
  async countDocuments(table) { return this.col(table).countDocuments(); }
  async findOne(table, filter = {}) { return this.col(table).findOne(filter); }
  async replaceOne(table, _id, doc) { return this.col(table).replaceOne({ _id }, { ...doc, _id }, { upsert: true }); }
}

export { primaryKeyField } from './keys.js';
