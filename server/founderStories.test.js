import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { db, UPLOAD_DIR } from './db.js';
import { app } from './index.js';
import { signToken } from './auth.js';

const suffix = crypto.randomUUID().slice(0, 8);
const adminId = `usr-admin-stories-${suffix}`;
const adminEmail = `admin-stories-${suffix}@studylf.in`;
const founderId = `usr-founder-stories-${suffix}`;
const founderEmail = `founder-stories-${suffix}@studylf.in`;
let server;
let baseUrl;
let token;
let storyId;
let videoDocId;
let thumbnailDocId;
let createdDocIds = [];

async function request(path, { method = 'GET', body, auth = false, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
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

test.before(async () => {
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, 'admin', 1, ?)
  `).run(adminId, 'Story Test Admin', adminEmail, '+910000000000', 'not-used', new Date().toISOString());
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, 'founder', 1, ?)
  `).run(founderId, 'Story Test Founder', founderEmail, '+910000000001', 'not-used', new Date().toISOString());
  token = signToken({ id: adminId, role: 'admin', email: adminEmail, full_name: 'Story Test Admin' });

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  for (const docId of createdDocIds) {
    const doc = await db.prepare('SELECT stored_name FROM uploaded_documents WHERE id = ?').get(docId);
    if (doc?.stored_name) {
      try {
        fs.unlinkSync(`${UPLOAD_DIR}/${doc.stored_name}`);
      } catch {
        // ignore
      }
    }
    await db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(docId);
  }
  if (storyId) await db.prepare('DELETE FROM founder_stories WHERE id = ?').run(storyId);
  await db.prepare('DELETE FROM users WHERE id = ?').run(adminId);
  await db.prepare('DELETE FROM users WHERE id = ?').run(founderId);
  await new Promise((resolve) => server.close(resolve));
});

test('Founder stories: admin-only CMS access is enforced', async () => {
  const anonymous = await request('/api/admin/founder-stories');
  assert.equal(anonymous.response.status, 401);

  const nonAdminToken = signToken({
    id: founderId,
    role: 'founder',
    email: founderEmail,
    full_name: 'Story Test Founder',
  });
  const forbidden = await fetch(`${baseUrl}/api/admin/founder-stories`, {
    headers: { Authorization: `Bearer ${nonAdminToken}` },
  });
  assert.equal(forbidden.status, 403);
});

test('Founder stories: admin uploads video and thumbnail through the existing document store', async () => {
  const video = new FormData();
  video.append('file', new Blob([Buffer.from('ftypmp42test-video-bytes')], { type: 'video/mp4' }), 'story.mp4');
  video.append('kind', 'video');
  const videoRes = await request('/api/admin/founder-stories/media', {
    method: 'POST',
    body: video,
    auth: true,
  });
  assert.equal(videoRes.response.status, 201);
  videoDocId = videoRes.data.id;
  createdDocIds.push(videoDocId);

  const pngBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('thumbnail-bytes'),
  ]);
  const thumbnail = new FormData();
  thumbnail.append('file', new Blob([pngBytes], { type: 'image/png' }), 'story.png');
  thumbnail.append('kind', 'thumbnail');
  const thumbRes = await request('/api/admin/founder-stories/media', {
    method: 'POST',
    body: thumbnail,
    auth: true,
  });
  assert.equal(thumbRes.response.status, 201);
  thumbnailDocId = thumbRes.data.id;
  createdDocIds.push(thumbnailDocId);

  const doc = await db.prepare('SELECT category FROM uploaded_documents WHERE id = ?').get(videoDocId);
  assert.equal(doc.category, 'founder_story_video');
});

test('Founder stories: drafts stay private, publishing exposes only public fields', async () => {
  const draftRes = await request('/api/admin/founder-stories', {
    method: 'POST',
    auth: true,
    body: {
      title: 'Test Founder Story',
      founderName: 'Test Founder',
      startupName: 'Test Startup',
      description: 'A test story from the CMS.',
      category: 'Founder Story',
      tags: ['Traction', 'DeepTech'],
      videoDocId,
      thumbnailDocId,
      isFeatured: true,
      displayOrder: 99,
      isPublished: false,
    },
  });
  assert.equal(draftRes.response.status, 201);
  storyId = draftRes.data.story.id;

  const draftPublic = await request('/api/founder-stories');
  assert.equal(draftPublic.data.stories.some((story) => story.id === storyId), false);

  const published = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { isPublished: true },
  });
  assert.equal(published.response.status, 200);
  assert.equal(published.data.story.isPublished, true);

  const publicFeed = await request('/api/founder-stories');
  const story = publicFeed.data.stories.find((item) => item.id === storyId);
  assert.ok(story);
  assert.equal(story.founderName, 'Test Founder');
  assert.deepEqual(story.tags, ['Traction', 'DeepTech']);
  assert.equal(story.videoUrl, `/api/founder-stories/media/${videoDocId}`);
  assert.equal(Object.hasOwn(story, 'videoDocId'), false);
  assert.equal(Object.hasOwn(story, 'isPublished'), false);
  assert.equal(Object.hasOwn(story, 'createdBy'), false);
});

test('Founder stories: published media streams publicly with byte-range support', async () => {
  const full = await fetch(`${baseUrl}/api/founder-stories/media/${videoDocId}`);
  assert.equal(full.status, 200);
  assert.match(full.headers.get('content-type') || '', /video\/mp4/);
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  await full.arrayBuffer();

  const ranged = await fetch(`${baseUrl}/api/founder-stories/media/${videoDocId}`, {
    headers: { Range: 'bytes=0-7' },
  });
  assert.equal(ranged.status, 206);
  assert.match(ranged.headers.get('content-range') || '', /^bytes 0-7\//);
  await ranged.arrayBuffer();
});

test('Founder stories: reorder, edit, unpublish and delete', async () => {
  const reordered = await request('/api/admin/founder-stories/reorder', {
    method: 'PATCH',
    auth: true,
    body: { ids: [storyId] },
  });
  assert.equal(reordered.response.status, 200);
  assert.equal(reordered.data.stories[0].displayOrder, 0);

  const edited = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { title: 'Edited Founder Story', isFeatured: false },
  });
  assert.equal(edited.data.story.title, 'Edited Founder Story');
  assert.equal(edited.data.story.isFeatured, false);

  const unpublished = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH',
    auth: true,
    body: { isPublished: false },
  });
  assert.equal(unpublished.data.story.isPublished, false);
  const publicFeed = await request('/api/founder-stories');
  assert.equal(publicFeed.data.stories.some((story) => story.id === storyId), false);

  const deleted = await request(`/api/admin/founder-stories/${storyId}`, {
    method: 'DELETE',
    auth: true,
  });
  assert.equal(deleted.response.status, 200);
  storyId = null;
  assert.equal(await db.prepare('SELECT 1 FROM uploaded_documents WHERE id = ?').get(videoDocId), undefined);
  createdDocIds = [];
});
