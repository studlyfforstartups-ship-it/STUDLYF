import test from 'node:test';
import assert from 'node:assert/strict';
import {
  destinationAfterAuth,
  describeAuthError,
  EMPTY_OTP,
  resendSeconds,
} from '../src/lib/authFlow.js';
import { isValidEmail, normalizeEmail } from '../src/services/api.js';

test('new or role-less users enter onboarding', () => {
  assert.equal(destinationAfterAuth({ role: null }, true, null), '/onboarding');
  assert.equal(destinationAfterAuth({}, false, null), '/onboarding');
});

test('existing users go to their workspace', () => {
  assert.equal(destinationAfterAuth({ role: 'founder' }, false, null), '/workspace/founder');
  assert.equal(destinationAfterAuth({ role: 'investor' }, false, null), '/workspace/investor');
  assert.equal(destinationAfterAuth({ role: 'admin' }, false, null), '/workspace/admin');
});

test('explicit next path is honoured and unsafe paths ignored', () => {
  assert.equal(destinationAfterAuth({ role: 'founder' }, false, '/founders'), '/founders');
  assert.equal(destinationAfterAuth({ role: 'founder' }, false, '//evil.example'), '/workspace/founder');
});

test('resend countdown handles backend timestamps', () => {
  assert.equal(resendSeconds(null), 60);
  assert.equal(resendSeconds(new Date(Date.now() + 5000).toISOString()), 5);
  assert.equal(resendSeconds(new Date(Date.now() - 5000).toISOString()), 0);
});

test('auth errors are described for invalid, expired and network cases', () => {
  assert.match(describeAuthError({ code: 'INVALID_CODE' }), /invalid or has expired/i);
  assert.match(describeAuthError({ code: 'NETWORK_ERROR' }), /connection/i);
  assert.match(describeAuthError({ code: 'OTP_RESEND_COOLDOWN' }), /wait/i);
});

test('email helpers normalise and validate', () => {
  assert.equal(normalizeEmail('  Founder@Example.com '), 'founder@example.com');
  assert.equal(isValidEmail('name@example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(EMPTY_OTP.length, 6);
});
