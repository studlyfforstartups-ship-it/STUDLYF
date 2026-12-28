import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MongoClient } from 'mongodb';
import '../server/env.js';
import { ensureMongoIndexes, ALL_TABLES } from '../server/mongo/indexes.js';
import { COMPOSITE_KEY_TABLES, SINGLE_KEY_TABLES } from '../server/mongo/keys.js';

/**
 * Idempotent, non-destructive SQLite -> MongoDB migration.
 *
 *   npm run migrate:mongodb
 *   npm run migrate:mongodb -- --dry-run
 *   npm run migrate:mongodb -- --strict
 *
 * Preserves existing string IDs as MongoDB `_id`, never deletes collections,
 * never overwrites existing MongoDB documents, and only inserts missing rows.
 */
const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const strict = args.has('--strict');
const sourceArgIndex = process.argv.indexOf('--source');
const sourcePath = path.resolve(
  sourceArgIndex >= 0 ? process.argv[sourceArgIndex + 1] : process.env.SQLITE_SOURCE_PATH || 'server/data/studylf.db'
);

const uri = (process.env.MONGODB_URI || '').trim();
const dbName = (process.env.MONGODB_DB_NAME || '').trim();
if (!uri || uri.includes('<') || !dbName) {
  console.error('MIGRATION_ERROR: MONGODB_URI and MONGODB_DB_NAME must be configured.');
  process.exit(1);
}
if (!fs.existsSync(sourcePath)) {
  console.error(`MIGRATION_ERROR: SQLite source database not found: ${sourcePath}`);
  process.exit(1);
}

const sqlite = new DatabaseSync(sourcePath, { readOnly: true });
const client = new MongoClient(uri, {
  maxPoolSize: Number(process.env.MONGODB_POOL_MAX) || 10,
  serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS) || 10000,
});

try {
  await client.connect();
  await client.db(dbName).command({ ping: 1 });
  const mongo = client.db(dbName);

  const sqliteTables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);

  const unknownTables = sqliteTables.filter((t) => !ALL_TABLES.includes(t));
  if (unknownTables.length) {
    console.log('WARNING: SQLite tables not in known collection list:', unknownTables.join(', '));
  }

  console.log(`\nMongoDB: ${dbName} | SQLite source: ${sourcePath}`);
  console.log(`Mode: ${dryRun ? 'DRY RUN (no writes)' : 'MIGRATE (insert missing only)'}${strict ? ' | STRICT' : ''}\n`);
  console.log('Collection'.padEnd(34), 'Discovered', 'Mongo', 'Would insert', 'Inserted', 'Skipped');
  console.log('-'.repeat(92));

  let totals = { discovered: 0, existing: 0, wouldInsert: 0, inserted: 0, skipped: 0 };

  for (const table of sqliteTables) {
    const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
    const col = mongo.collection(table);
    const existingIds = new Set(
      (await col.find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id))
    );
    const composite = COMPOSITE_KEY_TABLES[table];
    const keyField = composite ? null : (SINGLE_KEY_TABLES.has(table) ? 'user_id' : 'id');

    let wouldInsert = 0, inserted = 0, skipped = 0;
    for (const row of rows) {
      const _id = composite
        ? composite.map((k) => String(row[k] ?? '')).join('::')
        : String(row[keyField] ?? '');
      if (!_id || _id === 'undefined' || (composite && _id.includes('undefined'))) {
        skipped++;
        continue;
      }
      if (existingIds.has(_id)) { skipped++; continue; }
      wouldInsert++;
      if (!dryRun) {
        try {
          await col.insertOne({ ...row, _id });
          existingIds.add(_id);
          inserted++;
        } catch (err) {
          if (err?.code === 11000) skipped++;
          else throw err;
        }
      }
    }
    totals.discovered += rows.length;
    totals.existing += existingIds.size;
    totals.wouldInsert += wouldInsert;
    totals.inserted += inserted;
    totals.skipped += skipped;
    console.log(
      table.padEnd(34),
      String(rows.length).padEnd(10),
      String(existingIds.size).padEnd(6),
      String(wouldInsert).padEnd(12),
      String(inserted).padEnd(8),
      String(skipped)
    );
  }

  // Relationship integrity check against source rows / migrated IDs
  const RELATIONS = [
    ['founder_profiles', 'user_id', 'users', 'id'],
    ['investor_profiles', 'user_id', 'users', 'id'],
    ['institution_profiles', 'user_id', 'users', 'id'],
    ['startup_profiles', 'owner_user_id', 'users', 'id'],
    ['grant_applications', 'grant_id', 'grants', 'id'],
    ['grant_applications', 'founder_user_id', 'users', 'id'],
    ['messages', 'conversation_id', 'conversations', 'id'],
    ['messages', 'sender_user_id', 'users', 'id'],
    ['offer_status_history', 'offer_id', 'investment_offers', 'id'],
    ['opportunity_application_history', 'application_id', 'grant_applications', 'id'],
    ['notifications', 'user_id', 'users', 'id'],
    ['saved_grants', 'grant_id', 'grants', 'id'],
    ['saved_grants', 'user_id', 'users', 'id'],
    ['shortlist_items', 'shortlist_id', 'shortlists', 'id'],
    ['shortlist_items', 'startup_id', 'startup_profiles', 'id'],
  ];
  const problems = [];
  for (const [child, childKey, parent, parentKey] of RELATIONS) {
    if (!sqliteTables.includes(child) || !sqliteTables.includes(parent)) continue;
    const parentRows = sqlite.prepare(`SELECT "${parentKey}" AS k FROM "${parent}"`).all().map((r) => String(r.k));
    const parentSet = new Set(parentRows);
    const missing = sqlite
      .prepare(`SELECT "${childKey}" AS k FROM "${child}" WHERE "${childKey}" IS NOT NULL`)
      .all()
      .filter((r) => !parentSet.has(String(r.k)));
    if (missing.length) problems.push(`${child}.${childKey} -> ${parent}.${parentKey}: ${missing.length} unresolved`);
  }

  if (!dryRun) await ensureMongoIndexes(mongo);

  console.log('-'.repeat(92));
  console.log(
    `TOTAL discovered=${totals.discovered} mongoExisting=${totals.existing} ` +
    `wouldInsert=${totals.wouldInsert} inserted=${totals.inserted} skipped=${totals.skipped}`
  );
  console.log(`Relationship problems: ${problems.length}`);
  for (const p of problems.slice(0, 20)) console.log('  -', p);
  if (!dryRun) console.log('MongoDB indexes ensured.');
  if (strict && problems.length > 0) {
    console.error('STRICT MODE: relationship problems detected.');
    process.exitCode = 1;
  }
} finally {
  sqlite.close();
  await client.close();
}
