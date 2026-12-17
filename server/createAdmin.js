import './loadEnv.js';
import bcrypt from 'bcryptjs';
import { connectMongo, closeMongo } from './mongo.js';
import { findOne, insertOne, newId, now } from './store.js';

/**
 * Server-side administrator bootstrap utility (MongoDB-backed).
 *
 * Usage:
 *   npm run admin:create -- --email admin@example.com --name "Admin Name" \
 *     --password "<strong password>" [--role admin|super_admin|content_manager|moderator]
 *
 * This intentionally does NOT create admins through any public API. The role
 * is written directly to the trusted users collection by an operator with
 * server access. Existing accounts are never silently escalated.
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

try {
  await connectMongo();
  const existing = await findOne('users', { email });
  if (existing) {
    console.error(`An account already exists for ${email} (role: ${existing.role}). Use the admin portal to change roles; this script will not silently escalate an existing account.`);
    await closeMongo();
    process.exit(1);
  }

  const timestamp = now();
  await insertOne('users', {
    id: newId('usr'),
    full_name: name,
    email,
    phone: '',
    password_hash: bcrypt.hashSync(password, 12),
    role,
    email_verified: 1,
    auth_provider: 'email',
    provider_account_id: null,
    onboarding_completed: 1,
    token_version: 0,
    account_status: 'active',
    created_at: timestamp,
    updated_at: timestamp,
  });

  console.log(`Created ${role} account for ${email}. Sign in with email + password to access /adminportal.`);
  await closeMongo();
} catch (err) {
  console.error(`Admin bootstrap failed: ${err?.message || 'unknown error'}`);
  await closeMongo().catch(() => {});
  process.exit(1);
}
