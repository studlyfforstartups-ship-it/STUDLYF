import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { app } from './index.js';
import { ADMIN_USERNAME, ADMIN_PASSWORD } from './adminConfig.js';

const suffix = crypto.randomUUID().slice(0, 8);
const createdTemplateIds = [];
const createdUserIds = [];
let server;
let baseUrl;
let adminToken = '';
let founderToken = '';

async function request(path, { method = 'GET', body, token = '', headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body:
      body instanceof FormData || typeof body === 'string'
        ? body
        : body
          ? JSON.stringify(body)
          : undefined,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();
  return { status: response.status, headers: response.headers, data };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.data.token;

  const founderRes = await request('/api/auth/register', {
    method: 'POST',
    body: {
      role: 'founder',
      fullName: `Template Tester ${suffix}`,
      email: `tpl-founder-${suffix}@example.in`,
      password: 'Password@2026',
      startupName: `TplStartup-${suffix}`,
      industry: 'SaaS',
      stateId: 'ka',
      stateName: 'Karnataka',
      headquarters: 'Bengaluru',
      startupDescription: 'Template testing startup',
    },
  });
  assert.equal(founderRes.status, 201);
  founderToken = founderRes.data.token;
  createdUserIds.push(founderRes.data.user.id);
});

test.after(async () => {
  for (const id of createdTemplateIds) {
    db.prepare('DELETE FROM template_files WHERE template_id = ?').run(id);
    db.prepare('DELETE FROM templates WHERE id = ?').run(id);
  }
  for (const id of createdUserIds) {
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  }
  await new Promise((resolve) => server.close(resolve));
});

test('Seeded 52 templates and exact category counts via GET /api/templates', async () => {
  const res = await request('/api/templates?limit=100');
  assert.equal(res.status, 200);
  assert.ok(res.data.total >= 52, `Expected at least 52 templates, got ${res.data.total}`);
  assert.equal(res.data.categoryCounts['HR Templates'], 10);
  assert.equal(res.data.categoryCounts['Company Structure'], 3);
  assert.equal(res.data.categoryCounts['Legal, Compliance & Investments'], 16);
  assert.equal(res.data.categoryCounts['Sales & Partnerships'], 2);
  assert.equal(res.data.categoryCounts['Startup Pitch Decks'], 21);

  const popular = await request('/api/templates?popular=1&limit=50');
  assert.equal(popular.status, 200);
  assert.ok(popular.data.templates.length >= 6);
  assert.ok(popular.data.templates.every((t) => t.isPopular === true));

  const search = await request('/api/templates?q=Offer+Letter');
  assert.equal(search.status, 200);
  assert.ok(search.data.templates.some((t) => t.slug === 'offer-letter'));

  const categoryOnly = await request(
    '/api/templates?category=' + encodeURIComponent('Startup Pitch Decks') + '&limit=50'
  );
  assert.equal(categoryOnly.status, 200);
  assert.equal(categoryOnly.data.templates.length, 21);
});

test('GET /api/templates/:slug returns detail, legal disclaimer, versions, and related templates', async () => {
  const hrDetail = await request('/api/templates/offer-letter');
  assert.equal(hrDetail.status, 200);
  assert.equal(hrDetail.data.template.title, 'Offer Letter');
  assert.ok(hrDetail.data.template.legalDisclaimer?.includes('Not legal advice'));
  assert.ok(Array.isArray(hrDetail.data.template.versions));
  assert.ok(hrDetail.data.template.versions.length >= 1);
  assert.ok(hrDetail.data.template.versions[0].documentId);
  assert.equal(hrDetail.data.template.versions[0].hasFile, true);
  assert.ok(Array.isArray(hrDetail.data.related));
  assert.ok(hrDetail.data.related.length > 0 && hrDetail.data.related.length <= 3);

  const deckDetail = await request('/api/templates/saas-startup-pitch-deck');
  assert.equal(deckDetail.status, 200);
  assert.equal(deckDetail.data.template.category, 'Startup Pitch Decks');
  assert.equal(deckDetail.data.template.legalDisclaimer, '');
  assert.ok(deckDetail.data.template.versions[0].externalPreviewUrl.startsWith('https://drive.google.com/file/d/'));
});

test('All 52/52 templates have real non-empty files with matching Preview <-> Download SHA-256 integrity', async () => {
  const manifestPath = path.resolve(process.cwd(), 'server/assets/templates/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.length, 52);

  for (const item of manifest) {
    const detailRes = await request(`/api/templates/${item.slug}`);
    assert.equal(detailRes.status, 200, `Detail 200 failed for ${item.slug}`);
    const ver = detailRes.data.template.versions[0];
    assert.ok(ver && ver.documentId && ver.hasFile, `Missing stored file version for ${item.slug}`);

    const dlResp = await fetch(`${baseUrl}/api/templates/${item.slug}/download?versionId=${encodeURIComponent(ver.id)}`);
    assert.equal(dlResp.status, 200, `Download 200 failed for ${item.slug}`);
    const dlBuf = Buffer.from(await dlResp.arrayBuffer());
    assert.ok(dlBuf.length > 1000, `Empty download buffer for ${item.slug}`);
    const dlSha = crypto.createHash('sha256').update(dlBuf).digest('hex');
    assert.equal(dlSha, item.sha256, `Download SHA-256 mismatch for ${item.slug}`);

    if (item.format === 'PDF') {
      assert.ok((dlResp.headers.get('content-type') || '').includes('application/pdf'), `Expected PDF MIME for ${item.slug}`);
      assert.equal(dlBuf.subarray(0, 4).toString('utf8'), '%PDF', `Expected %PDF header for ${item.slug}`);

      const pvResp = await fetch(`${baseUrl}/api/templates/${item.slug}/preview?versionId=${encodeURIComponent(ver.id)}`);
      assert.equal(pvResp.status, 200, `Preview 200 failed for ${item.slug}`);
      assert.ok((pvResp.headers.get('content-type') || '').includes('application/pdf'), `Expected inline PDF MIME for ${item.slug}`);
      assert.ok((pvResp.headers.get('content-disposition') || '').includes('inline'), `Expected inline disposition for ${item.slug}`);
      const pvBuf = Buffer.from(await pvResp.arrayBuffer());
      const pvSha = crypto.createHash('sha256').update(pvBuf).digest('hex');
      assert.equal(pvSha, dlSha, `Preview <-> Download SHA-256 mismatch for ${item.slug}`);
    } else if (item.format === 'PPTX') {
      assert.ok(
        (dlResp.headers.get('content-type') || '').includes('presentationml.presentation'),
        `Expected PPTX MIME for ${item.slug}`
      );
      assert.equal(dlBuf.subarray(0, 2).toString('hex'), '504b', `Expected ZIP/PPTX header for ${item.slug}`);
      assert.ok(ver.externalPreviewUrl.startsWith('https://drive.google.com/file/d/'), `Expected Drive slide preview for ${item.slug}`);
    }
  }
});

test('Draft templates stay private publicly and Admin CRUD + file upload + download work end-to-end', async () => {
  // RBAC check
  const anonCreate = await request('/api/admin/templates', {
    method: 'POST',
    body: { title: 'Unauthorized', category: 'HR Templates' },
  });
  assert.equal(anonCreate.status, 401);

  const founderCreate = await request('/api/admin/templates', {
    method: 'POST',
    token: founderToken,
    body: { title: 'Forbidden', category: 'HR Templates' },
  });
  assert.equal(founderCreate.status, 403);

  // Create Draft template as admin
  const slug = `test-custom-agreement-${suffix}`;
  const createRes = await request('/api/admin/templates', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Custom Agreement ${suffix}`,
      slug,
      category: 'Legal, Compliance & Investments',
      summary: 'Temporary test agreement',
      description: 'Created during automated testing.',
      entityTypes: ['Private Limited'],
      startupStages: ['Seed'],
      primaryFormat: 'DOCX',
      markdownContent: '# Custom Agreement\n\nClause 1: Test content.',
      howToUse: ['Fill details', 'Download and review'],
      isPopular: false,
      publishStatus: 'Draft',
    },
  });
  assert.equal(createRes.status, 201);
  const tplId = createRes.data.template.id;
  createdTemplateIds.push(tplId);

  // Draft must NOT be accessible publicly
  const publicDraft = await request(`/api/templates/${slug}`);
  assert.equal(publicDraft.status, 404);
  const publicDraftDl = await request(`/api/templates/${slug}/download`);
  assert.equal(publicDraftDl.status, 404);

  // Publish template
  const publishRes = await request(`/api/admin/templates/${tplId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { publishStatus: 'Published', isPopular: true },
  });
  assert.equal(publishRes.status, 200);
  assert.equal(publishRes.data.template.publishStatus, 'Published');
  assert.equal(publishRes.data.template.isPopular, true);

  // Now accessible publicly + markdown download works and increments download_count
  const publicNow = await request(`/api/templates/${slug}`);
  assert.equal(publicNow.status, 200);
  assert.equal(publicNow.data.template.downloadCount, 0);

  const mdDownload = await request(`/api/templates/${slug}/download`);
  assert.equal(mdDownload.status, 200);
  assert.ok(String(mdDownload.data).includes('Custom Agreement'));

  const afterMd = await request(`/api/templates/${slug}`);
  assert.equal(afterMd.data.template.downloadCount, 1);

  // Reject invalid file extension/MIME
  const badForm = new FormData();
  badForm.append('versionLabel', 'Bad Executable');
  badForm.append('format', 'EXE');
  badForm.append(
    'file',
    new Blob(['MZ-fake-exe'], { type: 'application/x-msdownload' }),
    'malware.exe'
  );
  const badUpload = await request(`/api/admin/templates/${tplId}/files`, {
    method: 'POST',
    token: adminToken,
    body: badForm,
  });
  assert.equal(badUpload.status, 400);

  // Upload valid PDF version
  const pdfForm = new FormData();
  pdfForm.append('versionLabel', 'Private Limited · PDF');
  pdfForm.append('format', 'PDF');
  pdfForm.append(
    'file',
    new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'], {
      type: 'application/pdf',
    }),
    'agreement.pdf'
  );
  const pdfUpload = await request(`/api/admin/templates/${tplId}/files`, {
    method: 'POST',
    token: adminToken,
    body: pdfForm,
  });
  assert.equal(pdfUpload.status, 201);
  const fileId = pdfUpload.data.fileId;
  assert.ok(pdfUpload.data.documentId);

  // Download PDF version and verify content-type + count increment
  const pdfDownload = await request(
    `/api/templates/${slug}/download?versionId=${encodeURIComponent(fileId)}`
  );
  assert.equal(pdfDownload.status, 200);
  assert.ok((pdfDownload.headers.get('content-type') || '').includes('application/pdf'));

  const afterPdf = await request(`/api/templates/${slug}`);
  assert.equal(afterPdf.data.template.downloadCount, 2);

  // Path-traversal safety
  const traversal = await request('/api/templates/..%2F..%2Fetc%2Fpasswd/download');
  assert.equal(traversal.status, 404);

  // Reorder endpoint
  const reorderRes = await request('/api/admin/templates/reorder', {
    method: 'PATCH',
    token: adminToken,
    body: { ids: [tplId] },
  });
  assert.equal(reorderRes.status, 200);

  // Delete template
  const delRes = await request(`/api/admin/templates/${tplId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(delRes.status, 200);
  const afterDel = await request(`/api/templates/${slug}`);
  assert.equal(afterDel.status, 404);
});
