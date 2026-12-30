/**
 * Central production configuration and database backend selection.
 *
 * Production (NODE_ENV=production) strictly requires MongoDB Atlas plus
 * server-side secrets and never falls back to SQLite. Local development and
 * tests may use SQLite when MONGODB_URI is absent.
 */
export const PRODUCTION_JWT_MIN_LENGTH = 32;
const PLACEHOLDER_JWT_SECRETS = new Set([
  'replace_with_strong_random_secret',
  'studlyff-2026',
]);
const PLACEHOLDER_MARKER = /<[^>]*>/;

const isProduction = process.env.NODE_ENV === 'production';
const rawUri = (process.env.MONGODB_URI || '').trim();
const mongoDbName = (process.env.MONGODB_DB_NAME || '').trim();
const mongoConfigured = Boolean(
  rawUri &&
  !rawUri.includes('<') &&
  !rawUri.includes('>') &&
  /^mongodb(\+srv)?:\/\//i.test(rawUri) &&
  mongoDbName &&
  !mongoDbName.includes('<') &&
  !mongoDbName.includes('>')
);

export const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN || 'https://studlyf-five.vercel.app').trim();
export const MONGODB_URI = rawUri;
export const MONGODB_DB_NAME = mongoDbName;
export const DB_BACKEND = mongoConfigured ? 'mongodb' : 'sqlite';
export const IS_PRODUCTION = isProduction;

export function isStrongProductionJwtSecret(value) {
  const jwt = (value || '').trim();
  return Boolean(
    jwt &&
    jwt.length >= PRODUCTION_JWT_MIN_LENGTH &&
    !PLACEHOLDER_JWT_SECRETS.has(jwt) &&
    !PLACEHOLDER_MARKER.test(jwt)
  );
}

/**
 * Returns a human-readable list of production configuration errors.
 * Validates the supplied environment snapshot at call time so the failure
 * message identifies the exact variable and condition that failed.
 */
export function getProductionConfigIssues(env = process.env) {
  if (env.NODE_ENV !== 'production') return [];

  const issues = [];
  const uri = (env.MONGODB_URI || '').trim();
  const dbName = (env.MONGODB_DB_NAME || '').trim();
  const jwt = (env.JWT_SECRET || '').trim();

  if (!uri) {
    issues.push('MONGODB_URI (missing)');
  } else if (uri.includes('<') || uri.includes('>')) {
    issues.push('MONGODB_URI (placeholder value such as <db-user>/<db-password>)');
  } else if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    issues.push('MONGODB_URI (must be a mongodb:// or mongodb+srv:// Atlas URI)');
  }

  if (!dbName) {
    issues.push('MONGODB_DB_NAME (missing)');
  } else if (dbName.includes('<') || dbName.includes('>')) {
    issues.push('MONGODB_DB_NAME (placeholder value)');
  }

  if (!jwt) {
    issues.push(`JWT_SECRET (missing; strong random value of at least ${PRODUCTION_JWT_MIN_LENGTH} characters required)`);
  } else if (PLACEHOLDER_JWT_SECRETS.has(jwt) || PLACEHOLDER_MARKER.test(jwt)) {
    issues.push('JWT_SECRET (placeholder value)');
  } else if (jwt.length < PRODUCTION_JWT_MIN_LENGTH) {
    issues.push(`JWT_SECRET (too short; at least ${PRODUCTION_JWT_MIN_LENGTH} characters required)`);
  }

  if (!(env.FRONTEND_ORIGIN || '').trim()) issues.push('FRONTEND_ORIGIN (missing)');
  if (!(env.GOOGLE_CLIENT_ID || '').trim()) issues.push('GOOGLE_CLIENT_ID (missing)');

  return issues;
}

export function assertProductionConfig(env = process.env) {
  const issues = getProductionConfigIssues(env);
  if (issues.length) {
    throw new Error(
      `PRODUCTION_CONFIG_ERROR: missing or invalid required environment variables: ${issues.join(', ')}. ` +
      'Production requires MongoDB Atlas and must not fall back to SQLite or an ephemeral JWT secret.'
    );
  }
}

assertProductionConfig();
