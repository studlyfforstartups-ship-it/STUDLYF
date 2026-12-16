import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'server/data');
fs.mkdirSync(DATA_DIR, { recursive: true });

// Tests may point at an isolated upload directory so they never touch real files.
export const UPLOAD_DIR = process.env.STUDLY_UPLOAD_DIR
  ? path.resolve(process.env.STUDLY_UPLOAD_DIR)
  : path.resolve(process.cwd(), 'server/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Tests can point at an isolated database so production data is never touched.
const DB_PATH = process.env.STUDLY_DB_PATH
  ? path.resolve(process.env.STUDLY_DB_PATH)
  : path.join(DATA_DIR, 'studylf.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function tableColumns(tableName) {
  return db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .map((c) => c.name);
}

function ensureColumn(tableName, columnName, columnDef) {
  const cols = tableColumns(tableName);
  if (!cols.includes(columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef};`);
  }
}

function getTableSql(tableName) {
  return db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName)?.sql;
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('founder', 'investor', 'mentor', 'expert', 'institution', 'admin', 'super_admin', 'content_manager', 'moderator')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      reset_token TEXT,
      reset_expires_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS founder_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      bio TEXT,
      linkedin TEXT,
      location TEXT
    );

    CREATE TABLE IF NOT EXISTS investor_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      organization TEXT,
      investor_type TEXT,
      website TEXT,
      location TEXT,
      preferred_industries_json TEXT DEFAULT '[]',
      investment_stages_json TEXT DEFAULT '[]',
      investment_range TEXT,
      portfolio_info TEXT,
      investment_preferences TEXT,
      is_verified INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS startup_profiles (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      logo_url TEXT,
      logo_doc_id TEXT,
      short_description TEXT DEFAULT '',
      description TEXT NOT NULL,
      website TEXT,
      industry TEXT NOT NULL,
      sub_industry TEXT DEFAULT '',
      state_id TEXT NOT NULL,
      state_name TEXT NOT NULL,
      headquarters TEXT NOT NULL,
      founding_year INTEGER,
      legal_entity_type TEXT DEFAULT '',
      founder_details TEXT,
      team_members_json TEXT DEFAULT '[]',
      problem_statement TEXT DEFAULT '',
      solution_uvp TEXT DEFAULT '',
      business_model TEXT DEFAULT '',
      target_customers TEXT DEFAULT '',
      market_info TEXT DEFAULT '',
      product_info TEXT DEFAULT '',
      traction TEXT DEFAULT '',
      revenue_range TEXT DEFAULT '',
      customer_metrics TEXT DEFAULT '',
      funding_stage TEXT DEFAULT '',
      funding_requirements TEXT DEFAULT '',
      previous_funding TEXT DEFAULT '',
      b2b_b2c TEXT DEFAULT '',
      tech_categories_json TEXT DEFAULT '[]',
      dpiit_recognized INTEGER NOT NULL DEFAULT 0,
      dpiit_certificate_doc_id TEXT,
      pitch_deck_doc_id TEXT,
      financial_doc_id TEXT,
      is_verified INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'User submitted',
      verification_note TEXT DEFAULT '',
      source_name TEXT DEFAULT 'User submitted',
      source_url TEXT DEFAULT '',
      retrieved_at TEXT,
      last_verified_at TEXT,
      provenance TEXT DEFAULT 'Directly submitted by startup account',
      limitations TEXT DEFAULT '',
      is_reported INTEGER NOT NULL DEFAULT 0,
      report_reason TEXT DEFAULT '',
      popularity_score INTEGER DEFAULT 50,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS startup_applications (
      id TEXT PRIMARY KEY,
      startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
      founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'Received' CHECK(status IN (
        'Received', 'Under Review', 'Shortlisted', 'Meeting Scheduled',
        'Due Diligence', 'Offer Sent', 'Accepted', 'Rejected', 'Withdrawn'
      )),
      pitch_note TEXT,
      pitch_deck_doc_id TEXT,
      supporting_doc_id TEXT,
      info_request_message TEXT,
      founder_response_message TEXT,
      decision_reason TEXT,
      internal_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grants (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      grant_type TEXT NOT NULL,
      support_summary TEXT NOT NULL,
      funding_amount TEXT DEFAULT '',
      eligibility TEXT NOT NULL,
      industry TEXT DEFAULT 'All Sectors',
      startup_stage TEXT DEFAULT 'Early Stage',
      location_restriction TEXT DEFAULT 'India',
      opening_date TEXT DEFAULT '',
      deadline TEXT NOT NULL,
      required_documents TEXT DEFAULT '',
      website TEXT,
      source_name TEXT DEFAULT '',
      source_url TEXT DEFAULT '',
      retrieved_at TEXT DEFAULT '',
      last_verified_at TEXT DEFAULT '',
      verification_status TEXT DEFAULT 'Verified Public Scheme',
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open'
    );

    CREATE TABLE IF NOT EXISTS saved_grants (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      grant_id TEXT NOT NULL REFERENCES grants(id) ON DELETE CASCADE,
      saved_at TEXT NOT NULL,
      PRIMARY KEY (user_id, grant_id)
    );

    -- Founder-saved curated opportunities (single source of truth: opportunities table).
    CREATE TABLE IF NOT EXISTS saved_opportunities (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      saved_at TEXT NOT NULL,
      PRIMARY KEY (user_id, opportunity_id)
    );

    CREATE TABLE IF NOT EXISTS grant_applications (
      id TEXT PRIMARY KEY,
      grant_id TEXT NOT NULL REFERENCES grants(id) ON DELETE CASCADE,
      founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      startup_id TEXT REFERENCES startup_profiles(id) ON DELETE SET NULL,
      statement TEXT NOT NULL,
      document_id TEXT,
      status TEXT NOT NULL DEFAULT 'Submitted',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mentors (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      experience_years TEXT,
      expertise TEXT NOT NULL,
      industry TEXT NOT NULL,
      organization TEXT,
      description TEXT NOT NULL,
      availability TEXT,
      linkedin TEXT,
      is_verified INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS experts (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      experience_years TEXT,
      expertise TEXT NOT NULL,
      industry TEXT NOT NULL,
      organization TEXT,
      description TEXT NOT NULL,
      availability TEXT,
      linkedin TEXT,
      is_verified INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS mentorship_requests (
      id TEXT PRIMARY KEY,
      target_type TEXT NOT NULL CHECK(target_type IN ('mentor', 'expert')),
      target_id TEXT NOT NULL,
      requester_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      requirements TEXT DEFAULT '',
      preferred_time TEXT,
      meeting_link TEXT DEFAULT '',
      response_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Requested' CHECK(status IN (
        'Requested', 'Accepted', 'Scheduled', 'Completed', 'Declined'
      )),
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS shortlists (
      id TEXT PRIMARY KEY,
      investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shortlist_items (
      shortlist_id TEXT NOT NULL REFERENCES shortlists(id) ON DELETE CASCADE,
      startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
      private_notes TEXT DEFAULT '',
      added_at TEXT NOT NULL,
      PRIMARY KEY (shortlist_id, startup_id)
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      startup_id TEXT REFERENCES startup_profiles(id) ON DELETE CASCADE,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE CASCADE,
      tag TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      startup_id TEXT REFERENCES startup_profiles(id) ON DELETE SET NULL,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
      task_type TEXT NOT NULL,
      prompt TEXT NOT NULL,
      response_json TEXT NOT NULL,
      model_used TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_analysis_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      startup_id TEXT REFERENCES startup_profiles(id) ON DELETE SET NULL,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
      report_type TEXT NOT NULL,
      ai_mode TEXT NOT NULL,
      summary TEXT NOT NULL,
      structured_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS investment_offers (
      id TEXT PRIMARY KEY,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
      startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
      investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      proposed_amount TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      valuation TEXT DEFAULT '',
      instrument_type TEXT DEFAULT 'CCPS',
      equity_terms TEXT DEFAULT '',
      terms_and_conditions TEXT NOT NULL,
      additional_conditions TEXT,
      investor_legal_details TEXT DEFAULT '',
      startup_legal_details TEXT DEFAULT '',
      attachment_doc_id TEXT,
      offer_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      signature_name TEXT NOT NULL,
      founder_signature_name TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN (
        'Draft', 'Sent', 'Delivered', 'Viewed', 'Accepted', 'Declined', 'Expired', 'Withdrawn'
      )),
      email_provider_message_id TEXT,
      email_error TEXT,
      founder_response_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS offer_status_history (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES investment_offers(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
      startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
      investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      instructions TEXT DEFAULT '',
      submission_requirements TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low', 'Medium', 'High')),
      due_date TEXT NOT NULL,
      attachment_doc_id TEXT,
      submission_doc_id TEXT,
      submission_notes TEXT,
      review_comments TEXT,
      status TEXT NOT NULL DEFAULT 'Assigned' CHECK(status IN (
        'Assigned', 'In Progress', 'Submitted', 'Revision Requested', 'Reviewed', 'Completed'
      )),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assignment_comments (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
      startup_id TEXT REFERENCES startup_profiles(id) ON DELETE SET NULL,
      investor_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      founder_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      agenda TEXT DEFAULT '',
      description TEXT,
      scheduled_at TEXT NOT NULL,
      timezone TEXT DEFAULT 'Asia/Kolkata (IST)',
      duration_minutes INTEGER DEFAULT 30,
      participants_json TEXT DEFAULT '[]',
      meeting_link TEXT,
      calendar_provider TEXT DEFAULT '',
      calendar_event_id TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      attendance_status TEXT DEFAULT 'Pending',
      status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN (
        'Scheduled', 'Accepted', 'Declined', 'Reschedule Requested', 'Cancelled', 'Completed'
      )),
      reschedule_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'not_configured',
      email_detail TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS data_sources (
      id TEXT PRIMARY KEY,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      provenance_type TEXT NOT NULL,
      limitations TEXT DEFAULT '',
      retrieved_at TEXT NOT NULL,
      last_verified_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_history (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT DEFAULT '',
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT DEFAULT '',
      action TEXT NOT NULL,
      target_type TEXT DEFAULT '',
      target_id TEXT DEFAULT '',
      metadata_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      recipient_email TEXT NOT NULL,
      event_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      provider TEXT,
      status TEXT NOT NULL,
      provider_message_id TEXT,
      error_message TEXT,
      attempt_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS institution_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      institution_name TEXT NOT NULL,
      institution_type TEXT NOT NULL DEFAULT 'Incubator',
      city TEXT DEFAULT '',
      state TEXT DEFAULT '',
      website TEXT DEFAULT '',
      focus_sectors_json TEXT DEFAULT '[]',
      is_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS field_provenance (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      proof_tier TEXT NOT NULL CHECK(proof_tier IN ('Self-declared', 'Document checked', 'Source connected', 'Auditor certified')),
      verification_status TEXT NOT NULL DEFAULT 'Founder-reported',
      source_name TEXT NOT NULL DEFAULT 'User submitted',
      source_url TEXT DEFAULT '',
      reporting_period TEXT DEFAULT '',
      collected_at TEXT NOT NULL,
      last_checked_at TEXT NOT NULL,
      founder_authorized INTEGER NOT NULL DEFAULT 1,
      visibility_scope TEXT NOT NULL DEFAULT 'PUBLIC' CHECK(visibility_scope IN ('PUBLIC', 'VERIFIED_INVESTORS', 'PERMISSIONED_ONLY', 'PRIVATE')),
      correction_history_json TEXT DEFAULT '[]',
      UNIQUE(entity_type, entity_id, field_name)
    );

    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL,
      granted INTEGER NOT NULL DEFAULT 1,
      policy_version TEXT NOT NULL DEFAULT '2026.1',
      granted_at TEXT NOT NULL,
      withdrawn_at TEXT
    );

    -- Server-side session revocation (used by logout / password reset)
    CREATE TABLE IF NOT EXISTS auth_revocations (
      token_hash TEXT PRIMARY KEY,
      expires_at TEXT NOT NULL,
      revoked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    -- Admin-managed ecosystem content (single source of truth for public opportunities/content)
    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'grant',
      title TEXT NOT NULL,
      organization TEXT DEFAULT '',
      description TEXT DEFAULT '',
      category TEXT DEFAULT '',
      logo_url TEXT DEFAULT '',
      website TEXT DEFAULT '',
      application_url TEXT DEFAULT '',
      deadline TEXT DEFAULT '',
      location TEXT DEFAULT '',
      eligibility TEXT DEFAULT '',
      startup_stage TEXT DEFAULT '',
      industry TEXT DEFAULT '',
      funding_info TEXT DEFAULT '',
      tags_json TEXT DEFAULT '[]',
      contact_info TEXT DEFAULT '',
      source_reference TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
      featured INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT DEFAULT '',
      body TEXT DEFAULT '',
      cover_image_url TEXT DEFAULT '',
      author_name TEXT DEFAULT '',
      category TEXT DEFAULT '',
      tags_json TEXT DEFAULT '[]',
      seo_title TEXT DEFAULT '',
      seo_description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
      featured INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_permissions (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission TEXT NOT NULL,
      granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, permission)
    );

    -- Admin-managed site content (announcements, banners, FAQs, curated highlights).
    CREATE TABLE IF NOT EXISTS content_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT 'announcement',
      title TEXT NOT NULL,
      body TEXT DEFAULT '',
      url TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      reference_type TEXT DEFAULT '',
      reference_id TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );

    -- Admin-managed map locations. No rows are seeded; the map starts empty.
    CREATE TABLE IF NOT EXISTS map_markers (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'startup',
      name TEXT NOT NULL,
      city TEXT DEFAULT '',
      state TEXT DEFAULT '',
      state_id TEXT DEFAULT '',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT '',
      link TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );
  `);

  runSafeMigrations();
}

function runSafeMigrations() {
  // 1. Safe non-destructive column additions on existing tables
  ensureColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'reset_token', 'TEXT');
  ensureColumn('users', 'reset_expires_at', 'TEXT');
  ensureColumn('users', 'google_id', 'TEXT');
  ensureColumn('users', 'avatar_url', 'TEXT');
  ensureColumn('users', 'account_status', "TEXT NOT NULL DEFAULT 'active'");
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;');
  db.exec("CREATE INDEX IF NOT EXISTS idx_opportunities_status_type ON opportunities(status, type);");
  db.exec("CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status, published_at);");
  db.exec("CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);");
  ensureColumn('startup_profiles', 'featured', 'INTEGER NOT NULL DEFAULT 0');
  db.exec("CREATE INDEX IF NOT EXISTS idx_content_items_status_kind ON content_items(status, kind);");
  db.exec("CREATE INDEX IF NOT EXISTS idx_map_markers_status ON map_markers(status);");

  // Account/onboarding fields. The users rebuild below normalises them into the base table.
  ensureColumn('users', 'auth_provider', "TEXT NOT NULL DEFAULT 'email'");
  ensureColumn('users', 'provider_account_id', 'TEXT');
  ensureColumn('users', 'onboarding_completed', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'token_version', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'updated_at', 'TEXT');

  ensureColumn('founder_profiles', 'profile_image_url', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'city', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'state', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'looking_for_json', "TEXT DEFAULT '[]'");
  ensureColumn('founder_profiles', 'updated_at', 'TEXT');

  ensureColumn('investor_profiles', 'profile_image_url', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'city', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'state', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'investment_interests_json', "TEXT DEFAULT '[]'");
  ensureColumn('investor_profiles', 'geographic_preference', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'looking_for_json', "TEXT DEFAULT '[]'");
  ensureColumn('investor_profiles', 'updated_at', 'TEXT');

  for (const table of ['mentors', 'experts']) {
    ensureColumn(table, 'profile_image_url', "TEXT DEFAULT ''");
    ensureColumn(table, 'city', "TEXT DEFAULT ''");
    ensureColumn(table, 'state', "TEXT DEFAULT ''");
    ensureColumn(table, 'skills_json', "TEXT DEFAULT '[]'");
    ensureColumn(table, 'current_designation', "TEXT DEFAULT ''");
    ensureColumn(table, 'previous_experience', "TEXT DEFAULT ''");
    ensureColumn(table, 'help_founders_json', "TEXT DEFAULT '[]'");
    ensureColumn(table, 'website', "TEXT DEFAULT ''");
    ensureColumn(table, 'updated_at', 'TEXT');
  }

  ensureColumn('institution_profiles', 'profile_image_url', "TEXT DEFAULT ''");
  ensureColumn('institution_profiles', 'updated_at', 'TEXT');

  ensureColumn('investor_profiles', 'is_verified', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('investor_profiles', 'linkedin', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'investment_experience', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'preferred_locations_json', "TEXT DEFAULT '[]'");
  ensureColumn('investor_profiles', 'bio', "TEXT DEFAULT ''");

  ensureColumn('startup_profiles', 'logo_doc_id', 'TEXT');
  ensureColumn('startup_profiles', 'short_description', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'sub_industry', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'legal_entity_type', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'problem_statement', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'solution_uvp', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'target_customers', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'market_info', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'revenue_range', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'customer_metrics', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'previous_funding', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'b2b_b2c', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'tech_categories_json', "TEXT DEFAULT '[]'");
  ensureColumn('startup_profiles', 'dpiit_recognized', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('startup_profiles', 'dpiit_certificate_doc_id', 'TEXT');
  ensureColumn('startup_profiles', 'verification_status', "TEXT NOT NULL DEFAULT 'User submitted'");
  ensureColumn('startup_profiles', 'verification_note', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'source_name', "TEXT DEFAULT 'User submitted'");
  ensureColumn('startup_profiles', 'source_url', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'retrieved_at', 'TEXT');
  ensureColumn('startup_profiles', 'last_verified_at', 'TEXT');
  ensureColumn('startup_profiles', 'provenance', "TEXT DEFAULT 'Directly submitted by startup account'");
  ensureColumn('startup_profiles', 'limitations', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'is_reported', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('startup_profiles', 'report_reason', "TEXT DEFAULT ''");

  ensureColumn('startup_applications', 'supporting_doc_id', 'TEXT');
  ensureColumn('startup_applications', 'info_request_message', 'TEXT');
  ensureColumn('startup_applications', 'founder_response_message', 'TEXT');

  ensureColumn('grants', 'funding_amount', "TEXT DEFAULT ''");
  ensureColumn('grants', 'industry', "TEXT DEFAULT 'All Sectors'");
  ensureColumn('grants', 'startup_stage', "TEXT DEFAULT 'Early Stage'");
  ensureColumn('grants', 'location_restriction', "TEXT DEFAULT 'India'");
  ensureColumn('grants', 'opening_date', "TEXT DEFAULT ''");
  ensureColumn('grants', 'required_documents', "TEXT DEFAULT ''");
  ensureColumn('grants', 'source_name', "TEXT DEFAULT ''");
  ensureColumn('grants', 'source_url', "TEXT DEFAULT ''");
  ensureColumn('grants', 'retrieved_at', "TEXT DEFAULT ''");
  ensureColumn('grants', 'last_verified_at', "TEXT DEFAULT ''");
  ensureColumn('grants', 'verification_status', "TEXT DEFAULT 'Verified Public Scheme'");

  ensureColumn('mentors', 'is_verified', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('experts', 'is_verified', 'INTEGER NOT NULL DEFAULT 1');

  ensureColumn('mentorship_requests', 'requirements', "TEXT DEFAULT ''");
  ensureColumn('mentorship_requests', 'meeting_link', "TEXT DEFAULT ''");
  ensureColumn('mentorship_requests', 'response_note', "TEXT DEFAULT ''");
  ensureColumn('mentorship_requests', 'updated_at', 'TEXT');

  ensureColumn('investment_offers', 'currency', "TEXT NOT NULL DEFAULT 'INR'");
  ensureColumn('investment_offers', 'valuation', "TEXT DEFAULT ''");
  ensureColumn('investment_offers', 'instrument_type', "TEXT DEFAULT 'CCPS'");
  ensureColumn('investment_offers', 'equity_terms', "TEXT DEFAULT ''");
  ensureColumn('investment_offers', 'investor_legal_details', "TEXT DEFAULT ''");
  ensureColumn('investment_offers', 'startup_legal_details', "TEXT DEFAULT ''");
  ensureColumn('investment_offers', 'founder_signature_name', "TEXT DEFAULT ''");

  ensureColumn('assignments', 'instructions', "TEXT DEFAULT ''");
  ensureColumn('assignments', 'submission_requirements', "TEXT DEFAULT ''");
  ensureColumn('assignments', 'priority', "TEXT NOT NULL DEFAULT 'Medium'");

  ensureColumn('meetings', 'agenda', "TEXT DEFAULT ''");
  ensureColumn('meetings', 'timezone', "TEXT DEFAULT 'Asia/Kolkata (IST)'");
  ensureColumn('meetings', 'duration_minutes', 'INTEGER DEFAULT 30');
  ensureColumn('meetings', 'participants_json', "TEXT DEFAULT '[]'");
  ensureColumn('meetings', 'calendar_provider', "TEXT DEFAULT ''");
  ensureColumn('meetings', 'calendar_event_id', "TEXT DEFAULT ''");
  ensureColumn('meetings', 'notes', "TEXT DEFAULT ''");
  ensureColumn('meetings', 'attendance_status', "TEXT DEFAULT 'Pending'");

  // 2. Rebuild the users table once so it has the complete, nullable auth schema.
  // This also preserves google_id/avatar_url (older rebuilds dropped them) and
  // recreates the partial unique index. Runs for fresh and legacy databases alike.
  const usersSql = getTableSql('users') || '';
  // ALTER TABLE additions do not rewrite original column definitions, so the presence of
  // the original NOT NULL password_hash identifies a users table that still needs the rebuild.
  if (usersSql.includes('password_hash TEXT NOT NULL')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE users_new (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          phone TEXT,
          password_hash TEXT,
          role TEXT CHECK(role IS NULL OR role IN ('founder', 'investor', 'mentor', 'expert', 'institution', 'admin', 'super_admin', 'content_manager', 'moderator')),
          email_verified INTEGER NOT NULL DEFAULT 0,
          reset_token TEXT,
          reset_expires_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT,
          google_id TEXT,
          avatar_url TEXT,
          auth_provider TEXT NOT NULL DEFAULT 'email',
          provider_account_id TEXT,
          onboarding_completed INTEGER NOT NULL DEFAULT 0,
          token_version INTEGER NOT NULL DEFAULT 0
        );
        INSERT INTO users_new (
          id, full_name, email, phone, password_hash, role, email_verified,
          reset_token, reset_expires_at, created_at, updated_at, google_id,
          avatar_url, auth_provider, provider_account_id, onboarding_completed, token_version
        )
        SELECT
          id, full_name, email, phone, password_hash, role,
          COALESCE(email_verified, 0), reset_token, reset_expires_at, created_at,
          NULL, google_id, avatar_url,
          COALESCE(auth_provider, CASE WHEN google_id IS NOT NULL THEN 'google' ELSE 'email' END),
          provider_account_id, COALESCE(onboarding_completed, 0), COALESCE(token_version, 0)
        FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider_account
          ON users(auth_provider, provider_account_id)
          WHERE provider_account_id IS NOT NULL;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const appsSql = getTableSql('startup_applications') || '';
  if (!appsSql.includes("'Withdrawn'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE startup_applications_new (
          id TEXT PRIMARY KEY,
          startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
          founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'Received' CHECK(status IN (
            'Received', 'Under Review', 'Shortlisted', 'Meeting Scheduled',
            'Due Diligence', 'Offer Sent', 'Accepted', 'Rejected', 'Withdrawn'
          )),
          pitch_note TEXT,
          pitch_deck_doc_id TEXT,
          supporting_doc_id TEXT,
          info_request_message TEXT,
          founder_response_message TEXT,
          decision_reason TEXT,
          internal_notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO startup_applications_new (
          id, startup_id, founder_user_id, investor_user_id, status, pitch_note,
          pitch_deck_doc_id, supporting_doc_id, info_request_message, founder_response_message,
          decision_reason, internal_notes, created_at, updated_at
        )
        SELECT id, startup_id, founder_user_id, investor_user_id, status, pitch_note,
               pitch_deck_doc_id, supporting_doc_id, info_request_message, founder_response_message,
               decision_reason, internal_notes, created_at, updated_at FROM startup_applications;
        DROP TABLE startup_applications;
        ALTER TABLE startup_applications_new RENAME TO startup_applications;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const offersSql = getTableSql('investment_offers') || '';
  if (!offersSql.includes("'Withdrawn'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE investment_offers_new (
          id TEXT PRIMARY KEY,
          application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
          startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
          investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          proposed_amount TEXT NOT NULL,
          currency TEXT NOT NULL DEFAULT 'INR',
          valuation TEXT DEFAULT '',
          instrument_type TEXT DEFAULT 'CCPS',
          equity_terms TEXT DEFAULT '',
          terms_and_conditions TEXT NOT NULL,
          additional_conditions TEXT,
          investor_legal_details TEXT DEFAULT '',
          startup_legal_details TEXT DEFAULT '',
          attachment_doc_id TEXT,
          offer_date TEXT NOT NULL,
          expiry_date TEXT NOT NULL,
          signature_name TEXT NOT NULL,
          founder_signature_name TEXT DEFAULT '',
          status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN (
            'Draft', 'Sent', 'Delivered', 'Viewed', 'Accepted', 'Declined', 'Expired', 'Withdrawn'
          )),
          email_provider_message_id TEXT,
          email_error TEXT,
          founder_response_note TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO investment_offers_new (
          id, application_id, startup_id, investor_user_id, founder_user_id, proposed_amount,
          currency, valuation, instrument_type, equity_terms, terms_and_conditions, additional_conditions,
          investor_legal_details, startup_legal_details, attachment_doc_id, offer_date, expiry_date,
          signature_name, founder_signature_name, status, email_provider_message_id, email_error,
          founder_response_note, created_at, updated_at
        )
        SELECT id, application_id, startup_id, investor_user_id, founder_user_id, proposed_amount,
               COALESCE(currency, 'INR'), valuation, COALESCE(instrument_type, 'CCPS'), equity_terms,
               terms_and_conditions, additional_conditions, investor_legal_details, startup_legal_details,
               attachment_doc_id, offer_date, expiry_date, signature_name, founder_signature_name,
               status, email_provider_message_id, email_error, founder_response_note, created_at, updated_at
        FROM investment_offers;
        DROP TABLE investment_offers;
        ALTER TABLE investment_offers_new RENAME TO investment_offers;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const asgSql = getTableSql('assignments') || '';
  if (!asgSql.includes("'Revision Requested'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE assignments_new (
          id TEXT PRIMARY KEY,
          application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
          startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
          investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          instructions TEXT DEFAULT '',
          submission_requirements TEXT DEFAULT '',
          priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low', 'Medium', 'High')),
          due_date TEXT NOT NULL,
          attachment_doc_id TEXT,
          submission_doc_id TEXT,
          submission_notes TEXT,
          review_comments TEXT,
          status TEXT NOT NULL DEFAULT 'Assigned' CHECK(status IN (
            'Assigned', 'In Progress', 'Submitted', 'Revision Requested', 'Reviewed', 'Completed'
          )),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO assignments_new (
          id, application_id, startup_id, investor_user_id, founder_user_id, title, description,
          instructions, submission_requirements, priority, due_date, attachment_doc_id, submission_doc_id,
          submission_notes, review_comments, status, created_at, updated_at
        )
        SELECT id, application_id, startup_id, investor_user_id, founder_user_id, title, description,
               instructions, submission_requirements, COALESCE(priority, 'Medium'), due_date,
               attachment_doc_id, submission_doc_id, submission_notes, review_comments, status, created_at, updated_at
        FROM assignments;
        DROP TABLE assignments;
        ALTER TABLE assignments_new RENAME TO assignments;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const mtgSql = getTableSql('meetings') || '';
  if (!mtgSql.includes("'Declined'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE meetings_new (
          id TEXT PRIMARY KEY,
          application_id TEXT REFERENCES startup_applications(id) ON DELETE SET NULL,
          startup_id TEXT REFERENCES startup_profiles(id) ON DELETE SET NULL,
          investor_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
          founder_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          agenda TEXT DEFAULT '',
          description TEXT,
          scheduled_at TEXT NOT NULL,
          timezone TEXT DEFAULT 'Asia/Kolkata (IST)',
          duration_minutes INTEGER DEFAULT 30,
          participants_json TEXT DEFAULT '[]',
          meeting_link TEXT,
          calendar_provider TEXT DEFAULT '',
          calendar_event_id TEXT DEFAULT '',
          notes TEXT DEFAULT '',
          attendance_status TEXT DEFAULT 'Pending',
          status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN (
            'Scheduled', 'Accepted', 'Declined', 'Reschedule Requested', 'Cancelled', 'Completed'
          )),
          reschedule_note TEXT,
          created_at TEXT NOT NULL
        );
        INSERT INTO meetings_new (
          id, application_id, startup_id, investor_user_id, founder_user_id, title, agenda, description,
          scheduled_at, timezone, duration_minutes, participants_json, meeting_link, calendar_provider,
          calendar_event_id, notes, attendance_status, status, reschedule_note, created_at
        )
        SELECT id, application_id, startup_id, investor_user_id, founder_user_id, title, agenda, description,
               scheduled_at, COALESCE(timezone, 'Asia/Kolkata (IST)'), COALESCE(duration_minutes, 30),
               COALESCE(participants_json, '[]'), meeting_link, calendar_provider, calendar_event_id, notes,
               COALESCE(attendance_status, 'Pending'), status, reschedule_note, created_at
        FROM meetings;
        DROP TABLE meetings;
        ALTER TABLE meetings_new RENAME TO meetings;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  // One-time backfill: existing accounts came from the full registration flow, so consider
  // them onboarded and do not force them through the new post-auth wizard.
  if (!db.prepare("SELECT 1 FROM schema_meta WHERE key = 'legacy_onboarding_backfilled'").get()) {
    db.prepare('UPDATE users SET onboarding_completed = 1 WHERE role IS NOT NULL').run();
    db.prepare("INSERT INTO schema_meta (key, value) VALUES ('legacy_onboarding_backfilled', ?)")
      .run(new Date().toISOString());
  }

  // 3. Create performance indexes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_startups_state ON startup_profiles(state_id);
    CREATE INDEX IF NOT EXISTS idx_startups_industry ON startup_profiles(industry);
    CREATE INDEX IF NOT EXISTS idx_startups_owner ON startup_profiles(owner_user_id);
    CREATE INDEX IF NOT EXISTS idx_apps_investor ON startup_applications(investor_user_id);
    CREATE INDEX IF NOT EXISTS idx_apps_founder ON startup_applications(founder_user_id);
    CREATE INDEX IF NOT EXISTS idx_offers_investor ON investment_offers(investor_user_id);
    CREATE INDEX IF NOT EXISTS idx_offers_founder ON investment_offers(founder_user_id);
    CREATE INDEX IF NOT EXISTS idx_assignments_founder ON assignments(founder_user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);
}

