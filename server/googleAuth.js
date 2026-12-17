import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const VALID_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

let cachedKeys = null;
let cacheExpiresAt = 0;

function parseMaxAge(cacheControl) {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  return match ? Math.max(60, Number(match[1])) : 3600;
}

async function fetchGoogleJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedKeys && now < cacheExpiresAt) {
    return cachedKeys;
  }

  const res = await fetch(GOOGLE_JWKS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public keys (${res.status}).`);
  }

  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) {
    throw new Error('Invalid Google JWKS response.');
  }

  const maxAgeSec = parseMaxAge(res.headers.get('cache-control'));
  cachedKeys = data.keys;
  cacheExpiresAt = now + maxAgeSec * 1000;
  return cachedKeys;
}

/**
 * Cryptographically verifies a Google OpenID Connect ID token against Google's
 * official JWKS, validating signature, issuer, audience, expiration, and email_verified.
 */
async function verifyGoogleIdTokenImpl(idToken, expectedClientId) {
  if (!expectedClientId) {
    const err = new Error('Google OAuth is not configured on the server (missing GOOGLE_CLIENT_ID).');
    err.code = 'GOOGLE_OAUTH_NOT_CONFIGURED';
    throw err;
  }

  if (typeof idToken !== 'string' || idToken.split('.').length !== 3) {
    const err = new Error('Invalid Google ID token format.');
    err.code = 'INVALID_GOOGLE_TOKEN';
    throw err;
  }

  const decoded = jwt.decode(idToken, { complete: true });
  const kid = decoded?.header?.kid;
  const alg = decoded?.header?.alg;

  if (!kid || alg !== 'RS256') {
    const err = new Error('Invalid Google token header.');
    err.code = 'INVALID_GOOGLE_TOKEN';
    throw err;
  }

  let keys = await fetchGoogleJwks(false);
  let jwk = keys.find((k) => k.kid === kid);

  if (!jwk) {
    // Key rotation fallback: refresh JWKS once
    keys = await fetchGoogleJwks(true);
    jwk = keys.find((k) => k.kid === kid);
  }

  if (!jwk) {
    const err = new Error('Unable to verify Google token signing key.');
    err.code = 'INVALID_GOOGLE_TOKEN';
    throw err;
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });

  let payload;
  try {
    payload = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      audience: expectedClientId,
      issuer: VALID_ISSUERS,
    });
  } catch (verifyErr) {
    const isExpired = verifyErr?.name === 'TokenExpiredError';
    const err = new Error(
      isExpired
        ? 'Your Google sign-in session expired. Please try again.'
        : 'Invalid Google credentials.'
    );
    err.code = isExpired ? 'GOOGLE_TOKEN_EXPIRED' : 'INVALID_GOOGLE_TOKEN';
    throw err;
  }

  if (!payload?.sub || !payload?.email || payload.email_verified !== true) {
    const err = new Error('Google account email is not verified.');
    err.code = 'GOOGLE_EMAIL_UNVERIFIED';
    throw err;
  }

  return {
    googleId: String(payload.sub),
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.email.split('@')[0]).trim(),
    picture: typeof payload.picture === 'string' ? payload.picture : '',
    emailVerified: true,
  };
}

let tokenVerifier = verifyGoogleIdTokenImpl;

export function setGoogleTokenVerifier(verifier) {
  tokenVerifier = typeof verifier === 'function' ? verifier : verifyGoogleIdTokenImpl;
}

export function resetGoogleTokenVerifier() {
  tokenVerifier = verifyGoogleIdTokenImpl;
}

export async function verifyGoogleIdToken(idToken, expectedClientId) {
  return tokenVerifier(idToken, expectedClientId);
}
