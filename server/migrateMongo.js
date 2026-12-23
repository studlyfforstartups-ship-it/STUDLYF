#!/usr/bin/env node
import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { getMongoConnection, ensureMongoIndexes, KNOWN_TABLES, toMongoDocument } from './services/mongoSchema.js';

/**
 * STUDLYF SQLite → MongoDB Atlas migration.
 *
 * Usage:
 *   npm run migrate:mongodb                # idempotent import; never overwrites existing docs
 *   npm run migrate:mongodb -- --update    # also update existing docs whose content differs
 *   npm run migrate:mongodb -- --strict     # exit non-zero when conflicts are detected
 *
 * Requires MONGODB_URI and MONGODB_DB_NAME on the backend host.
 * Never prints credentials or connection strings.
 */

const DB_PATH = path.resolve(process.cwd(), 'server/data/studylf.db');
const args = new Set(process.argv.slice(2));
const allowUpdate = args.has('--update');
const strict = args.has('--strict');

function normalizeValue(value) {
  if (value && typeof value === 'object') return JSON.stringify(value);
  return value === undefined ? null : value;
}

function contentDiffers(existing, incoming) {
  const keys = new Set([...Object.keys(existing || {}), ...Object.keys(incoming || {})]);
  for (const key of keys) {
    if (key === '_id') continue;
    if (normalizeValue(existing?.[key]) !== normalizeValue(incoming?.[key])) return true;
  }
  return false;
}

export async function migrate({ dbPath = DB_PATH, update = allowUpdate } = {}) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite source database not found at ${dbPath}.`);
  }
  const mongoDb = await getMongoConnection();
  const ping = await mongoDb.command({ ping: 1 });
  if (!ping?.ok) throw new Error('MongoDB connectivity check failed.');

  // Open SQLite read-only so migration never mutates the legacy database.
  const sqlite = new DatabaseSync(`file:${dbPath.replace(/\\/g, '/')}?mode=ro`);
  let sqliteTables;
  try {
    sqliteTables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);
    const report = [];
    let totalInserted = 0;
    let totalSkipped = 0;
    let totalUpdated = 0;
    let totalConflicts = 0;

    for (const table of sqliteTables) {
      if (!KNOWN_TABLES.has(table)) {
        report.push({ table, status: 'unmapped', inserted: 0, skipped: 0, updated: 0, conflicts: 0 });
        continue;
      }
      const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
      const coll = mongoDb.collection(table);
      let inserted = 0;
      let skipped = 0;
      let updated = 0;
      let conflicts = 0;

      for (const row of rows) {
        const doc = toMongoDocument(table, row);
        const existing = await coll.findOne({ _id: doc._id });
        if (!existing) {
          await coll.insertOne(doc);
          inserted += 1;
        } else if (!contentDiffers(existing, doc)) {
          skipped += 1;
        } else if (update) {
          await coll.replaceOne({ _id: doc._id }, doc);
          updated += 1;
        } else {
          conflicts += 1;
        }
      }

      const mongoCount = await coll.countDocuments();
      if (mongoCount < rows.length) {
        throw new Error(`Count verification failed for ${table}: SQLite ${rows.length}, MongoDB ${mongoCount}`);
      }
      report.push({ table, status: 'ok', rows: rows.length, mongoCount, inserted, skipped, updated, conflicts });
      totalInserted += inserted;
      totalSkipped += skipped;
      totalUpdated += updated;
      totalConflicts += conflicts;
    }

    await ensureMongoIndexes();
    return {
      tables: report,
      totals: {
        inserted: totalInserted,
        skipped: totalSkipped,
        updated: totalUpdated,
        conflicts: totalConflicts,
      },
    };
  } finally {
    sqlite.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await migrate();
    console.log('STUDLYF MongoDB migration summary');
    console.log('Table'.padEnd(28), 'Rows'.padStart(6), 'Ins'.padStart(6), 'Skip'.padStart(6), 'Upd'.padStart(6), 'Conflict'.padStart(9));
    for (const row of result.tables) {
      console.log(
        row.table.padEnd(28),
        String(row.rows ?? 0).padStart(6),
        String(row.inserted).padStart(6),
        String(row.skipped).padStart(6),
        String(row.updated).padStart(6),
        String(row.conflicts).padStart(9)
      );
    }
    console.log('Totals:', JSON.stringify(result.totals));
    if (result.totals.conflicts > 0) {
      console.log('Conflicts were skipped (MongoDB data preserved). Re-run with --update to apply SQLite changes.');
    }
    if (strict && result.totals.conflicts > 0) process.exitCode = 1;
  } catch (err) {
    console.error('Migration failed:', err?.message || 'Unknown error');
    process.exitCode = 1;
  }
}
