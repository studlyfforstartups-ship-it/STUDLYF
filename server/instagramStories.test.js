import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { app } from './index.js';
import { signToken } from './auth.js';
import { seedAdminAccount } from './seedAdmin.js';
import { ADMIN_PASSWORD, ADMIN_USERNAME } from './adminConfig.js';
import { normalizeExternalMediaUrl, parseInstagramUrl } from '../src/lib/instagramUrl.js';

const suffix = crypto.randomUUID().slice(0, 8);
const adminId = `usr-ig-admin-${suffix}`;
const adminEmail = `ig-admin-${suffix}@studylf.in`;
let server;
let baseUrl;
let token;
let storyId;

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  return { response, data };
}

test.before(async () => {
  db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, 'admin', 1, ?)
  `).run(adminId, 'Instagram Test Admin', adminEmail, '', 'not-used', new Date().toISOString());
  token = signToken({ id: adminId, role: 'admin', email: adminEmail, full_name: 'Instagram Test Admin' });

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (storyId) db.prepare('DELETE FROM founder_stories WHERE id = ?').run(storyId);
  db.prepare('DELETE FROM users WHERE id = ?').run(adminId);
  await new Promise((resolve) => server.close(resolve));
});

test('Instagram URL helpers validate legitimate Reel URLs and reject lookalikes', () => {
  assert.deepEqual(parseInstagramUrl('https://www.instagram.com/reel/DgfwNP9PgUw/'), {
    shortcode: 'DgfwNP9PgUw',
    canonicalUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/',
    embedUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/embed/',
  });
  assert.equal(
    parseInstagramUrl('https://instagram.com/reels/DgfwNP9PgUw/?igsh=abc123')?.canonicalUrl,
    'https://www.instagram.com/reel/DgfwNP9PgUw/'
  );
  assert.equal(
    parseInstagramUrl('http://m.instagram.com/p/DgfwNP9PgUw')?.embedUrl,
    'https://www.instagram.com/p/DgfwNP9PgUw/embed/'
  );
  for (const bad of [
    'https://instagram.com.evil.example/reel/DgfwNP9PgUw/',
    'https://www.instagram.com/account/',
    'https://www.instagram.com/reel/ab/',
    'javascript:alert(1)',
    'https://www.instagram.com/reel/DgfwNP9PgUw/?user=javascript:alert(1)',
    'https://example.com/reel/DgfwNP9PgUw/',
  ]) {
    assert.equal(parseInstagramUrl(bad), null, `should reject: ${bad}`);
  }
  assert.equal(normalizeExternalMediaUrl('https://www.instagram.com/reel/DgfwNP9PgUw/'), null);
  assert.equal(normalizeExternalMediaUrl('javascript:alert(1)'), null);
  assert.equal(normalizeExternalMediaUrl('https://cdn.example.com/story.mp4'), 'https://cdn.example.com/story.mp4');
});

test('Admin seed is idempotent, uses configured credentials, and stores only a bcrypt hash', async () => {
  const usersBefore = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  const otherUserBefore = db.prepare('SELECT role, email FROM users WHERE id = ?').get(adminId);

  const firstId = await seedAdminAccount();
  const secondId = await seedAdminAccount();
  assert.equal(firstId, secondId);

  const matches = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .all(ADMIN_USERNAME, `${ADMIN_USERNAME}@studylf.in`);
  assert.equal(matches.length, 1);
  const row = matches[0];
  assert.equal(row.role, 'admin');
  assert.equal(row.username, ADMIN_USERNAME);
  assert.match(row.password_hash, /^\$2[aby]\$12\$/);
  assert.notEqual(row.password_hash, ADMIN_PASSWORD);
  assert.equal(await bcrypt.compare(ADMIN_PASSWORD, row.password_hash), true);
  assert.equal(db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt, usersBefore);
  assert.deepEqual(db.prepare('SELECT role, email FROM users WHERE id = ?').get(adminId), otherUserBefore);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.data.user.role, 'admin');
  assert.equal(login.data.user.username, ADMIN_USERNAME);
  assert.equal(typeof login.data.token, 'string');
  assert.equal(JSON.stringify(login.data).includes(ADMIN_PASSWORD), false);
  const claims = JSON.parse(Buffer.from(login.data.token.split('.')[1], 'base64url').toString());
  assert.equal(claims.role, 'admin');

  const anonymous = await request('/api/admin/founder-stories');
  assert.equal(anonymous.response.status, 401);
  const founderCheckId = `usr-admin-check-${suffix}`;
  const founderCheckEmail = `admin-check-${suffix}@studylf.in`;
  db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, '', 'not-used', 'founder', 1, ?)
  `).run(founderCheckId, 'Admin Check Founder', founderCheckEmail, new Date().toISOString());
  try {
    const nonAdminToken = signToken({
      id: founderCheckId,
      role: 'founder',
      email: founderCheckEmail,
      full_name: 'Admin Check Founder',
    });
    const forbidden = await fetch(`${baseUrl}/api/admin/founder-stories`, {
      headers: { Authorization: `Bearer ${nonAdminToken}` },
    });
    assert.equal(forbidden.status, 403);
  } finally {
    db.prepare('DELETE FROM users WHERE id = ?').run(founderCheckId);
  }

  for (const path of ['/api/admin/overview', '/api/admin/founder-stories']) {
    const adminReq = await fetch(`${baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${login.data.token}` },
    });
    assert.equal(adminReq.status, 200);
  }
});

test('Instagram Reel stories: validate, publish, edit, unpublish, republish and delete dynamically', async () => {
  const rejected = await request('/api/admin/founder-stories', {
    method: 'POST',
    auth: true,
    body: {
      title: 'Invalid Reel',
      instagramUrl: 'https://not-instagram.example/reel/DgfwNP9PgUw/',
      isPublished: true,
    },
  });
  assert.equal(rejected.response.status, 400);
  assert.match(rejected.data.error, /valid Instagram Reel URL/i);

  const rejectedExternal = await request('/api/admin/founder-stories', {
    method: 'POST',
    auth: true,
    body: {
      title: 'Instagram in external field',
      externalVideoUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/',
      isPublished: true,
    },
  });
  assert.equal(rejectedExternal.response.status, 400);

  const docsBefore = db.prepare('SELECT COUNT(*) AS cnt FROM uploaded_documents').get().cnt;
  const created = await request('/api/admin/founder-stories', {
    method: 'POST',
    auth: true,
    body: {
      title: 'Reel Founder Story',
      founderName: 'Test Founder',
      startupName: 'Test Startup',
      category: 'Founder Story',
      description: 'A Reel embedded from Instagram.',
      tags: ['Reels', 'Founders'],
      instagramUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/?igsh=abc',
      posterUrl: 'https://cdn.example.com/poster.jpg',
      isFeatured: true,
      displayOrder: 1,
      isPublished: true,
    },
  });
  assert.equal(created.response.status, 201);
  storyId = created.data.story.id;
  assert.equal(created.data.story.instagramUrl, 'https://www.instagram.com/reel/DgfwNP9PgUw/');
  assert.equal(created.data.story.instagramEmbedUrl, 'https://www.instagram.com/reel/DgfwNP9PgUw/embed/');
  assert.equal(created.data.story.videoUrl, null);
  assert.equal(created.data.story.videoDocId, null);
  assert.equal(created.data.story.thumbnailUrl, 'https://cdn.example.com/poster.jpg');
  assert.equal(db.prepare('SELECT COUNT(*) AS cnt FROM uploaded_documents').get().cnt, docsBefore);

  const feed = await request('/api/founder-stories');
  const publicStory = feed.data.stories.find((s) => s.id === storyId);
  assert.ok(publicStory);
  assert.equal(publicStory.mediaType, 'instagram');
  assert.equal(publicStory.instagramUrl, 'https://www.instagram.com/reel/DgfwNP9PgUw/');
  assert.equal(publicStory.instagramEmbedUrl, 'https://www.instagram.com/reel/DgfwNP9PgUw/embed/');
  assert.equal(publicStory.videoUrl, null);
  assert.equal(Object.hasOwn(publicStory, 'isPublished'), false);

  const edited = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { instagramUrl: 'https://instagram.com/reel/De1xzjkzuED/' },
  });
  assert.equal(edited.response.status, 200);
  assert.equal(edited.data.story.instagramEmbedUrl, 'https://www.instagram.com/reel/De1xzjkzuED/embed/');
  const feedAfterEdit = await request('/api/founder-stories');
  assert.equal(
    feedAfterEdit.data.stories.find((s) => s.id === storyId)?.instagramUrl,
    'https://www.instagram.com/reel/De1xzjkzuED/'
  );

  const unpublished = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { isPublished: false },
  });
  assert.equal(unpublished.response.status, 200);
  assert.equal(
    (await request('/api/founder-stories')).data.stories.some((s) => s.id === storyId),
    false
  );

  const republished = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { isPublished: true, isFeatured: false, displayOrder: 2 },
  });
  assert.equal(republished.response.status, 200);
  assert.equal(
    (await request('/api/founder-stories')).data.stories.some((s) => s.id === storyId),
    true
  );

  const deletedId = storyId;
  const removed = await request(`/api/admin/founder-stories/${deletedId}`, { method: 'DELETE', auth: true });
  assert.equal(removed.response.status, 200);
  storyId = null;
  assert.equal(
    (await request('/api/founder-stories')).data.stories.some((s) => s.id === deletedId),
    false
  );
});

test('Direct external video URL stories remain external and publish cleanly', async () => {
  const created = await request('/api/admin/founder-stories', {
    method: 'POST',
    auth: true,
    body: {
      title: 'External Video Story',
      externalVideoUrl: 'https://cdn.example.com/founder.mp4',
      posterUrl: 'https://cdn.example.com/poster.jpg',
      isPublished: true,
    },
  });
  assert.equal(created.response.status, 201);
  storyId = created.data.story.id;
  assert.equal(created.data.story.mediaType, 'external');
  assert.equal(created.data.story.videoUrl, null);
  assert.equal(created.data.story.externalVideoUrl, 'https://cdn.example.com/founder.mp4');

  const feed = await request('/api/founder-stories');
  const publicStory = feed.data.stories.find((s) => s.id === storyId);
  assert.equal(publicStory.externalVideoUrl, 'https://cdn.example.com/founder.mp4');
  assert.equal(publicStory.instagramUrl, null);
});
