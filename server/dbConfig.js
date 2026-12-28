/**
 * Central production configuration and database backend selection.
 *
 * Production (NODE_ENV=production) strictly requires MongoDB Atlas plus
 * server-side secrets and never falls back to SQLite. Local development and
 * tests may use SQLite when MONGODB_URI is absent.
 */
const isProduction = process.env.NODE_ENV === 'production';
const rawUri = (process.env.MONGODB_URI || '').trim();
const mongoDbName = (process.env.MONGODB_DB_NAME || '').trim();
const mongoConfigured = Boolean(rawUri && !rawUri.includes('<') && mongoDbName);

export const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN || 'https://studlyf-five.vercel.app').trim();
export const MONGODB_URI = rawUri;
export const MONGODB_DB_NAME = mongoDbName;
export const DB_BACKEND = mongoConfigured ? 'mongodb' : 'sqlite';
export const IS_PRODUCTION = isProduction;

export function assertProductionConfig() {
  if (!isProduction) return;
  const missing = [];
  if (!mongoConfigured) missing.push('MONGODB_URI and MONGODB_DB_NAME');
  const jwt = (process.env.JWT_SECRET || '').trim();
  if (!jwt || jwt === 'replace_with_strong_random_secret' || jwt === 'studlyff-2026') {
    missing.push('JWT_SECRET (strong production value)');
  }
  if (!(process.env.FRONTEND_ORIGIN || '').trim()) missing.push('FRONTEND_ORIGIN');
  if (!(process.env.GOOGLE_CLIENT_ID || '').trim()) missing.push('GOOGLE_CLIENT_ID');
  if (missing.length) {
    throw new Error(
      `PRODUCTION_CONFIG_ERROR: missing or invalid required environment variables: ${missing.join(', ')}. ` +
      'Production requires MongoDB Atlas and must not fall back to SQLite or an ephemeral JWT secret.'
    );
  }
}

assertProductionConfig();
