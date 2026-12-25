import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';
import { ADMIN_PASSWORD, ADMIN_USERNAME } from './adminConfig.js';

/**
 * Idempotent Admin Portal account setup using server-side configuration.
 *
 * Credentials are defined in server/adminConfig.js (backend only). No
 * STUDLYF_ADMIN_* environment variables are required. Only a bcrypt hash of
 * the configured password is stored in the database; the password itself is
 * never written to the database, API responses, or logs.
 *
 *   npm run seed:admin
 */

/**
 * Guarantees exactly one admin account: the configured canonical account.
 * Legacy extra bcrypt-password admins are demoted (never deleted) so user
 * data stays intact while admin privileges remain exclusive to one login.
 */
async function enforceSingleAdmin(canonicalId) {
  const demoted = (await db
    .prepare("UPDATE users SET role = NULL WHERE role = 'admin' AND id != ? AND password_hash LIKE '$2%'")
    .run(canonicalId)).changes;
  if (demoted > 0) {
    console.log(`Demoted ${demoted} legacy extra admin account(s) to preserve single-admin policy.`);
  }
}

export async function seedAdminAccount() {
  const username = ADMIN_USERNAME.trim().toLowerCase();
  const password = ADMIN_PASSWORD;

  if (!/^[a-z0-9_.-]{3,64}$/.test(username)) {
    throw new Error('Invalid admin username configuration.');
  }
  if (password.length < 8) {
    throw new Error('Invalid admin password configuration.');
  }

  await initSchema();
  const email = `${username}@studylf.in`;
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(password, 12);
  const existing = await db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ? ORDER BY CASE WHEN username = ? THEN 0 ELSE 1 END LIMIT 1')
    .get(username, email, username);

  if (existing) {
    await db.prepare(`
      UPDATE users
      SET username = ?, email = ?, full_name = 'STUDLYF Admin', role = 'admin',
          email_verified = 1, password_hash = ?
      WHERE id = ?
    `).run(username, email, passwordHash, existing.id);
    await enforceSingleAdmin(existing.id);
    console.log('Admin account updated for username: ' + username);
    return existing.id;
  }

  const id = `usr-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, username, created_at)
    VALUES (?, 'STUDLYF Admin', ?, '', ?, 'admin', 1, ?, ?)
  `).run(id, email, passwordHash, username, now);
  await enforceSingleAdmin(id);
  console.log('Admin account created for username: ' + username);
  return id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await seedAdminAccount();
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
