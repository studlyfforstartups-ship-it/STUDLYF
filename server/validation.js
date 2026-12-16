/**
 * Lightweight, dependency-free server-side input validation.
 *
 * Validation errors carry an HTTP 4xx status and a stable code so the central
 * Express error handler in index.js can return a clean, non-leaking response.
 * No client-side check is ever trusted.
 */

export class ValidationError extends Error {
  constructor(message, code = 'INVALID_INPUT') {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
    this.code = code;
  }
}

export function fail(message, code) {
  throw new ValidationError(message, code);
}

export function isClientError(err) {
  return Boolean(err && err.status >= 400 && err.status < 500);
}

export function clientErrorResponse(err) {
  return {
    error: err.message || 'Invalid request.',
    code: err.code || 'INVALID_INPUT',
  };
}

export function requireBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    fail('Request body must be a JSON object.');
  }
  return body;
}

/** Trimmed string with type, required-state and maximum-length checks. */
export function text(value, field, { required = false, max = 500, min = 0 } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(`${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') fail(`${field} must be a string.`);
  const trimmed = value.trim();
  if (required && !trimmed) fail(`${field} is required.`);
  if (trimmed.length < min) fail(`${field} must be at least ${min} characters.`);
  if (trimmed.length > max) fail(`${field} must be ${max} characters or fewer.`);
  return trimmed;
}

/** Optional string: returns null when absent/blank so COALESCE-style updates are safe. */
export function optionalText(value, field, max = 500) {
  const result = text(value, field, { max });
  return result || null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function email(value, field = 'Email', { required = false } = {}) {
  const result = text(value, field, { required, max: 254 });
  if (!result) return '';
  if (!EMAIL_RE.test(result)) fail('Please provide a valid email address.', 'INVALID_EMAIL');
  return result.toLowerCase();
}

const PHONE_RE = /^[+\d][\d\s().-]{5,29}$/;

export function phone(value, field = 'Phone') {
  if (value === undefined || value === null || value === '') return '';
  const result = text(value, field, { max: 30 });
  if (!PHONE_RE.test(result)) fail('Please provide a valid phone number.', 'INVALID_PHONE');
  return result;
}

/**
 * Accepts http(s) URLs. Bare domains (e.g. "example.com/path") are accepted for
 * backward compatibility but are never converted into an executable scheme.
 * The original string is returned so existing stored values are not rewritten.
 */
export function url(value, field, { required = false, max = 1000 } = {}) {
  const result = text(value, field, { required, max });
  if (!result) return '';
  if (/\s/.test(result)) fail(`${field} must be a valid URL.`, 'INVALID_URL');
  const candidate = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(result) ? result : `https://${result}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    fail(`${field} must be a valid URL.`, 'INVALID_URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    fail(`${field} must use http or https.`, 'INVALID_URL');
  }
  if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
    fail(`${field} must be a valid URL.`, 'INVALID_URL');
  }
  return result;
}

/** Like url(), but returns a normalised https:// URL (used where the DB stores the URL). */
export function normalizedUrl(value, field, options = {}) {
  const result = url(value, field, options);
  if (!result) return '';
  return /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(result) ? result : `https://${result}`;
}

export function year(value, field = 'Founding year') {
  if (value === undefined || value === null || value === '') return null;
  const numeric = Number(value);
  const current = new Date().getFullYear();
  if (!Number.isInteger(numeric) || numeric < 1800 || numeric > current + 5) {
    fail(`${field} must be a year between 1800 and ${current + 5}.`, 'INVALID_YEAR');
  }
  return numeric;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/;

/** Returns a validated ISO date/datetime string. Never throws a native RangeError. */
export function isoDate(value, field, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') fail(`${field} must be a date string.`);
  const result = value.trim();
  if (result.length > 40 || (!DATE_ONLY_RE.test(result) && !ISO_DATE_RE.test(result))) {
    fail(`${field} must be a valid ISO date (YYYY-MM-DD) or datetime.`, 'INVALID_DATE');
  }
  const parsed = new Date(result);
  if (Number.isNaN(parsed.getTime())) {
    fail(`${field} must be a valid date.`, 'INVALID_DATE');
  }
  if (DATE_ONLY_RE.test(result) && parsed.toISOString().slice(0, 10) !== result) {
    fail(`${field} must be a valid calendar date.`, 'INVALID_DATE');
  }
  return result;
}

export function enumValue(value, allowed, field, fallback = '') {
  if (value === undefined || value === null || value === '') return fallback;
  const result = typeof value === 'string' ? value.trim() : '';
  if (!allowed.includes(result)) fail(`${field} has an invalid value.`, 'INVALID_ENUM');
  return result;
}

export function stringArray(value, field, { maxItems = 20, maxLength = 100 } = {}) {
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string' && value.trim()
      ? value.split(',')
      : [];
  if (raw.length > maxItems) fail(`${field} cannot contain more than ${maxItems} entries.`);
  return raw.map((entry) => text(entry, field, { max: maxLength })).filter(Boolean);
}

export function integerInRange(value, field, { min, max, fallback = null }) {
  if (value === undefined || value === null || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < min || numeric > max) {
    fail(`${field} must be a number between ${min} and ${max}.`, 'INVALID_RANGE');
  }
  return numeric;
}
