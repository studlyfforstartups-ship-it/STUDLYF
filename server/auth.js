import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { find, findOne, upsert, deleteMany, now } from './store.js';

const SECRET_FILE = path.resolve(process.cwd(), 'server/data/.jwt_secret');

function isPlaceholderSecret(value) {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed === 'replace_with_strong_random_secret' ||
    /^(replace[_-]?me|your[_-]|changeme|placeholder|todo|test[_-]?secret)/i.test(trimmed) ||
    trimmed.length < 32
  );
}

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET;

  // Production must never silently fall back to a default, placeholder or
  // generated file secret. Fail fast with a configuration message only.
  if (process.env.NODE_ENV === 'production') {
    if (isPlaceholderSecret(configured)) {
      throw new Error(
        'JWT_SECRET must be set to a strong random value (32+ characters) in production. Startup aborted.'
      );
    }
    return configured.trim();
  }

  // Local development / tests keep the existing file-based fallback.
  if (!isPlaceholderSecret(configured)) return configured.trim();
  if (fs.existsSync(SECRET_FILE)) {
    const fromFile = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (fromFile) return fromFile;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = getJwtSecret();

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role ?? null,
      email: user.email,
      name: user.full_name,
      ver: user.token_version ?? 0,
      jti: crypto.randomUUID(),
    },
    JWT_SECRET,
    { expiresIn: '7d', issuer: 'studylf', audience: 'studylf-web' }
  );
}

export function verifyToken(token) {
  return jwt.verify(String(token), JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'studylf',
    audience: 'studylf-web',
  });
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Server-side logout. Keeps the token invalid until its natural expiry.
 * NOTE: async — callers MUST await this.
 */
export async function revokeToken(token) {
  try {
    const payload = verifyToken(token);
    const expiresAt = new Date((payload.exp || 0) * 1000).toISOString();
    const hash = tokenHash(token);
    await upsert('auth_revocations', { token_hash: hash }, {
      token_hash: hash,
      expires_at: expiresAt,
      revoked_at: now(),
    });
    return true;
  } catch {
    return false;
  }
}

async function isRevoked(token) {
  const row = await findOne('auth_revocations', { token_hash: tokenHash(token) });
  return Boolean(row);
}

async function pruneRevocations() {
  try {
    await deleteMany('auth_revocations', { expires_at: { $lt: now() } });
  } catch {
    // Non-critical cleanup.
  }
}

class AuthError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Single source of authentication truth.
 *
 * Tokens are accepted ONLY from the Authorization header. Query-string tokens
 * are deliberately ignored so JWTs can never leak into URLs, logs or analytics.
 * A supplied-but-invalid/revoked token is rejected rather than silently
 * downgraded to "anonymous".
 */
async function resolveAuthenticatedUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;

  const token = header.slice(7).trim();
  if (!token) {
    throw new AuthError(401, 'INVALID_SESSION', 'Invalid or expired session token');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AuthError(401, 'INVALID_SESSION', 'Invalid or expired session token');
  }
  if (await isRevoked(token)) {
    throw new AuthError(401, 'SESSION_REVOKED', 'Session has been signed out.');
  }
  const user = await findOne('users', { id: payload.sub });
  if (!user) {
    throw new AuthError(401, 'ACCOUNT_MISSING', 'Account no longer exists');
  }
  if ((payload.ver ?? 0) !== (user.token_version ?? 0)) {
    throw new AuthError(401, 'SESSION_INVALIDATED', 'Session has been invalidated.');
  }
  if ((user.account_status || 'active') !== 'active') {
    throw new AuthError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended.');
  }
  return { user, token };
}

function handleAuthError(res, err) {
  if (err instanceof AuthError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  return res.status(401).json({ error: 'Invalid or expired session token', code: 'INVALID_SESSION' });
}

export async function requireAuth(req, res, next) {
  try {
    const auth = await resolveAuthenticatedUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
    }
    req.user = auth.user;
    req.authToken = auth.token;
    next();
  } catch (err) {
    return handleAuthError(res, err);
  }
}

/**
 * For endpoints that are public but expose extra fields to authenticated
 * users. Uses the exact same token verification as requireAuth, so revoked,
 * suspended and invalid sessions are rejected instead of being treated as
 * anonymous. No authorization logic is duplicated in route handlers.
 */
export async function optionalAuth(req, res, next) {
  try {
    const auth = await resolveAuthenticatedUser(req);
    if (auth) {
      req.user = auth.user;
      req.authToken = auth.token;
    }
    next();
  } catch (err) {
    return handleAuthError(res, err);
  }
}

const ADMIN_ROLES = new Set(['admin', 'super_admin', 'content_manager', 'moderator']);

export function isAdminRole(role) {
  return ADMIN_ROLES.has(role);
}

/**
 * Permission-based access control for privileged admin operations.
 *
 * Permissions are derived ONLY from trusted server-side state: the user row
 * loaded by requireAuth (never from request bodies, query strings, or the
 * client). Roles provide a default set and `admin_permissions` can grant
 * additional permissions to an individual administrator. Deny by default.
 */
export const ADMIN_PERMISSIONS = Object.freeze([
  'opportunities.read', 'opportunities.create', 'opportunities.update',
  'opportunities.delete', 'opportunities.publish',
  'grants.read', 'grants.create', 'grants.update', 'grants.delete', 'grants.publish',
  'investors.read', 'investors.create', 'investors.update', 'investors.delete',
  'mentors.read', 'mentors.create', 'mentors.update', 'mentors.delete',
  'founders.read', 'founders.update',
  'users.read', 'users.update',
  'content.read', 'content.update',
  'blogs.read', 'blogs.create', 'blogs.update', 'blogs.delete', 'blogs.publish',
  'audit.read',
  'tags.manage',
  'settings.read', 'settings.update',
]);

const ALL = new Set(ADMIN_PERMISSIONS);

const CONTENT_PERMS = new Set([
  'opportunities.read', 'opportunities.create', 'opportunities.update', 'opportunities.publish',
  'grants.read', 'grants.create', 'grants.update', 'grants.publish',
  'investors.read', 'investors.update',
  'mentors.read', 'mentors.update',
  'content.read', 'content.update',
  'blogs.read', 'blogs.create', 'blogs.update', 'blogs.publish',
  'audit.read', 'settings.read',
]);

const MODERATOR_PERMS = new Set([
  'opportunities.read', 'grants.read', 'investors.read', 'mentors.read',
  'founders.read', 'founders.update',
  'users.read', 'users.update',
  'content.read', 'blogs.read', 'audit.read', 'settings.read',
]);

const ROLE_PERMISSIONS = {
  super_admin: ALL,
  admin: ALL,
  content_manager: CONTENT_PERMS,
  moderator: MODERATOR_PERMS,
};

/**
 * Effective permissions for an authenticated admin user (deny by default).
 * NOTE: async (MongoDB lookup) — ALL callers MUST await this. Do not rely on a
 * synchronous Set return; use `await permissionsForUser(user)` and store the
 * resulting Set (e.g. `req.adminPermissions`) for reuse.
 */
export async function permissionsForUser(user) {
  if (!user || !isAdminRole(user.role)) return new Set();
  const perms = new Set(ROLE_PERMISSIONS[user.role] || []);
  try {
    for (const row of await find('admin_permissions', { user_id: user.id })) {
      if (ALL.has(row.permission)) perms.add(row.permission);
    }
  } catch {
    // If the grants collection is unavailable, fall back to role defaults only.
  }
  return perms;
}

/** Middleware factory: requires authentication, an admin role, and a permission. */
export function requirePermission(...permissions) {
  const needed = new Set(permissions);
  return async (req, res, next) => {
    if (!req.user || !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Admin access required.', code: 'ADMIN_REQUIRED' });
    }
    const perms = req.adminPermissions instanceof Set
      ? req.adminPermissions
      : await permissionsForUser(req.user);
    if (!needed.size || [...needed].every((p) => perms.has(p))) return next();
    return res.status(403).json({
      error: 'You do not have permission to perform this action.',
      code: 'PERMISSION_DENIED',
      required: [...needed],
    });
  };
}

export function requireRole(...roles) {
  const allowed = new Set(roles);
  // Any admin-role requirement also accepts super_admin unless explicitly narrow.
  if (allowed.has('admin')) {
    for (const r of ADMIN_ROLES) allowed.add(r);
  }
  return (req, res, next) => {
    if (!req.user || !allowed.has(req.user.role)) {
      return res.status(403).json({ error: 'Access denied.', code: 'FORBIDDEN' });
    }
    next();
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user || !isAdminRole(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required.', code: 'ADMIN_REQUIRED' });
  }
  next();
}

// Best-effort startup cleanup; errors are intentionally non-fatal.
void pruneRevocations();
