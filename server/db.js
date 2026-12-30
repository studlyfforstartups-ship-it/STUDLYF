import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';
import { STARTUP_DATABASE_BY_STATE } from '../src/data/ecosystemData.js';
import { DB_BACKEND, MONGODB_URI, MONGODB_DB_NAME } from './dbConfig.js';
import { MongoDatabase } from './mongo/database.js';
import { ensureMongoIndexes } from './mongo/indexes.js';
import { ALL_52_TEMPLATES } from './templatesSeed.js';

const DATA_DIR = path.resolve(process.cwd(), 'server/data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const UPLOAD_DIR = path.resolve(process.cwd(), 'server/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'studylf.db');
let mongoClient = null;

export const db = DB_BACKEND === 'mongodb'
  ? (() => {
      mongoClient = new MongoClient(MONGODB_URI, {
        maxPoolSize: Number(process.env.MONGODB_POOL_MAX) || 10,
        serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS) || 10000,
      });
      return new MongoDatabase(mongoClient, MONGODB_DB_NAME);
    })()
  : new DatabaseSync(DB_PATH);

if (DB_BACKEND === 'sqlite') {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
}

export async function connectMongo() {
  if (!mongoClient) return null;
  await mongoClient.connect();
  return mongoClient;
}

export async function closeMongo() {
  if (mongoClient) await mongoClient.close();
}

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

export async function initSchema() {
  if (DB_BACKEND === 'mongodb') {
    await connectMongo();
    await ensureMongoIndexes(db.db);
    return;
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT,
      role TEXT CHECK(role IS NULL OR role IN ('founder', 'investor', 'mentor', 'expert', 'institution', 'admin')),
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

    CREATE TABLE IF NOT EXISTS founder_stories (
      id TEXT PRIMARY KEY,
      founder_name TEXT NOT NULL DEFAULT '',
      startup_name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Founder Story',
      tags_json TEXT NOT NULL DEFAULT '[]',
      video_doc_id TEXT,
      thumbnail_doc_id TEXT,
      instagram_url TEXT DEFAULT '',
      external_video_url TEXT DEFAULT '',
      thumbnail_url TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_founder_stories_public
      ON founder_stories(is_published, is_featured, display_order, created_at);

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

    -- Ecosystem platform extensions (non-destructive; existing tables untouched)
    CREATE TABLE IF NOT EXISTS availability_slots (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      note TEXT DEFAULT '',
      is_booked INTEGER NOT NULL DEFAULT 0,
      meeting_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT DEFAULT '',
      description TEXT DEFAULT '',
      how_to_use_json TEXT DEFAULT '[]',
      entity_types_json TEXT DEFAULT '[]',
      startup_stages_json TEXT DEFAULT '[]',
      tags_json TEXT DEFAULT '[]',
      primary_format TEXT NOT NULL DEFAULT 'Markdown',
      markdown_content TEXT DEFAULT '',
      is_popular INTEGER NOT NULL DEFAULT 0,
      publish_status TEXT NOT NULL DEFAULT 'Published' CHECK(publish_status IN ('Published', 'Draft', 'Archived')),
      display_order INTEGER NOT NULL DEFAULT 0,
      download_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS template_files (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
      version_label TEXT NOT NULL DEFAULT 'Standard',
      format TEXT NOT NULL DEFAULT 'Markdown',
      document_id TEXT REFERENCES uploaded_documents(id) ON DELETE SET NULL,
      external_preview_url TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_templates_public ON templates(publish_status, category, is_popular, display_order);
    CREATE INDEX IF NOT EXISTS idx_template_files_tpl ON template_files(template_id);

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      participant_a_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      participant_b_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      context_type TEXT NOT NULL DEFAULT 'ecosystem',
      context_id TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_message_at TEXT,
      UNIQUE(participant_a_user_id, participant_b_user_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      attachment_doc_id TEXT,
      created_at TEXT NOT NULL,
      read_at TEXT
    );

    CREATE TABLE IF NOT EXISTS investment_interests (
      id TEXT PRIMARY KEY,
      investor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      founder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      startup_id TEXT NOT NULL REFERENCES startup_profiles(id) ON DELETE CASCADE,
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Expressed' CHECK(status IN ('Expressed', 'Responded', 'Converted', 'Closed')),
      founder_response TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS opportunity_application_history (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES grant_applications(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT DEFAULT '',
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS founder_journey_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stage_key TEXT NOT NULL,
      step_key TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      PRIMARY KEY (user_id, stage_key, step_key)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_roles_json TEXT NOT NULL DEFAULT '[]',
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);

  runSafeMigrations();
}

async function relaxUsersRoleConstraint() {
  const columns = await db.prepare('PRAGMA table_info(users)').all();
  const role = columns.find((column) => column.name === 'role');
  const passwordHash = columns.find((column) => column.name === 'password_hash');
  if (!role || !passwordHash || (!role.notnull && !passwordHash.notnull)) return;

  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    db.exec(`
      BEGIN;
      CREATE TABLE users_rebuilt (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT,
        password_hash TEXT,
        role TEXT CHECK(role IS NULL OR role IN ('founder', 'investor', 'mentor', 'expert', 'institution', 'admin')),
        email_verified INTEGER NOT NULL DEFAULT 0,
        reset_token TEXT,
        reset_expires_at TEXT,
        created_at TEXT NOT NULL,
        google_id TEXT,
        avatar_url TEXT,
        username TEXT
      );
      INSERT INTO users_rebuilt (
        id, full_name, email, phone, password_hash, role,
        email_verified, reset_token, reset_expires_at, created_at, google_id, avatar_url, username
      )
      SELECT
        id, full_name, email, phone, password_hash, role,
        email_verified, reset_token, reset_expires_at, created_at, google_id, avatar_url, username
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_rebuilt RENAME TO users;
      COMMIT;
    `);
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
    console.error('[USERS_SCHEMA_MIGRATION_ERROR]', err?.message);
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

async function runSafeMigrations() {
  // 1. Safe non-destructive column additions on existing tables
  ensureColumn('users', 'username', 'TEXT');
  ensureColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'reset_token', 'TEXT');
  ensureColumn('users', 'reset_expires_at', 'TEXT');
  ensureColumn('users', 'google_id', 'TEXT');
  ensureColumn('users', 'avatar_url', 'TEXT');
  relaxUsersRoleConstraint();
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;');

  ensureColumn('investor_profiles', 'is_verified', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('investor_profiles', 'linkedin', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'investment_experience', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'preferred_locations_json', "TEXT DEFAULT '[]'");
  ensureColumn('investor_profiles', 'bio', "TEXT DEFAULT ''");
  ensureColumn('investor_profiles', 'contact_preferences', "TEXT DEFAULT ''");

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

  ensureColumn('uploaded_documents', 'gridfs_file_id', 'TEXT');

  ensureColumn('founder_stories', 'instagram_url', "TEXT DEFAULT ''");
  ensureColumn('founder_stories', 'external_video_url', "TEXT DEFAULT ''");
  ensureColumn('founder_stories', 'thumbnail_url', "TEXT DEFAULT ''");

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

  // Ecosystem platform extension columns (safe additive migrations)
  ensureColumn('founder_profiles', 'website', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'twitter', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'github', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'instagram', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'startup_sector', "TEXT DEFAULT ''");
  ensureColumn('founder_profiles', 'startup_stage', "TEXT DEFAULT ''");
  ensureColumn('startup_profiles', 'startup_status', "TEXT NOT NULL DEFAULT 'Active'");

  ensureColumn('grants', 'category', "TEXT NOT NULL DEFAULT 'Grant'");
  ensureColumn('grants', 'publish_status', "TEXT NOT NULL DEFAULT 'Published'");
  ensureColumn('grants', 'is_featured', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('grants', 'logo_url', "TEXT DEFAULT ''");
  ensureColumn('grants', 'logo_doc_id', 'TEXT');
  ensureColumn('grants', 'application_url', "TEXT DEFAULT ''");
  ensureColumn('grants', 'expiry_date', "TEXT DEFAULT ''");
  ensureColumn('grants', 'offer_text', "TEXT DEFAULT ''");
  ensureColumn('grants', 'sectors_json', "TEXT DEFAULT '[]'");
  ensureColumn('grants', 'stages_json', "TEXT DEFAULT '[]'");
  ensureColumn('grants', 'created_at', 'TEXT');
  ensureColumn('grants', 'updated_at', 'TEXT');

  ensureColumn('grant_applications', 'notes', "TEXT DEFAULT ''");
  ensureColumn('grant_applications', 'next_action', "TEXT DEFAULT ''");
  ensureColumn('grant_applications', 'updated_at', 'TEXT');

  ensureColumn('meetings', 'requester_user_id', 'TEXT');
  ensureColumn('meetings', 'target_user_id', 'TEXT');
  ensureColumn('meetings', 'meeting_type', "TEXT NOT NULL DEFAULT 'investor'");
  ensureColumn('meetings', 'mentorship_request_id', 'TEXT');
  ensureColumn('meetings', 'updated_at', 'TEXT');
  ensureColumn('meetings', 'proposed_scheduled_at', 'TEXT');
  ensureColumn('investor_profiles', 'is_published', 'INTEGER NOT NULL DEFAULT 1');

  ensureColumn('investment_offers', 'workflow_stage', "TEXT NOT NULL DEFAULT 'Proposal'");
  ensureColumn('investment_offers', 'stage_notes', "TEXT DEFAULT ''");

  const legacyMentorColumns = !tableColumns('mentors').includes('approval_status');
  const legacyExpertColumns = !tableColumns('experts').includes('approval_status');
  ensureColumn('mentors', 'approval_status', "TEXT NOT NULL DEFAULT 'Pending'");
  ensureColumn('mentors', 'is_published', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('experts', 'approval_status', "TEXT NOT NULL DEFAULT 'Pending'");
  ensureColumn('experts', 'is_published', 'INTEGER NOT NULL DEFAULT 0');

  // One-time migration: existing verified/seeded public mentors and experts stay visible;
  // newly self-registered profiles require admin approval before publication.
  if (legacyMentorColumns) {
    await db.prepare("UPDATE mentors SET approval_status = 'Approved', is_published = 1 WHERE COALESCE(is_verified, 0) = 1").run();
  }
  if (legacyExpertColumns) {
    await db.prepare("UPDATE experts SET approval_status = 'Approved', is_published = 1 WHERE COALESCE(is_verified, 0) = 1").run();
  }

  // 2. Rebuild CHECK constraints cleanly if older tables lack 'admin', 'institution', or 'Withdrawn'
  const usersSql = getTableSql('users') || '';
  if (!usersSql.includes("'admin'") || !usersSql.includes("'institution'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE users_new (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          phone TEXT,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('founder', 'investor', 'mentor', 'expert', 'institution', 'admin')),
          email_verified INTEGER NOT NULL DEFAULT 0,
          reset_token TEXT,
          reset_expires_at TEXT,
          created_at TEXT NOT NULL
        );
        INSERT INTO users_new (id, full_name, email, phone, password_hash, role, email_verified, reset_token, reset_expires_at, created_at)
        SELECT id, full_name, email, phone, password_hash, role, COALESCE(email_verified, 0), reset_token, reset_expires_at, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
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

  const meetingsStatusSql = getTableSql('meetings') || '';
  if (!meetingsStatusSql.includes("'Requested'") || !meetingsStatusSql.includes("'Confirmed'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE meetings_status_new (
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
          status TEXT NOT NULL DEFAULT 'Requested' CHECK(status IN (
            'Requested', 'Scheduled', 'Confirmed', 'Accepted', 'Declined',
            'Reschedule Requested', 'Cancelled', 'Completed'
          )),
          reschedule_note TEXT,
          proposed_scheduled_at TEXT,
          requester_user_id TEXT,
          target_user_id TEXT,
          meeting_type TEXT NOT NULL DEFAULT 'investor',
          mentorship_request_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT
        );
        INSERT INTO meetings_status_new (
          id, application_id, startup_id, investor_user_id, founder_user_id, title, agenda, description,
          scheduled_at, timezone, duration_minutes, participants_json, meeting_link, calendar_provider,
          calendar_event_id, notes, attendance_status, status, reschedule_note, proposed_scheduled_at,
          requester_user_id, target_user_id, meeting_type, mentorship_request_id, created_at, updated_at
        )
        SELECT id, application_id, startup_id, investor_user_id, founder_user_id, title, agenda, description,
               scheduled_at, COALESCE(timezone, 'Asia/Kolkata (IST)'), COALESCE(duration_minutes, 30),
               COALESCE(participants_json, '[]'), meeting_link, calendar_provider, calendar_event_id, notes,
               COALESCE(attendance_status, 'Pending'), status, reschedule_note, proposed_scheduled_at,
               requester_user_id, target_user_id, COALESCE(meeting_type, 'investor'), mentorship_request_id,
               created_at, updated_at
        FROM meetings;
        DROP TABLE meetings;
        ALTER TABLE meetings_status_new RENAME TO meetings;
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  // 3. Clean demo label from Aarav Kulkarni's existing startup row without deleting his data
  await db.prepare(`
    UPDATE startup_profiles
    SET name = 'VaaniStack AI',
        traction = CASE WHEN traction LIKE '%Demo Workspace Record%' THEN '' ELSE traction END,
        verification_status = CASE WHEN owner_user_id IS NOT NULL AND verification_status = 'User submitted' THEN 'User submitted' ELSE verification_status END,
        provenance = CASE WHEN owner_user_id IS NOT NULL THEN 'Founder account profile (VaaniStack AI)' ELSE provenance END
    WHERE id = 'vaanistack-demo' AND name LIKE '%Demo Workspace Startup%'
  `).run();

  // Remove the synthetic demo-labeled grant cohort if present
  await db.prepare("DELETE FROM grants WHERE id = 'grant-social-alpha' AND provider LIKE '%(Demo)%'").run();

  // 4. Create performance indexes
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
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username
      ON users(username) WHERE username IS NOT NULL AND username <> '';
    CREATE INDEX IF NOT EXISTS idx_grants_publish_category ON grants(publish_status, category, is_featured);
    CREATE INDEX IF NOT EXISTS idx_availability_user_start ON availability_slots(user_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_conversations_participants ON conversations(participant_a_user_id, participant_b_user_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_messages_unread ON messages(conversation_id, read_at);
    CREATE INDEX IF NOT EXISTS idx_meetings_participants ON meetings(founder_user_id, target_user_id, investor_user_id, scheduled_at);
    CREATE INDEX IF NOT EXISTS idx_interests_founder ON investment_interests(founder_user_id, investor_user_id);
    CREATE INDEX IF NOT EXISTS idx_opp_app_history ON opportunity_application_history(application_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_journey_user ON founder_journey_progress(user_id, stage_key);
  `);
}

/**
 * Seeds ONLY verified public reference records (data sources, public company records,
 * and official Government of India grant portals with explicit provenance).
 * Never injects fake founder/investor accounts or demo applications in production.
 */
export async function seedPublicReferenceData() {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  // Public Data Sources Registry
  const srcCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM data_sources').get()).cnt;
  if (srcCount === 0) {
    const insertSource = await db.prepare(`
      INSERT INTO data_sources (id, source_name, source_url, provenance_type, limitations, retrieved_at, last_verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    await insertSource.run(
      'src-startup-india',
      'Startup India Seed Fund Scheme (DPIIT)',
      'https://seedfund.startupindia.gov.in',
      'Official Government Portal',
      'Deadlines depend on individual empaneled incubator cycles; confirm directly on portal.',
      now,
      today
    );
    await insertSource.run(
      'src-birac',
      'BIRAC Official Scheme Portal',
      'https://birac.nic.in',
      'Official Government Portal',
      'Calls open bi-annually; check current RFP window on birac.nic.in.',
      now,
      today
    );
    await insertSource.run(
      'src-meity',
      'MeitY Startup Hub (TIDE 2.0)',
      'https://meitystartuphub.in',
      'Official Government Portal',
      'Applications routed through designated TIDE 2.0 incubation centres.',
      now,
      today
    );
    await insertSource.run(
      'src-dst-nidhi',
      'DST NIDHI-PRAYAS Portal',
      'https://www.nidhi-prayas.org',
      'Official Government Portal',
      'Administered via DST-approved PRAYAS centres (PCs).',
      now,
      today
    );
    await insertSource.run(
      'src-public-companies',
      'Official Corporate Websites & Public Disclosures',
      'https://www.startupindia.gov.in',
      'Public Company Websites',
      'Headquarters state, industry, and official websites verified against public company pages; private revenue/valuations are omitted unless disclosed.',
      now,
      today
    );
  }

  // Ensure all verified public companies in STARTUP_DATABASE_BY_STATE are seeded
  const existingRows = await db.prepare('SELECT id FROM startup_profiles').all();
  const existingIds = new Set(existingRows.map((r) => r.id));
  const insertStartup = await db.prepare(`
    INSERT INTO startup_profiles (
      id, owner_user_id, name, logo_url, short_description, description, website, industry,
      state_id, state_name, headquarters, founder_details, business_model, product_info,
      funding_stage, is_verified, verification_status, source_name, source_url,
      retrieved_at, last_verified_at, provenance, limitations, popularity_score, created_at, updated_at
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'Verified Public Record', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const list of Object.values(STARTUP_DATABASE_BY_STATE)) {
    for (const s of list) {
      if (existingIds.has(s.id)) continue;
      await insertStartup.run(
        s.id,
        s.name,
        s.logo,
        s.shortDescription,
        s.shortDescription,
        s.website,
        s.industry,
        s.stateId,
        s.stateName,
        s.headquarters,
        s.founders,
        'Publicly operating company',
        s.shortDescription,
        s.stage,
        'Official Company Website',
        s.website,
        now,
        today,
        'Publicly disclosed headquarters & official website',
        'Private financial metrics and unverified funding terms are intentionally omitted.',
        s.popularityScore || 85,
        now,
        now
      );
    }
  }

  await db.prepare(`
    UPDATE startup_profiles
    SET verification_status = 'Verified Public Record',
        source_name = COALESCE(NULLIF(source_name, 'User submitted'), 'Official Company Website'),
        source_url = COALESCE(NULLIF(source_url, ''), website),
        last_verified_at = COALESCE(last_verified_at, ?),
        provenance = 'Publicly disclosed headquarters & official website'
    WHERE owner_user_id IS NULL AND is_verified = 1
  `).run(today);

  // Ensure official Government of India grants have complete provenance metadata
  const grantsCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM grants').get()).cnt;
  if (grantsCount === 0) {
    const insertGrant = await db.prepare(`
      INSERT INTO grants (
        id, title, provider, grant_type, support_summary, funding_amount, eligibility,
        industry, startup_stage, location_restriction, opening_date, deadline,
        required_documents, website, source_name, source_url, retrieved_at, last_verified_at,
        verification_status, description, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Verified Public Scheme', ?, 'Open')
    `);

    const officialGrants = [
      [
        'grant-sisfs',
        'Startup India Seed Fund Scheme (SISFS)',
        'DPIIT · Government of India',
        'Government Grant',
        'Proof-of-concept grant and early commercialization assistance via empaneled incubators',
        'Disclosed per SISFS guidelines (varies by grant vs. debt/convertible track)',
        'DPIIT-recognized startups incorporated in India not more than 2 years ago at application',
        'All Sectors',
        'Pre-Seed / Seed',
        'India (Pan-India via Empaneled Incubators)',
        'Closed (31 May 2026)',
        '2026-05-31 (Closed for new startup applications; incubator selections closed 2026-06-30)',
        'DPIIT Recognition Certificate, Incorporation Certificate, Pitch Deck',
        'https://seedfund.startupindia.gov.in',
        'Startup India Seed Fund Portal',
        'https://seedfund.startupindia.gov.in',
        now,
        today,
        'Provides financial assistance to startups for proof of concept, prototype development, product trials, market entry, and commercialization.',
      ],
      [
        'grant-birac-big',
        'BIRAC Biotechnology Ignition Grant (BIG)',
        'BIRAC · Dept. of Biotechnology, Govt. of India',
        'Government Grant',
        'Early-stage biotech and HealthTech proof-of-concept ignition funding',
        'Disclosed on official BIRAC BIG call notice',
        'Indian biotech/MedTech founders, researchers, and early-stage companies under 5 years',
        'HealthTech / Biotech',
        'Pre-Seed / Proof of Concept',
        'India (via BIG Partners)',
        'Bi-annual Calls',
        'Check active call window on official BIRAC portal',
        'Project Proposal, Founder ID / Incorporation Proof, Technical Milestones',
        'https://birac.nic.in',
        'BIRAC Official Portal',
        'https://birac.nic.in',
        now,
        today,
        'Supports high-risk, innovative MedTech, HealthTech, diagnostics, and life-sciences ideas from ideation to proof of concept.',
      ],
      [
        'grant-tide2',
        'MeitY TIDE 2.0 Incubation Support',
        'Ministry of Electronics & Information Technology',
        'Incubation',
        'Prototype support, technical mentorship, and incubation access across TIDE 2.0 centres',
        'Varies by TIDE 2.0 EiR / Grant track per official guidelines',
        'Indian tech startups building in AI, IoT, robotics, fintech, or deep-tech hardware',
        'AI / SaaS / DeepTech / FinTech',
        'Pre-Seed / Seed',
        'India (Selected TIDE 2.0 Centres)',
        'Cohort-based',
        'Rolling per host incubator schedule',
        'Startup Brief, Prototype Overview, Incorporation / Team Details',
        'https://meitystartuphub.in',
        'MeitY Startup Hub',
        'https://meitystartuphub.in',
        now,
        today,
        'Empowers technology entrepreneurship through technical and financial support via premier academic & R&D incubators across India.',
      ],
      [
        'grant-nidhi-prayas',
        'DST NIDHI-PRAYAS Hardware Prototype Grant',
        'Dept. of Science & Technology, Govt. of India',
        'Government Grant',
        'Prototype development support & fab-lab access for physical product innovators',
        'Disclosed per DST NIDHI-PRAYAS guidelines',
        'Indian innovators and early hardware/DeepTech startups developing physical prototypes',
        'DeepTech / CleanTech / Hardware',
        'Pre-Seed / Prototype',
        'India (via PRAYAS Centres)',
        'Quarterly Cycles',
        'Check respective PRAYAS Centre call schedule',
        'Prototype Plan, Technical Drawings, Founder Identity Proof',
        'https://www.nidhi-prayas.org',
        'DST NIDHI-PRAYAS Portal',
        'https://www.nidhi-prayas.org',
        now,
        today,
        'Bridges the gap between idea and physical prototype for hardware, CleanTech, robotics, and engineering founders.',
      ],
    ];

    for (const g of officialGrants) await insertGrant.run(...g);
    await db.prepare(`UPDATE grants SET status = 'Closed' WHERE id = 'grant-sisfs'`).run();
  } else {
    await db.prepare(`
      UPDATE grants
      SET source_name = COALESCE(NULLIF(source_name, ''), provider),
          source_url = COALESCE(NULLIF(source_url, ''), website),
          last_verified_at = COALESCE(NULLIF(last_verified_at, ''), ?),
          verification_status = 'Verified Public Scheme'
      WHERE source_name = '' OR source_name IS NULL
    `).run(today);
    await db.prepare(`
      UPDATE grants
      SET status = 'Closed',
          opening_date = 'Closed (31 May 2026)',
          deadline = '2026-05-31 (Closed for new startup applications; incubator selections closed 2026-06-30)',
          last_verified_at = ?
      WHERE id = 'grant-sisfs'
    `).run(today);
  }

  // Idempotent seed for all 52 STUDLYF startup templates + authorized binary assets
  const existingTplRows = await db.prepare('SELECT id FROM templates').all();
  const existingTplIds = new Set(existingTplRows.map((r) => r.id));

  const assetsDir = path.resolve(process.cwd(), 'server/assets/templates');
  const manifestPath = path.join(assetsDir, 'manifest.json');
  const assetBySlug = new Map();
  if (fs.existsSync(manifestPath)) {
    try {
      const manifestList = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (Array.isArray(manifestList)) {
        for (const entry of manifestList) {
          if (entry?.slug) assetBySlug.set(entry.slug, entry);
        }
      }
    } catch {
      // ignore malformed manifest
    }
  }

  for (const tpl of ALL_52_TEMPLATES) {
    const asset = assetBySlug.get(tpl.slug) || null;
    const primaryFmt = asset?.format || tpl.primaryFormat || 'Markdown';

    if (!existingTplIds.has(tpl.id)) {
      await db.prepare(`
        INSERT INTO templates (
          id, slug, title, category, summary, description,
          how_to_use_json, entity_types_json, startup_stages_json, tags_json,
          primary_format, markdown_content, is_popular, publish_status,
          display_order, download_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, 0, ?, ?)
      `).run(
        tpl.id,
        tpl.slug,
        tpl.title,
        tpl.category,
        tpl.summary || '',
        tpl.description || '',
        JSON.stringify(tpl.howToUse || []),
        JSON.stringify(tpl.entityTypes || []),
        JSON.stringify(tpl.startupStages || []),
        JSON.stringify(tpl.tags || []),
        primaryFmt,
        tpl.markdownContent || '',
        tpl.isPopular ? 1 : 0,
        tpl.displayOrder || 0,
        now,
        now
      );
    } else if (asset) {
      await db
        .prepare('UPDATE templates SET primary_format = ? WHERE id = ?')
        .run(primaryFmt, tpl.id);
    }

    if (asset) {
      const srcAssetPath = path.join(assetsDir, path.basename(asset.storedFileName));
      const destUploadPath = path.join(UPLOAD_DIR, path.basename(asset.storedFileName));
      if (fs.existsSync(srcAssetPath) && !fs.existsSync(destUploadPath)) {
        fs.copyFileSync(srcAssetPath, destUploadPath);
      }

      const adminRow = await db
        .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
        .get();
      const ownerUserId = adminRow?.id || 'system-templates';

      const docId = `doc-tpl-${tpl.slug}`;
      const existingDoc = await db
        .prepare('SELECT id FROM uploaded_documents WHERE id = ?')
        .get(docId);

      if (!existingDoc) {
        await db.prepare(`
          INSERT INTO uploaded_documents (
            id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, gridfs_file_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'template_asset', NULL, ?)
        `).run(
          docId,
          ownerUserId,
          asset.originalName || asset.storedFileName,
          path.basename(asset.storedFileName),
          asset.mimeType || 'application/octet-stream',
          Number(asset.sizeBytes) || 0,
          now
        );
      }

      const officialFileId = `tfile-${tpl.slug}-official`;
      const existingFile = await db
        .prepare('SELECT id FROM template_files WHERE id = ?')
        .get(officialFileId);
      const vLabel =
        asset.format === 'PDF'
          ? 'Official PDF'
          : asset.format === 'PPTX'
            ? 'Official Pitch Deck (PPTX)'
            : `Official ${asset.format}`;

      if (!existingFile) {
        await db.prepare(`
          INSERT INTO template_files (
            id, template_id, version_label, format, document_id, external_preview_url, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          officialFileId,
          tpl.id,
          vLabel,
          asset.format,
          docId,
          asset.externalPreviewUrl || '',
          now
        );
      } else {
        await db
          .prepare(
            'UPDATE template_files SET version_label = ?, format = ?, document_id = ?, external_preview_url = ? WHERE id = ?'
          )
          .run(vLabel, asset.format, docId, asset.externalPreviewUrl || '', officialFileId);
      }

      await db
        .prepare('DELETE FROM template_files WHERE template_id = ? AND document_id IS NULL')
        .run(tpl.id);
    }
  }
}
