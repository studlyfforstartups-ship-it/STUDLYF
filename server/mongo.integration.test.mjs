/**
 * MongoDB integration tests — real end-to-end flows through the Express API.
 *
 * Exercises MongoDB behavior (in-process MongoDB-compatible driver mode):
 * no SQLite is used or referenced. These tests verify that the production
 * data layer actually persists and serves real records.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { test, before, after } from 'node:test';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = 'studylf-mongo-integration-test';
process.env.JWT_SECRET = 'test-only-secret-not-used-in-production-1234567890';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-mongo-integration-'));
process.env.STUDLY_UPLOAD_DIR = path.join(tmpDir, 'uploads');

const { findOne, find, insertOne, count } = await import('./store.js');
const { fileExists, getFileInfo } = await import('./services/gridfs.js');
const { signToken } = await import('./auth.js');
const { closeMongo } = await import('./mongo.js');
const { app } = await import('./index.js');

let server;
let base;

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeMongo();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function request(method, url, { token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: formData || (body === undefined ? undefined : JSON.stringify(body)),
  });
  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) data = await res.json();
  else if (contentType.startsWith('text/')) data = await res.text();
  return { status: res.status, data, headers: res.headers };
}

function makeAdminUser() {
  return insertOne('users', {
    id: 'test-admin-mongo',
    full_name: 'Mongo Admin',
    email: 'admin-mongo@test.local',
    phone: '',
    password_hash: bcrypt.hashSync('StrongTestPassword!23', 10),
    role: 'admin',
    email_verified: 1,
    auth_provider: 'email',
    provider_account_id: null,
    onboarding_completed: 1,
    token_version: 0,
    account_status: 'active',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

test('health reports MongoDB as the database provider', async () => {
  const res = await request('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.databaseProvider, 'mongodb');
});

test('founder signup persists to MongoDB and dashboard is database-derived', async () => {
  const email = `founder-${Date.now()}@test.local`;
  const res = await request('POST', '/api/auth/register', {
    body: {
      role: 'founder',
      fullName: 'Integration Founder',
      email,
      password: 'StrongPass!23',
      startupName: 'Mongo Startup',
      industry: 'SaaS',
      headquarters: 'Bengaluru',
      startupDescription: 'A real startup profile stored in MongoDB.',
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  const user = await findOne('users', { email });
  assert.ok(user);
  const startup = await findOne('startup_profiles', { owner_user_id: user.id });
  assert.equal(startup.name, 'Mongo Startup');

  const workspace = await request('GET', '/api/founder/workspace', { token: res.data.token });
  assert.equal(workspace.status, 200);
  assert.equal(workspace.data.startup.name, 'Mongo Startup');
  assert.ok(workspace.data.overview.profileCompletion > 0);

  const stats = await request('GET', '/api/public/stats');
  assert.ok(stats.data.stats.founders >= 1);
});

test('investor signup persists to MongoDB and appears in the public Funders section', async () => {
  const email = `investor-${Date.now()}@test.local`;
  const res = await request('POST', '/api/auth/register', {
    body: {
      role: 'investor',
      fullName: 'Integration Investor',
      email,
      password: 'StrongPass!23',
      organization: 'Mongo Capital',
      investorType: 'Angel Investor',
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  const stored = await findOne('users', { email });
  assert.equal(stored.role, 'investor');
  assert.ok(await findOne('investor_profiles', { user_id: stored.id }));

  const publicData = await request('GET', '/api/opportunities');
  assert.equal(publicData.status, 200);
  assert.ok(publicData.data.investors.some((i) => i.id === stored.id));
});

test('mentor signup persists to MongoDB and appears in the public Mentors section', async () => {
  const email = `mentor-${Date.now()}@test.local`;
  const res = await request('POST', '/api/auth/register', {
    body: {
      role: 'mentor',
      fullName: 'Integration Mentor',
      email,
      password: 'StrongPass!23',
      expertise: 'Product strategy',
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  const stored = await findOne('users', { email });
  assert.equal(stored.role, 'mentor');
  const mentor = await findOne('mentors', { user_id: stored.id });
  assert.ok(mentor);

  const publicData = await request('GET', '/api/opportunities');
  assert.ok(publicData.data.mentors.some((m) => m.id === mentor.id));
});

test('admin creates and publishes a grant: Admin Portal → MongoDB → public website', async () => {
  await makeAdminUser();
  const token = signToken({
    id: 'test-admin-mongo',
    role: 'admin',
    email: 'admin-mongo@test.local',
    full_name: 'Mongo Admin',
    token_version: 0,
  });

  const draft = await request('POST', '/api/admin/grants', {
    token,
    body: { title: 'Integration Test Grant', organization: 'Test Foundation', type: 'grant' },
  });
  assert.equal(draft.status, 201, JSON.stringify(draft.data));
  const grantId = draft.data.item.id;
  assert.ok(await findOne('opportunities', { id: grantId }));

  let publicList = await request('GET', '/api/public/opportunities?type=grant');
  assert.ok(!publicList.data.items.some((i) => i.id === grantId), 'draft must not be public');

  const published = await request('POST', `/api/admin/grants/${grantId}/publish`, { token });
  assert.equal(published.status, 200, JSON.stringify(published.data));
  assert.equal((await findOne('opportunities', { id: grantId })).status, 'PUBLISHED');

  publicList = await request('GET', '/api/public/opportunities?type=grant');
  assert.ok(publicList.data.items.some((i) => i.id === grantId), 'published grant must be public');
  const detail = await request('GET', `/api/public/opportunities/${grantId}`);
  assert.equal(detail.status, 200);

  const unpublished = await request('POST', `/api/admin/grants/${grantId}/unpublish`, { token });
  assert.equal(unpublished.status, 200);
  publicList = await request('GET', '/api/public/opportunities?type=grant');
  assert.ok(!publicList.data.items.some((i) => i.id === grantId), 'unpublished grant must be hidden');

  // Remove the test record so no fake production content remains.
  const removed = await request('DELETE', `/api/admin/grants/${grantId}`, { token });
  assert.equal(removed.status, 200);
  assert.equal(await findOne('opportunities', { id: grantId }), null);
});

test('file ownership is enforced and private documents are not readable by other users', async () => {
  const ownerEmail = `owner-${Date.now()}@test.local`;
  const otherEmail = `other-${Date.now()}@test.local`;
  const register = async (email, name) => request('POST', '/api/auth/register', {
    body: { role: 'founder', fullName: name, email, password: 'StrongPass!23' },
  });
  // Founders need a startup profile before registration completes.
  const payload = (email, name) => ({
    role: 'founder', fullName: name, email, password: 'StrongPass!23',
    startupName: `${name} Startup`, industry: 'SaaS', headquarters: 'Pune',
    startupDescription: 'Profile for document ownership test.',
  });
  const ownerRes = await request('POST', '/api/auth/register', { body: payload(ownerEmail, 'Owner') });
  const otherRes = await request('POST', '/api/auth/register', { body: payload(otherEmail, 'Other') });
  assert.equal(ownerRes.status, 201, JSON.stringify(ownerRes.data));
  assert.equal(otherRes.status, 201, JSON.stringify(otherRes.data));

  const form = new FormData();
  form.append('file', new Blob(['%PDF-1.4\n%test document'], { type: 'application/pdf' }), 'deck.pdf');
  form.append('category', 'pitch_deck');
  const upload = await request('POST', '/api/documents/upload', { token: ownerRes.data.token, formData: form });
  assert.equal(upload.status, 201, JSON.stringify(upload.data));
  const docId = upload.data.id;
  assert.equal((await findOne('uploaded_documents', { id: docId })).owner_user_id,
    (await findOne('users', { email: ownerEmail })).id);

  const ownerRead = await request('GET', `/api/documents/${docId}`, { token: ownerRes.data.token });
  assert.equal(ownerRead.status, 200);
  const otherRead = await request('GET', `/api/documents/${docId}`, { token: otherRes.data.token });
  assert.equal(otherRead.status, 403);

  // A user cannot attach another user's document to their own startup.
  const stolen = await request('PUT', '/api/founder/startup', {
    token: otherRes.data.token,
    body: {
      name: 'Other Startup', description: 'Attempting document theft.', industry: 'SaaS',
      headquarters: 'Pune', pitchDeckDocId: docId,
    },
  });
  assert.equal(stolen.status, 400, 'cross-user document attachment must be rejected');
});

test('upload category allowlist rejects arbitrary/private-escalating categories', async () => {
  const email = `category-${Date.now()}@test.local`;
  const reg = await request('POST', '/api/auth/register', { body: payloadForLogout(email) });
  assert.equal(reg.status, 201);
  const form = new FormData();
  form.append('file', new Blob(['%PDF-1.4\n%test'], { type: 'application/pdf' }), 'x.pdf');
  form.append('category', 'secret_public_bypass');
  const res = await request('POST', '/api/documents/upload', { token: reg.data.token, formData: form });
  assert.equal(res.status, 400);
  assert.equal(res.data.code, 'INVALID_CATEGORY');
});

test('GridFS replacement and deletion keep file bytes and MongoDB metadata in sync', async () => {
  const email = `replace-${Date.now()}@test.local`;
  const reg = await request('POST', '/api/auth/register', { body: payloadForLogout(email) });
  assert.equal(reg.status, 201);

  const form = new FormData();
  form.append('file', new Blob(['%PDF-1.4\n%first'], { type: 'application/pdf' }), 'first.pdf');
  form.append('category', 'pitch_deck');
  const upload = await request('POST', '/api/documents/upload', { token: reg.data.token, formData: form });
  assert.equal(upload.status, 201);
  const docId = upload.data.id;
  const first = await findOne('uploaded_documents', { id: docId });
  assert.ok(first.gridfs_file_id);
  assert.equal(await fileExists(first.gridfs_file_id), true);
  assert.match((await getFileInfo(first.gridfs_file_id)).filename, /^uploads\//);

  const replacement = new FormData();
  replacement.append('file', new Blob(['%PDF-1.4\n%second'], { type: 'application/pdf' }), 'second.pdf');
  const replaced = await request('PUT', `/api/documents/${docId}/replace`, {
    token: reg.data.token, formData: replacement,
  });
  assert.equal(replaced.status, 200, JSON.stringify(replaced.data));
  const second = await findOne('uploaded_documents', { id: docId });
  assert.equal(second.original_name, 'second.pdf');
  assert.notEqual(second.gridfs_file_id, first.gridfs_file_id);
  assert.equal(await findOne('uploaded_documents', { id: docId, gridfs_file_id: first.gridfs_file_id }), null);
  assert.equal(await fileExists(first.gridfs_file_id), false);
  assert.equal(await fileExists(second.gridfs_file_id), true);

  const del = await request('DELETE', `/api/documents/${docId}`, { token: reg.data.token });
  assert.equal(del.status, 200);
  assert.equal(await findOne('uploaded_documents', { id: docId }), null);
  assert.equal(await fileExists(second.gridfs_file_id), false);
});

test('logout revokes the session server-side', async () => {
  const email = `logout-${Date.now()}@test.local`;
  const res = await request('POST', '/api/auth/register', { body: payloadForLogout(email) });
  assert.equal(res.status, 201);
  const token = res.data.token;
  assert.equal((await request('GET', '/api/auth/me', { token })).status, 200);
  const logout = await request('POST', '/api/auth/logout', { token });
  assert.equal(logout.status, 200);
  assert.equal(logout.data.ok, true);
  assert.equal((await request('GET', '/api/auth/me', { token })).status, 401);
});

function payloadForLogout(email) {
  return {
    role: 'founder', fullName: 'Logout User', email, password: 'StrongPass!23',
    startupName: 'Logout Startup', industry: 'SaaS', headquarters: 'Chennai',
    startupDescription: 'Session revocation test profile.',
  };
}

test('no fake seeded production accounts or opportunities exist', async () => {
  // No investor/mentor/founder demo accounts are created by startup or seeds.
  assert.equal(await findOne('users', { email: 'investor@studylf.in' }), null);
  assert.equal(await findOne('users', { email: 'founder@studylf.in' }), null);
  assert.equal(await findOne('users', { email: 'mentor@studylf.in' }), null);
  // Test-created records are real API registrations; assert there are no seed grants.
  assert.equal(await findOne('opportunities', { id: 'grant-sisfs' }), null);
  const allUsers = await find('users');
  assert.ok(allUsers.every((u) => u.email && u.id));
});
