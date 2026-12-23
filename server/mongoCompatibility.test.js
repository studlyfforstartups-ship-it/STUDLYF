import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { db as sqliteDb, initSchema as initSqliteSchema } from './services/sqliteAdapter.js';
import { toMongoDocument } from './services/mongoSchema.js';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studlyf-mongo-compat-'));
const snapshotFile = path.join(tempDir, 'snapshot.json');

test.after(() => {
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* ignore */ }
});

test('MongoDB mode: complete API test suite passes against the MongoDB data layer', { timeout: 120000 }, async () => {
  const tables = [
    'users', 'startup_profiles', 'startup_applications', 'grants', 'saved_grants',
    'grant_applications', 'mentors', 'experts', 'mentorship_requests', 'shortlists',
    'shortlist_items', 'tags', 'ai_conversations', 'ai_analysis_reports',
    'investment_offers', 'offer_status_history', 'assignments', 'assignment_comments',
    'meetings', 'notifications', 'uploaded_documents', 'founder_stories',
    'data_sources', 'activity_history', 'audit_logs', 'email_logs',
    'institution_profiles', 'field_provenance', 'consent_records', 'cms_content',
  ];
  await initSqliteSchema();
  const snapshot = {};
  for (const table of tables) {
    const rows = await sqliteDb.prepare(`SELECT * FROM ${table}`).all();
    snapshot[table] = rows.map((row) => toMongoDocument(table, row));
  }
  fs.writeFileSync(snapshotFile, JSON.stringify(snapshot));

  const childEnv = { ...process.env, STUDLYF_DB_BACKEND: 'mongodb', STUDLYF_TEST_MONGO_FILE: snapshotFile };
  delete childEnv.NODE_TEST_CONTEXT;
  const preload = new URL('./testMongoPreload.mjs', import.meta.url).href;
  const result = await new Promise((resolve, reject) => {
    const proc = spawn(
      process.execPath,
      [
        `--import=${preload}`,
        '--test',
        '--test-concurrency=1',
        'server/phase1.test.js',
        'server/founderStories.test.js',
        'server/adminCms.test.js',
      ],
      {
        env: childEnv,
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    let output = '';
    proc.stdout.on('data', (d) => { output += d.toString(); });
    proc.stderr.on('data', (d) => { output += d.toString(); });
    proc.on('exit', (code) => resolve({ code, output }));
    proc.on('error', reject);
  });
  if (result.code !== 0) console.log(result.output.slice(-4000));
  assert.equal(result.code, 0, `MongoDB-mode test suite failed:\n${result.output.slice(-4000)}`);
  assert.match(result.output, /# pass 30/, `Expected 30 passing tests in MongoDB mode:\n${result.output.slice(-4000)}`);
});
