import test from 'node:test';
import assert from 'node:assert/strict';
import { db as sqliteDb, initSchema as initSqliteSchema } from './services/sqliteAdapter.js';
import { executeSql } from './services/mongoSqlEngine.js';
import { MemoryMongoDb } from './services/mongoMemoryStub.js';
import { setMongoConnectionOverride } from './services/mongoSchema.js';
import { toMongoDocument } from './services/mongoSchema.js';

const SUFFIX = `eng${Date.now().toString(36)}`;

const TABLES = [
  'users', 'startup_profiles', 'grants', 'cms_content', 'founder_stories',
  'mentors', 'experts', 'investor_profiles', 'audit_logs', 'uploaded_documents',
  'startup_applications', 'saved_grants',
];

let stub;

test.before(async () => {
  await initSqliteSchema();
  // Seed identical rows into both SQLite (legacy reference) and the Mongo stub.
  const initial = {};
  const now = new Date().toISOString();
  const u1 = `usr-${SUFFIX}-a`;
  const u2 = `usr-${SUFFIX}-b`;
  const g1 = `grant-${SUFFIX}-1`;
  const g2 = `grant-${SUFFIX}-2`;
  const s1 = `stp-${SUFFIX}-1`;
  const st1 = `story-${SUFFIX}-1`;

  await sqliteDb.prepare(`INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, username, created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(u1, 'Alpha Admin', `${SUFFIX}-a@studylf.in`, '', 'hash', 'admin', 1, `${SUFFIX}_a`, now);
  await sqliteDb.prepare(`INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, username, created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(u2, 'Beta Founder', `${SUFFIX}-b@studylf.in`, '', 'hash', 'founder', 1, `${SUFFIX}_b`, now);

  await sqliteDb.prepare(`INSERT INTO grants (id, title, provider, grant_type, support_summary, eligibility, deadline, description, status, is_published, is_featured, display_order, tags_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(g1, `Zeta Grant ${SUFFIX}`, 'Org Z', 'Grants', 'Support Z', 'Indian startups', '2027-01-01', 'Desc Z', 'Open', 1, 1, 2, '["Grant","Non-Dilutive"]', now, now);
  await sqliteDb.prepare(`INSERT INTO grants (id, title, provider, grant_type, support_summary, eligibility, deadline, description, status, is_published, is_featured, display_order, tags_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(g2, `Alpha Grant ${SUFFIX}`, 'Org A', 'Government Schemes', 'Support A', 'Early stage', '2027-02-01', 'Desc A', 'Closed', 0, 0, 0, '[]', now, now);

  await sqliteDb.prepare(`INSERT INTO cms_content (id, content_type, title, organization, description, is_published, is_featured, display_order, tags_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(`cms-${SUFFIX}-1`, 'accelerator', `Launchpad ${SUFFIX}`, 'IIM', 'Program', 1, 0, 1, '[" Mentorship "]', now, now);

  await sqliteDb.prepare(`INSERT INTO founder_stories (id, founder_name, startup_name, title, description, category, media_type, external_url, is_published, is_featured, display_order, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(st1, 'Founder X', 'Startup X', `Story ${SUFFIX}`, 'Description', 'Founder Story', 'instagram', 'https://www.instagram.com/reel/ABC123xyz9/', 1, 0, 0, now, now);

  await sqliteDb.prepare(`INSERT INTO startup_profiles (id, owner_user_id, name, description, industry, state_id, state_name, headquarters, is_verified, popularity_score, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(s1, u2, `Startup X ${SUFFIX}`, 'Desc', 'AI', 'KA', 'Karnataka', 'Bengaluru', 1, 90, now, now);

  await sqliteDb.prepare(`INSERT INTO investor_profiles (user_id, organization, investor_type, preferred_industries_json, investment_stages_json, is_verified) VALUES (?,?,?,?,?,?)`)
    .run(u2, 'Indus Ventures', 'Venture Capital', '["AI","FinTech"]', '["Seed"]', 1);

  await sqliteDb.prepare(`INSERT INTO mentors (id, user_id, name, email, expertise, industry, organization, description, is_verified) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(`mtr-${SUFFIX}`, null, 'Mentor M', 'm@studylf.in', 'GTM', 'SaaS', 'Org M', 'Desc M', 1);

  await sqliteDb.prepare(`INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, metadata_json, created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .run(`aud-${SUFFIX}`, u1, 'admin', 'CMS_CREATED', 'cms_grant', g1, '{}', now);

  await sqliteDb.prepare(`INSERT INTO uploaded_documents (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .run(`doc-${SUFFIX}`, u1, 'poster.png', 'poster.png', 'image/png', 123, 'cms_image', now);

  await sqliteDb.prepare(`INSERT INTO startup_applications (id, startup_id, founder_user_id, investor_user_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`)
    .run(`app-${SUFFIX}`, s1, u2, u1, 'Received', now, now);

  await sqliteDb.prepare(`INSERT INTO saved_grants (user_id, grant_id, saved_at) VALUES (?,?,?)`)
    .run(u2, g1, now);

  for (const table of TABLES) {
    const rows = await sqliteDb.prepare(`SELECT * FROM ${table}`).all();
    initial[table] = rows.map((r) => toMongoDocument(table, r));
  }
  stub = new MemoryMongoDb(initial);
  setMongoConnectionOverride(stub);
});

test.after(async () => {
  setMongoConnectionOverride(null);
  await sqliteDb.prepare('DELETE FROM saved_grants WHERE user_id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM startup_applications WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM uploaded_documents WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM audit_logs WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM mentors WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM investor_profiles WHERE user_id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM startup_profiles WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM founder_stories WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM cms_content WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM grants WHERE id LIKE ?').run(`%${SUFFIX}%`);
  await sqliteDb.prepare('DELETE FROM users WHERE id LIKE ?').run(`%${SUFFIX}%`);
});

const CASES = [
  // Simple lookups & projections
  ['SELECT id, full_name, email, role FROM users WHERE email = ?', [`${SUFFIX}-a@studylf.in`]],
  ['SELECT * FROM users WHERE id = ?', [`usr-${SUFFIX}-a`]],
  ['SELECT COUNT(*) AS cnt FROM grants WHERE is_published = 1 AND COALESCE(status, \'Open\') != \'Closed\'', []],
  ['SELECT * FROM grants WHERE is_published = 1 ORDER BY is_featured DESC, display_order ASC, created_at ASC', []],
  ['SELECT * FROM founder_stories WHERE is_published = 1 ORDER BY is_featured DESC, display_order ASC, created_at ASC', []],
  ['SELECT * FROM cms_content WHERE content_type = ? AND is_published = 1', ['accelerator']],
  ['SELECT * FROM startup_profiles WHERE is_verified = 1 OR owner_user_id IS NULL OR id IN (SELECT startup_id FROM startup_applications WHERE investor_user_id = ?) LIMIT 60', [`usr-${SUFFIX}-a`]],
  // Joins
  ['SELECT u.id, u.full_name, ip.organization, ip.investor_type FROM users u JOIN investor_profiles ip ON ip.user_id = u.id WHERE u.role = ?', ['investor']],
  ['SELECT a.id, a.status, sp.name AS startup_name, u.full_name AS investor_name, ip.organization AS investor_org FROM startup_applications a JOIN startup_profiles sp ON sp.id = a.startup_id JOIN users u ON u.id = a.investor_user_id LEFT JOIN investor_profiles ip ON ip.user_id = a.investor_user_id WHERE a.founder_user_id = ? ORDER BY a.updated_at DESC', [`usr-${SUFFIX}-b`]],
  ['SELECT a.id, a.action, u.full_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id WHERE a.target_type IN (\'cms_grant\', \'founder_story\') ORDER BY a.created_at DESC LIMIT 12', []],
  ['SELECT d.*, u.full_name AS uploader_name FROM uploaded_documents d LEFT JOIN users u ON u.id = d.owner_user_id WHERE d.category IN (\'cms_image\', \'founder_story_thumbnail\')', []],
  ['SELECT 1 FROM founder_stories WHERE video_doc_id = ? OR thumbnail_doc_id = ? LIMIT 1', ['nope', 'nope']],
  ['SELECT 1 FROM grants WHERE is_published = 1 AND logo_doc_id = ? UNION ALL SELECT 1 FROM cms_content WHERE is_published = 1 AND logo_doc_id = ? LIMIT 1', [`doc-${SUFFIX}`, `doc-${SUFFIX}`]],
  // Case-insensitive ordering & LIKE
  ['SELECT title FROM grants WHERE LOWER(title) LIKE ? ORDER BY title COLLATE NOCASE ASC', [`%${SUFFIX}%`]],
  ['SELECT COUNT(*) as n FROM audit_logs WHERE actor_role = ?', ['admin']],
];

function normalize(rows) {
  return rows.map((row) => {
    const out = {};
    for (const key of Object.keys(row).sort()) {
      const v = row[key];
      out[key] = v === undefined ? null : v;
    }
    return out;
  });
}

test('SQL compatibility engine matches SQLite results on representative STUDLYF queries', async () => {
  for (const [sql, params] of CASES) {
    const expected = normalize(await sqliteDb.prepare(sql).all(...params));
    const actual = normalize(await executeSql(sql, params, 'all').catch((err) => {
      err.message = `${err.message} :: ${sql}`;
      throw err;
    }));
    assert.deepEqual(actual, expected, `SQL mismatch: ${sql}`);
  }
});

test('SQL compatibility engine handles INSERT, UPDATE, UPSERT and DELETE with identical changes', async () => {
  const now = new Date().toISOString();
  const id = `grant-${SUFFIX}-new`;
  const insertSql = `INSERT INTO grants (id, title, provider, grant_type, support_summary, eligibility, deadline, description, status, is_published, is_featured, display_order, tags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`;
  const params = [id, 'New Grant', 'Provider', 'Grants', 'Summary', 'Eligibility', '2028-01-01', 'Desc', 'Open', 1, 0, 5, '["New"]'];

  const sqliteRes = await sqliteDb.prepare(insertSql).run(...params);
  const mongoRes = await executeSql(insertSql, params, 'run');
  assert.equal(mongoRes.changes, sqliteRes.changes);

  const updateSql = 'UPDATE grants SET is_published = ?, display_order = ? WHERE id = ?';
  assert.equal((await executeSql(updateSql, [0, 9, id], 'run')).changes, (await sqliteDb.prepare(updateSql).run(0, 9, id)).changes);

  const upsertSql = 'INSERT OR IGNORE INTO saved_grants (user_id, grant_id, saved_at) VALUES (?, ?, ?)';
  assert.equal((await executeSql(upsertSql, [`usr-${SUFFIX}-b`, id, now], 'run')).changes, 1);
  assert.equal((await executeSql(upsertSql, [`usr-${SUFFIX}-b`, id, now], 'run')).changes, 0);

  const delSql = 'DELETE FROM grants WHERE id = ?';
  assert.equal((await executeSql(delSql, [id], 'run')).changes, 1);
});

test('SQL compatibility engine supports ON CONFLICT DO UPDATE', async () => {
  const now = new Date().toISOString();
  const email = `${SUFFIX}-otp@studylf.in`;
  const sql = `INSERT INTO otp_pending (email, otp_hash, salt, expires_at, resend_available_at, attempts, created_at) VALUES (?, ?, ?, ?, ?, 0, ?) ON CONFLICT(email) DO UPDATE SET otp_hash = excluded.otp_hash, salt = excluded.salt, expires_at = excluded.expires_at, resend_available_at = excluded.resend_available_at, attempts = 0, created_at = excluded.created_at`;
  assert.equal((await executeSql(sql, [email, 'h1', 's1', now, now, now], 'run')).changes, 1);
  assert.equal((await executeSql(sql, [email, 'h2', 's2', now, now, now], 'run')).changes, 1);
  const rows = await executeSql('SELECT * FROM otp_pending WHERE email = ?', [email]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].otp_hash, 'h2');
  await executeSql('DELETE FROM otp_pending WHERE email = ?', [email], 'run');
});
