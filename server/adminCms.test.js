import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { db, UPLOAD_DIR } from './db.js';
import { app } from './index.js';
import { signToken } from './auth.js';
import bcrypt from 'bcryptjs';
import { parseExternalVideoUrl, parseInstagramUrl } from './cms.js';

const suffix = crypto.randomUUID().slice(0, 8);
const adminId = `usr-admin-cms-${suffix}`;
const adminEmail = `admin-cms-${suffix}@studylf.in`;
const founderId = `usr-founder-cms-${suffix}`;
const founderEmail = `founder-cms-${suffix}@studylf.in`;

let server;
let baseUrl;
let adminToken;
let founderToken;
const createdStoryIds = [];
const createdCmsIds = [];
const createdDocIds = [];

async function request(path, { method, body, token = adminToken, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: method || (body ? 'POST' : 'GET'),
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
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, 'admin', 1, ?)
  `).run(adminId, 'CMS Test Admin', adminEmail, '+910000000000', 'not-used', now);
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, 'founder', 1, ?)
  `).run(founderId, 'CMS Test Founder', founderEmail, '+910000000001', 'not-used', now);
  adminToken = signToken({ id: adminId, role: 'admin', email: adminEmail, full_name: 'CMS Test Admin' });
  founderToken = signToken({ id: founderId, role: 'founder', email: founderEmail, full_name: 'CMS Test Founder' });

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  for (const id of createdStoryIds) await db.prepare('DELETE FROM founder_stories WHERE id = ?').run(id);
  for (const { type, id } of createdCmsIds) {
    if (type === 'opportunity') await db.prepare('DELETE FROM grants WHERE id = ?').run(id);
    else await db.prepare('DELETE FROM cms_content WHERE id = ?').run(id);
  }
  for (const docId of createdDocIds) {
    const doc = await db.prepare('SELECT stored_name FROM uploaded_documents WHERE id = ?').get(docId);
    if (doc?.stored_name) {
      try { fs.unlinkSync(`${UPLOAD_DIR}/${doc.stored_name}`); } catch { /* ignore */ }
    }
    await db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(docId);
  }
  await db.prepare('DELETE FROM users WHERE id = ?').run(adminId);
  await db.prepare('DELETE FROM users WHERE id = ?').run(founderId);
  await new Promise((resolve) => server.close(resolve));
});

test('CMS: password login authenticates admin role and rejects non-admin CMS access', async () => {
  const pass = 'TestAdminPass!2026';
  const hash = bcrypt.hashSync(pass, 4);
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, adminId);
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, founderId);

  const adminLogin = await request('/api/auth/login', {
    token: '',
    body: { email: adminEmail, password: pass },
  });
  assert.equal(adminLogin.response.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  assert.equal(typeof adminLogin.data.token, 'string');

  const me = await request('/api/auth/me', { token: adminLogin.data.token });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.role, 'admin');

  const dashboard = await request('/api/admin/dashboard', { token: adminLogin.data.token });
  assert.equal(dashboard.response.status, 200);

  const founderLogin = await request('/api/auth/login', {
    token: '',
    body: { email: founderEmail, password: pass },
  });
  assert.equal(founderLogin.response.status, 200);
  assert.equal(founderLogin.data.user.role, 'founder');
  const forbidden = await request('/api/admin/dashboard', { token: founderLogin.data.token });
  assert.equal(forbidden.response.status, 403);
});

test('CMS: admin routes reject anonymous and non-admin users', async () => {
  const endpoints = [
    '/api/admin/dashboard',
    '/api/admin/cms/opportunity',
    '/api/admin/cms/accelerator',
    '/api/admin/cms/investor',
    '/api/admin/cms/mentor',
    '/api/admin/media-library',
  ];
  for (const endpoint of endpoints) {
    assert.equal((await request(endpoint, { token: '' })).response.status, 401, endpoint);
    assert.equal((await request(endpoint, { token: founderToken })).response.status, 403, endpoint);
  }
  const create = await request('/api/admin/cms/opportunity', {
    method: 'POST',
    token: founderToken,
    body: { title: 'Escalation', provider: 'Bad' },
  });
  assert.equal(create.response.status, 403);
});

test('CMS: dashboard reports real database counts', async () => {
  const { response, data } = await request('/api/admin/dashboard');
  assert.equal(response.status, 200);
  assert.equal(typeof data.metrics.founderStoriesPublished, 'number');
  assert.equal(typeof data.metrics.opportunitiesPublished, 'number');
  assert.equal(typeof data.metrics.acceleratorsPublished, 'number');
  assert.equal(typeof data.metrics.startups, 'number');
  assert.ok(data.metrics.startups > 0);
  assert.ok(Array.isArray(data.recentAudit));
});

test('Instagram & external URL validation follows official/allowed approaches', () => {
  const ig = parseInstagramUrl('https://www.instagram.com/reel/C1234567890/?igsh=abc');
  assert.equal(ig.ok, true);
  assert.equal(ig.mediaType, 'instagram');
  assert.equal(ig.url, 'https://www.instagram.com/reel/C1234567890/?igsh=abc');
  assert.equal(ig.embedUrl, 'https://www.instagram.com/reel/C1234567890/embed/');

  assert.equal(parseInstagramUrl('https://evil.example.com/reel/C1234567890/').ok, false);
  assert.equal(parseInstagramUrl('javascript:alert(1)').ok, false);
  assert.equal(parseInstagramUrl('https://www.instagram.com/accounts/login/').ok, false);
  assert.equal(parseExternalVideoUrl('https://cdn.example.com/demo.mp4').ok, true);
  assert.equal(parseExternalVideoUrl('https://www.youtube.com/watch?v=abc').ok, false);
});

test('Founder Stories: Instagram Reel lifecycle & public feed', async () => {
  const reelUrl = 'https://www.instagram.com/reel/ABC123xyz9/?igsh=xyz';
  const created = await request('/api/admin/founder-stories', {
    method: 'POST',
    body: {
      title: 'Instagram Reel Story',
      founderName: 'Test Founder',
      startupName: 'Test Startup',
      mediaType: 'instagram',
      externalUrl: reelUrl,
      isPublished: false,
    },
  });
  assert.equal(created.response.status, 201);
  const id = created.data.story.id;
  createdStoryIds.push(id);
  assert.equal(created.data.story.mediaType, 'instagram');
  assert.equal(created.data.story.videoUrl, null);
  assert.equal(created.data.story.externalUrl, reelUrl);

  let publicFeed = await request('/api/founder-stories', { token: '' });
  assert.equal(publicFeed.data.stories.some((s) => s.id === id), false);

  const published = await request(`/api/admin/founder-stories/${id}`, {
    method: 'PATCH',
    body: { isPublished: true, isFeatured: true },
  });
  assert.equal(published.response.status, 200);
  assert.equal(published.data.story.updatedBy, adminId);

  publicFeed = await request('/api/founder-stories', { token: '' });
  const publicStory = publicFeed.data.stories.find((s) => s.id === id);
  assert.ok(publicStory);
  assert.equal(publicStory.mediaType, 'instagram');
  assert.equal(publicStory.externalUrl, reelUrl);
  assert.equal(publicStory.instagramEmbedUrl, 'https://www.instagram.com/reel/ABC123xyz9/embed/');
  assert.equal(publicStory.videoUrl, null);
  assert.equal(Object.hasOwn(publicStory, 'createdBy'), false);
  assert.equal(Object.hasOwn(publicStory, 'isPublished'), false);

  const badUrl = await request(`/api/admin/founder-stories/${id}`, {
    method: 'PATCH',
    body: { externalUrl: 'https://example.com/reel/ABC123xyz9' },
  });
  assert.equal(badUrl.response.status, 400);

  const unpublished = await request(`/api/admin/founder-stories/${id}`, {
    method: 'PATCH',
    body: { isPublished: false },
  });
  assert.equal(unpublished.response.status, 200);
  publicFeed = await request('/api/founder-stories', { token: '' });
  assert.equal(publicFeed.data.stories.some((s) => s.id === id), false);

  const deleted = await request(`/api/admin/founder-stories/${id}`, { method: 'DELETE' });
  assert.equal(deleted.response.status, 200);
});

test('CMS: collection CRUD, filters, publish lifecycle & public visibility', async () => {
  const types = ['opportunity', 'accelerator', 'investor', 'mentor', 'announcement'];
  for (const type of types) {
    const created = await request(`/api/admin/cms/${type}`, {
      method: 'POST',
      body: {
        title: `CMS ${type} ${suffix}`,
        organization: `Test Org ${suffix}`,
        description: 'Admin-created real test content.',
        opportunityType: type === 'opportunity' ? 'Grants' : type === 'accelerator' ? 'Accelerator' : '',
        applicationLink: 'https://example.invalid/apply',
        isPublished: false,
      },
    });
    assert.equal(created.response.status, 201, `${type} create: ${JSON.stringify(created.data)}`);
    const id = created.data.item.id;
    createdCmsIds.push({ type, id });
    assert.equal(created.data.item.isPublished, false);
    assert.equal(created.data.item.createdBy, adminId);

    const publicOpps = await request('/api/opportunities', { token: '' });
    const allPublic = JSON.stringify(publicOpps.data);
    assert.equal(allPublic.includes(id), false, `${type} draft leaked publicly`);

    const published = await request(`/api/admin/cms/${type}/${id}`, {
      method: 'PATCH',
      body: { isPublished: true, isFeatured: true, displayOrder: 1 },
    });
    assert.equal(published.response.status, 200);
    assert.equal(published.data.item.updatedBy, adminId);
    assert.equal(published.data.item.statusLabel, 'Published');

    const publicAfter = await request('/api/opportunities', { token: '' });
    const publicArray =
      type === 'opportunity' ? publicAfter.data.grants
        : type === 'accelerator' ? publicAfter.data.cmsAccelerators
          : type === 'investor' ? publicAfter.data.cmsInvestors
            : type === 'mentor' ? publicAfter.data.cmsMentors
              : publicAfter.data.announcements;
    assert.ok(publicArray.some((item) => item.id === id), `${type} not visible after publish`);

    const badUrl = await request(`/api/admin/cms/${type}/${id}`, {
      method: 'PATCH',
      body: { officialWebsite: 'javascript:alert(1)' },
    });
    assert.equal(badUrl.response.status, 400);

    const list = await request(`/api/admin/cms/${type}?status=published&featured=true&q=${encodeURIComponent(suffix)}&page=1&pageSize=10`);
    assert.equal(list.response.status, 200);
    assert.ok(list.data.items.some((item) => item.id === id));

    const reordered = await request(`/api/admin/cms/${type}/reorder`, {
      method: 'PATCH',
      body: { ids: [id] },
    });
    assert.equal(reordered.response.status, 200);

    const unpublished = await request(`/api/admin/cms/${type}/${id}`, {
      method: 'PATCH',
      body: { isPublished: false },
    });
    assert.equal(unpublished.response.status, 200);
    const publicRemoved = await request('/api/opportunities', { token: '' });
    assert.equal(JSON.stringify(publicRemoved.data).includes(id), false, `${type} still visible after unpublish`);

    const deleted = await request(`/api/admin/cms/${type}/${id}`, { method: 'DELETE' });
    assert.equal(deleted.response.status, 200, JSON.stringify(deleted.data));
  }
});

test('CMS: admin image upload, gated preview, byte ranges & media library usage', async () => {
  const pngBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('cms-image-bytes'),
  ]);
  const fd = new FormData();
  fd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'logo.png');
  const upload = await request('/api/admin/media', { method: 'POST', body: fd });
  assert.equal(upload.response.status, 201);
  const docId = upload.data.id;
  createdDocIds.push(docId);

  // Unpublished media must not be publicly accessible.
  assert.equal((await request(`/api/media/${docId}`, { token: '' })).response.status, 401);
  assert.equal((await request(`/api/media/${docId}`, { token: founderToken })).response.status, 403);
  assert.equal((await request(`/api/founder-stories/media/${docId}`, { token: '' })).response.status, 404);
  const adminPreview = await fetch(`${baseUrl}/api/media/${docId}`, {
    headers: { Authorization: `Bearer ${adminToken}`, Range: 'bytes=0-7' },
  });
  assert.equal(adminPreview.status, 206);
  await adminPreview.arrayBuffer();

  const created = await request('/api/admin/cms/investor', {
    method: 'POST',
    body: {
      title: `Logo Fund ${suffix}`,
      organization: 'Logo Org',
      logoDocId: docId,
      isPublished: true,
    },
  });
  assert.equal(created.response.status, 201);
  const id = created.data.item.id;
  createdCmsIds.push({ type: 'investor', id });

  const publicMedia = await fetch(`${baseUrl}/api/media/${docId}`);
  assert.equal(publicMedia.status, 200);
  assert.match(publicMedia.headers.get('content-type') || '', /image\/png/);
  await publicMedia.arrayBuffer();

  const library = await request('/api/admin/media-library');
  assert.equal(library.response.status, 200);
  const mediaItem = library.data.items.find((item) => item.id === docId);
  assert.ok(mediaItem);
  assert.ok(mediaItem.usedBy.some((use) => use.id === id));

  const deleted = await request(`/api/admin/cms/investor/${id}`, { method: 'DELETE' });
  assert.equal(deleted.response.status, 200);
  assert.equal(await db.prepare('SELECT 1 FROM uploaded_documents WHERE id = ?').get(docId), undefined);
});
