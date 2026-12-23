import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';

/**
 * Idempotent admin account setup.
 *
 * Credentials are supplied only at runtime through environment variables and
 * are never written to source, .env, or any response. Only a bcrypt hash is
 * stored in the database.
 *
 *   STUDLYF_ADMIN_USERNAME=<username> STUDLYF_ADMIN_PASSWORD=<password> npm run seed:admin
 */
export async function seedAdminAccount() {
  const username = (process.env.STUDLYF_ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.STUDLYF_ADMIN_PASSWORD || '';

  if (!username || !password) {
    throw new Error('Set STUDLYF_ADMIN_USERNAME and STUDLYF_ADMIN_PASSWORD in the environment.');
  }
  if (!/^[a-z0-9_.-]{3,64}$/.test(username)) {
    throw new Error('Invalid username format.');
  }
  if (password.length < 8) {
    throw new Error('Admin password must be at least 8 characters.');
  }

  await initSchema();
  const email = `${username}@studylf.in`;
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(password, 12);
  const existing = await db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1')
    .get(username, email);

  if (existing) {
    await db.prepare(`
      UPDATE users
      SET username = ?, full_name = 'STUDLYF Admin', role = 'admin',
          email_verified = 1, password_hash = ?
      WHERE id = ?
    `).run(username, passwordHash, existing.id);
    console.log('Admin account updated for username: ' + username);
    return existing.id;
  }

  const id = `usr-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, username, created_at)
    VALUES (?, 'STUDLYF Admin', ?, '', ?, 'admin', 1, ?, ?)
  `).run(id, email, passwordHash, username, now);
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
