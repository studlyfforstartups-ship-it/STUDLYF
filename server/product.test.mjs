/**
 * End-to-end tests for the public product <-> admin portal connection.
 * Run with: npm run test:product
 *
 * Uses an isolated SQLite database under the OS temp directory.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-product-test-'));
process.env.NODE_ENV = 'test';
process.env.STUDLY_DB_PATH = path.join(tmpDir, 'product-test.db');
process.env.JWT_SECRET = 'test-only-secret-not-used-in-production-0987654321';

const { db, initSchema } = await import('./db.js');
initSchema();
const { signToken } = await import('./auth.js');
const { app } = await import('./index.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

function makeUser(id, role, email) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified,
      auth_provider, onboarding_completed, token_version, account_status, created_at, updated_at)
    VALUES (?, ?, ?, '', 'x', ?, 1, 'email', 1, 0, 'active', ?, ?)
  `).run(id, id, email, role, now, now);
  return { id, role, email, full_name: id, token_version: 0 };
}

const admin = makeUser('prod-admin', 'admin', 'prod-admin@test.local');
const founder = makeUser('prod-founder', 'founder', 'prod-founder@test.local');

async function request(method, url, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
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

let opportunityId;
let blogId;

try {
  await check('product starts empty (no invented opportunities)', async () => {
    const r = await request('GET', '/api/public/opportunities');
    assert.equal(r.status, 200);
    assert.equal(r.data.items.length, 0);
    const blog = await request('GET', '/api/public/blog');
    assert.equal(blog.data.items.length, 0);
  });

  await check('admin publishes an opportunity that immediately appears publicly', async () => {
    const create = await request('POST', '/api/admin/opportunities', {
      token: signToken(admin),
      body: { title: 'Live Test Fellowship', type: 'fellowship', organization: 'Test Council', status: 'DRAFT' },
    });
    assert.equal(create.status, 201);
    opportunityId = create.data.item.id;
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(!pub.data.items.some((i) => i.id === opportunityId));
    await request('POST', `/api/admin/opportunities/${opportunityId}/publish`, { token: signToken(admin) });
    const after = await request('GET', '/api/public/opportunities');
    assert.ok(after.data.items.some((i) => i.id === opportunityId));
  });

  await check('founder can save and view a real published opportunity', async () => {
    const save = await request('POST', `/api/founder/opportunities/${opportunityId}/save`, { token: signToken(founder) });
    assert.equal(save.status, 200);
    const saved = await request('GET', '/api/founder/opportunities/saved', { token: signToken(founder) });
    assert.ok(saved.data.ids.includes(opportunityId));
    const workspace = await request('GET', '/api/founder/workspace', { token: signToken(founder) });
    assert.equal(workspace.status, 200);
    assert.ok(workspace.data.savedOpportunityIds.includes(opportunityId));
    assert.equal(workspace.data.overview.savedOpportunities, 1);
  });

  await check('unpublish removes the opportunity from the public feed', async () => {
    await request('POST', `/api/admin/opportunities/${opportunityId}/unpublish`, { token: signToken(admin) });
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(!pub.data.items.some((i) => i.id === opportunityId));
    const detail = await request('GET', `/api/public/opportunities/${opportunityId}`);
    assert.equal(detail.status, 404);
    const reSave = await request('POST', `/api/founder/opportunities/${opportunityId}/save`, { token: signToken(founder) });
    assert.equal(reSave.status, 404);
  });

  await check('admin-created grant appears in the public opportunities experience', async () => {
    const grant = await request('POST', '/api/admin/grants', {
      token: signToken(admin),
      body: { title: 'Public Test Grant', organization: 'Test Foundation', status: 'PUBLISHED' },
    });
    assert.equal(grant.status, 201);
    const pub = await request('GET', '/api/public/opportunities?type=grant');
    assert.ok(pub.data.items.some((i) => i.title === 'Public Test Grant'));
  });

  await check('blog publishing workflow feeds the public blog', async () => {
    const create = await request('POST', '/api/admin/blog-posts', {
      token: signToken(admin),
      body: { title: 'A Real Article', excerpt: 'Published from the admin portal.', status: 'DRAFT' },
    });
    assert.equal(create.status, 201);
    blogId = create.data.item.id;
    let pub = await request('GET', '/api/public/blog');
    assert.ok(!pub.data.items.some((i) => i.id === blogId));
    await request('POST', `/api/admin/blog-posts/${blogId}/publish`, { token: signToken(admin) });
    pub = await request('GET', '/api/public/blog');
    assert.ok(pub.data.items.some((i) => i.id === blogId));
    const detail = await request('GET', `/api/public/blog/${create.data.item.slug}`);
    assert.equal(detail.status, 200);
    await request('POST', `/api/admin/blog-posts/${blogId}/unpublish`, { token: signToken(admin) });
    pub = await request('GET', '/api/public/blog');
    assert.ok(!pub.data.items.some((i) => i.id === blogId));
  });

  await check('admin content publishing feeds the public site', async () => {
    const create = await request('POST', '/api/admin/content', {
      token: signToken(admin),
      body: { kind: 'announcement', title: 'Applications are open', status: 'PUBLISHED' },
    });
    assert.equal(create.status, 201);
    const pub = await request('GET', '/api/public/content?kind=announcement');
    assert.ok(pub.data.items.some((i) => i.title === 'Applications are open'));
    const draft = await request('POST', '/api/admin/content', {
      token: signToken(admin),
      body: { kind: 'banner', title: 'Hidden draft', status: 'DRAFT' },
    });
    const pub2 = await request('GET', '/api/public/content');
    assert.ok(!pub2.data.items.some((i) => i.id === draft.data.item.id));
  });

  await check('dashboard counts come from the database, not hardcoded values', async () => {
    const ov = await request('GET', '/api/admin/overview', { token: signToken(admin) });
    assert.equal(ov.data.counts.users, 2);
    assert.equal(ov.data.counts.founders, 1);
    assert.equal(ov.data.counts.opportunitiesDraft, 1);
    assert.equal(ov.data.counts.opportunitiesPublished, 1);
    assert.equal(ov.data.counts.blogDraft, 1);
    assert.equal(ov.data.counts.contentPublished, 1);
  });
} catch (err) {
  console.error(err);
} finally {
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL'));
  await new Promise((resolve) => server.close(resolve));
  try { db.close(); } catch { /* ignore */ }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (failed.length) process.exitCode = 1;
  else console.log(`\nAll ${results.length} end-to-end product tests passed.`);
}
