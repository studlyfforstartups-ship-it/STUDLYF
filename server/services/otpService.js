import crypto from 'node:crypto';
import { getJwtSecret } from '../auth.js';
import { findOne, insertOne, updateOne, deleteOne, deleteMany, count, newId, now } from '../store.js';
import { email as validateEmail } from '../validation.js';
import { buildAuthResponse } from '../onboarding.js';
import { sendTransactionalEmail } from './emailService.js';
import { buildOtpEmail } from './otpEmail.js';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const OTP_REQUEST_WINDOW_MS = 60 * 60 * 1000;
export const OTP_MAX_PER_IP_PER_WINDOW = 20;

const COLLECTION = 'email_otps';

class OtpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function isOtpError(err) {
  return err instanceof OtpError;
}

let emailSender = sendTransactionalEmail;

export function setOtpEmailSender(sender) {
  emailSender = typeof sender === 'function' ? sender : sendTransactionalEmail;
}

export function resetOtpEmailSender() {
  emailSender = sendTransactionalEmail;
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`${getJwtSecret()}:${String(ip || 'unknown')}`).digest('hex');
}

function hashOtp(code, salt) {
  return crypto.scryptSync(`${code}:${getJwtSecret()}`, Buffer.from(salt, 'hex'), 32).toString('hex');
}

function sameHash(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

const invalidCode = () => new OtpError(400, 'INVALID_CODE', 'Invalid or expired verification code.');
const rateLimited = (message) => new OtpError(429, 'RATE_LIMITED', message);

async function resolveVerifiedUser(normalizedEmail) {
  const timestamp = now();
  let user = await findOne('users', { email: normalizedEmail });
  if (user) {
    await updateOne('users', { id: user.id }, { $set: { email_verified: 1, updated_at: timestamp } });
    return user;
  }

  const userId = newId('usr');
  const localPart = normalizedEmail.split('@')[0].replace(/[._+-]+/g, ' ').trim().slice(0, 80);
  await insertOne('users', {
    id: userId,
    full_name: localPart || 'STUDLYF member',
    email: normalizedEmail,
    phone: '',
    password_hash: null,
    role: null,
    email_verified: 1,
    auth_provider: 'email',
    provider_account_id: null,
    onboarding_completed: 0,
    token_version: 0,
    account_status: 'active',
    avatar_url: '',
    created_at: timestamp,
    updated_at: timestamp,
  });
  await insertOne('audit_logs', {
    id: newId('aud'),
    actor_user_id: userId,
    actor_role: 'unassigned',
    action: 'USER_REGISTERED_EMAIL_OTP',
    target_type: 'user',
    target_id: userId,
    metadata_json: '{}',
    created_at: timestamp,
  });
  return findOne('users', { id: userId });
}

export async function requestOtp({ email, ip = 'unknown' }) {
  const normalizedEmail = validateEmail(email, 'email', { required: true });
  const ipHash = hashIp(ip);
  const current = now();
  const windowStart = new Date(Date.now() - OTP_REQUEST_WINDOW_MS).toISOString();

  const ipRequests = await count(COLLECTION, { ip_hash: ipHash, created_at: { $gte: windowStart } });
  if (ipRequests >= OTP_MAX_PER_IP_PER_WINDOW) {
    throw rateLimited('Too many verification requests. Please try again later.');
  }

  const existing = await findOne(COLLECTION, { email: normalizedEmail });
  if (existing) {
    if (existing.resend_available_at && new Date(existing.resend_available_at) > new Date(current)) {
      throw new OtpError(429, 'OTP_RESEND_COOLDOWN', 'Please wait a moment before requesting another code.');
    }
    const recent = (existing.request_timestamps || []).filter((stamp) => stamp >= windowStart);
    if (recent.length >= OTP_MAX_REQUESTS_PER_WINDOW) {
      throw rateLimited('Too many verification requests for this email. Please try again later.');
    }
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const salt = crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  const resendAvailableAt = new Date(Date.now() + OTP_RESEND_COOLDOWN_MS).toISOString();
  const timestamps = [...(existing?.request_timestamps || []).filter((stamp) => stamp >= windowStart), current];

  const record = {
    id: existing?.id || newId('otp'),
    email: normalizedEmail,
    ip_hash: ipHash,
    otp_hash: hashOtp(code, salt),
    salt,
    created_at: current,
    updated_at: current,
    expires_at: expiresAt,
    resend_available_at: resendAvailableAt,
    attempts: 0,
    request_count: (existing?.request_count || 0) + 1,
    request_timestamps: timestamps,
    consumed_at: null,
    verified_at: null,
  };

  if (existing) {
    const claimed = await updateOne(
      COLLECTION,
      { id: existing.id, email: normalizedEmail, $or: [{ resend_available_at: null }, { resend_available_at: { $lte: current } }] },
      { $set: record }
    );
    if (claimed.matchedCount !== 1) {
      throw new OtpError(429, 'OTP_RESEND_COOLDOWN', 'Please wait a moment before requesting another code.');
    }
  } else {
    try {
      await insertOne(COLLECTION, record);
    } catch {
      throw rateLimited('Too many verification requests for this email. Please try again later.');
    }
  }

  const template = buildOtpEmail({ code, expiresAt, ttlMinutes: OTP_TTL_MS / 60000 });
  const delivered = await emailSender({
    eventType: 'email_otp',
    to: normalizedEmail,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (!delivered || delivered.sent !== true) {
    await deleteOne(COLLECTION, { id: record.id });
    throw new OtpError(503, 'EMAIL_DELIVERY_FAILED', 'Unable to send the verification code. Please try again.');
  }

  return { ok: true, resendAvailableAt };
}

export async function verifyOtp({ email, code, ip = 'unknown' }) {
  const normalizedEmail = validateEmail(email, 'email', { required: true });
  const digits = typeof code === 'string' ? code.trim() : '';
  if (!/^\d{6}$/.test(digits)) throw invalidCode();

  const current = now();
  const record = await findOne(COLLECTION, { email: normalizedEmail });
  if (!record || record.consumed_at || !record.otp_hash || !record.salt) throw invalidCode();
  if (new Date(record.expires_at) <= new Date(current)) throw invalidCode();

  if (!sameHash(record.otp_hash, hashOtp(digits, record.salt))) {
    const counted = await updateOne(
      COLLECTION,
      { id: record.id, consumed_at: null, attempts: { $lt: OTP_MAX_ATTEMPTS } },
      { $inc: { attempts: 1 }, $set: { updated_at: current } }
    );
    if (counted.matchedCount !== 1) throw invalidCode();
    const refreshed = await findOne(COLLECTION, { id: record.id });
    if ((refreshed?.attempts || 0) >= OTP_MAX_ATTEMPTS) {
      await updateOne(COLLECTION, { id: record.id, consumed_at: null }, { $set: { consumed_at: now() } });
    }
    throw invalidCode();
  }

  const consumed = await updateOne(
    COLLECTION,
    { id: record.id, consumed_at: null, expires_at: { $gt: current }, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    {
      $set: { consumed_at: current, verified_at: current, updated_at: current },
      $unset: { otp_hash: '', salt: '' },
    }
  );
  if (consumed.matchedCount !== 1) throw invalidCode();

  const user = await resolveVerifiedUser(normalizedEmail);
  return { email: normalizedEmail, ...(await buildAuthResponse(user)) };
}

export async function pruneOtpRecords() {
  try {
    await deleteMany(COLLECTION, { expires_at: { $lt: now() } });
  } catch {
    return;
  }
}
