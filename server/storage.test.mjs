import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = 'studylf-storage-test';
process.env.JWT_SECRET = 'test-only-secret-not-used-in-production-1234567890';

const { app } = await import('./index.js');
const { findOne, count } = await import('./store.js');
const { fileExists, deleteFile, getFileInfo, countChunks } = await import('./services/gridfs.js');
const storage = await import('./storage.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function request(method, url, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return { status: res.status, data: await res.json() };
  return { status: res.status, buffer: Buffer.from(await res.arrayBuffer()), headers: res.headers };
}

function pdfForm(name = 'pitch.pdf', text = '%PDF-1.4\nSTUDLYF', category = 'pitch_deck') {
  const form = new FormData();
  form.append('file', new Blob([text], { type: 'application/pdf' }), name);
  form.append('category', category);
  return form;
}

function pngBuffer() {
  return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02]);
}

async function register(tag) {
  const res = await request('POST', '/api/auth/register', {
    body: {
      fullName: `Storage ${tag}`,
      email: `storage-${tag}-${Date.now()}@test.local`,
      password: 'Password@2026',
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  return res.data;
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

let owner;
let other;
try {
  await check('storage provider is GridFS with no local or S3 backend', () => {
    assert.equal(storage.storageConfig().provider, 'gridfs');
    assert.equal(storage.storageConfig().bucketName, 'studlyf_files');
    assert.equal(storage.getStorageProvider(), 'gridfs');
  });

  owner = await register('owner');
  other = await register('other');

  await check('GridFS upload stores bytes and complete metadata', async () => {
    const res = await request('POST', '/api/documents/upload', { token: owner.token, form: pdfForm() });
    assert.equal(res.status, 201, JSON.stringify(res.data));
    assert.equal(res.data.originalName, 'pitch.pdf');
    const meta = await findOne('uploaded_documents', { id: res.data.id });
    assert.ok(meta.gridfs_file_id);
    assert.equal(meta.owner_user_id, owner.user.id);
    assert.equal(meta.category, 'pitch_deck');
    assert.equal(meta.mime_type, 'application/pdf');
    assert.equal(meta.original_name, 'pitch.pdf');
    assert.ok(meta.size_bytes > 0);
    assert.ok(meta.created_at);
    assert.ok(meta.updated_at);
    assert.equal(await fileExists(meta.gridfs_file_id), true);
    const info = await getFileInfo(meta.gridfs_file_id);
    assert.match(info.filename, /^uploads\//);
    assert.equal(info.metadata.owner_user_id, owner.user.id);
    assert.equal(info.metadata.category, 'pitch_deck');
    globalThis.__docId = res.data.id;
  });

  await check('multi-chunk GridFS files round-trip byte-exactly through the chunk store', async () => {
    const bigText = `%PDF-1.4\n${'A'.repeat(40 * 1024)}`;
    const res = await request('POST', '/api/documents/upload', {
      token: owner.token,
      form: pdfForm('large.pdf', bigText, 'general'),
    });
    assert.equal(res.status, 201, JSON.stringify(res.data));
    const meta = await findOne('uploaded_documents', { id: res.data.id });
    const info = await getFileInfo(meta.gridfs_file_id);
    assert.ok(info.length > 4 * 1024);
    assert.equal(info.chunkSize % 1, 0);
    // Small chunk size in test mode proves the file spans several GridFS chunks.
    assert.ok((await countChunks(meta.gridfs_file_id)) >= 3);
    assert.ok((await count('studlyf_files.chunks', { files_id: meta.gridfs_file_id })) >= 3);
    assert.equal((await count('studlyf_files.files', { _id: meta.gridfs_file_id })), 1);
    const download = await request('GET', `/api/documents/${res.data.id}`, { token: owner.token });
    assert.equal(download.status, 200);
    assert.equal(download.buffer.toString(), bigText);
    assert.equal((await request('DELETE', `/api/documents/${res.data.id}`, { token: owner.token })).status, 200);
    assert.equal(await count('studlyf_files.chunks', { files_id: meta.gridfs_file_id }), 0);
    assert.equal(await count('studlyf_files.files', { _id: meta.gridfs_file_id }), 0);
  });

  await check('magic-byte signatures cover WebP, SVG, OOXML and CSV uploads', () => {
    assert.equal(storage.hasMagicBytes(Buffer.from('RIFF____WEBPVP8 '), 'image/webp'), true);
    assert.equal(storage.hasMagicBytes(Buffer.from('RIFF____XXXXVP8 '), 'image/webp'), false);
    assert.equal(storage.hasMagicBytes(Buffer.from('<svg xmlns="x"/>'.padEnd(16, ' ')), 'image/svg+xml'), true);
    assert.equal(storage.hasMagicBytes(Buffer.from('not really markup!'), 'image/svg+xml'), false);
    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]);
    const notZip = Buffer.from([0x50, 0x4b, 0x00, 0x00, 0x00, 0x00]);
    assert.equal(storage.hasMagicBytes(zip, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), true);
    assert.equal(storage.hasMagicBytes(notZip, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), false);
    assert.equal(storage.hasMagicBytes(Buffer.from('a,b,c\n1,2,3\n'), 'text/csv'), true);
    assert.equal(storage.hasMagicBytes(Buffer.from([0x00, 0x01, 0x02, 0x03]), 'text/csv'), false);
  });

  await check('GridFS download returns exact bytes, MIME type and filename', async () => {
    const res = await request('GET', `/api/documents/${globalThis.__docId}`, { token: owner.token });
    assert.equal(res.status, 200);
    assert.equal(res.buffer.toString(), '%PDF-1.4\nSTUDLYF');
    assert.match(res.headers.get('content-type'), /application\/pdf/);
    assert.match(res.headers.get('content-disposition'), /pitch\.pdf/);
  });

  await check('unauthenticated and cross-user file access is denied', async () => {
    const anon = await request('POST', '/api/documents/upload', { form: pdfForm('x.pdf') });
    assert.equal(anon.status, 401);
    const read = await request('GET', `/api/documents/${globalThis.__docId}`, { token: other.token });
    assert.equal(read.status, 403);
    const del = await request('DELETE', `/api/documents/${globalThis.__docId}`, { token: other.token });
    assert.equal(del.status, 403);
    const replace = await request('PUT', `/api/documents/${globalThis.__docId}/replace`, { token: other.token, form: pdfForm() });
    assert.equal(replace.status, 403);
    assert.equal(await fileExists((await findOne('uploaded_documents', { id: globalThis.__docId })).gridfs_file_id), true);
  });

  await check('MIME, magic-byte, size, traversal and category validation', async () => {
    const badMime = new FormData();
    badMime.append('file', new Blob(['#!/bin/sh'], { type: 'application/x-sh' }), 'a.sh');
    badMime.append('category', 'general');
    assert.equal((await request('POST', '/api/documents/upload', { token: owner.token, form: badMime })).status, 400);

    const spoof = new FormData();
    spoof.append('file', new Blob(['NOT_A_PDF'], { type: 'application/pdf' }), 'a.pdf');
    spoof.append('category', 'general');
    assert.equal((await request('POST', '/api/documents/upload', { token: owner.token, form: spoof })).status, 400);

    assert.throws(() => storage.validateUpload({
      mimetype: 'application/pdf', originalName: '../../evil.pdf', size: 4,
    }), /Invalid filename/);

    const huge = new FormData();
    huge.append('file', new Blob([Buffer.alloc(11 * 1024 * 1024, 0x41)], { type: 'application/pdf' }), 'big.pdf');
    huge.append('category', 'general');
    assert.equal((await request('POST', '/api/documents/upload', { token: owner.token, form: huge })).status, 400);

    assert.equal((await request('POST', '/api/documents/upload', { token: owner.token, form: pdfForm('x.pdf', '%PDF-1.4', 'secret_public') })).status, 400);
  });

  await check('replacement keeps the document id, removes old bytes and preserves access', async () => {
    const before = await findOne('uploaded_documents', { id: globalThis.__docId });
    const res = await request('PUT', `/api/documents/${globalThis.__docId}/replace`, {
      token: owner.token,
      form: pdfForm('updated.pdf', '%PDF-1.4\nUPDATED'),
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    const after = await findOne('uploaded_documents', { id: globalThis.__docId });
    assert.equal(after.id, before.id);
    assert.equal(after.owner_user_id, owner.user.id);
    assert.notEqual(after.gridfs_file_id, before.gridfs_file_id);
    assert.equal(await fileExists(before.gridfs_file_id), false);
    assert.equal(await fileExists(after.gridfs_file_id), true);
    const download = await request('GET', `/api/documents/${globalThis.__docId}`, { token: owner.token });
    assert.equal(download.buffer.toString(), '%PDF-1.4\nUPDATED');
  });

  await check('invalid replacement leaves the original file intact', async () => {
    const before = await findOne('uploaded_documents', { id: globalThis.__docId });
    const bad = new FormData();
    bad.append('file', new Blob(['NOT_A_PDF'], { type: 'application/pdf' }), 'bad.pdf');
    assert.equal((await request('PUT', `/api/documents/${globalThis.__docId}/replace`, { token: owner.token, form: bad })).status, 400);
    const after = await findOne('uploaded_documents', { id: globalThis.__docId });
    assert.equal(after.gridfs_file_id, before.gridfs_file_id);
    assert.equal(await fileExists(before.gridfs_file_id), true);
  });

  await check('missing GridFS file is handled safely on download and delete', async () => {
    const missingForm = pdfForm('missing.pdf', '%PDF-1.4\nMISSING');
    const uploaded = await request('POST', '/api/documents/upload', { token: owner.token, form: missingForm });
    const meta = await findOne('uploaded_documents', { id: uploaded.data.id });
    await deleteFile(meta.gridfs_file_id);
    const read = await request('GET', `/api/documents/${uploaded.data.id}`, { token: owner.token });
    assert.equal(read.status, 404);
    const del = await request('DELETE', `/api/documents/${uploaded.data.id}`, { token: owner.token });
    assert.equal(del.status, 200);
    assert.equal(await findOne('uploaded_documents', { id: uploaded.data.id }), null);
  });

  await check('startup logos are public but private documents are not', async () => {
    const logoForm = pdfForm('logo.pdf', '%PDF-1.4\nLOGO', 'startup_logo');
    const logo = await request('POST', '/api/documents/upload', { token: owner.token, form: logoForm });
    assert.equal(logo.status, 201);
    const publicRead = await request('GET', `/api/public/logos/${logo.data.id}`);
    assert.equal(publicRead.status, 200);
    assert.equal(publicRead.buffer.toString(), '%PDF-1.4\nLOGO');
    const privateRead = await request('GET', `/api/public/logos/${globalThis.__docId}`);
    assert.equal(privateRead.status, 404);
    assert.equal((await request('GET', `/api/public/avatars/${globalThis.__docId}`)).status, 404);
  });

  await check('profile photos are stored in GridFS, replace safely and can be removed', async () => {
    const photo = new FormData();
    photo.append('file', new Blob([pngBuffer()], { type: 'image/png' }), 'avatar.png');
    const first = await request('POST', '/api/profile/photo', { token: owner.token, form: photo });
    assert.equal(first.status, 200, JSON.stringify(first.data));
    assert.match(first.data.avatarUrl, /^\/api\/public\/avatars\//);
    const meta = await findOne('uploaded_documents', { id: first.data.id });
    assert.equal(meta.category, 'profile_photo');
    assert.equal(meta.owner_user_id, owner.user.id);
    assert.equal(await fileExists(meta.gridfs_file_id), true);
    const user = await findOne('users', { id: owner.user.id });
    assert.equal(user.avatar_file_id, first.data.id);
    const publicRead = await request('GET', first.data.avatarUrl);
    assert.equal(publicRead.status, 200);
    assert.equal(publicRead.buffer.toString('hex'), pngBuffer().toString('hex'));

    const secondPhoto = new FormData();
    secondPhoto.append('file', new Blob([pngBuffer()], { type: 'image/png' }), 'avatar2.png');
    const second = await request('POST', '/api/profile/photo', { token: owner.token, form: secondPhoto });
    assert.equal(second.status, 200);
    assert.equal(await fileExists(meta.gridfs_file_id), false);
    assert.equal(await findOne('uploaded_documents', { id: first.data.id }), null);

    const removed = await request('DELETE', '/api/profile/photo', { token: owner.token });
    assert.equal(removed.status, 200);
    assert.equal(await findOne('uploaded_documents', { id: second.data.id }), null);
    const refreshed = await findOne('users', { id: owner.user.id });
    assert.equal(refreshed.avatar_file_id, undefined);
    assert.equal((await request('GET', second.data.avatarUrl)).status, 404);
  });

  await check('non-image profile photos are rejected', async () => {
    const form = pdfForm('avatar.pdf', '%PDF-1.4');
    const res = await request('POST', '/api/profile/photo', { token: owner.token, form });
    assert.equal(res.status, 400);
  });

  await check('final owner document deletion removes all bytes and metadata', async () => {
    const del = await request('DELETE', `/api/documents/${globalThis.__docId}`, { token: owner.token });
    assert.equal(del.status, 200, JSON.stringify(del.data));
    assert.equal(await findOne('uploaded_documents', { id: globalThis.__docId }), null);
    assert.equal((await request('GET', `/api/documents/${globalThis.__docId}`, { token: owner.token })).status, 404);
  });
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await new Promise((resolve) => server.close(resolve));
  console.log(results.join('\n'));
  if (results.some((entry) => entry.startsWith('FAIL'))) process.exitCode = 1;
  else console.log(`\nAll ${results.length} GridFS storage tests passed (chunked in-memory GridFS over studlyf_files.files/chunks).`);
}
