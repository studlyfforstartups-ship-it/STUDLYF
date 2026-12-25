import fs from 'node:fs';
import path from 'node:path';

/**
 * Derives SQLite DEFAULT values from server/db.js CREATE TABLE definitions so
 * MongoDB inserts match SQLite behavior when a column is omitted.
 */
let cached = null;

export function getTableDefaults() {
  if (cached) return cached;
  const source = fs.readFileSync(path.resolve(process.cwd(), 'server/db.js'), 'utf8');
  const defaults = {};
  const re = /CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\(([\s\S]*?)\n\s*\);/g;
  let m;
  while ((m = re.exec(source))) {
    const table = m[1];
    const body = m[2];
    const map = {};
    for (const line of body.split(/\r?\n/)) {
      const trimmed = line.trim().replace(/,$/, '');
      if (!trimmed || /^(PRIMARY|UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/i.test(trimmed)) continue;
      const dm = /^([A-Za-z_]\w*)\s+[^,]*?\bDEFAULT\s+('(?:''|[^'])*'|-?\d+(?:\.\d+)?|CURRENT_TIMESTAMP|NULL)/i.exec(trimmed);
      if (!dm) continue;
      const col = dm[1];
      let raw = dm[2];
      if (raw.startsWith("'")) raw = raw.slice(1, -1).replace(/''/g, "'");
      else if (/^-?\d+(\.\d+)?$/.test(raw)) raw = Number(raw);
      else if (raw.toUpperCase() === 'CURRENT_TIMESTAMP') continue;
      else if (raw.toUpperCase() === 'NULL') continue;
      map[col] = raw;
    }
    defaults[table] = map;
  }
  cached = defaults;
  return cached;
}
