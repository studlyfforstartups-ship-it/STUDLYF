import './loadEnv.js';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';

/**
 * Server-side administrator bootstrap utility.
 *
 * Usage:
 *   npm run admin:create -- --email admin@example.com --name "Admin Name" \
 *     --password "<strong password>" [--role admin|super_admin|content_manager|moderator]
 *
 * This intentionally does NOT create admins through any public API. The role
 * is written directly to the trusted users table by an operator with server
 * access. Existing accounts are never silently escalated.
 */
const args = process.argv.slice(2);
function arg(name) {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 ? args[idx + 1] : '';
}

const email = String(arg('email') || '').trim().toLowerCase();
const name = String(arg('name') || '').trim();
const password = String(arg('password') || '');
const role = String(arg('role') || 'admin').trim().toLowerCase();
const allowed = ['admin', 'super_admin', 'content_manager', 'moderator'];

if (!email || !name || password.length < 12 || !allowed.includes(role)) {
  console.error('Usage: npm run admin:create -- --email <email> --name "<name>" --password "<12+ chars>" [--role admin|super_admin|content_manager|moderator]');
  process.exit(1);
}

initSchema();
const existing = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
if (existing) {
  console.error(`An account already exists for ${email} (role: ${existing.role}). Use the admin portal to change roles; this script will not silently escalate an existing account.`);
  process.exit(1);
}

const now = new Date().toISOString();
const id = `usr-${crypto.randomUUID()}`;
db.prepare(`
  INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified,
    auth_provider, onboarding_completed, token_version, account_status, created_at, updated_at)
  VALUES (?, ?, ?, '', ?, ?, 1, 'email', 1, 0, 'active', ?, ?)
`).run(id, name, email, bcrypt.hashSync(password, 12), role, now, now);

console.log(`Created ${role} account for ${email}. Sign in with email + password to access /adminportal.`);
