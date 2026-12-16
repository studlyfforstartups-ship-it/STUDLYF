/**
 * End-to-end security + publishing workflow tests for the admin portal APIs.
 * Run with: npm run test:admin
 *
 * Uses an isolated SQLite database under the OS temp directory. Production
 * data is never read or modified.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-admin-test-'));
process.env.NODE_ENV = 'test';
process.env.STUDLY_DB_PATH = path.join(tmpDir, 'admin-test.db');
process.env.JWT_SECRET = 'test-only-secret-not-used-in-production-1234567890';

const { db, initSchema } = await import('./db.js');
initSchema();

const { signToken } = await import('./auth.js');
const { app } = await import('./index.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

function makeUser(id, role, email) {
  db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified,
      auth_provider, onboarding_completed, token_version, account_status, created_at, updated_at)
    VALUES (?, ?, ?, '', 'x', ?, 1, 'email', 1, 0, 'active', ?, ?)
  `).run(id, id, email, role, new Date().toISOString(), new Date().toISOString());
  return { id, role, email, full_name: id, token_version: 0 };
}

const admin = makeUser('test-admin', 'admin', 'admin@test.local');
const superAdmin = makeUser('test-super', 'super_admin', 'super@test.local');
const contentManager = makeUser('test-content', 'content_manager', 'content@test.local');
const founder = makeUser('test-founder', 'founder', 'founder@test.local');
const investor = makeUser('test-investor', 'investor', 'investor@test.local');
const mentor = makeUser('test-mentor', 'mentor', 'mentor@test.local');

function tokenFor(user) {
  return signToken(user);
}

async function request(method, url, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  return { status: res.status, data };
}

const results = [];
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { results.push(`PASS ${name}`); })
    .catch((err) => { results.push(`FAIL ${name}: ${err.message}`); throw err; });
}

let createdId;
let grantId;

try {
  // ---- Route protection: unauthenticated + non-admin roles ----
  await check('unauthenticated admin request is denied (401)', async () => {
    const r = await request('GET', '/api/admin/overview');
    assert.equal(r.status, 401);
  });

  for (const [label, user] of [['founder', founder], ['investor', investor], ['mentor', mentor]]) {
    await check(`${label} cannot access admin overview (403)`, async () => {
      const r = await request('GET', '/api/admin/overview', { token: tokenFor(user) });
      assert.equal(r.status, 403);
    });
    await check(`${label} cannot create opportunities (403)`, async () => {
      const r = await request('POST', '/api/admin/opportunities', {
        token: tokenFor(user),
        body: { title: 'Escalation attempt' },
      });
      assert.equal(r.status, 403);
    });
  }

  await check('admin can access overview', async () => {
    const r = await request('GET', '/api/admin/overview', { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    assert.equal(r.data.counts.opportunitiesPublished, 0);
  });

  // ---- Permission-based authorization ----
  await check('content_manager can create but not delete opportunities', async () => {
    const c = await request('POST', '/api/admin/opportunities', {
      token: tokenFor(contentManager),
      body: { title: 'Content Manager Draft', type: 'grant' },
    });
    assert.equal(c.status, 201);
    const d = await request('DELETE', `/api/admin/opportunities/${c.data.item.id}`, {
      token: tokenFor(contentManager),
    });
    assert.equal(d.status, 403);
    // Cleanup as admin
    await request('DELETE', `/api/admin/opportunities/${c.data.item.id}`, { token: tokenFor(admin) });
  });

  await check('normal user cannot change roles via admin API', async () => {
    const r = await request('PATCH', `/api/admin/users/${founder.id}`, {
      token: tokenFor(founder),
      body: { role: 'admin' },
    });
    assert.equal(r.status, 403);
  });

  await check('admin cannot change own role', async () => {
    const r = await request('PATCH', `/api/admin/users/${admin.id}`, {
      token: tokenFor(admin),
      body: { role: 'founder' },
    });
    assert.equal(r.status, 400);
  });

  // ---- Publishing workflow: draft -> published -> edited -> unpublished -> archived ----
  await check('create draft opportunity', async () => {
    const r = await request('POST', '/api/admin/opportunities', {
      token: tokenFor(admin),
      body: {
        title: 'XYZ Startup Grant',
        type: 'grant',
        organization: 'Test Foundation',
        description: 'A real database-backed test opportunity.',
        status: 'DRAFT',
        tags: ['test', 'grant'],
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.item.status, 'DRAFT');
    createdId = r.data.item.id;
  });

  await check('draft is invisible in public opportunities', async () => {
    const r = await request('GET', '/api/public/opportunities');
    assert.equal(r.status, 200);
    assert.ok(!r.data.items.some((i) => i.id === createdId));
    const detail = await request('GET', `/api/public/opportunities/${createdId}`);
    assert.equal(detail.status, 404);
  });

  await check('publish makes it visible publicly', async () => {
    const r = await request('POST', `/api/admin/opportunities/${createdId}/publish`, { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    assert.equal(r.data.item.status, 'PUBLISHED');
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(pub.data.items.some((i) => i.id === createdId && i.title === 'XYZ Startup Grant'));
    const detail = await request('GET', `/api/public/opportunities/${createdId}`);
    assert.equal(detail.status, 200);
  });

  await check('edit is reflected on the public page', async () => {
    const r = await request('PATCH', `/api/admin/opportunities/${createdId}`, {
      token: tokenFor(admin),
      body: { title: 'XYZ Startup Grant (Revised)' },
    });
    assert.equal(r.status, 200);
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(pub.data.items.some((i) => i.id === createdId && i.title === 'XYZ Startup Grant (Revised)'));
  });

  await check('unpublish removes it from public results', async () => {
    const r = await request('POST', `/api/admin/opportunities/${createdId}/unpublish`, { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    assert.equal(r.data.item.status, 'DRAFT');
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(!pub.data.items.some((i) => i.id === createdId));
    const detail = await request('GET', `/api/public/opportunities/${createdId}`);
    assert.equal(detail.status, 404);
  });

  await check('archive hides it from active public results', async () => {
    const r = await request('POST', `/api/admin/opportunities/${createdId}/archive`, { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    assert.equal(r.data.item.status, 'ARCHIVED');
    const list = await request('GET', '/api/admin/opportunities?status=ARCHIVED', { token: tokenFor(admin) });
    assert.equal(list.status, 200);
    assert.ok(list.data.items.some((i) => i.id === createdId));
    const pub = await request('GET', '/api/public/opportunities');
    assert.ok(!pub.data.items.some((i) => i.id === createdId));
  });

  // ---- Grants admin is backed by the same table ----
  await check('grant management writes to the shared source of truth', async () => {
    const r = await request('POST', '/api/admin/grants', {
      token: tokenFor(admin),
      body: { title: 'Admin Created Grant', organization: 'Test Org', status: 'PUBLISHED' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.item.type, 'grant');
    grantId = r.data.item.id;
    const pub = await request('GET', '/api/public/opportunities?type=grant');
    assert.ok(pub.data.items.some((i) => i.id === grantId));
    const all = await request('GET', '/api/admin/opportunities?type=grant', { token: tokenFor(admin) });
    assert.ok(all.data.items.some((i) => i.id === grantId));
  });

  await check('delete removes the record entirely', async () => {
    const r = await request('DELETE', `/api/admin/opportunities/${createdId}`, { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    const pub = await request('GET', `/api/public/opportunities/${createdId}`);
    assert.equal(pub.status, 404);
  });

  // ---- User management safety ----
  await check('user list never exposes secrets', async () => {
    const r = await request('GET', '/api/admin/users', { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    const text = JSON.stringify(r.data);
    for (const secret of ['password_hash', 'reset_token', 'google_id', 'JWT_SECRET', 'password']) {
      assert.ok(!text.includes(secret), `leaked ${secret}`);
    }
  });

  await check('admin can suspend a user and session is rejected', async () => {
    const r = await request('PATCH', `/api/admin/users/${founder.id}`, {
      token: tokenFor(admin),
      body: { account_status: 'suspended' },
    });
    assert.equal(r.status, 200);
    const after = await request('GET', '/api/auth/me', { token: tokenFor(founder) });
    assert.equal(after.status, 403);
  });

  // ---- Audit log ----
  await check('privileged actions are audited', async () => {
    const r = await request('GET', '/api/admin/audit-log', { token: tokenFor(admin) });
    assert.equal(r.status, 200);
    const actions = r.data.items.map((i) => i.action);
    for (const action of ['OPPORTUNITY_CREATED', 'OPPORTUNITY_PUBLISHED', 'OPPORTUNITY_UNPUBLISHED', 'OPPORTUNITY_ARCHIVED', 'GRANT_CREATED', 'USER_UPDATED']) {
      assert.ok(actions.includes(action), `missing audit action ${action}`);
    }
  });

  await check('super admin can grant and revoke a permission', async () => {
    const grant = await request('POST', `/api/admin/permissions/${contentManager.id}/opportunities.delete`, {
      token: tokenFor(superAdmin),
    });
    assert.equal(grant.status, 201);
    const del = await request('DELETE', `/api/admin/opportunities/${grantId}`, {
      token: tokenFor(contentManager),
    });
    assert.equal(del.status, 200);
    const revoke = await request('DELETE', `/api/admin/permissions/${contentManager.id}/opportunities.delete`, {
      token: tokenFor(superAdmin),
    });
    assert.equal(revoke.status, 200);
  });

  await check('content managers cannot grant permissions', async () => {
    const r = await request('POST', `/api/admin/permissions/${founder.id}/opportunities.delete`, {
      token: tokenFor(contentManager),
    });
    assert.equal(r.status, 403);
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
  else console.log(`\nAll ${results.length} admin security/workflow tests passed.`);
}
