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

export async function ensureMongoIndexes(db) {
  for (const table of ALL_TABLES) {
    const col = db.collection(table);
    const specs = [
      ...(UNIQUE_INDEXES[table] || []),
      ...(SECONDARY_INDEXES[table] || []),
    ];
    for (const spec of specs) {
      await col.createIndex(spec.key, { name: spec.name, unique: Boolean(spec.unique), ...(spec.partialFilterExpression ? { partialFilterExpression: spec.partialFilterExpression } : {}) });
    }
  }
}

export function getPrimaryKeyField(table) {
  return primaryKeyField(table);
}
