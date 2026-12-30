import { isDeepStrictEqual } from 'node:util';
import { primaryKeyField } from './sqlEngine.js';

/**
 * Production MongoDB indexes mirroring the relational access patterns and
 * uniqueness constraints of the SQLite schema.
 */
export const ALL_TABLES = [
  'activity_history', 'ai_analysis_reports', 'ai_conversations', 'announcements',
  'assignment_comments', 'assignments', 'audit_logs', 'availability_slots',
  'consent_records', 'conversations', 'data_sources', 'email_logs', 'experts',
  'field_provenance', 'founder_journey_progress', 'founder_profiles',
  'founder_stories', 'grant_applications', 'grants', 'institution_profiles',
  'investment_interests', 'investment_offers', 'investor_profiles', 'meetings',
  'mentors', 'mentorship_requests', 'messages', 'notifications',
  'offer_status_history', 'opportunity_application_history', 'saved_grants',
  'shortlist_items', 'shortlists', 'startup_applications', 'startup_profiles',
  'tags', 'template_files', 'templates', 'uploaded_documents', 'users',
];

export const UNIQUE_INDEXES = {
  users: [
    { key: { email: 1 }, name: 'uniq_users_email', unique: true },
    { key: { username: 1 }, name: 'uniq_users_username', unique: true, partialFilterExpression: { username: { $type: 'string' } } },
    { key: { google_id: 1 }, name: 'uniq_users_google_id', unique: true, partialFilterExpression: { google_id: { $type: 'string' } } },
  ],
  saved_grants: [{ key: { user_id: 1, grant_id: 1 }, name: 'uniq_saved_grants', unique: true }],
  shortlist_items: [{ key: { shortlist_id: 1, startup_id: 1 }, name: 'uniq_shortlist_items', unique: true }],
  founder_journey_progress: [{ key: { user_id: 1, stage_key: 1, step_key: 1 }, name: 'uniq_journey_step', unique: true }],
  conversations: [{ key: { participant_a_user_id: 1, participant_b_user_id: 1 }, name: 'uniq_conversation_pair', unique: true }],
  field_provenance: [{ key: { entity_type: 1, entity_id: 1, field_name: 1 }, name: 'uniq_field_provenance', unique: true }],
  templates: [{ key: { slug: 1 }, name: 'uniq_templates_slug', unique: true }],
};

export const SECONDARY_INDEXES = {
  users: [
    { key: { role: 1 }, name: 'idx_users_role' },
    { key: { reset_token: 1 }, name: 'idx_users_reset_token' },
  ],
  startup_profiles: [
    { key: { owner_user_id: 1 }, name: 'idx_startups_owner' },
    { key: { state_id: 1 }, name: 'idx_startups_state' },
    { key: { industry: 1 }, name: 'idx_startups_industry' },
    { key: { popularity_score: -1 }, name: 'idx_startups_popularity' },
    { key: { funding_stage: 1 }, name: 'idx_startups_stage' },
  ],
  startup_applications: [
    { key: { founder_user_id: 1 }, name: 'idx_apps_founder' },
    { key: { investor_user_id: 1 }, name: 'idx_apps_investor' },
    { key: { startup_id: 1 }, name: 'idx_apps_startup' },
    { key: { status: 1 }, name: 'idx_apps_status' },
  ],
  grants: [
    { key: { publish_status: 1, category: 1, is_featured: -1 }, name: 'idx_grants_public' },
    { key: { deadline: 1 }, name: 'idx_grants_deadline' },
    { key: { industry: 1 }, name: 'idx_grants_sector' },
    { key: { startup_stage: 1 }, name: 'idx_grants_stage' },
    { key: { status: 1 }, name: 'idx_grants_status' },
  ],
  grant_applications: [
    { key: { founder_user_id: 1 }, name: 'idx_gapps_founder' },
    { key: { grant_id: 1 }, name: 'idx_gapps_grant' },
    { key: { status: 1 }, name: 'idx_gapps_status' },
  ],
  opportunity_application_history: [{ key: { application_id: 1, created_at: 1 }, name: 'idx_oapp_history' }],
  conversations: [
    { key: { participant_b_user_id: 1 }, name: 'idx_conv_participant_b' },
    { key: { last_message_at: -1 }, name: 'idx_conv_last_message' },
  ],
  messages: [
    { key: { conversation_id: 1, created_at: 1 }, name: 'idx_messages_conversation' },
    { key: { conversation_id: 1, read_at: 1, sender_user_id: 1 }, name: 'idx_messages_unread' },
  ],
  meetings: [
    { key: { requester_user_id: 1 }, name: 'idx_meetings_requester' },
    { key: { target_user_id: 1 }, name: 'idx_meetings_target' },
    { key: { investor_user_id: 1 }, name: 'idx_meetings_investor' },
    { key: { founder_user_id: 1 }, name: 'idx_meetings_founder' },
    { key: { status: 1, scheduled_at: 1 }, name: 'idx_meetings_status_time' },
  ],
  availability_slots: [{ key: { user_id: 1, start_at: 1 }, name: 'idx_slots_user_start' }],
  notifications: [
    { key: { user_id: 1, is_read: 1, created_at: -1 }, name: 'idx_notifications_user' },
  ],
  investment_interests: [
    { key: { investor_user_id: 1 }, name: 'idx_interests_investor' },
    { key: { founder_user_id: 1 }, name: 'idx_interests_founder' },
    { key: { startup_id: 1, status: 1 }, name: 'idx_interests_startup_status' },
  ],
  investment_offers: [
    { key: { investor_user_id: 1 }, name: 'idx_offers_investor' },
    { key: { founder_user_id: 1 }, name: 'idx_offers_founder' },
    { key: { startup_id: 1 }, name: 'idx_offers_startup' },
    { key: { status: 1 }, name: 'idx_offers_status' },
  ],
  offer_status_history: [{ key: { offer_id: 1, created_at: 1 }, name: 'idx_offer_history' }],
  assignments: [
    { key: { founder_user_id: 1 }, name: 'idx_assignments_founder' },
    { key: { investor_user_id: 1 }, name: 'idx_assignments_investor' },
  ],
  uploaded_documents: [
    { key: { owner_user_id: 1 }, name: 'idx_docs_owner' },
    { key: { category: 1 }, name: 'idx_docs_category' },
  ],
  founder_stories: [
    { key: { is_published: 1, is_featured: -1, display_order: 1, created_at: 1 }, name: 'idx_stories_public' },
  ],
  audit_logs: [{ key: { created_at: -1 }, name: 'idx_audit_created' }],
  email_logs: [{ key: { created_at: -1 }, name: 'idx_email_created' }],
  activity_history: [
    { key: { entity_type: 1, entity_id: 1, created_at: -1 }, name: 'idx_activity_entity' },
    { key: { actor_user_id: 1 }, name: 'idx_activity_actor' },
  ],
  shortlists: [{ key: { investor_user_id: 1 }, name: 'idx_shortlists_investor' }],
  mentorship_requests: [
    { key: { requester_user_id: 1 }, name: 'idx_mrequests_requester' },
    { key: { target_type: 1, target_id: 1 }, name: 'idx_mrequests_target' },
  ],
  founder_profiles: [{ key: { user_id: 1 }, name: 'idx_founder_profile_user' }],
  investor_profiles: [{ key: { user_id: 1 }, name: 'idx_investor_profile_user' }],
  institution_profiles: [{ key: { user_id: 1 }, name: 'idx_institution_profile_user' }],
  templates: [
    { key: { publish_status: 1, category: 1, is_popular: -1, display_order: 1 }, name: 'idx_templates_public' },
  ],
  template_files: [{ key: { template_id: 1 }, name: 'idx_template_files_tpl' }],
};

// Metadata that does not affect index semantics, so it must not be compared.
const IGNORED_INDEX_PROPERTIES = new Set(['name', 'key', 'v', 'ns', 'background', 'commitQuorum']);
const BOOLEAN_INDEX_OPTIONS = new Set(['unique', 'sparse', 'hidden']);
const INDEX_RACE_CODES = new Set([48, 85, 86]); // IndexAlreadyExists, IndexOptionsConflict, IndexKeySpecsConflict
const NAMESPACE_NOT_FOUND_CODE = 26;

async function listExistingIndexes(col) {
  try {
    return await col.listIndexes().toArray();
  } catch (err) {
    if (err?.code === NAMESPACE_NOT_FOUND_CODE) return [];
    throw err;
  }
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])])
    );
  }
  return value;
}

function normalizeKey(key) {
  // Field order is significant for compound indexes, so do not sort it.
  return Object.entries(key || {}).map(([field, direction]) => [
    field,
    typeof direction === 'string' && /^-?\d+$/.test(direction) ? Number(direction) : direction,
  ]);
}

function keysEqual(a, b) {
  const left = normalizeKey(a);
  const right = normalizeKey(b);
  return left.length === right.length &&
    left.every(([field, direction], i) => right[i][0] === field && right[i][1] === direction);
}

function comparableOptions(options) {
  const result = {};
  for (const [key, value] of Object.entries(options || {})) {
    if (IGNORED_INDEX_PROPERTIES.has(key) || value === undefined) continue;
    result[key] = canonicalize(value);
  }
  for (const option of BOOLEAN_INDEX_OPTIONS) {
    if (!(option in result)) result[option] = false;
  }
  return result;
}

/**
 * True when an existing MongoDB index satisfies the same key pattern and all
 * semantic options as the desired spec, regardless of index name.
 */
export function isEquivalentIndex(desiredSpec, existingIndex) {
  if (!keysEqual(desiredSpec.key, existingIndex.key)) return false;
  const desired = comparableOptions(desiredSpec);
  const existing = comparableOptions(existingIndex);
  return isDeepStrictEqual(desired, existing);
}

function createIndexOptions(spec) {
  const options = { name: spec.name, unique: Boolean(spec.unique) };
  for (const [key, value] of Object.entries(spec)) {
    if (key === 'key' || key === 'name' || key === 'unique' || value === undefined) continue;
    options[key] = value;
  }
  return options;
}

function indexConflictError(collectionName, desiredSpec, existingIndex) {
  return new Error(
    `MONGO_INDEX_CONFLICT: index "${existingIndex.name}" on collection "${collectionName}" has the same ` +
    `key pattern as desired index "${desiredSpec.name}" but incompatible options ` +
    `(existing=${JSON.stringify(comparableOptions(existingIndex))}, ` +
    `desired=${JSON.stringify(comparableOptions(desiredSpec))}). ` +
    'No indexes were dropped; resolve this conflict manually before starting production.'
  );
}

/**
 * Idempotently ensures the desired index specs on one collection.
 *
 * Inspects listIndexes() first and reuses any equivalent existing index even if
 * its name differs (e.g. existing "email_1" satisfying desired "uniq_users_email").
 * Never drops an existing index just because its name or options differ: a
 * conflicting index fails fast with an actionable error so production uniqueness
 * constraints and application data are never silently weakened or destroyed.
 */
export async function ensureCollectionIndexes(col, specs) {
  let existing = await listExistingIndexes(col);
  const result = { created: [], reused: [], reusedWithDifferentName: [] };

  for (const spec of specs) {
    const sameName = existing.find((idx) => idx.name === spec.name);
    if (sameName) {
      if (isEquivalentIndex(spec, sameName)) {
        result.reused.push(`${col.collectionName}.${spec.name}`);
        continue;
      }
      throw indexConflictError(col.collectionName, spec, sameName);
    }

    const sameKey = existing.find((idx) => keysEqual(spec.key, idx.key));
    if (sameKey) {
      if (isEquivalentIndex(spec, sameKey)) {
        result.reusedWithDifferentName.push({ collection: col.collectionName, desired: spec.name, existing: sameKey.name });
        continue;
      }
      throw indexConflictError(col.collectionName, spec, sameKey);
    }

    try {
      await col.createIndex(spec.key, createIndexOptions(spec));
      existing = await listExistingIndexes(col);
      result.created.push(`${col.collectionName}.${spec.name}`);
    } catch (err) {
      // Another instance may have created an equivalent index concurrently.
      if (INDEX_RACE_CODES.has(err?.code) || /already exists with a different name|already exists/i.test(err?.message || '')) {
        existing = await listExistingIndexes(col);
        const raced = existing.find((idx) => keysEqual(spec.key, idx.key));
        if (raced && isEquivalentIndex(spec, raced)) {
          if (raced.name === spec.name) result.reused.push(`${col.collectionName}.${spec.name}`);
          else result.reusedWithDifferentName.push({ collection: col.collectionName, desired: spec.name, existing: raced.name });
          continue;
        }
        if (raced) throw indexConflictError(col.collectionName, spec, raced);
      }
      throw err;
    }
  }
  return result;
}

export async function ensureMongoIndexes(db) {
  const summary = { created: [], reused: [], reusedWithDifferentName: [] };
  for (const table of ALL_TABLES) {
    const specs = [
      ...(UNIQUE_INDEXES[table] || []),
      ...(SECONDARY_INDEXES[table] || []),
    ];
    if (!specs.length) continue;
    const result = await ensureCollectionIndexes(db.collection(table), specs);
    summary.created.push(...result.created);
    summary.reused.push(...result.reused);
    summary.reusedWithDifferentName.push(...result.reusedWithDifferentName);
  }
  return summary;
}

export function getPrimaryKeyField(table) {
  return primaryKeyField(table);
}
