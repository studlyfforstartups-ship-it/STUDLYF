/**
 * Phase 2 data-integrity tests.
 *
 * Verifies that public statistics and dashboards are derived from the database,
 * that an empty database stays empty, and that publishing controls public data.
 * Exercises MongoDB (in-memory MongoDB-compatible driver mode); no SQLite.
 * Production/development data is never touched.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-data-test-'));
process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = 'studylf-data-test';
process.env.STUDLY_UPLOAD_DIR = path.join(tmpDir, 'uploads');
process.env.JWT_SECRET = 'test-only-secret-for-data-suite-1234567890';

const { insertOne, count: countDocs, now } = await import('./store.js');
const { signToken } = await import('./auth.js');
const { app } = await import('./index.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function request(method, url, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = (res.headers.get('content-type') || '').includes('application/json') ? await res.json() : null;
  return { status: res.status, data };
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (err) {
    results.push(`FAIL ${name}: ${err.message}`);
    throw err;
  }
}

async function count(table) {
  return countDocs(table);
}

try {
  await check('startup does not insert demo users, startups, grants or opportunities', async () => {
    assert.equal(await count('users'), 0);
    assert.equal(await count('startup_profiles'), 0);
    assert.equal(await count('grants'), 0);
    assert.equal(await count('opportunities'), 0);
    assert.equal(await count('mentors'), 0);
    assert.equal(await count('experts'), 0);
    assert.equal(await count('blog_posts'), 0);
    assert.equal(await count('content_items'), 0);
    assert.equal(await count('data_sources'), 0);
  });

  await check('public stats are zero on an empty database', async () => {
    const r = await request('GET', '/api/public/stats');
    assert.equal(r.status, 200);
    for (const key of ['startups', 'founders', 'investors', 'mentors', 'opportunities', 'grants', 'accelerators', 'programs']) {
      assert.equal(r.data.stats[key], 0, `${key} should be 0`);
    }
    assert.deepEqual(r.data.startupsBySector, []);
    assert.deepEqual(r.data.opportunitiesByType, []);
  });

  await check('public listings are empty when the database is empty', async () => {
    const opp = await request('GET', '/api/public/opportunities');
    assert.equal(opp.status, 200);
    assert.equal(opp.data.items.length, 0);
    const blog = await request('GET', '/api/public/blog');
    assert.equal(blog.data.items.length, 0);
    const startups = await request('GET', '/api/startups');
    assert.equal(startups.data.total, 0);
  });

  const admin = { id: 'data-admin', role: 'admin', email: 'data-admin@test.local', full_name: 'Data Admin', token_version: 0 };
  await insertOne('users', {
    id: admin.id,
    full_name: admin.full_name,
    email: admin.email,
    phone: '',
    password_hash: 'x',
    role: admin.role,
    email_verified: 1,
    auth_provider: 'email',
    onboarding_completed: 1,
    token_version: 0,
    account_status: 'active',
    created_at: now(),
    updated_at: now(),
  });
  const adminToken = signToken(admin);
  let opportunityId;

  await check('admin-created draft does not affect public stats or listings', async () => {
    const created = await request('POST', '/api/admin/opportunities', {
      token: adminToken,
      body: { title: 'Real Draft Opportunity', type: 'grant', status: 'DRAFT' },
    });
    assert.equal(created.status, 201);
    opportunityId = created.data.item.id;
    const stats = await request('GET', '/api/public/stats');
    assert.equal(stats.data.stats.opportunities, 0);
    assert.equal(stats.data.stats.grants, 0);
    const pub = await request('GET', '/api/public/opportunities');
    assert.equal(pub.data.items.some((i) => i.id === opportunityId), false);
  });

  await check('publishing an admin record updates public stats and listings', async () => {
    const published = await request('POST', `/api/admin/opportunities/${opportunityId}/publish`, { token: adminToken });
    assert.equal(published.status, 200);
    const stats = await request('GET', '/api/public/stats');
    assert.equal(stats.data.stats.opportunities, 1);
    assert.equal(stats.data.stats.grants, 1);
    assert.deepEqual(stats.data.opportunitiesByType, [{ label: 'grant', count: 1 }]);
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(pub.data.items.some((i) => i.id === opportunityId));
  });

  await check('unpublishing removes the record from public data and stats', async () => {
    await request('POST', `/api/admin/opportunities/${opportunityId}/unpublish`, { token: adminToken });
    const stats = await request('GET', '/api/public/stats');
    assert.equal(stats.data.stats.opportunities, 0);
    const pub = await request('GET', '/api/public/opportunities');
    assert.equal(pub.data.items.some((i) => i.id === opportunityId), false);
  });

  await check('archived records remain hidden from public stats', async () => {
    await request('POST', `/api/admin/opportunities/${opportunityId}/archive`, { token: adminToken });
    const stats = await request('GET', '/api/public/stats');
    assert.equal(stats.data.stats.opportunities, 0);
    const adminList = await request('GET', '/api/admin/opportunities?status=ARCHIVED', { token: adminToken });
    assert.ok(adminList.data.items.some((i) => i.id === opportunityId));
  });

  await check('admin dashboard counts are derived from real database rows', async () => {
    const ov = await request('GET', '/api/admin/overview', { token: adminToken });
    assert.equal(ov.status, 200);
    assert.equal(ov.data.counts.users, 1);
    assert.equal(ov.data.counts.opportunitiesArchived, 1);
    assert.equal(ov.data.counts.opportunitiesPublished, 0);
    assert.equal(ov.data.counts.startups, 0);
  });

  await check('public stats reflect real user and startup records', async () => {
    const ts = now();
    await insertOne('users', {
      id: 'data-investor',
      full_name: 'Investor',
      email: 'investor@data.test',
      phone: '',
      password_hash: 'x',
      role: 'investor',
      email_verified: 1,
      auth_provider: 'email',
      onboarding_completed: 1,
      token_version: 0,
      account_status: 'active',
      created_at: ts,
      updated_at: ts,
    });
    await insertOne('startup_profiles', {
      id: 'data-startup',
      name: 'Real Startup',
      description: 'A real record',
      industry: 'FinTech',
      state_id: 'ka',
      state_name: 'Karnataka',
      headquarters: 'Bengaluru',
      is_verified: 0,
      created_at: ts,
      updated_at: ts,
    });
    const r = await request('GET', '/api/public/stats');
    assert.equal(r.data.stats.investors, 1);
    assert.equal(r.data.stats.startups, 1);
    assert.deepEqual(r.data.startupsBySector, [{ label: 'FinTech', count: 1 }]);
  });

  await check('map markers start empty and only published records are public', async () => {
    const before = await request('GET', '/api/public/map-markers');
    assert.equal(before.status, 200);
    assert.deepEqual(before.data.items, []);

    const ts = now();
    const insert = (id, status, link) => insertOne('map_markers', {
      id,
      type: 'startup',
      name: `Marker ${id}`,
      city: 'Bengaluru',
      state: 'Karnataka',
      state_id: 'ka',
      latitude: 12.9716,
      longitude: 77.5946,
      description: 'A real published location',
      category: 'AI',
      link,
      status,
      created_at: ts,
      updated_at: ts,
      published_at: status === 'PUBLISHED' ? ts : null,
    });

    await insert('map-draft', 'DRAFT', 'https://example.com');
    await insert('map-archived', 'ARCHIVED', 'https://example.com');
    await insert('map-live', 'PUBLISHED', 'javascript:alert(1)');

    const after = await request('GET', '/api/public/map-markers');
    assert.equal(after.data.items.length, 1);
    const marker = after.data.items[0];
    assert.equal(marker.id, 'map-live');
    assert.equal(marker.name, 'Marker map-live');
    assert.equal(marker.stateId, 'ka');
    assert.equal(marker.latitude, 12.9716);
    assert.equal(marker.link, ''); // unsafe link sanitised server-side
  });
} catch (err) {
  console.error(err);
} finally {
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL'));
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (failed.length) process.exitCode = 1;
  else console.log(`\nAll ${results.length} Phase 2 data-integrity tests passed.`);
}
