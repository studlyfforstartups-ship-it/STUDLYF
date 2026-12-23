import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db as sqliteDb, initSchema as initSqliteSchema } from './services/sqliteAdapter.js';
import { toMongoDocument } from './services/mongoSchema.js';

const SUFFIX = crypto.randomUUID().slice(0, 8);
const ADMIN_ID = `usr-persist-admin-${SUFFIX}`;
const ADMIN_EMAIL = `persist-admin-${SUFFIX}@studylf.in`;
const ADMIN_PASS = 'PersistAdmin!2026';
const FOUNDER_ID = `usr-persist-founder-${SUFFIX}`;
const FOUNDER_EMAIL = `persist-founder-${SUFFIX}@studylf.in`;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studlyf-mongo-'));
const snapshotFile = path.join(tempDir, 'mongo-snapshot.json');
const childScript = path.resolve('server/testMongoServer.js');
let child = null;
let baseUrl = '';
let adminToken = '';

async function startBackend() {
  const proc = spawn(process.execPath, [childScript], {
    env: {
      ...process.env,
      STUDLYF_DB_BACKEND: 'mongodb',
      STUDLYF_TEST_MONGO_FILE: snapshotFile,
      PORT: '0',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d.toString(); });
  const port = await new Promise((resolve, reject) => {
    let stdout = '';
    const timer = setTimeout(() => reject(new Error(`Backend startup timeout: ${stderr}`)), 20000);
    proc.stdout.on('data', (d) => {
      stdout += d.toString();
      const match = /READY:(\d+)/.exec(stdout);
      if (match) { clearTimeout(timer); resolve(Number(match[1])); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Backend exited ${code}: ${stderr}`)); });
  });
  child = proc;
  baseUrl = `http://127.0.0.1:${port}`;
}

async function stopBackend() {
  if (!child) return;
  const proc = child;
  child = null;
  await new Promise((resolve) => {
    proc.once('exit', resolve);
    proc.kill('SIGTERM');
    setTimeout(() => { try { proc.kill('SIGKILL'); } catch { /* ignore */ } resolve(); }, 3000);
  });
}

async function apiCall(route, { method = 'GET', body, token, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body instanceof FormData || typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  return { response, data };
}

test.before(async () => {
  await initSqliteSchema();
  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(ADMIN_PASS, 4);
  const snapshot = {};
  for (const table of [
    'users', 'startup_profiles', 'grants', 'cms_content', 'founder_stories',
    'audit_logs', 'uploaded_documents', 'data_sources', 'mentors', 'experts',
    'investor_profiles', 'activity_history', 'email_logs', 'saved_grants',
  ]) {
    const rows = await sqliteDb.prepare(`SELECT * FROM ${table}`).all();
    snapshot[table] = rows.map((row) => toMongoDocument(table, row));
  }
  snapshot.users = snapshot.users.filter((u) => ![ADMIN_ID, FOUNDER_ID].includes(u._id));
  snapshot.users.push(toMongoDocument('users', {
    id: ADMIN_ID, full_name: 'Persist Admin', email: ADMIN_EMAIL, phone: '',
    password_hash: hash, role: 'admin', email_verified: 1, created_at: now,
  }));
  snapshot.users.push(toMongoDocument('users', {
    id: FOUNDER_ID, full_name: 'Persist Founder', email: FOUNDER_EMAIL, phone: '',
    password_hash: hash, role: 'founder', email_verified: 1, created_at: now,
  }));
  fs.writeFileSync(snapshotFile, JSON.stringify(snapshot));
  await startBackend();
});

test.after(async () => {
  await stopBackend();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* ignore */ }
  await sqliteDb.prepare('DELETE FROM users WHERE id IN (?, ?)').run(ADMIN_ID, FOUNDER_ID);
});

test('MongoDB mode: authentication, CMS writes and media survive a full backend restart', async () => {
  // 1. Admin login + session revalidation
  const login = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASS },
  });
  assert.equal(login.response.status, 200, JSON.stringify(login.data));
  assert.equal(login.data.user.role, 'admin');
  adminToken = login.data.token;
  assert.equal((await apiCall('/api/auth/me', { token: adminToken })).data.user.role, 'admin');

  // 2. Create & publish a grant (Funding Opportunity)
  const grantRes = await apiCall('/api/admin/cms/opportunity', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Persistent Grant ${SUFFIX}`,
      organization: 'Durable Org',
      description: 'Survives backend restarts.',
      isPublished: true,
    },
  });
  assert.equal(grantRes.response.status, 201);
  const grantId = grantRes.data.item.id;

  // 3. Create & publish an accelerator
  const accRes = await apiCall('/api/admin/cms/accelerator', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Persistent Accelerator ${SUFFIX}`,
      organization: 'Durable Lab',
      opportunityType: 'Accelerator',
      isPublished: true,
    },
  });
  assert.equal(accRes.response.status, 201);
  const accId = accRes.data.item.id;

  // 4. Register a new founder account and set role (user + role persistence)
  const newUserEmail = `persist-new-${SUFFIX}@studylf.in`;
  const registerRes = await apiCall('/api/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Persist New Founder',
      email: newUserEmail,
      password: ADMIN_PASS,
      role: 'founder',
      startupName: `Persist Startup ${SUFFIX}`,
      industry: 'AI',
      headquarters: 'Bengaluru',
      startupDescription: 'Durable founder startup for persistence verification.',
    },
  });
  assert.equal(registerRes.response.status, 201, JSON.stringify(registerRes.data));
  const newUserToken = registerRes.data.token;
  const roleRes = await apiCall('/api/auth/role', {
    method: 'PATCH',
    token: newUserToken,
    body: { role: 'founder' },
  });
  assert.equal(roleRes.response.status, 200);

  // 5. Create & publish an Instagram Founder Story
  const storyUrl = 'https://www.instagram.com/reel/PERSIST12345/?igsh=abc';
  const storyRes = await apiCall('/api/admin/founder-stories', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Persistent Story ${SUFFIX}`,
      mediaType: 'instagram',
      externalUrl: storyUrl,
      isPublished: true,
    },
  });
  assert.equal(storyRes.response.status, 201);
  const storyId = storyRes.data.story.id;

  // 6. Upload media (metadata persists in MongoDB; bytes in GridFS/local dev store)
  const pngBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('persistent-media'),
  ]);
  const fd = new FormData();
  fd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'persist.png');
  fd.append('kind', 'thumbnail');
  const mediaRes = await apiCall('/api/admin/founder-stories/media', {
    method: 'POST',
    token: adminToken,
    body: fd,
  });
  assert.equal(mediaRes.response.status, 201);
  const docId = mediaRes.data.id;

  // --- FULL BACKEND PROCESS RESTART ---
  await stopBackend();
  await startBackend();

  // Verify admin login & role after restart
  const login2 = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASS },
  });
  assert.equal(login2.response.status, 200, 'Admin login failed after restart');
  assert.equal(login2.data.user.role, 'admin');
  const token2 = login2.data.token;
  assert.equal((await apiCall('/api/auth/me', { token: token2 })).data.user.role, 'admin');

  // Verify grant still exists & is public
  const grants = (await apiCall('/api/admin/cms/opportunity?status=published', { token: token2 })).data.items;
  assert.ok(grants.some((g) => g.id === grantId && g.title === `Persistent Grant ${SUFFIX}`));
  const publicOpps = (await apiCall('/api/opportunities')).data;
  assert.ok(publicOpps.grants.some((g) => g.id === grantId));
  assert.ok(publicOpps.cmsAccelerators.some((p) => p.id === accId));

  // Verify CMS accelerator persisted
  const accs = (await apiCall('/api/admin/cms/accelerator?status=published', { token: token2 })).data.items;
  assert.ok(accs.some((p) => p.id === accId));

  // Verify published founder story persisted with Instagram fields
  const publicStories = (await apiCall('/api/founder-stories')).data.stories;
  const story = publicStories.find((s) => s.id === storyId);
  assert.ok(story, 'Founder story disappeared after restart');
  assert.equal(story.mediaType, 'instagram');
  assert.equal(story.externalUrl, storyUrl);
  assert.equal(story.instagramEmbedUrl, 'https://www.instagram.com/reel/PERSIST12345/embed/');

  // Verify media metadata & byte-range access after restart
  const media = await fetch(`${baseUrl}/api/founder-stories/media/${docId}`, {
    headers: { Range: 'bytes=0-7', Authorization: `Bearer ${token2}` },
  });
  assert.equal(media.status, 206);
  assert.match(media.headers.get('content-range') || '', /^bytes 0-7\//);
  await media.arrayBuffer();

  // Verify newly registered user & role persisted across restart
  const founderLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: newUserEmail, password: ADMIN_PASS },
  });
  assert.equal(founderLogin.response.status, 200, 'Registered user login failed after restart');
  assert.equal(founderLogin.data.user.role, 'founder');
  assert.equal((await apiCall('/api/auth/me', { token: founderLogin.data.token })).data.user.role, 'founder');

  // Verify public API reads from the same durable store
  const health = (await apiCall('/api/health')).data;
  assert.equal(health.ok, true);
});
