import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { db } from './db.js';
import { isStrongProductionJwtSecret, PRODUCTION_JWT_MIN_LENGTH } from './dbConfig.js';

const SECRET_FILE = path.resolve(process.cwd(), 'server/data/.jwt_secret');

function getJwtSecret() {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (process.env.NODE_ENV === 'production') {
    if (!isStrongProductionJwtSecret(configured)) {
      throw new Error(
        `PRODUCTION_CONFIG_ERROR: JWT_SECRET must be a strong production value (at least ${PRODUCTION_JWT_MIN_LENGTH} characters, not a placeholder).`
      );
    }
    return configured;
  }
  if (configured && configured !== 'replace_with_strong_random_secret') {
    return configured;
  }
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = getJwtSecret();

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, name: user.full_name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = verifyToken(String(token));
    const user = await db
      .prepare('SELECT id, full_name, email, phone, role, email_verified, avatar_url, username, created_at FROM users WHERE id = ?')
      .get(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access restricted to role: ${roles.join(' or ')}` });
    }
    next();
  };
}
