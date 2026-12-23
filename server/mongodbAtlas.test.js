import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { isGridFsConfigured } from './services/gridfsStorage.js';

/**
 * Production-like MongoDB Atlas persistence test.
 * Run explicitly with: npm run test:mongodb
 * Uses an isolated database on the configured Atlas cluster; never touches the
 * production database name. Skips when MONGODB_URI is not configured.
 */

const suffix = crypto.randomUUID().slice(0, 8);
const testDbName = `studlyf_persist_test_${suffix}`;
const adminUsername = `atlas_admin_${suffix}`;
const adminPass = 'AtlasTest!2026';
const childScript = path.resolve('server/testAtlasServer.js');
let child = null;
let baseUrl = '';
let token = '';

async function startBackend() {
  const proc = spawn(process.execPath, [childScript], {
    env: {
      ...process.env,
      MONGODB_DB_NAME: testDbName,
      STUDLYF_DB_BACKEND: 'mongodb',
      STUDLYF_ATLAS_TEST_ADMIN: adminUsername,
      STUDLYF_ATLAS_TEST_PASSWORD: adminPass,
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d.toString(); });
  const port = await new Promise((resolve, reject) => {
    let stdout = '';
    const timer = setTimeout(() => reject(new Error(`Atlas backend startup timeout: ${stderr}`)), 30000);
    proc.stdout.on('data', (d) => {
      stdout += d.toString();
      const match = /READY:(\d+)/.exec(stdout);
      if (match) { clearTimeout(timer); resolve(Number(match[1])); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Atlas backend exited ${code}: ${stderr}`)); });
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

async function call(route, { method = 'GET', body, auth = false, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body instanceof FormData || typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  return { response, data };
}

test('Atlas: CMS, users, stories and GridFS media survive backend restart', { skip: !isGridFsConfigured() }, async () => {
  await startBackend();
  try {
    const login = await call('/api/auth/login', {
      method: 'POST',
      body: { username: adminUsername, password: adminPass },
    });
    assert.equal(login.response.status, 200, JSON.stringify(login.data));
    token = login.data.token;

    const grant = await call('/api/admin/cms/opportunity', {
      method: 'POST',
      auth: true,
      body: { title: `Atlas Grant ${suffix}`, organization: 'Atlas Org', isPublished: true },
    });
    assert.equal(grant.response.status, 201);
    assert.equal(grant.data.item.id.includes('grant-'), true);

    const cms = await call('/api/admin/cms/accelerator', {
      method: 'POST',
      auth: true,
      body: { title: `Atlas Accelerator ${suffix}`, organization: 'Atlas Lab', isPublished: true },
    });
    assert.equal(cms.response.status, 201);

    const story = await call('/api/admin/founder-stories', {
      method: 'POST',
      auth: true,
      body: {
        title: `Atlas Story ${suffix}`,
        mediaType: 'instagram',
        externalUrl: 'https://www.instagram.com/reel/ATLAS123456/',
        isPublished: true,
      },
    });
    assert.equal(story.response.status, 201);

    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('atlas-gridfs'),
    ]);
    const fd = new FormData();
    fd.append('file', new Blob([png], { type: 'image/png' }), 'atlas.png');
    fd.append('kind', 'thumbnail');
    const media = await call('/api/admin/founder-stories/media', { method: 'POST', auth: true, body: fd });
    assert.equal(media.response.status, 201);
    assert.equal(media.data.storage, 'gridfs');

    await stopBackend();
    await startBackend();

    const login2 = await call('/api/auth/login', {
      method: 'POST',
      body: { username: adminUsername, password: adminPass },
    });
    assert.equal(login2.response.status, 200);
    token = login2.data.token;

    const opps = (await call('/api/opportunities')).data;
    assert.ok(opps.grants.some((g) => g.title === `Atlas Grant ${suffix}`));
    assert.ok(opps.cmsAccelerators.some((p) => p.title === `Atlas Accelerator ${suffix}`));
    const stories = (await call('/api/founder-stories')).data.stories;
    assert.ok(stories.some((s) => s.title === `Atlas Story ${suffix}`));
    const ranged = await fetch(`${baseUrl}/api/founder-stories/media/${media.data.id}`, {
      headers: { Range: 'bytes=0-7' },
    });
    assert.equal(ranged.status, 206);
    await ranged.arrayBuffer();
  } finally {
    await stopBackend();
    const { MongoClient } = await import('mongodb');
    const client = await MongoClient.connect(process.env.MONGODB_URI);
    try { await client.db(testDbName).dropDatabase(); } finally { await client.close(); }
  }
});
