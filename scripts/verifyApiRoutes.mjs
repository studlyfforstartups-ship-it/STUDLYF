import fs from 'node:fs';
import path from 'node:path';

process.env.NODE_ENV = 'test';
const { app } = await import('../server/index.js');

// Collect every registered Express route (method + path pattern)
const registered = [];
function walk(stack, prefix = '') {
  for (const layer of stack || []) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).map((m) => m.toUpperCase());
      const full = (prefix + layer.route.path).replace(/\/+/g, '/');
      for (const method of methods) registered.push({ method, path: full });
    } else if (layer.name === 'router' && layer.handle?.stack) {
      walk(layer.handle.stack, prefix + (layer.regexp?.source?.replace(/\\\//g, '/') || ''));
    }
  }
}
walk(app.router?.stack || app._router?.stack);

const apiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/api.js'), 'utf8');
const calls = [];
const re = /apiFetch\(\s*(['"`])([^'"`]+)\1(?:\s*,\s*\{([^}]*)\})?/g;
let m;
while ((m = re.exec(apiSrc))) {
  const raw = m[2];
  const opts = m[3] || '';
  const methodMatch = /method:\s*['"]([A-Z]+)['"]/.exec(opts);
  const method = methodMatch ? methodMatch[1] : 'GET';
  // Normalize path params; strip any trailing query template only
  const url = raw.replace(/\?\$\{[\s\S]*$/, '').replace(/\$\{[^}]+\}/g, ':param');
  if (!url.startsWith('/api/')) continue;
  calls.push({ method, path: url.split('?')[0], raw });
}

function matches(call, route) {
  if (call.method !== route.method) return false;
  const cleanCallPath = call.path.replace(/\$\{qs[\s\S]*$/, '');
  const c = cleanCallPath.split('/').filter(Boolean);
  const r = route.path.split('/').filter(Boolean);
  if (c.length !== r.length) return false;
  return c.every((seg, i) => seg === r[i] || seg.startsWith(':') || r[i].startsWith(':') || r[i].startsWith('*'));
}

const missing = [];
const found = [];
for (const call of calls) {
  const hit = registered.find((r) => matches(call, r));
  if (hit) found.push({ ...call, matched: `${hit.method} ${hit.path}` });
  else missing.push(call);
}

console.log(`Registered Express API routes: ${registered.length}`);
console.log(`Frontend api.js endpoint calls: ${calls.length}`);
console.log(`Matched: ${found.length} | Missing: ${missing.length}`);
for (const c of found) console.log(`  OK   ${c.method.padEnd(6)} ${c.path}`);
for (const c of missing) console.log(`  MISS ${c.method.padEnd(6)} ${c.path}`);
if (missing.length) process.exitCode = 1;
