import { MongoClient } from 'mongodb';
import { getMemoryDatabase } from './mongoMemory.js';

/**
 * MongoDB Atlas data-layer foundation for STUDLYF.
 *
 * This module owns the connection, collection map and indexes. It is
 * server-side only. Credentials come exclusively from MONGODB_URI / MONGODB_DB_NAME
 * and are never logged or returned by any API.
 *
 * NOTE: the application's query call sites are still being migrated from the
 * synchronous node:sqlite surface. This module is the authoritative production
 * connection layer; see the implementation report for remaining conversion work.
 */

export const MONGO_COLLECTIONS = Object.freeze([
  'users', 'founder_profiles', 'investor_profiles', 'startup_profiles',
  'startup_applications', 'grants', 'saved_grants', 'saved_opportunities',
  'grant_applications', 'mentors', 'experts', 'mentorship_requests',
  'shortlists', 'shortlist_items', 'tags', 'ai_conversations',
  'ai_analysis_reports', 'investment_offers', 'offer_status_history',
  'assignments', 'assignment_comments', 'meetings', 'notifications',
  'uploaded_documents', 'data_sources', 'activity_history', 'audit_logs',
  'email_logs', 'institution_profiles', 'field_provenance', 'consent_records',
  'auth_revocations', 'schema_meta', 'opportunities', 'blog_posts',
  'founder_stories',
  'admin_permissions', 'content_items', 'map_markers', 'email_otps',
  'studlyf_files.files', 'studlyf_files.chunks',
]);

const INDEXES = [
  ['users', { email: 1 }, { unique: true }],
  ['users', { google_id: 1 }, { unique: true, partialFilterExpression: { google_id: { $type: 'string' } } }],
  ['users', { auth_provider: 1, provider_account_id: 1 }, { unique: true, partialFilterExpression: { provider_account_id: { $type: 'string' } } }],
  ['users', { role: 1 }, {}],
  ['users', { account_status: 1 }, {}],
  ['users', { created_at: -1 }, {}],
  ['founder_profiles', { user_id: 1 }, { unique: true }],
  ['investor_profiles', { user_id: 1 }, { unique: true }],
  ['investor_profiles', { is_verified: 1 }, {}],
  ['mentors', { user_id: 1 }, {}],
  ['mentors', { is_verified: 1 }, {}],
  ['experts', { user_id: 1 }, {}],
  ['experts', { is_verified: 1 }, {}],
  ['startup_profiles', { id: 1 }, { unique: true }],
  ['startup_profiles', { owner_user_id: 1 }, {}],
  ['startup_profiles', { industry: 1 }, {}],
  ['startup_profiles', { state_id: 1 }, {}],
  ['startup_profiles', { is_verified: 1 }, {}],
  ['startup_profiles', { created_at: -1 }, {}],
  ['startup_profiles', { popularity_score: -1 }, {}],
  ['opportunities', { status: 1, type: 1 }, {}],
  ['opportunities', { status: 1 }, {}],
  ['opportunities', { featured: -1, updated_at: -1 }, {}],
  ['grants', { status: 1 }, {}],
  ['grants', { deadline: 1 }, {}],
  ['startup_applications', { investor_user_id: 1 }, {}],
  ['startup_applications', { founder_user_id: 1 }, {}],
  ['startup_applications', { startup_id: 1 }, {}],
  ['startup_applications', { status: 1 }, {}],
  ['saved_opportunities', { user_id: 1, opportunity_id: 1 }, { unique: true }],
  ['saved_grants', { user_id: 1, grant_id: 1 }, { unique: true }],
  ['shortlists', { investor_user_id: 1 }, {}],
  ['shortlist_items', { shortlist_id: 1, startup_id: 1 }, { unique: true }],
  ['mentorship_requests', { target_type: 1, target_id: 1 }, {}],
  ['mentorship_requests', { requester_user_id: 1 }, {}],
  ['investment_offers', { investor_user_id: 1 }, {}],
  ['investment_offers', { founder_user_id: 1 }, {}],
  ['investment_offers', { status: 1 }, {}],
  ['assignments', { founder_user_id: 1 }, {}],
  ['assignments', { investor_user_id: 1 }, {}],
  ['assignments', { status: 1 }, {}],
  ['meetings', { founder_user_id: 1 }, {}],
  ['meetings', { investor_user_id: 1 }, {}],
  ['meetings', { scheduled_at: 1 }, {}],
  ['notifications', { user_id: 1, is_read: 1 }, {}],
  ['uploaded_documents', { owner_user_id: 1, category: 1 }, {}],
  ['uploaded_documents', { category: 1 }, {}],
  ['uploaded_documents', { gridfs_file_id: 1 }, {}],
  ['audit_logs', { created_at: -1 }, {}],
  ['audit_logs', { actor_user_id: 1 }, {}],
  ['audit_logs', { action: 1 }, {}],
  ['admin_permissions', { user_id: 1, permission: 1 }, { unique: true }],
  ['blog_posts', { slug: 1 }, { unique: true }],
  ['blog_posts', { status: 1, published_at: -1 }, {}],
  ['founder_stories', { published: 1, display_order: 1 }, {}],
  ['founder_stories', { featured: 1 }, {}],
  ['content_items', { status: 1, kind: 1 }, {}],
  ['map_markers', { status: 1 }, {}],
  ['tags', { startup_id: 1 }, {}],
  ['tags', { application_id: 1 }, {}],
  ['activity_history', { entity_type: 1, entity_id: 1 }, {}],
  ['activity_history', { actor_user_id: 1 }, {}],
  ['field_provenance', { entity_type: 1, entity_id: 1, field_name: 1 }, { unique: true }],
  ['consent_records', { user_id: 1 }, {}],
  ['auth_revocations', { token_hash: 1 }, { unique: true }],
  ['auth_revocations', { expires_at: 1 }, {}],
  ['email_logs', { created_at: -1 }, {}],
  ['email_otps', { email: 1 }, { unique: true }],
  ['email_otps', { ip_hash: 1, created_at: 1 }, {}],
  ['email_otps', { expires_at: 1 }, {}],
  ['studlyf_files.files', { filename: 1 }, {}],
  ['studlyf_files.chunks', { files_id: 1, n: 1 }, { unique: true }],
  ['ai_conversations', { user_id: 1 }, {}],
  ['schema_meta', { key: 1 }, { unique: true }],
];

let client = null;
let database = null;
let memoryMode = false;

export function isMongoConfigured() {
  return memoryMode || Boolean(process.env.MONGODB_URI && process.env.MONGODB_DB_NAME);
}

export function requireMongoConfig() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME;
  if (!uri || !dbName) {
    throw new Error('Production requires MONGODB_URI and MONGODB_DB_NAME. Startup aborted.');
  }
  return { uri, dbName };
}

export async function connectMongo() {
  // Tests use an in-process MongoDB-compatible store. Production NEVER does:
  // this branch is gated on an explicit test-only environment variable.
  if (process.env.MONGODB_TEST_MODE === '1' && process.env.NODE_ENV !== 'production') {
    memoryMode = true;
    database = getMemoryDatabase(process.env.MONGODB_DB_NAME || 'studlyf-test');
    await ensureMongoIndexes();
    await pingMongo();
    return database;
  }

  if (process.env.NODE_ENV === 'production') requireMongoConfig();
  if (!isMongoConfigured()) return null;

  const { uri, dbName } = requireMongoConfig();
  client = new MongoClient(uri, {
    maxPoolSize: Number(process.env.MONGODB_POOL_MAX || 10),
    serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS || 10000),
  });
  await client.connect();
  database = client.db(dbName);
  await ensureMongoIndexes();
  await pingMongo();
  return database;
}

/** Native driver client, used for sessions/transactions. Null in test mode. */
export function getMongoClient() {
  return client;
}

export function isMongoTestMode() {
  return memoryMode;
}

export async function ensureMongoIndexes() {
  if (!database) return;
  for (const name of MONGO_COLLECTIONS) {
    const existing = await database.listCollections({ name }, { nameOnly: true }).toArray();
    if (existing.length === 0) await database.createCollection(name);
  }
  for (const [name, keys, options] of INDEXES) {
    await database.collection(name).createIndex(keys, { ...options, background: true });
  }
  // Every application document carries its own stable string `id` (migrated
  // from the former SQLite primary keys). Index it consistently so all
  // lookups by id stay fast regardless of collection. GridFS's own bucket
  // collections are excluded: their documents use Mongo `_id`/`files_id`,
  // and GridFS manages its own indexes (declared in INDEXES above).
  for (const name of MONGO_COLLECTIONS) {
    if (name.endsWith('.files') || name.endsWith('.chunks')) continue;
    await database.collection(name).createIndex({ id: 1 }, { background: true });
  }
}

export async function pingMongo() {
  if (!database) return false;
  const result = await database.command({ ping: 1 });
  return result?.ok === 1;
}

export function getMongoDb() {
  return database;
}

export function mongoCollection(name) {
  if (!database) throw new Error('MongoDB is not connected.');
  if (!MONGO_COLLECTIONS.includes(name)) throw new Error(`Unknown collection: ${name}`);
  return database.collection(name);
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
  }
  if (memoryMode) memoryMode = false;
  database = null;
}
