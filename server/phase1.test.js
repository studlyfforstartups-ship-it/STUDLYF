import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Exercises MongoDB (in-memory MongoDB-compatible driver mode); no SQLite.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-phase1-test-'));
process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = 'studylf-phase1-test';
process.env.STUDLY_UPLOAD_DIR = path.join(tmpDir, 'uploads');
process.env.JWT_SECRET = 'test-only-secret-for-phase1-1234567890';

const { UPLOAD_DIR } = await import('./db.js');
const { findOne, insertOne, deleteOne, now } = await import('./store.js');
const { closeMongo, mongoCollection } = await import('./mongo.js');
const { generateOfferPdfBuffer } = await import('./services/pdfService.js');
const { app } = await import('./index.js');

let server;
let baseUrl;
const suffix = crypto.randomUUID().slice(0, 8);
const createdUserIds = [];
const createdDocIds = [];

let founderA;
let founderB;
let investorA;
let startupAId;
let uploadedDocId;

async function registerUser(role, tag, extra = {}) {
  const email = `sec-${role}-${tag}-${suffix}@example.in`;
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role,
      fullName: `Sec ${role} ${tag}`,
      email,
      password: 'Password@2026',
      ...extra,
    }),
  });
  const data = await res.json();
  if (data?.user?.id) createdUserIds.push(data.user.id);
  return { res, data };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  founderA = await registerUser('founder', 'a', {
    startupName: `SecStartupA-${suffix}`,
    industry: 'AI',
    stateId: 'ka',
    stateName: 'Karnataka',
    headquarters: 'Bengaluru',
    startupDescription: 'Security test startup A',
  });
  founderB = await registerUser('founder', 'b', {
    startupName: `SecStartupB-${suffix}`,
    industry: 'FinTech',
    stateId: 'mh',
    stateName: 'Maharashtra',
    headquarters: 'Mumbai',
    startupDescription: 'Security test startup B',
  });
  investorA = await registerUser('investor', 'a');

  // The application no longer seeds reference grants. Create the test-only
  // closed grant explicitly so the filter behaviour can still be verified.
  await insertOne('grants', {
    id: 'grant-sisfs',
    title: 'Test Closed Grant',
    provider: 'Test Provider',
    grant_type: 'Government Grant',
    support_summary: 'Test support',
    eligibility: 'Test eligibility',
    deadline: '2026-05-31',
    description: 'Test grant',
    status: 'Closed',
    last_verified_at: now(),
  });

  const row = await findOne('startup_profiles', { owner_user_id: founderA.data.user.id }, { projection: { id: 1 } });
  startupAId = row?.id;
});

test.after(async () => {
  for (const docId of createdDocIds) {
    const doc = await findOne('uploaded_documents', { id: docId });
    if (doc?.stored_name) {
      try {
        fs.unlinkSync(`${UPLOAD_DIR}/${doc.stored_name}`);
      } catch {
        // ignore
      }
    }
    await deleteOne('uploaded_documents', { id: docId });
  }
  for (const uid of createdUserIds) {
    await deleteOne('users', { id: uid });
  }
  await new Promise((resolve) => server.close(resolve));
  await closeMongo();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('PDF: generates valid PDF buffer with bundled NotoSans.ttf rendering ₹', async () => {
  const buf = await generateOfferPdfBuffer({
    id: 'off-sec-01',
    offer_date: '2026-12-06',
    status: 'Draft',
    expiry_date: '2026-12-31',
    investor_name: 'Meera Nair',
    startup_name: 'VaaniStack AI',
    founder_name: 'Aarav Kulkarni',
    currency: 'INR',
    proposed_amount: '₹2.0 Cr Seed CCPS',
    valuation: '₹15.0 Cr Pre-money',
    terms_and_conditions: 'Standard seed terms.',
    signature_name: 'Meera Nair',
  });
  assert.ok(Buffer.isBuffer(buf));
  assert.equal(buf.subarray(0, 5).toString('utf8'), '%PDF-');
  assert.ok(buf.length > 5000);
});

test('PDF: handles empty/missing fields and long multi-page wrapping without error', async () => {
  const emptyBuf = await generateOfferPdfBuffer({});
  assert.equal(emptyBuf.subarray(0, 5).toString('utf8'), '%PDF-');

  const multiPageBuf = await generateOfferPdfBuffer({
    id: 'off-sec-02',
    terms_and_conditions: 'Multi-page wrapping verification clause. '.repeat(140),
    additional_conditions: 'Additional condition clause. '.repeat(30),
  });
  assert.equal(multiPageBuf.subarray(0, 5).toString('utf8'), '%PDF-');
});

test('DB: MongoDB collections are available and a written record reads back', async () => {
  for (const name of ['users', 'startup_profiles', 'grants', 'field_provenance', 'consent_records', 'institution_profiles']) {
    assert.ok(mongoCollection(name), `${name} collection must exist`);
  }
  const probeId = `probe-${suffix}`;
  await insertOne('grants', { id: probeId, title: 'Probe', status: 'Closed' });
  const row = await findOne('grants', { id: probeId });
  assert.equal(row.title, 'Probe');
  await deleteOne('grants', { id: probeId });
  assert.equal(await findOne('grants', { id: probeId }), null);
});

test('DB: MongoDB collections include field_provenance, consent_records, institution_profiles, and SISFS Closed grant', async () => {
  for (const name of ['field_provenance', 'consent_records', 'institution_profiles']) {
    assert.ok(mongoCollection(name));
  }
  const sisfs = await findOne('grants', { id: 'grant-sisfs' });
  assert.equal(sisfs?.status, 'Closed');
  assert.ok(String(sisfs?.deadline || '').includes('2026-05-31'));
});

test('Auth: public registration blocks admin role escalation (400) and allows institution (201)', async () => {
  const adminAttempt = await registerUser('admin', 'esc');
  assert.equal(adminAttempt.res.status, 400);
  const instReg = await registerUser('institution', 'ok');
  assert.equal(instReg.res.status, 201);
});

test('Auth & RBAC: rejects wrong-role workspace API requests (403)', async () => {
  const r1 = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${founderA.data.token}` },
  });
  assert.equal(r1.status, 403);

  const r2 = await fetch(`${baseUrl}/api/investor/workspace`, {
    headers: { Authorization: `Bearer ${founderA.data.token}` },
  });
  assert.equal(r2.status, 403);

  const r3 = await fetch(`${baseUrl}/api/founder/workspace`, {
    headers: { Authorization: `Bearer ${investorA.data.token}` },
  });
  assert.equal(r3.status, 403);
});

test('Upload: rejects unauthenticated upload (401)', async () => {
  const res = await fetch(`${baseUrl}/api/documents/upload`, { method: 'POST', body: new FormData() });
  assert.equal(res.status, 401);
});

test('Upload: rejects unsupported MIME type (400)', async () => {
  const form = new FormData();
  form.append('category', 'general');
  form.append('file', new Blob(['#!/bin/sh\necho hi'], { type: 'application/x-sh' }), 'run.sh');
  const res = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${founderA.data.token}` },
    body: form,
  });
  assert.equal(res.status, 400);
});

test('Upload: rejects spoofed PDF magic-byte signature (400)', async () => {
  const form = new FormData();
  form.append('category', 'pitch_deck');
  form.append('file', new Blob(['NOT_A_PDF'], { type: 'application/pdf' }), 'spoof.pdf');
  const res = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${founderA.data.token}` },
    body: form,
  });
  assert.equal(res.status, 400);
});

test('Upload: rejects oversized >10MB file (400)', async () => {
  const bigBuf = Buffer.alloc(10 * 1024 * 1024 + 512, 0x25);
  const form = new FormData();
  form.append('category', 'financial_doc');
  form.append('file', new Blob([bigBuf], { type: 'application/pdf' }), 'huge.pdf');
  const res = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${founderA.data.token}` },
    body: form,
  });
  assert.equal(res.status, 400);
});

test('Download: rejects cross-user document access (403) and allows owner (200)', async () => {
  const form = new FormData();
  form.append('category', 'financial_doc');
  form.append('file', new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\n'], { type: 'application/pdf' }), 'fin.pdf');
  const up = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${founderA.data.token}` },
    body: form,
  });
  assert.equal(up.status, 201);
  const doc = await up.json();
  uploadedDocId = doc.id;
  createdDocIds.push(uploadedDocId);

  const crossFounder = await fetch(`${baseUrl}/api/documents/${uploadedDocId}`, {
    headers: { Authorization: `Bearer ${founderB.data.token}` },
  });
  assert.equal(crossFounder.status, 403);

  const crossInvestor = await fetch(`${baseUrl}/api/documents/${uploadedDocId}`, {
    headers: { Authorization: `Bearer ${investorA.data.token}` },
  });
  assert.equal(crossInvestor.status, 403);

  const owner = await fetch(`${baseUrl}/api/documents/${uploadedDocId}`, {
    headers: { Authorization: `Bearer ${founderA.data.token}` },
  });
  assert.equal(owner.status, 200);
});

test('Download: blocks path traversal attempts on document/logo endpoints (404)', async () => {
  const res = await fetch(`${baseUrl}/api/documents/..%2F..%2Fpackage.json`, {
    headers: { Authorization: `Bearer ${founderA.data.token}` },
  });
  assert.equal(res.status, 404);
});

test('Provenance: rejects non-admin forging Auditor certified / Source connected tiers (403)', async () => {
  const res = await fetch(`${baseUrl}/api/provenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderA.data.token}` },
    body: JSON.stringify({
      entityType: 'Startup',
      entityId: startupAId,
      fieldName: 'revenue',
      proofTier: 'Auditor certified',
    }),
  });
  assert.equal(res.status, 403);
});

test('Provenance: rejects cross-user provenance modification IDOR (403)', async () => {
  const res = await fetch(`${baseUrl}/api/provenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderB.data.token}` },
    body: JSON.stringify({
      entityType: 'Startup',
      entityId: startupAId,
      fieldName: 'revenue',
      proofTier: 'Self-declared',
    }),
  });
  assert.equal(res.status, 403);
});

test('Provenance: rejects javascript: XSS sourceUrl (400) and hides PRIVATE provenance publicly', async () => {
  const badUrl = await fetch(`${baseUrl}/api/provenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderA.data.token}` },
    body: JSON.stringify({
      entityType: 'Startup',
      entityId: startupAId,
      fieldName: 'revenue',
      sourceUrl: 'javascript:alert(1)',
    }),
  });
  assert.equal(badUrl.status, 400);

  const priv = await fetch(`${baseUrl}/api/provenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderA.data.token}` },
    body: JSON.stringify({
      entityType: 'Startup',
      entityId: startupAId,
      fieldName: 'burn_rate',
      proofTier: 'Self-declared',
      visibilityScope: 'PRIVATE',
    }),
  });
  assert.equal(priv.status, 201);

  const pubView = await fetch(`${baseUrl}/api/provenance/Startup/${startupAId}`);
  const pubData = await pubView.json();
  assert.equal(pubData.provenance.some((p) => p.field_name === 'burn_rate'), false);
});

test('Privacy: enforces consent grant/withdrawal distinction and user-isolated export', async () => {
  const g1 = await fetch(`${baseUrl}/api/privacy/consents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderA.data.token}` },
    body: JSON.stringify({ purpose: 'INVESTOR_DISCOVERY', granted: true }),
  });
  assert.equal(g1.status, 201);

  const g2 = await fetch(`${baseUrl}/api/privacy/consents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${founderA.data.token}` },
    body: JSON.stringify({ purpose: 'INVESTOR_DISCOVERY', granted: false }),
  });
  assert.equal(g2.status, 201);

  const exp = await fetch(`${baseUrl}/api/privacy/export`, {
    headers: { Authorization: `Bearer ${founderA.data.token}` },
  });
  assert.equal(exp.status, 200);
  const expData = await exp.json();
  assert.equal(expData.user.id, founderA.data.user.id);
  assert.equal(expData.consents.length, 2);
  assert.equal(expData.consents[0].withdrawn_at, null);
  assert.ok(expData.consents[1].withdrawn_at);
});

test('Grants: excludes closed SISFS by default and includes when includeClosed=true', async () => {
  const def = await fetch(`${baseUrl}/api/opportunities`);
  const defData = await def.json();
  assert.equal(defData.grants.some((g) => g.id === 'grant-sisfs'), false);

  const inc = await fetch(`${baseUrl}/api/opportunities?includeClosed=true`);
  const incData = await inc.json();
  assert.equal(incData.grants.some((g) => g.id === 'grant-sisfs'), true);
});
