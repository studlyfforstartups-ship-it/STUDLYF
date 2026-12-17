/**
 * Phase 1 security regression tests.
 *
 * Exercises MongoDB (in-memory MongoDB-compatible driver mode); no SQLite.
 * Isolated temp DB + upload dir. Verifies:
 *  - optionalAuth / revocation / suspension on public-with-private endpoints
 *  - query-string JWTs are rejected everywhere
 *  - server-side input validation returns clean 4xx
 *  - centralised admin-role checks in provenance
 *  - tag ownership / IDOR protection
 *  - authoritative email recipient (no client override)
 *  - CORS allowlist + preflight
 *  - production JWT secret fail-fast
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-security-test-'));
process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = `studylf-security-test-${crypto.randomUUID().slice(0, 8)}`;
process.env.STUDLY_UPLOAD_DIR = path.join(tmpDir, 'uploads');
process.env.JWT_SECRET = 'test-only-secret-for-security-suite-1234567890';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

const { insertOne, updateOne, find } = await import('./store.js');
const { signToken, revokeToken } = await import('./auth.js');
const { app } = await import('./index.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function makeUser(id, role, email) {
  const now = new Date().toISOString();
  await insertOne('users', {
    id,
    full_name: id,
    email,
    phone: '',
    password_hash: 'x',
    role,
    email_verified: 1,
    auth_provider: 'email',
    provider_account_id: null,
    onboarding_completed: 1,
    token_version: 0,
    account_status: 'active',
    created_at: now,
    updated_at: now,
  });
  return { id, role, email, full_name: id, token_version: 0 };
}

const tokenFor = (user) => signToken(user);

async function request(method, url, { token, body, origin, headers = {} } = {}) {
  const allHeaders = { ...headers };
  if (body !== undefined) allHeaders['Content-Type'] = 'application/json';
  if (token) allHeaders.Authorization = `Bearer ${token}`;
  if (origin) allHeaders.Origin = origin;
  const res = await fetch(`${base}${url}`, {
    method,
    headers: allHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json().catch(() => null) : null;
  return { status: res.status, data, headers: res.headers };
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

const founderA = await makeUser('sec-a-founder', 'founder', 'founder-a@security.test');
const founderB = await makeUser('sec-b-founder', 'founder', 'founder-b@security.test');
const investor = await makeUser('sec-investor', 'investor', 'investor@security.test');
const moderator = await makeUser('sec-moderator', 'moderator', 'moderator@security.test');
const contentManager = await makeUser('sec-content', 'content_manager', 'content@security.test');
const admin = await makeUser('sec-admin', 'admin', 'admin@security.test');

const startupA = 'sec-stp-a';
const startupB = 'sec-stp-b';
const now = new Date().toISOString();
for (const [id, owner, name] of [[startupA, founderA.id, 'Startup A'], [startupB, founderB.id, 'Startup B']]) {
  await insertOne('startup_profiles', {
    id,
    owner_user_id: owner,
    name,
    description: 'Test startup',
    short_description: 'Test startup',
    industry: 'AI',
    state_id: 'ka',
    state_name: 'Karnataka',
    headquarters: 'Bengaluru',
    pitch_deck_doc_id: 'sec-doc-private',
    is_verified: 0,
    created_at: now,
    updated_at: now,
  });
}
const applicationId = 'sec-app-1';
await insertOne('startup_applications', {
  id: applicationId,
  startup_id: startupA,
  founder_user_id: founderA.id,
  investor_user_id: investor.id,
  status: 'Received',
  created_at: now,
  updated_at: now,
});

let tagId;
let createdUserId;

try {
  // ---------------------------------------------------------------- AUTHORIZATION BYPASS
  await check('valid session gets private startup documents', async () => {
    const r = await request('GET', `/api/startups/${startupA}`, { token: tokenFor(founderA) });
    assert.equal(r.status, 200);
    const doc = r.data.startup.restrictedDocuments.find((d) => d.key === 'pitchDeck');
    assert.equal(doc.authorized, true);
    assert.equal(doc.docId, 'sec-doc-private');
  });

  await check('unauthenticated request gets public startup only', async () => {
    const r = await request('GET', `/api/startups/${startupA}`);
    assert.equal(r.status, 200);
    const doc = r.data.startup.restrictedDocuments.find((d) => d.key === 'pitchDeck');
    assert.equal(doc.authorized, false);
    assert.equal(doc.docId, null);
  });

  await check('revoked session is rejected on startup detail', async () => {
    const token = tokenFor(founderA);
    assert.equal(await revokeToken(token), true);
    const r = await request('GET', `/api/startups/${startupA}`, { token });
    assert.equal(r.status, 401);
    assert.equal(r.data.code, 'SESSION_REVOKED');
  });

  await check('suspended account is rejected on startup detail', async () => {
    await updateOne('users', { id: founderA.id }, { $set: { account_status: 'suspended' } });
    const r = await request('GET', `/api/startups/${startupA}`, { token: tokenFor(founderA) });
    assert.equal(r.status, 403);
    assert.equal(r.data.code, 'ACCOUNT_SUSPENDED');
    await updateOne('users', { id: founderA.id }, { $set: { account_status: 'active' } });
  });

  await check('token-version invalidation is respected on startup detail', async () => {
    await updateOne('users', { id: founderA.id }, { $set: { token_version: 1 } });
    const stale = { ...founderA, token_version: 0 };
    const r = await request('GET', `/api/startups/${startupA}`, { token: tokenFor(stale) });
    assert.equal(r.status, 401);
    assert.equal(r.data.code, 'SESSION_INVALIDATED');
    await updateOne('users', { id: founderA.id }, { $set: { token_version: 0 } });
  });

  // ---------------------------------------------------------------- QUERY TOKENS
  await check('query-string JWT does not authenticate document endpoint', async () => {
    const token = tokenFor(founderA);
    const r = await request('GET', `/api/documents/sec-doc-private?token=${encodeURIComponent(token)}`);
    assert.equal(r.status, 401);
    assert.equal(r.data.code, 'AUTH_REQUIRED');
  });

  await check('query-string JWT does not authenticate PDF endpoint', async () => {
    const token = tokenFor(investor);
    const r = await request('GET', `/api/offers/sec-offer/pdf?token=${encodeURIComponent(token)}`);
    assert.equal(r.status, 401);
  });

  await check('query-string JWT does not authenticate CSV export endpoint', async () => {
    const token = tokenFor(investor);
    const r = await request('GET', `/api/investor/shortlists/sec-sl/export?token=${encodeURIComponent(token)}`);
    assert.equal(r.status, 401);
  });

  await check('query-string JWT does not unlock private startup documents', async () => {
    const token = tokenFor(founderA);
    const r = await request('GET', `/api/startups/${startupA}?token=${encodeURIComponent(token)}`);
    const doc = r.data.startup.restrictedDocuments.find((d) => d.key === 'pitchDeck');
    assert.equal(doc.authorized, false);
    assert.equal(doc.docId, null);
  });

  // ---------------------------------------------------------------- VALIDATION
  await check('register rejects malformed email', async () => {
    const r = await request('POST', '/api/auth/register', {
      body: { fullName: 'Test', email: 'not-an-email', password: 'Password@2026' },
    });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_EMAIL');
  });

  await check('register rejects malformed phone', async () => {
    const r = await request('POST', '/api/auth/register', {
      body: { fullName: 'Test', email: 'valid@security.test', password: 'Password@2026', phone: 'call-me' },
    });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_PHONE');
  });

  await check('register rejects unsafe website URL', async () => {
    const r = await request('POST', '/api/auth/register', {
      body: {
        fullName: 'Test', email: 'valid@security.test', password: 'Password@2026',
        website: 'javascript:alert(1)',
      },
    });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_URL');
  });

  await check('register rejects invalid year and overlong name', async () => {
    const r1 = await request('POST', '/api/auth/register', {
      body: { fullName: 'Test', email: 'valid@security.test', password: 'Password@2026', foundingYear: 'abc' },
    });
    assert.equal(r1.status, 400);
    assert.equal(r1.data.code, 'INVALID_YEAR');
    const r2 = await request('POST', '/api/auth/register', {
      body: { fullName: 'X'.repeat(300), email: 'valid@security.test', password: 'Password@2026' },
    });
    assert.equal(r2.status, 400);
  });

  await check('register still accepts a valid minimal payload', async () => {
    const emailAddress = `valid-${crypto.randomUUID().slice(0, 6)}@security.test`;
    const r = await request('POST', '/api/auth/register', {
      body: { fullName: 'Valid User', email: emailAddress, password: 'Password@2026' },
    });
    assert.equal(r.status, 201);
    createdUserId = r.data.user.id;
  });

  await check('login rejects malformed email with 400', async () => {
    const r = await request('POST', '/api/auth/login', { body: { email: 'bad', password: 'x' } });
    assert.equal(r.status, 400);
  });

  await check('reset-password rejects malformed token', async () => {
    const r = await request('POST', '/api/auth/reset-password', {
      body: { token: 'not-a-token', newPassword: 'Password@2026' },
    });
    assert.equal(r.status, 400);
  });

  await check('offer rejects invalid expiry date (no 500)', async () => {
    const r = await request('POST', '/api/investor/offers', {
      token: tokenFor(investor),
      body: {
        applicationId, proposedAmount: '100', termsAndConditions: 'Terms',
        expiryDate: 'yesterday', signatureName: 'Investor', confirmSend: false,
      },
    });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_DATE');
  });

  await check('meeting rejects invalid scheduledAt (no 500)', async () => {
    const r = await request('POST', '/api/investor/meetings', {
      token: tokenFor(investor),
      body: { applicationId, title: 'Intro', scheduledAt: 'not-a-date' },
    });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_DATE');
  });

  await check('tag rejects overlong tag value', async () => {
    const r = await request('POST', '/api/tags', {
      token: tokenFor(founderA),
      body: { startupId: startupA, tag: 'x'.repeat(200) },
    });
    assert.equal(r.status, 400);
  });

  // ---------------------------------------------------------------- ADMIN ROLES (PROVENANCE)
  await insertOne('field_provenance', {
    id: 'sec-prov-private',
    entity_type: 'Startup',
    entity_id: startupA,
    field_name: 'revenue',
    proof_tier: 'Self-declared',
    visibility_scope: 'PRIVATE',
    collected_at: now,
    last_checked_at: now,
  });

  await check('admin role sees non-public provenance', async () => {
    const r = await request('GET', `/api/provenance/Startup/${startupA}`, { token: tokenFor(moderator) });
    assert.equal(r.status, 200);
    assert.ok(r.data.provenance.some((p) => p.field_name === 'revenue'));
  });

  await check('anonymous caller sees only public provenance', async () => {
    const r = await request('GET', `/api/provenance/Startup/${startupA}`);
    assert.equal(r.status, 200);
    assert.equal(r.data.provenance.some((p) => p.field_name === 'revenue'), false);
  });

  await check('revoked token cannot read provenance', async () => {
    const token = tokenFor(moderator);
    await revokeToken(token);
    const r = await request('GET', `/api/provenance/Startup/${startupA}`, { token });
    assert.equal(r.status, 401);
    assert.equal(r.data.code, 'SESSION_REVOKED');
  });

  await check('provenance POST requires authentication', async () => {
    const r = await request('POST', '/api/provenance', {
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'x' },
    });
    assert.equal(r.status, 401);
  });

  await check('non-admin cannot forge verified provenance tier', async () => {
    const r = await request('POST', '/api/provenance', {
      token: tokenFor(founderA),
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'revenue', proofTier: 'Auditor certified' },
    });
    assert.equal(r.status, 403);
  });

  await check('content_manager without settings.update cannot forge verified tier', async () => {
    const r = await request('POST', '/api/provenance', {
      token: tokenFor(contentManager),
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'valuation', proofTier: 'Source connected' },
    });
    assert.equal(r.status, 403);
  });

  await check('admin with settings.update can assign verified tier', async () => {
    const r = await request('POST', '/api/provenance', {
      token: tokenFor(admin),
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'valuation', proofTier: 'Auditor certified' },
    });
    assert.equal(r.status, 201);
  });

  await check('owner can upsert own provenance; cross-user upsert is denied', async () => {
    const own = await request('POST', '/api/provenance', {
      token: tokenFor(founderA),
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'burn', proofTier: 'Self-declared' },
    });
    assert.equal(own.status, 201);
    const other = await request('POST', '/api/provenance', {
      token: tokenFor(founderB),
      body: { entityType: 'Startup', entityId: startupA, fieldName: 'burn2', proofTier: 'Self-declared' },
    });
    assert.equal(other.status, 403);
  });

  // ---------------------------------------------------------------- TAG IDOR
  await check('owner can create tag on own startup', async () => {
    const r = await request('POST', '/api/tags', {
      token: tokenFor(founderA),
      body: { startupId: startupA, tag: 'AI', source: 'manual' },
    });
    assert.equal(r.status, 201);
    tagId = r.data.id;
  });

  await check('cross-user tag update and delete are denied', async () => {
    const patch = await request('PATCH', `/api/tags/${tagId}`, {
      token: tokenFor(founderB), body: { tag: 'hijacked' },
    });
    assert.equal(patch.status, 403);
    const del = await request('DELETE', `/api/tags/${tagId}`, { token: tokenFor(founderB) });
    assert.equal(del.status, 403);
  });

  await check('cross-user tag creation on another startup is denied', async () => {
    const r = await request('POST', '/api/tags', {
      token: tokenFor(founderB), body: { startupId: startupA, tag: 'intruder' },
    });
    assert.equal(r.status, 403);
  });

  await check('owner update and admin update succeed', async () => {
    const own = await request('PATCH', `/api/tags/${tagId}`, {
      token: tokenFor(founderA), body: { tag: 'AI-updated' },
    });
    assert.equal(own.status, 200);
    const adm = await request('PATCH', `/api/tags/${tagId}`, {
      token: tokenFor(admin), body: { tag: 'AI-admin' },
    });
    assert.equal(adm.status, 200);
  });

  await check('application party (investor) can tag own application', async () => {
    const r = await request('POST', '/api/tags', {
      token: tokenFor(investor),
      body: { applicationId, startupId: startupA, tag: 'diligence', source: 'manual' },
    });
    assert.equal(r.status, 201);
  });

  // ---------------------------------------------------------------- EMAIL RECIPIENT
  await check('offer email always uses authoritative founder email', async () => {
    const r = await request('POST', '/api/investor/offers', {
      token: tokenFor(investor),
      body: {
        applicationId, proposedAmount: '₹10L', termsAndConditions: 'Standard terms',
        expiryDate: '2027-01-31', signatureName: 'Investor', confirmSend: true,
        recipientEmailOverride: 'attacker@evil.test',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.offer.founder_email, founderA.email);
    assert.ok(!JSON.stringify(r.data).includes('attacker@evil.test'));
    const [log] = await find('email_logs', {}, { sort: { created_at: -1 }, limit: 1 });
    assert.equal(log.recipient_email, founderA.email);
  });

  // ---------------------------------------------------------------- CORS
  await check('CORS allows configured origin and returns ACAO header', async () => {
    const r = await request('GET', '/api/health', { origin: 'http://localhost:5173' });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  await check('CORS denies unconfigured origin', async () => {
    const r = await request('GET', '/api/health', { origin: 'https://evil.example' });
    assert.equal(r.status, 403);
    assert.equal(r.data.code, 'ORIGIN_NOT_ALLOWED');
  });

  await check('CORS preflight works for allowed origin and denies others', async () => {
    const allowed = await request('OPTIONS', '/api/health', {
      origin: 'http://localhost:5173',
      headers: { 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(allowed.status, 204);
    assert.ok((allowed.headers.get('access-control-allow-methods') || '').includes('POST'));
    const denied = await request('OPTIONS', '/api/health', {
      origin: 'https://evil.example',
      headers: { 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(denied.status, 403);
  });

  // ---------------------------------------------------------------- EXISTING WORKING FEATURES
  await check('founder and investor workspaces still load for valid sessions', async () => {
    const founderWorkspace = await request('GET', '/api/founder/workspace', { token: tokenFor(founderA) });
    assert.equal(founderWorkspace.status, 200);
    const investorWorkspace = await request('GET', '/api/investor/workspace', { token: tokenFor(investor) });
    assert.equal(investorWorkspace.status, 200);
  });

  await check('mentor workspace still loads for valid mentor session', async () => {
    const mentor = await makeUser('sec-mentor', 'mentor', 'mentor@security.test');
    const r = await request('GET', '/api/network/workspace', { token: tokenFor(mentor) });
    assert.equal(r.status, 200);
  });

  await check('consent endpoint still works after validation changes', async () => {
    const r = await request('POST', '/api/privacy/consents', {
      token: tokenFor(founderA),
      body: { purpose: 'INVESTOR_DISCOVERY', granted: true },
    });
    assert.equal(r.status, 201);
  });

  // ---------------------------------------------------------------- PRODUCTION SECRET
  await check('production without strong JWT_SECRET fails fast without printing it', () => {
    const env = { ...process.env, NODE_ENV: 'production' };
    delete env.JWT_SECRET;
    const result = spawnSync(
      process.execPath,
      ['-e', "import('./server/loadEnv.js').then(()=>import('./server/auth.js')).then(()=>{console.log('UNEXPECTED_SUCCESS')}).catch((e)=>{console.error(e.message);process.exit(7)})"],
      { cwd: process.cwd(), env, encoding: 'utf8' }
    );
    assert.equal(result.status, 7);
    assert.match(result.stderr || '', /JWT_SECRET/);
    assert.doesNotMatch((result.stderr || '') + (result.stdout || ''), /replace_with_strong_random_secret/);
    assert.doesNotMatch((result.stderr || '') + (result.stdout || ''), /UNEXPECTED_SUCCESS/);
  });
} catch (err) {
  console.error(err);
} finally {
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL'));
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (failed.length) process.exitCode = 1;
  else console.log(`\nAll ${results.length} Phase 1 security tests passed.`);
}
