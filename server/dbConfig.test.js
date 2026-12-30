import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertProductionConfig,
  getProductionConfigIssues,
  isStrongProductionJwtSecret,
  PRODUCTION_JWT_MIN_LENGTH,
} from './dbConfig.js';

// Synthetic values only — never real credentials.
const VALID_PRODUCTION_ENV = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://synthetic-user:synthetic-pass@cluster.example.mongodb.net/',
  MONGODB_DB_NAME: 'studlyf',
  JWT_SECRET: 'synthetic-'.repeat(8),
  FRONTEND_ORIGIN: 'https://studlyf-five.vercel.app',
  GOOGLE_CLIENT_ID: 'synthetic-client-id.apps.googleusercontent.com',
};

test('production accepts valid MongoDB Atlas and strong JWT configuration', () => {
  assert.deepEqual(getProductionConfigIssues(VALID_PRODUCTION_ENV), []);
  assert.doesNotThrow(() => assertProductionConfig(VALID_PRODUCTION_ENV));
});

test('production rejects .env.example placeholder URI and JWT_SECRET with exact variable names', () => {
  const issues = getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    MONGODB_URI: 'mongodb+srv://<db-user>:<db-password>@studlyf.umis7yi.mongodb.net/',
    JWT_SECRET: 'studlyff-2026',
  });
  assert.equal(issues.length, 2);
  assert.match(issues[0], /^MONGODB_URI/);
  assert.match(issues[1], /^JWT_SECRET/);
  assert.throws(
    () => assertProductionConfig({
      ...VALID_PRODUCTION_ENV,
      MONGODB_URI: 'mongodb+srv://<db-user>:<db-password>@studlyf.umis7yi.mongodb.net/',
      JWT_SECRET: 'studlyff-2026',
    }),
    /PRODUCTION_CONFIG_ERROR: missing or invalid required environment variables: MONGODB_URI .*JWT_SECRET/
  );
});

test('production reports each missing or invalid MongoDB variable separately', () => {
  assert.deepEqual(getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    MONGODB_URI: '',
  }), ['MONGODB_URI (missing)']);

  assert.deepEqual(getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    MONGODB_DB_NAME: '   ',
  }), ['MONGODB_DB_NAME (missing)']);

  assert.deepEqual(getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    MONGODB_URI: 'postgres://cluster.example.mongodb.net/studlyf',
  }), ['MONGODB_URI (must be a mongodb:// or mongodb+srv:// Atlas URI)']);
});

test('production requires a strong non-placeholder JWT_SECRET', () => {
  assert.ok(PRODUCTION_JWT_MIN_LENGTH >= 32);
  assert.equal(isStrongProductionJwtSecret(VALID_PRODUCTION_ENV.JWT_SECRET), true);
  assert.equal(isStrongProductionJwtSecret('replace_with_strong_random_secret'), false);
  assert.equal(isStrongProductionJwtSecret('studlyff-2026'), false);
  assert.equal(isStrongProductionJwtSecret('<generate-a-random-secret-here-1234567890>'), false);
  assert.equal(isStrongProductionJwtSecret('short-secret'), false);

  const issues = getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    JWT_SECRET: 'replace_with_strong_random_secret',
  });
  assert.deepEqual(issues, ['JWT_SECRET (placeholder value)']);
});

test('production requires FRONTEND_ORIGIN and GOOGLE_CLIENT_ID', () => {
  assert.deepEqual(getProductionConfigIssues({
    ...VALID_PRODUCTION_ENV,
    FRONTEND_ORIGIN: '',
    GOOGLE_CLIENT_ID: '',
  }), ['FRONTEND_ORIGIN (missing)', 'GOOGLE_CLIENT_ID (missing)']);
});

test('local development and tests may omit MongoDB and JWT_SECRET', () => {
  assert.deepEqual(getProductionConfigIssues({
    NODE_ENV: 'development',
    MONGODB_URI: '',
    MONGODB_DB_NAME: '',
    JWT_SECRET: '',
  }), []);
});
