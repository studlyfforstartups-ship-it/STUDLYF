import { getMongoDb } from './gridfsStorage.js';

/**
 * STUDLYF MongoDB collection metadata and indexes.
 * Collections mirror legacy table names so IDs and references stay intact.
 * _id is always the legacy primary key (string); for composite keys, the
 * component fields are separated with ':'.
 */

export const TABLE_META = {
  activity_history: { pk: ['id'] },
  ai_analysis_reports: { pk: ['id'] },
  ai_conversations: { pk: ['id'] },
  assignment_comments: { pk: ['id'] },
  assignments: { pk: ['id'] },
  audit_logs: { pk: ['id'] },
  cms_content: { pk: ['id'] },
  consent_records: { pk: ['id'] },
  data_sources: { pk: ['id'] },
  email_logs: { pk: ['id'] },
  experts: { pk: ['id'] },
  field_provenance: { pk: ['id'] },
  founder_profiles: { pk: ['user_id'] },
  founder_stories: { pk: ['id'] },
  grant_applications: { pk: ['id'] },
  grants: { pk: ['id'] },
  institution_profiles: { pk: ['user_id'] },
  investment_offers: { pk: ['id'] },
  investor_profiles: { pk: ['user_id'] },
  meetings: { pk: ['id'] },
  mentors: { pk: ['id'] },
  mentorship_requests: { pk: ['id'] },
  notifications: { pk: ['id'] },
  offer_status_history: { pk: ['id'] },
  otp_pending: { pk: ['email'] },
  saved_grants: { pk: ['user_id', 'grant_id'] },
  shortlist_items: { pk: ['shortlist_id', 'startup_id'] },
  shortlists: { pk: ['id'] },
  startup_applications: { pk: ['id'] },
  startup_profiles: { pk: ['id'] },
  tags: { pk: ['id'] },
  uploaded_documents: { pk: ['id'] },
  users: { pk: ['id'] },
};

export const KNOWN_TABLES = new Set(Object.keys(TABLE_META));

export function makeDocumentId(table, row) {
  const pk = TABLE_META[table]?.pk || ['id'];
  return pk.map((field) => String(row[field] ?? '')).join(':');
}

export function toMongoDocument(table, row) {
  const doc = { ...row };
  delete doc._id;
  doc._id = makeDocumentId(table, row);
  // Keep `id` as a normal field for id-keyed collections so projections and
  // equality filters behave identically to legacy SQLite rows.
  if (TABLE_META[table]?.pk?.[0] === 'id' && doc.id === undefined) {
    doc.id = doc._id;
  }
  return doc;
}

export function fromMongoDocument(doc) {
  if (!doc) return null;
  const out = { ...doc };
  delete out._id;
  return out;
}

let mongoConnectionOverride = null;

/** Injectable connection used only by local engine/persistence tests. */
export function setMongoConnectionOverride(database) {
  mongoConnectionOverride = database;
}

export async function getMongoConnection() {
  return mongoConnectionOverride || getMongoDb();
}

export async function ensureMongoIndexes() {
  const database = await getMongoConnection();
  const specs = [
    ['users', { email: 1 }, { unique: true, name: 'uniq_users_email' }],
    ['users', { username: 1 }, { unique: true, sparse: true, name: 'uniq_users_username' }],
    ['users', { google_id: 1 }, { unique: true, sparse: true, name: 'uniq_users_google_id' }],
    ['users', { role: 1 }, { name: 'idx_users_role' }],
    ['users', { reset_token: 1 }, { sparse: true, name: 'idx_users_reset_token' }],
    ['founder_stories', { is_published: 1, is_featured: 1, display_order: 1, created_at: 1 }, { name: 'idx_founder_stories_public' }],
    ['founder_stories', { external_url: 1 }, { sparse: true, name: 'idx_founder_stories_external_url' }],
    ['founder_stories', { created_at: 1 }, { name: 'idx_founder_stories_created' }],
    ['grants', { is_published: 1, status: 1, is_featured: 1, display_order: 1 }, { name: 'idx_grants_public' }],
    ['grants', { created_at: 1 }, { name: 'idx_grants_created' }],
    ['cms_content', { content_type: 1, is_published: 1, is_featured: 1, display_order: 1, created_at: 1 }, { name: 'idx_cms_content_public' }],
    ['cms_content', { content_type: 1 }, { name: 'idx_cms_content_type' }],
    ['cms_content', { official_website: 1 }, { sparse: true, name: 'idx_cms_content_website' }],
    ['cms_content', { created_at: 1 }, { name: 'idx_cms_content_created' }],
    ['cms_content', { updated_at: 1 }, { name: 'idx_cms_content_updated' }],
    ['startup_profiles', { state_id: 1 }, { name: 'idx_startups_state' }],
    ['startup_profiles', { industry: 1 }, { name: 'idx_startups_industry' }],
    ['startup_profiles', { owner_user_id: 1 }, { name: 'idx_startups_owner' }],
    ['startup_applications', { investor_user_id: 1 }, { name: 'idx_apps_investor' }],
    ['startup_applications', { founder_user_id: 1 }, { name: 'idx_apps_founder' }],
    ['investment_offers', { investor_user_id: 1 }, { name: 'idx_offers_investor' }],
    ['investment_offers', { founder_user_id: 1 }, { name: 'idx_offers_founder' }],
    ['assignments', { founder_user_id: 1 }, { name: 'idx_assignments_founder' }],
    ['notifications', { user_id: 1 }, { name: 'idx_notifications_user' }],
    ['audit_logs', { created_at: -1 }, { name: 'idx_audit_created' }],
    ['field_provenance', { entity_type: 1, entity_id: 1, field_name: 1 }, { unique: true, name: 'uniq_field_provenance' }],
    ['uploaded_documents', { owner_user_id: 1 }, { name: 'idx_uploaded_docs_owner' }],
    ['uploaded_documents', { category: 1 }, { name: 'idx_uploaded_docs_category' }],
    ['email_logs', { recipient_email: 1, event_type: 1, created_at: 1 }, { name: 'idx_email_logs_otp' }],
    ['otp_pending', { email: 1 }, { unique: true, name: 'uniq_otp_pending_email' }],
    ['saved_grants', { user_id: 1, grant_id: 1 }, { name: 'idx_saved_grants_user' }],
    ['shortlist_items', { shortlist_id: 1, startup_id: 1 }, { name: 'idx_shortlist_items' }],
  ];

  for (const [collection, key, options] of specs) {
    await database.collection(collection).createIndex(key, options);
  }
}
