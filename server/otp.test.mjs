import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';


process.env.NODE_ENV = 'test';
process.env.MONGODB_TEST_MODE = '1';
process.env.MONGODB_DB_NAME = 'studylf-otp-test';
process.env.JWT_SECRET = 'test-only-secret-not-used-in-production-1234567890';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-otp-'));
process.env.STUDLY_UPLOAD_DIR = path.join(tmpDir, 'uploads');
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.VITE_GOOGLE_CLIENT_ID;

let googleMode = 'error';
let googleIdentity = {
  googleId: 'google-otp-test',
  email: 'google-otp@test.local',
  name: 'Google Test User',
  picture: '',
  emailVerified: true,
};

const { app } = await import('./index.js');
const { setGoogleTokenVerifier, resetGoogleTokenVerifier } = await import('./googleAuth.js');

setGoogleTokenVerifier(async (_credential, clientId) => {
  if (!clientId) {
    throw Object.assign(new Error('Google sign-in is not configured.'), {
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
    });
  }
  if (googleMode !== 'ok') {
    throw Object.assign(new Error('Invalid Google token.'), { code: 'INVALID_GOOGLE_TOKEN' });
  }
  return googleIdentity;
});
const { findOne, updateOne, count, now } = await import('./store.js');
const { signToken } = await import('./auth.js');
const { isMongoTestMode, closeMongo } = await import('./mongo.js');
const otp = await import('./services/otpService.js');
const { buildOtpEmail } = await import('./services/otpEmail.js');

const sent = [];
let deliveryMode = 'ok';
otp.setOtpEmailSender(async (message) => {
  sent.push(message);
  if (deliveryMode === 'fail') return { sent: false, status: 'failed', error: 'mock provider failure' };
  return { sent: true, status: 'sent', provider: 'resend', messageId: `mock-${sent.length}` };
});

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function request(method, url, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  return { status: res.status, data };
}

const codeFromLastEmail = () => {
  const message = sent[sent.length - 1];
  const match = message?.text?.match(/Code: (\d{6})/);
  if (!match) throw new Error('Mocked OTP email did not contain a 6-digit code.');
  return match[1];
};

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

let otpUserId;
try {
  await check('tests run against the MongoDB-compatible store, never SQLite', () => {
    assert.equal(isMongoTestMode(), true);
  });

  await check('valid OTP request stores only a hash, sends a branded email and returns same message', async () => {
    const r = await request('POST', '/api/auth/request-otp', { body: { email: 'OTP-A@Test.Local' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.ok, true);
    assert.equal(r.data.message, 'If the address is eligible, a verification code has been sent.');
    assert.equal(sent.length, 1);

    const code = codeFromLastEmail();
    assert.match(code, /^\d{6}$/);
    assert.equal(sent[0].subject, 'Your STUDYLF verification code');
    assert.match(sent[0].text, /Never share this code/);
    assert.match(sent[0].html, /STUDYLF/);
    assert.match(sent[0].html, /expires in <strong>10 minutes/);

    const record = await findOne('email_otps', { email: 'otp-a@test.local' });
    assert.ok(record);
    assert.equal(record.email, 'otp-a@test.local');
    assert.ok(record.otp_hash && record.otp_hash !== code);
    assert.ok(record.salt);
    assert.ok(!JSON.stringify(record).includes(code));
    assert.ok(record.created_at);
    assert.ok(record.expires_at);
    assert.ok(record.resend_available_at);
    assert.equal(record.attempts, 0);
    assert.equal(record.request_count, 1);
    assert.equal(record.consumed_at, null);
    const ttl = Date.parse(record.expires_at) - Date.parse(record.created_at);
    assert.ok(ttl >= 599000 && ttl <= 601000);
  });

  await check('incorrect OTP fails with a generic error', async () => {
    const code = codeFromLastEmail();
    const wrong = code === '000000' ? '111111' : '000000';
    const r = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-a@test.local', code: wrong } });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_CODE');
    assert.equal(r.data.error, 'Invalid or expired verification code.');
    const record = await findOne('email_otps', { email: 'otp-a@test.local' });
    assert.equal(record.attempts, 1);
  });

  await check('correct OTP authenticates the user and lands on role selection', async () => {
    const r = await request('POST', '/api/auth/verify-otp', {
      body: { email: 'otp-a@test.local', code: codeFromLastEmail() },
    });
    assert.equal(r.status, 200);
    assert.ok(r.data.token);
    assert.equal(r.data.user.email, 'otp-a@test.local');
    assert.equal(r.data.user.auth_provider, 'email');
    assert.equal(r.data.user.email_verified, true);
    assert.equal(r.data.onboarding.nextStep, 'role');
    assert.equal(r.data.onboarding.completed, false);
    otpUserId = r.data.user.id;
    assert.ok(!JSON.stringify(r.data).includes(codeFromLastEmail()));
  });

  await check('existing role-selection flow is reachable with the OTP session', async () => {
    const user = await findOne('users', { id: otpUserId });
    const status = await request('GET', '/api/onboarding/status', { token: signToken(user) });
    assert.equal(status.status, 200);
    assert.equal(status.data.onboarding.nextStep, 'role');
  });

  await check('verified OTP cannot be replayed and its hash is removed', async () => {
    const code = codeFromLastEmail();
    const r = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-a@test.local', code } });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_CODE');
    const record = await findOne('email_otps', { email: 'otp-a@test.local' });
    assert.ok(record.consumed_at);
    assert.equal(record.otp_hash, undefined);
    assert.equal(record.salt, undefined);
  });

  await check('expired OTP is rejected', async () => {
    await request('POST', '/api/auth/request-otp', { body: { email: 'otp-expired@test.local' } });
    const code = codeFromLastEmail();
    await updateOne('email_otps', { email: 'otp-expired@test.local' }, { $set: { expires_at: new Date(Date.now() - 1000).toISOString() } });
    const r = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-expired@test.local', code } });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_CODE');
  });

  await check('more than five incorrect attempts blocks the OTP permanently', async () => {
    await request('POST', '/api/auth/request-otp', { body: { email: 'otp-attempts@test.local' } });
    const code = codeFromLastEmail();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const r = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-attempts@test.local', code: wrong } });
      assert.equal(r.status, 400);
    }
    const blocked = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-attempts@test.local', code } });
    assert.equal(blocked.status, 400);
    const record = await findOne('email_otps', { email: 'otp-attempts@test.local' });
    assert.equal(record.attempts, 5);
    assert.ok(record.consumed_at);
  });

  await check('resend cooldown and repeated resend rate limits are enforced', async () => {
    await request('POST', '/api/auth/request-otp', { body: { email: 'otp-resend@test.local' } });
    const immediate = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-resend@test.local' } });
    assert.equal(immediate.status, 429);
    assert.equal(immediate.data.code, 'OTP_RESEND_COOLDOWN');

    const firstCode = codeFromLastEmail();
    for (let index = 0; index < 4; index += 1) {
      await updateOne('email_otps', { email: 'otp-resend@test.local' }, { $set: { resend_available_at: new Date(Date.now() - 1000).toISOString() } });
      const r = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-resend@test.local' } });
      assert.equal(r.status, 200);
    }
    const excessive = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-resend@test.local' } });
    assert.equal(excessive.status, 429);
    const record = await findOne('email_otps', { email: 'otp-resend@test.local' });
    assert.equal(record.request_count, 5);
    const stale = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-resend@test.local', code: firstCode } });
    assert.equal(stale.status, 400);
  });

  await check('invalid email and malformed codes are rejected', async () => {
    const r = await request('POST', '/api/auth/request-otp', { body: { email: 'not-an-email' } });
    assert.equal(r.status, 400);
    assert.equal(r.data.code, 'INVALID_EMAIL');
    const bad = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-a@test.local', code: '12345' } });
    assert.equal(bad.status, 400);
    assert.equal(bad.data.code, 'INVALID_CODE');
  });

  await check('email enumeration is prevented for known and unknown addresses', async () => {
    await import('./store.js').then((store) => store.insertOne('users', {
      id: 'otp-existing-user',
      full_name: 'Existing User',
      email: 'otp-existing@test.local',
      password_hash: 'x',
      role: null,
      email_verified: 1,
      auth_provider: 'email',
      onboarding_completed: 0,
      token_version: 0,
      account_status: 'active',
      created_at: now(),
      updated_at: now(),
    }));
    const known = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-existing@test.local' } });
    const unknown = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-unknown@test.local' } });
    assert.equal(known.status, unknown.status);
    assert.equal(known.data.ok, unknown.data.ok);
    assert.equal(known.data.message, unknown.data.message);
    assert.ok(Boolean(known.data.resendAvailableAt) === Boolean(unknown.data.resendAvailableAt));
    const wrongKnown = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-existing@test.local', code: '111111' } });
    const wrongUnknown = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-unknown@test.local', code: '111111' } });
    assert.deepEqual(wrongKnown, wrongUnknown);
  });

  await check('email provider failure is handled safely and leaves no usable OTP', async () => {
    deliveryMode = 'fail';
    const r = await request('POST', '/api/auth/request-otp', { body: { email: 'otp-fail@test.local' } });
    deliveryMode = 'ok';
    assert.equal(r.status, 503);
    assert.equal(r.data.code, 'EMAIL_DELIVERY_FAILED');
    assert.equal(await findOne('email_otps', { email: 'otp-fail@test.local' }), null);
  });

  await check('Google OAuth config and verification failures still behave correctly', async () => {
    const unconfigured = await request('POST', '/api/auth/google', { body: { credential: 'any' } });
    assert.equal(unconfigured.status, 503);
    assert.equal(unconfigured.data.code, 'GOOGLE_OAUTH_NOT_CONFIGURED');

    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    googleMode = 'error';
    const invalid = await request('POST', '/api/auth/google', { body: { credential: 'bad-token' } });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.data.code, 'INVALID_GOOGLE_TOKEN');
  });

  await check('Google OAuth user reaches the existing role board', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    googleMode = 'ok';
    googleIdentity = { googleId: 'google-new-user', email: 'google-otp@test.local', name: 'Google Test User', picture: '', emailVerified: true };
    const r = await request('POST', '/api/auth/google', { body: { credential: 'valid-mock-token' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.user.auth_provider, 'google');
    assert.equal(r.data.user.email_verified, true);
    assert.equal(r.data.onboarding.nextStep, 'role');
    assert.equal(await count('users', { email: 'google-otp@test.local' }), 1);
  });

  await check('Google sign-in with a verified OTP email links the same account', async () => {
    googleMode = 'ok';
    googleIdentity = { googleId: 'google-linked-user', email: 'otp-a@test.local', name: 'Google Test User', picture: '', emailVerified: true };
    const r = await request('POST', '/api/auth/google', { body: { credential: 'valid-mock-token' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.user.id, otpUserId);
    assert.equal(await count('users', { email: 'otp-a@test.local' }), 1);
    const linked = await findOne('users', { id: otpUserId });
    assert.equal(linked.google_id, 'google-linked-user');
  });

  await check('no duplicate account is created by repeated OTP verification', async () => {
    assert.equal(await count('users', { email: 'otp-a@test.local' }), 1);
    assert.equal(await count('users', { email: 'google-otp@test.local' }), 1);
  });

  await check('no OTP, API key or secret is exposed in API responses or the email body', async () => {
    await request('POST', '/api/auth/request-otp', { body: { email: 'otp-secrecy@test.local' } });
    const code = codeFromLastEmail();
    const verify = await request('POST', '/api/auth/verify-otp', { body: { email: 'otp-secrecy@test.local', code } });
    const payload = JSON.stringify({ sent, verify: verify.data });
    assert.ok(!JSON.stringify(verify.data).includes(code));
    assert.ok(!Object.keys(verify.data).some((key) => /key|secret|token/i.test(key) && key !== 'token'));
    const configuredKey = process.env.RESEND_API_KEY;
    if (configuredKey) assert.ok(!payload.includes(configuredKey));
    assert.ok(!JSON.stringify(buildOtpEmail({ code: '123456' })).includes('Bearer'));
  });

  await check('production MongoDB configuration remains mandatory', async () => {
    const { requireMongoConfig } = await import('./mongo.js');
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    assert.throws(() => requireMongoConfig(), /MONGODB_URI|MONGODB_DB_NAME/);
    process.env.NODE_ENV = previous;
  });
} catch {
  process.exitCode = 1;
} finally {
  await new Promise((resolve) => server.close(resolve));
  await closeMongo();
  resetGoogleTokenVerifier();
  otp.resetOtpEmailSender();
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(results.join('\n'));
  if (results.some((entry) => entry.startsWith('FAIL'))) process.exitCode = 1;
  else console.log(`\nAll ${results.length} email OTP tests passed (mocked email provider).`);
}
