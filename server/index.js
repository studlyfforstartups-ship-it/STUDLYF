import './env.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { db, initSchema, seedPublicReferenceData, UPLOAD_DIR } from './db.js';
import { requireAuth, requireRole, signToken, verifyToken } from './auth.js';
import {
  createNotificationAndEmail,
  getEmailProviderConfig,
  sendTransactionalEmail,
} from './services/emailService.js';
import { generateOfferPdfBuffer } from './services/pdfService.js';
import {
  AiConfigurationError,
  executeStudylfAi,
  getAiProviderStatus,
} from './services/aiService.js';
import {
  getCalendarConfigStatus,
  syncMeetingToGoogleCalendar,
} from './services/calendarService.js';
import {
  deleteFounderMedia,
  getFounderMediaMeta,
  isGridFsConfigured,
  openFounderMediaStream,
  uploadFounderMedia,
} from './services/gridfsStorage.js';
import {
  getPublishedCmsByType,
  parseInstagramUrl,
  registerCmsRoutes,
  resolveStoryMediaType,
  serializePublicGrant,
} from './cms.js';

await initSchema();
await seedPublicReferenceData();

const app = express();
const allowedOrigins = String(process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors(
    allowedOrigins.length
      ? {
          origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
            return callback(new Error('Origin not allowed by CORS policy'));
          },
          credentials: true,
        }
      : {}
  )
);
app.use(express.json({ limit: '4mb' }));

// Security headers for API responses
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Lightweight in-memory rate limiter for auth & AI routes
function createRateLimiter({ windowMs, max }) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
      return next();
    }
    if (entry.count >= max) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      });
    }
    entry.count += 1;
    return next();
  };
}

const authLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });
const aiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/google', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/request-otp', authLimiter);
app.use('/api/auth/verify-otp', authLimiter);
app.use('/api/ai/assist', aiLimiter);

// File upload rules
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
]);

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported file type. Allowed: PDF, PNG, JPG, SVG, WEBP, DOCX, XLSX, CSV.'));
  },
});

async function recordActivity({ entityType, entityId, actorUserId = null, actorName = '', action, details = '' }) {
  await db.prepare(`
    INSERT INTO activity_history (id, entity_type, entity_id, actor_user_id, actor_name, action, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `act-${crypto.randomUUID()}`,
    entityType,
    entityId,
    actorUserId,
    actorName,
    action,
    details,
    new Date().toISOString()
  );
}

async function recordAudit({ actorUserId = null, actorRole = '', action, targetType = '', targetId = '', metadata = {} }) {
  await db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `aud-${crypto.randomUUID()}`,
    actorUserId,
    actorRole,
    action,
    targetType,
    targetId,
    JSON.stringify(metadata),
    new Date().toISOString()
  );
}

async function formatStartupRow(row, includePrivate = false) {
  if (!row) return null;
  const tags = await db
    .prepare('SELECT id, tag, source, approved FROM tags WHERE startup_id = ? AND approved = 1')
    .all(row.id);

  const logoSrc = row.logo_doc_id
    ? `/api/public/logos/${row.logo_doc_id}`
    : row.logo_url || '';

  const base = {
    id: row.id,
    ownerUserId: row.owner_user_id,
    name: row.name,
    logo: logoSrc,
    logoDocId: row.logo_doc_id || null,
    shortDescription: row.short_description || row.description,
    description: row.description,
    website: row.website || '',
    industry: row.industry,
    subIndustry: row.sub_industry || '',
    category: row.industry,
    stateId: row.state_id,
    stateName: row.state_name,
    headquarters: row.headquarters,
    city: row.headquarters,
    location: `${row.headquarters}, ${row.state_name}`,
    foundingYear: row.founding_year,
    legalEntityType: row.legal_entity_type || '',
    founders: row.founder_details || 'Founding Team',
    teamMembers: JSON.parse(row.team_members_json || '[]'),
    problemStatement: row.problem_statement || '',
    solutionUvp: row.solution_uvp || '',
    businessModel: row.business_model || '',
    targetCustomers: row.target_customers || '',
    marketInfo: row.market_info || '',
    productInfo: row.product_info || '',
    traction: row.traction || '',
    revenueRange: row.revenue_range || '',
    customerMetrics: row.customer_metrics || '',
    stage: row.funding_stage || '',
    fundingStage: row.funding_stage || '',
    fundingRequirements: row.funding_requirements || '',
    previousFunding: row.previous_funding || '',
    b2bB2c: row.b2b_b2c || '',
    techCategories: JSON.parse(row.tech_categories_json || '[]'),
    dpiitRecognized: Boolean(row.dpiit_recognized),
    isVerified: Boolean(row.is_verified),
    verificationStatus: row.verification_status || (row.is_verified ? 'Verified Public Record' : 'User submitted'),
    verificationNote: row.verification_note || '',
    sourceName: row.source_name || 'User submitted',
    sourceUrl: row.source_url || '',
    retrievedAt: row.retrieved_at || '',
    lastVerifiedAt: row.last_verified_at || '',
    provenance: row.provenance || '',
    limitations: row.limitations || '',
    popularityScore: row.popularity_score || 50,
    tags,
  };

  if (includePrivate) {
    base.pitchDeckDocId = row.pitch_deck_doc_id || null;
    base.financialDocId = row.financial_doc_id || null;
    base.dpiitCertificateDocId = row.dpiit_certificate_doc_id || null;
  }
  return base;
}

function computeProfileCompletion(row) {
  if (!row) return 0;
  const checks = [
    Boolean(row.name),
    Boolean(row.short_description || row.description),
    Boolean(row.description),
    Boolean(row.industry),
    Boolean(row.headquarters),
    Boolean(row.website),
    Boolean(row.founding_year),
    Boolean(row.business_model),
    Boolean(row.problem_statement),
    Boolean(row.solution_uvp),
    Boolean(row.funding_stage),
    Boolean(row.funding_requirements),
    Boolean(row.pitch_deck_doc_id),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// ------------------------------------------------------------------
// HEALTH & SYSTEM CAPABILITIES
// ------------------------------------------------------------------
app.get('/api/health', async (req, res) => {
  try {
    await db.prepare('SELECT 1').get();
    res.json({
      ok: true,
      database: 'sqlite',
      ai: getAiProviderStatus(),
      email: getEmailProviderConfig(),
      calendar: getCalendarConfigStatus(),
    });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'Database unavailable' });
  }
});

// ------------------------------------------------------------------
// AUTHENTICATION & REGISTRATION
// ------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  try {
    const {
      role,
      fullName,
      email,
      phone,
      password,
      startupName,
      website,
      industry,
      stateId,
      stateName,
      headquarters,
      foundingYear,
      fundingStage,
      fundingRequirements,
      startupDescription,
      problemStatement,
      solutionUvp,
      businessModel,
      traction,
      revenueRange,
      teamSize,
      logoDocId,
      pitchDeckDocId,
      organization,
      investorType,
      location,
      preferredIndustries,
      investmentStages,
      preferredLocations,
      investmentRange,
      portfolioInfo,
      investmentPreferences,
      investmentExperience,
      bio,
      experienceYears,
      expertise,
      expertCategory,
      profileDescription,
      availability,
      linkedin,
    } = req.body || {};

    // Role is optional for the simple email + password signup flow.
    // Public registration never permits 'admin' role escalation.
    const requestedRole = typeof role === 'string' && role.trim() ? role.trim() : null;
    const ALLOWED_REGISTRATION_ROLES = ['founder', 'investor', 'mentor', 'expert', 'institution'];
    if (requestedRole && !ALLOWED_REGISTRATION_ROLES.includes(requestedRole)) {
      return res.status(400).json({ error: 'Invalid registration role.' });
    }
    if (
      typeof fullName !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !fullName.trim() ||
      !email.trim() ||
      password.length < 6
    ) {
      return res.status(400).json({
        error: 'Full name, valid email, and password (minimum 6 characters) are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = await bcrypt.hash(password, 10);

    await db.exec('BEGIN TRANSACTION;');
    try {
      await db.prepare(`
        INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
      `).run(userId, fullName.trim(), normalizedEmail, phone?.trim() || '', passwordHash, requestedRole, now);

      if (requestedRole === 'founder') {
        if (!startupName?.trim() || !industry?.trim() || !headquarters?.trim() || !startupDescription?.trim()) {
          throw new Error('VALIDATION:Startup name, industry, headquarters, and description are required.');
        }

        await db.prepare('INSERT INTO founder_profiles (user_id, bio, linkedin, location) VALUES (?, ?, ?, ?)').run(
          userId,
          startupDescription.trim(),
          linkedin?.trim() || '',
          `${headquarters.trim()}, ${stateName || ''}`
        );

        const startupId = `stp-${crypto.randomUUID()}`;
        const cleanWebsite = website?.trim()
          ? website.trim().startsWith('http')
            ? website.trim()
            : `https://${website.trim()}`
          : '';

        const cleanLogoUrl = logoDocId ? `/api/public/logos/${startupId}` : '';

        await db.prepare(`
          INSERT INTO startup_profiles (
            id, owner_user_id, name, logo_url, logo_doc_id, short_description, description, website, industry,
            state_id, state_name, headquarters, founding_year, founder_details,
            problem_statement, solution_uvp, business_model, traction, revenue_range, customer_metrics,
            funding_stage, funding_requirements, pitch_deck_doc_id, is_verified,
            verification_status, source_name, provenance, popularity_score, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'User submitted', 'User submitted', 'Submitted directly by founder during registration', 55, ?, ?)
        `).run(
          startupId,
          userId,
          startupName.trim(),
          cleanLogoUrl,
          logoDocId || null,
          startupDescription.trim().slice(0, 180),
          startupDescription.trim(),
          cleanWebsite,
          industry.trim(),
          stateId || 'ka',
          stateName || 'Karnataka',
          headquarters.trim(),
          foundingYear ? Number(foundingYear) : null,
          fullName.trim(),
          problemStatement?.trim() || '',
          solutionUvp?.trim() || '',
          businessModel?.trim() || '',
          traction?.trim() || '',
          revenueRange?.trim() || '',
          teamSize ? `Team size: ${String(teamSize).trim()}` : '',
          fundingStage || 'Pre-Seed',
          fundingRequirements?.trim() || '',
          pitchDeckDocId || null,
          now,
          now
        );

        if (pitchDeckDocId) {
          await db.prepare('UPDATE uploaded_documents SET owner_user_id = ? WHERE id = ?').run(userId, pitchDeckDocId);
        }
        if (logoDocId) {
          await db.prepare('UPDATE uploaded_documents SET owner_user_id = ? WHERE id = ?').run(userId, logoDocId);
        }
      } else if (requestedRole === 'investor') {
        await db.prepare(`
          INSERT INTO investor_profiles (
            user_id, organization, investor_type, website, location,
            preferred_industries_json, investment_stages_json, preferred_locations_json,
            investment_range, portfolio_info, investment_preferences,
            linkedin, investment_experience, bio, is_verified
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          userId,
          organization?.trim() || '',
          investorType?.trim() || 'Angel Investor',
          website?.trim() || '',
          location?.trim() || '',
          JSON.stringify(Array.isArray(preferredIndustries) ? preferredIndustries : []),
          JSON.stringify(Array.isArray(investmentStages) ? investmentStages : []),
          JSON.stringify(Array.isArray(preferredLocations) ? preferredLocations : []),
          investmentRange?.trim() || '',
          portfolioInfo?.trim() || '',
          investmentPreferences?.trim() || '',
          linkedin?.trim() || '',
          investmentExperience?.trim() || '',
          bio?.trim() || ''
        );

        await db.prepare('INSERT INTO shortlists (id, investor_user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
          `sl-${crypto.randomUUID()}`,
          userId,
          'Primary Watchlist',
          now
        );
      } else if (requestedRole === 'mentor') {
        await db.prepare(`
          INSERT INTO mentors (
            id, user_id, name, email, experience_years, expertise, industry,
            organization, description, availability, linkedin, is_verified
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          `mtr-${crypto.randomUUID()}`,
          userId,
          fullName.trim(),
          normalizedEmail,
          experienceYears?.trim() || '',
          expertise?.trim() || '',
          industry?.trim() || 'Cross-Sector',
          organization?.trim() || '',
          profileDescription?.trim() || '',
          availability?.trim() || 'By Appointment',
          linkedin?.trim() || ''
        );
      } else if (requestedRole === 'expert') {
        await db.prepare(`
          INSERT INTO experts (
            id, user_id, name, email, category, experience_years, expertise,
            industry, organization, description, availability, linkedin, is_verified
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          `exp-${crypto.randomUUID()}`,
          userId,
          fullName.trim(),
          normalizedEmail,
          expertCategory?.trim() || 'Legal and compliance',
          experienceYears?.trim() || '',
          expertise?.trim() || '',
          industry?.trim() || 'Cross-Sector',
          organization?.trim() || '',
          profileDescription?.trim() || '',
          availability?.trim() || 'By Appointment',
          linkedin?.trim() || ''
        );
      }

      await db.exec('COMMIT;');
    } catch (txErr) {
      await db.exec('ROLLBACK;');
      if (txErr.message?.startsWith('VALIDATION:')) {
        return res.status(400).json({ error: txErr.message.replace('VALIDATION:', '') });
      }
      throw txErr;
    }

    await recordAudit({
      actorUserId: userId,
      actorRole: requestedRole || 'member',
      action: 'USER_REGISTERED',
      targetType: 'user',
      targetId: userId,
    });

    const emailNotification = await createNotificationAndEmail({
      userId,
      recipientEmail: normalizedEmail,
      type: 'registration',
      title: 'Welcome to STUDYLF',
      body: `Hello ${fullName.trim()}, your ${requestedRole || 'member'} account on STUDYLF has been registered.`,
    });

    const user = await db
      .prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?')
      .get(userId);
    const token = signToken(user);

    res.status(201).json({
      token,
      user,
      emailNotification: emailNotification.emailResult,
    });
  } catch (err) {
    console.error('[AUTH_REGISTER_ERROR]', { message: err?.message });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, username, password } = req.body || {};
    const rawIdentifier = typeof username === 'string' && username.trim() ? username : email;
    if (typeof rawIdentifier !== 'string' || typeof password !== 'string' || !rawIdentifier.trim() || !password) {
      return res.status(400).json({
        error: 'Please complete all required fields.',
        code: 'MISSING_FIELDS',
      });
    }

    const identifier = rawIdentifier.trim().toLowerCase();
    let row;
    try {
      row = await db
        .prepare(`
          SELECT id, full_name, email, phone, role, email_verified, password_hash, username, created_at
          FROM users
          WHERE email = ? OR username = ?
          LIMIT 1
        `)
        .get(identifier, identifier);
    } catch (dbErr) {
      console.error('[AUTH_LOGIN_DB_ERROR]', { message: dbErr?.message });
      return res.status(503).json({
        error: 'Unable to connect to the server.',
        code: 'DB_UNAVAILABLE',
      });
    }

    if (!row || !row.password_hash || typeof row.password_hash !== 'string') {
      return res.status(401).json({
        error: 'Incorrect email or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    let passwordMatches = false;
    try {
      passwordMatches = await bcrypt.compare(password, row.password_hash);
    } catch (bcryptErr) {
      console.error('[AUTH_BCRYPT_ERROR]', { userId: row.id, message: bcryptErr?.message });
      return res.status(500).json({
        error: 'Something went wrong. Please try again.',
        code: 'AUTH_VERIFICATION_ERROR',
      });
    }

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Incorrect email or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const user = {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      email_verified: Boolean(row.email_verified),
      username: row.username || null,
      created_at: row.created_at,
    };

    const token = signToken(user);
    return res.json({ token, user, needsOnboarding: !row.role });
  } catch (err) {
    console.error('[AUTH_LOGIN_UNEXPECTED_ERROR]', { message: err?.message });
    return res.status(500).json({
      error: 'Something went wrong. Please try again.',
      code: 'SERVER_ERROR',
    });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential } = req.body || {};
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ error: 'Missing Google credential token.', code: 'MISSING_CREDENTIAL' });
    }

    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(503).json({
        error: 'Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).',
        code: 'GOOGLE_NOT_CONFIGURED',
      });
    }

    const { verifyGoogleIdToken } = await import('./googleAuth.js');
    let googleUser;
    try {
      googleUser = await verifyGoogleIdToken(credential, clientId);
    } catch (verifyErr) {
      return res.status(401).json({
        error: verifyErr?.message || 'Invalid Google credentials.',
        code: verifyErr?.code || 'INVALID_GOOGLE_TOKEN',
      });
    }

    const normalizedEmail = googleUser.email.toLowerCase().trim();
    const now = new Date().toISOString();

    let user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE email = ?').get(normalizedEmail);

    if (!user) {
      const userId = `usr-${crypto.randomUUID()}`;
      await db.prepare(`
        INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, avatar_url, created_at)
        VALUES (?, ?, ?, '', NULL, NULL, 1, ?, ?)
      `).run(userId, googleUser.name || normalizedEmail.split('@')[0], normalizedEmail, googleUser.picture || '', now);
      user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?').get(userId);
    } else if (!user.email_verified) {
      await db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(user.id);
      user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?').get(user.id);
    }

    const needsOnboarding = !user.role;
    const token = signToken(user);
    return res.json({ token, user, needsOnboarding });
  } catch (err) {
    console.error('[AUTH_GOOGLE_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ------------------------------------------------------------------
// OTP EMAIL AUTHENTICATION
// ------------------------------------------------------------------
const otpRequestLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 10 });
const otpVerifyLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });
app.use('/api/auth/request-otp', otpRequestLimiter);
app.use('/api/auth/verify-otp', otpVerifyLimiter);

app.post('/api/auth/request-otp', async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Please provide a valid email address.', code: 'MISSING_EMAIL' });
    }
    const EMAIL_RE = /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/;
    const normalizedEmail = rawEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
    }

    const emailCfg = getEmailProviderConfig();
    if (!emailCfg.configured) {
      return res.status(503).json({
        error: 'Email delivery is not configured on the server. Set RESEND_API_KEY or SMTP credentials.',
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    // Rate-limit: max 5 OTPs per email per hour
    const windowStart = new Date(Date.now() - 3600000).toISOString();
    const recentCount = await db.prepare(
      "SELECT COUNT(*) as n FROM email_logs WHERE recipient_email = ? AND event_type = 'email_otp' AND created_at >= ?"
    ).get(normalizedEmail, windowStart)?.n || 0;

    if (recentCount >= 5) {
      return res.status(429).json({
        error: 'Too many verification requests for this email. Please try again in an hour.',
        code: 'RATE_LIMITED',
      });
    }

    // Resend cooldown: 60 seconds between requests
    const lastOtp = await db.prepare(
      "SELECT created_at FROM email_logs WHERE recipient_email = ? AND event_type = 'email_otp' ORDER BY created_at DESC LIMIT 1"
    ).get(normalizedEmail);
    if (lastOtp) {
      const secondsSinceLast = (Date.now() - new Date(lastOtp.created_at).getTime()) / 1000;
      if (secondsSinceLast < 60) {
        const resendAvailableAt = new Date(new Date(lastOtp.created_at).getTime() + 60000).toISOString();
        return res.status(429).json({
          error: 'Please wait a moment before requesting another code.',
          code: 'OTP_RESEND_COOLDOWN',
          resendAvailableAt,
        });
      }
    }

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const resendAvailableAt = new Date(Date.now() + 60 * 1000).toISOString();

    // Store hashed OTP with salt
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = crypto.scryptSync(code, Buffer.from(salt, 'hex'), 32).toString('hex');

    // Upsert into a dedicated otp_pending table (created lazily if needed)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS otp_pending (
        email TEXT PRIMARY KEY,
        otp_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        resend_available_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `).run();

    await db.prepare(`
      INSERT INTO otp_pending (email, otp_hash, salt, expires_at, resend_available_at, attempts, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(email) DO UPDATE SET
        otp_hash = excluded.otp_hash,
        salt = excluded.salt,
        expires_at = excluded.expires_at,
        resend_available_at = excluded.resend_available_at,
        attempts = 0,
        created_at = excluded.created_at
    `).run(normalizedEmail, otpHash, salt, expiresAt, resendAvailableAt, new Date().toISOString());

    const expiresDisplay = new Date(expiresAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    await sendTransactionalEmail({
      userId: null,
      eventType: 'email_otp',
      to: normalizedEmail,
      subject: 'Your STUDLYF verification code',
      text: `Your STUDLYF verification code is: ${code}\n\nThis code expires at ${expiresDisplay} (10 minutes).\n\nIf you did not request this, you can ignore this email.`,
      html: `<div style="font-family:Inter Tight,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#fff;border:1px solid #DCDCD4;border-radius:12px">
<p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#3B49DF">STUDLYF</p>
<h2 style="margin:0 0 16px;font-size:24px;color:#0E1012">Your verification code</h2>
<div style="text-align:center;margin:24px 0;padding:20px;background:#F4F4F0;border-radius:10px;letter-spacing:0.25em;font-size:36px;font-weight:700;font-family:monospace;color:#0E1012">${code}</div>
<p style="margin:0 0 8px;font-size:14px;color:#4E5258">Enter this code in the STUDLYF sign-in page. It expires at <strong>${expiresDisplay}</strong>.</p>
<p style="margin:0;font-size:12px;color:#9CA3AF">If you did not request this, you can safely ignore this email.</p>
</div>`,
    });

    return res.json({ ok: true, resendAvailableAt });
  } catch (err) {
    console.error('[AUTH_OTP_REQUEST_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Unable to send verification code. Please try again.' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const rawCode = req.body?.code;

    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Invalid email.', code: 'MISSING_EMAIL' });
    }
    const normalizedEmail = rawEmail.trim().toLowerCase();
    const digits = typeof rawCode === 'string' ? rawCode.trim() : '';
    if (!/^\d{6}$/.test(digits)) {
      return res.status(400).json({ error: 'Invalid or expired verification code.', code: 'INVALID_CODE' });
    }

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS otp_pending (
        email TEXT PRIMARY KEY,
        otp_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        resend_available_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `).run();

    const record = await db.prepare('SELECT * FROM otp_pending WHERE email = ?').get(normalizedEmail);
    const invalidCodeResponse = () =>
      res.status(400).json({ error: 'Invalid or expired verification code.', code: 'INVALID_CODE' });

    if (!record) return invalidCodeResponse();
    if (new Date(record.expires_at) <= new Date()) {
      await db.prepare('DELETE FROM otp_pending WHERE email = ?').run(normalizedEmail);
      return invalidCodeResponse();
    }
    if (record.attempts >= 5) {
      await db.prepare('DELETE FROM otp_pending WHERE email = ?').run(normalizedEmail);
      return invalidCodeResponse();
    }

    // Verify OTP hash using timing-safe comparison
    const computedHash = crypto.scryptSync(digits, Buffer.from(record.salt, 'hex'), 32).toString('hex');
    const hashA = Buffer.from(computedHash, 'hex');
    const hashB = Buffer.from(record.otp_hash, 'hex');
    const isValid = hashA.length === hashB.length && crypto.timingSafeEqual(hashA, hashB);

    if (!isValid) {
      await db.prepare('UPDATE otp_pending SET attempts = attempts + 1 WHERE email = ?').run(normalizedEmail);
      return invalidCodeResponse();
    }

    // OTP verified — consume it
    await db.prepare('DELETE FROM otp_pending WHERE email = ?').run(normalizedEmail);

    // Create or retrieve user
    const now = new Date().toISOString();
    let user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE email = ?').get(normalizedEmail);

    if (!user) {
      const userId = `usr-${crypto.randomUUID()}`;
      const displayName = normalizedEmail.split('@')[0].replace(/[._+-]+/g, ' ').trim();
      await db.prepare(`
        INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
        VALUES (?, ?, ?, '', NULL, NULL, 1, ?)
      `).run(userId, displayName || 'STUDLYF Member', normalizedEmail, now);
      user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?').get(userId);
    } else {
      await db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(user.id);
      user = await db.prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?').get(user.id);
    }

    const needsOnboarding = !user.role;
    const token = signToken(user);
    return res.json({ token, user, needsOnboarding });
  } catch (err) {
    console.error('[AUTH_OTP_VERIFY_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Please provide your email address.' });
  }
  const emailCfg = getEmailProviderConfig();
  if (!emailCfg.configured) {
    return res.status(503).json({
      error: 'Password reset emails require an active email provider (SMTP or Resend) on the server.',
      code: 'EMAIL_NOT_CONFIGURED',
    });
  }

  const user = await db.prepare('SELECT id, full_name, email FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (user) {
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600000).toISOString();
    await db.prepare('UPDATE users SET reset_token = ?, reset_expires_at = ? WHERE id = ?').run(resetToken, expires, user.id);
    await sendTransactionalEmail({
      userId: user.id,
      eventType: 'password_reset',
      to: user.email,
      subject: '[STUDYLF] Password Reset Request',
      text: `Hello ${user.full_name},\n\nUse this one-time password reset token within 60 minutes: ${resetToken}`,
    });
  }

  res.json({ ok: true, message: 'If an account matches that email, reset instructions were sent.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ error: 'Valid reset token and password (min 6 chars) are required.' });
  }
  const user = await db.prepare('SELECT id, reset_expires_at FROM users WHERE reset_token = ?').get(String(token).trim());
  if (!user || !user.reset_expires_at || new Date(user.reset_expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await db.prepare('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires_at = NULL WHERE id = ?').run(
    hash,
    user.id
  );
  res.json({ ok: true, message: 'Password updated successfully.' });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/role', requireAuth, async (req, res) => {
  const ALLOWED_ROLES = ['founder', 'investor', 'mentor', 'expert', 'institution'];
  const { role } = req.body || {};
  if (!ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Invalid role. Must be one of: ' + ALLOWED_ROLES.join(', ') });
  }
  await db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.user.id);
  const updated = await db
    .prepare('SELECT id, full_name, email, phone, role, email_verified, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  const token = signToken(updated);
  return res.json({ token, user: updated });
});
app.get('/api/startups', async (req, res) => {
  const {
    q = '',
    industry = 'All',
    subIndustry = '',
    stage = 'All Stages',
    stateId = '',
    city = '',
    businessModel = '',
    foundedYear = '',
    dpiit = '',
    b2bB2c = '',
    revenueRange = '',
    techCategory = '',
    fundingReq = '',
    sort = 'popular',
    page = '1',
    limit = '50',
  } = req.query;

  let rows = await db.prepare('SELECT * FROM startup_profiles').all();

  const search = String(q).trim().toLowerCase();
  if (search) {
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(search) ||
        r.description.toLowerCase().includes(search) ||
        r.industry.toLowerCase().includes(search) ||
        (r.sub_industry || '').toLowerCase().includes(search) ||
        r.headquarters.toLowerCase().includes(search) ||
        r.state_name.toLowerCase().includes(search) ||
        (r.founder_details || '').toLowerCase().includes(search)
    );
  }
  if (industry && industry !== 'All') rows = rows.filter((r) => r.industry === industry);
  if (subIndustry) {
    const sub = String(subIndustry).toLowerCase();
    rows = rows.filter((r) => (r.sub_industry || '').toLowerCase().includes(sub));
  }
  if (stage && stage !== 'All Stages') rows = rows.filter((r) => r.funding_stage === stage);
  if (stateId) rows = rows.filter((r) => r.state_id === stateId);
  if (city) {
    const c = String(city).toLowerCase();
    rows = rows.filter((r) => r.headquarters.toLowerCase().includes(c));
  }
  if (businessModel) {
    const bm = String(businessModel).toLowerCase();
    rows = rows.filter((r) => (r.business_model || '').toLowerCase().includes(bm));
  }
  if (foundedYear) rows = rows.filter((r) => String(r.founding_year || '') === String(foundedYear));
  if (dpiit === 'true') rows = rows.filter((r) => Boolean(r.dpiit_recognized));
  if (b2bB2c) rows = rows.filter((r) => (r.b2b_b2c || '').toLowerCase() === String(b2bB2c).toLowerCase());
  if (revenueRange) {
    const rev = String(revenueRange).toLowerCase();
    rows = rows.filter((r) => (r.revenue_range || r.traction || '').toLowerCase().includes(rev));
  }
  if (fundingReq) {
    const fr = String(fundingReq).toLowerCase();
    rows = rows.filter((r) => (r.funding_requirements || '').toLowerCase().includes(fr));
  }
  if (techCategory) {
    const tc = String(techCategory).toLowerCase();
    rows = rows.filter((r) => (r.tech_categories_json || '').toLowerCase().includes(tc));
  }

  if (sort === 'name') {
    rows.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sort === 'newest') {
    rows.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  } else {
    rows.sort((a, b) => (b.popularity_score || 0) - (a.popularity_score || 0));
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(100, Number(limit) || 50));
  const total = rows.length;
  const paginated = await Promise.all(
    rows.slice((pageNum - 1) * limitNum, pageNum * limitNum).map(async (r) => await formatStartupRow(r, false))
  );

  res.json({ total, page: pageNum, limit: limitNum, startups: paginated });
});

app.get('/api/startups/:id', async (req, res) => {
  const row = await db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Startup profile not found.' });
  }

  let authorized = false;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(authHeader.slice(7).trim());
      if (payload?.id === row.owner_user_id || payload?.role === 'admin') {
        authorized = true;
      } else if (payload?.role === 'investor') {
        const approved = await db
          .prepare(
            "SELECT id FROM startup_applications WHERE startup_id = ? AND investor_user_id = ? AND status IN ('Accepted', 'Shortlisted', 'Meeting Scheduled', 'Offer Extended')"
          )
          .get(row.id, payload.id);
        if (approved) authorized = true;
      }
    } catch {
      authorized = false;
    }
  }

  const formatted = await formatStartupRow(row, authorized);
  res.json({
    startup: {
      ...formatted,
      restrictedDocuments: [
        {
          key: 'pitchDeck',
          label: 'Pitch Deck',
          available: Boolean(row.pitch_deck_doc_id),
          authorized,
          docId: authorized ? row.pitch_deck_doc_id : null,
        },
        {
          key: 'financials',
          label: 'Detailed Financial Reports',
          available: Boolean(row.financial_doc_id),
          authorized,
          docId: authorized ? row.financial_doc_id : null,
        },
        {
          key: 'businessPlan',
          label: 'Business Plan & Legal Documents',
          available: false,
          authorized: false,
          docId: null,
        },
      ],
    },
  });
});

app.get('/api/opportunities', async (req, res) => {
  const includeClosed = req.query.includeClosed === 'true';
  // Admin CMS publish state is authoritative: drafts/unpublished never appear publicly.
  const grantsRows = includeClosed
    ? await db.prepare('SELECT * FROM grants WHERE is_published = 1').all()
    : await db.prepare("SELECT * FROM grants WHERE is_published = 1 AND COALESCE(status, 'Open') != 'Closed'").all();
  const grants = grantsRows.map(serializePublicGrant);
  const mentors = await db.prepare('SELECT * FROM mentors').all();
  const experts = await db.prepare('SELECT * FROM experts').all();
  const dataSources = await db.prepare('SELECT * FROM data_sources').all();

  const investors = (await db
    .prepare(`
      SELECT u.id, u.full_name, ip.organization, ip.investor_type, ip.website,
             ip.location, ip.preferred_industries_json, ip.investment_stages_json,
             ip.investment_range, ip.portfolio_info, ip.investment_preferences,
             ip.linkedin, ip.investment_experience, ip.is_verified
      FROM users u
      JOIN investor_profiles ip ON ip.user_id = u.id
      WHERE u.role = 'investor'
    `)
    .all())
    .map((inv) => ({
      id: inv.id,
      name: inv.full_name,
      organization: inv.organization,
      investorType: inv.investor_type,
      website: inv.website,
      location: inv.location,
      preferredIndustries: JSON.parse(inv.preferred_industries_json || '[]'),
      investmentStages: JSON.parse(inv.investment_stages_json || '[]'),
      investmentRange: inv.investment_range,
      portfolioInfo: inv.portfolio_info,
      investmentPreferences: inv.investment_preferences,
      linkedin: inv.linkedin || '',
      investmentExperience: inv.investment_experience || '',
      isVerified: Boolean(inv.is_verified),
      isFeatured: false,
    }));

  const cmsAccelerators = await getPublishedCmsByType('accelerator');
  const cmsInvestors = await getPublishedCmsByType('investor');
  const cmsMentors = await getPublishedCmsByType('mentor');
  const announcements = await getPublishedCmsByType('announcement');

  // Merge admin-curated published investors/mentors into the existing public
  // directory shapes so every public surface reflects the CMS immediately.
  const featuredInvestors = cmsInvestors.map((c) => ({
    id: c.id,
    name: c.title,
    organization: c.organization,
    investorType: c.opportunityType || 'Investor',
    website: c.officialWebsite,
    location: c.location,
    preferredIndustries: c.sectors,
    investmentStages: c.stages,
    investmentRange: c.fundingSupport,
    portfolioInfo: c.description,
    investmentPreferences: c.summary,
    linkedin: c.linkedin,
    logoUrl: c.logoUrl,
    tags: c.tags,
    isVerified: true,
    isFeatured: c.isFeatured,
    displayOrder: c.displayOrder,
  }));
  const featuredMentors = cmsMentors.map((c) => ({
    id: c.id,
    name: c.title,
    email: '',
    organization: c.organization,
    description: c.description,
    expertise: c.sectors.join(', ') || c.summary || c.category,
    industry: c.category || 'All Sectors',
    linkedin: c.linkedin,
    roleTitle: c.roleTitle,
    category: c.roleTitle || c.category || 'Mentor',
    photoUrl: c.logoUrl,
    tags: c.tags,
    isFeatured: c.isFeatured,
    displayOrder: c.displayOrder,
    is_verified: 1,
  }));

  const sortFeatured = (a, b) =>
    Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
    (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);

  res.json({
    grants,
    investors: [...featuredInvestors, ...investors].sort(sortFeatured),
    mentors: [...featuredMentors, ...mentors],
    experts,
    dataSources,
    cmsAccelerators,
    cmsInvestors,
    cmsMentors,
    announcements,
  });
});

app.post('/api/startups/:id/report', requireAuth, async (req, res) => {
  const startup = await db.prepare('SELECT id, name FROM startup_profiles WHERE id = ?').get(req.params.id);
  if (!startup) return res.status(404).json({ error: 'Startup not found.' });
  const reason = req.body?.reason?.trim() || 'Flagged for admin verification review.';
  await db.prepare('UPDATE startup_profiles SET is_reported = 1, report_reason = ? WHERE id = ?').run(reason, startup.id);
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROFILE_REPORTED',
    targetType: 'startup',
    targetId: startup.id,
    metadata: { reason },
  });
  res.json({ ok: true });
});

// Public logo image endpoint ONLY for logo_doc_id explicitly marked as 'startup_logo'
app.get('/api/public/logos/:id', async (req, res) => {
  const doc = await db
    .prepare("SELECT * FROM uploaded_documents WHERE id = ? AND category = 'startup_logo'")
    .get(req.params.id);
  if (!doc) return res.status(404).end();
  const filePath = path.resolve(UPLOAD_DIR, path.basename(doc.stored_name));
  if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) return res.status(404).end();
  res.setHeader('Content-Type', doc.mime_type);
  if (doc.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  fs.createReadStream(filePath).pipe(res);
});

function validateFileMagicBytes(filePath, mimeType) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, buf, 0, 8, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    if (mimeType === 'application/pdf') {
      return buf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    if (mimeType === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------
// SECURE DOCUMENT UPLOAD & RBAC DOWNLOAD
// ------------------------------------------------------------------
app.post('/api/documents/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No valid file provided.' });

  const uploadedPath = path.resolve(UPLOAD_DIR, path.basename(req.file.filename));
  if (!validateFileMagicBytes(uploadedPath, req.file.mimetype)) {
    try {
      fs.unlinkSync(uploadedPath);
    } catch {
      // ignore cleanup error
    }
    return res.status(400).json({ error: 'File signature does not match declared MIME type.' });
  }

  const category = req.body?.category || 'general';
  const ownerId = req.user.id;

  const docId = `doc-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO uploaded_documents (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docId,
    ownerId,
    req.file.originalname,
    req.file.filename,
    req.file.mimetype,
    req.file.size,
    category,
    now
  );

  return res.status(201).json({
    id: docId,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    category,
  });
});

app.get('/api/documents/:id', requireAuth, async (req, res) => {
  const doc = await db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const isAdmin = req.user.role === 'admin';
  const isOwner = doc.owner_user_id === req.user.id;
  const hasAppAccess = await db
    .prepare(`
      SELECT id FROM startup_applications
      WHERE status != 'Withdrawn'
        AND (pitch_deck_doc_id = ? OR supporting_doc_id = ? OR startup_id IN (
          SELECT id FROM startup_profiles WHERE pitch_deck_doc_id = ? OR financial_doc_id = ? OR dpiit_certificate_doc_id = ?
        )) AND (founder_user_id = ? OR investor_user_id = ?)
    `)
    .get(doc.id, doc.id, doc.id, doc.id, doc.id, req.user.id, req.user.id);
  const hasAssignmentAccess = await db
    .prepare(`
      SELECT id FROM assignments
      WHERE (attachment_doc_id = ? OR submission_doc_id = ?)
        AND (founder_user_id = ? OR investor_user_id = ?)
    `)
    .get(doc.id, doc.id, req.user.id, req.user.id);
  const hasOfferAccess = await db
    .prepare(`
      SELECT id FROM investment_offers
      WHERE attachment_doc_id = ? AND (founder_user_id = ? OR investor_user_id = ?)
    `)
    .get(doc.id, req.user.id, req.user.id);

  if (!isAdmin && !isOwner && !hasAppAccess && !hasAssignmentAccess && !hasOfferAccess) {
    return res.status(403).json({ error: 'You are not authorized to access this private document.' });
  }

  const filePath = path.resolve(UPLOAD_DIR, path.basename(doc.stored_name));
  if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File missing on storage.' });
  }

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'DOCUMENT_ACCESSED',
    targetType: 'uploaded_document',
    targetId: doc.id,
    metadata: { category: doc.category },
  });

  res.setHeader('Content-Type', doc.mime_type);
  if (doc.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.original_name)}"`);
  fs.createReadStream(filePath).pipe(res);
});

// ------------------------------------------------------------------
// FOUNDER STORIES — ADMIN-MANAGED CMS + PUBLIC PUBLISHED FEED
// Media bytes use the same STUDLYF document store (uploaded_documents +
// UPLOAD_DIR) as every other file in the platform. No second storage system.
// ------------------------------------------------------------------
const FOUNDER_MEDIA_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const founderMediaUpload = multer({
  // Keep CMS media bytes in memory: they go straight to GridFS in production
  // and only fall back to the existing local document store for local dev.
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (FOUNDER_MEDIA_MIME.has(file.mimetype)) return cb(null, true);
    return cb(new Error('Unsupported file type. Upload MP4/WebM video or JPG/PNG/WEBP image.'));
  },
});

function serializeFounderStory(row, { admin = false } = {}) {
  const mediaUrl = (docId) => (docId ? `/api/founder-stories/media/${encodeURIComponent(docId)}` : null);
  let tags = [];
  try {
    const parsed = JSON.parse(row.tags_json || '[]');
    if (Array.isArray(parsed)) tags = parsed.filter((tag) => typeof tag === 'string');
  } catch {
    tags = [];
  }

  const mediaType = ['instagram', 'external'].includes(row.media_type)
    ? row.media_type
    : 'upload';
  const instagramInfo = mediaType === 'instagram' && row.external_url
    ? parseInstagramUrl(row.external_url)
    : null;

  const publicStory = {
    id: row.id,
    founderName: row.founder_name || '',
    startupName: row.startup_name || '',
    title: row.title,
    description: row.description || '',
    category: row.category || 'Founder Story',
    tags,
    mediaType,
    // Uploaded video URL is only present for locally/GridFS-hosted media.
    videoUrl: mediaType === 'upload' ? mediaUrl(row.video_doc_id) : null,
    // Original external URL (Instagram Reel or direct video file).
    externalUrl: mediaType !== 'upload' ? row.external_url || null : null,
    // Official Instagram embed URL; never pretends a Reel is hosted locally.
    instagramEmbedUrl: instagramInfo?.ok ? instagramInfo.embedUrl : null,
    thumbnailUrl: mediaUrl(row.thumbnail_doc_id),
    createdAt: row.created_at,
  };

  if (!admin) return publicStory;
  return {
    ...publicStory,
    videoDocId: row.video_doc_id || null,
    thumbnailDocId: row.thumbnail_doc_id || null,
    isFeatured: Boolean(row.is_featured),
    displayOrder: Number(row.display_order) || 0,
    isPublished: Boolean(row.is_published),
    statusLabel: row.is_published ? 'Published' : 'Draft',
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getFounderStoryRow(id) {
  return await db.prepare('SELECT * FROM founder_stories WHERE id = ?').get(id);
}

async function removeFounderMediaDoc(docId) {
  const doc = await db
    .prepare('SELECT stored_name, gridfs_file_id FROM uploaded_documents WHERE id = ?')
    .get(docId);
  if (!doc) return;

  if (doc.gridfs_file_id) {
    try {
      await deleteFounderMedia(doc.gridfs_file_id);
    } catch (err) {
      console.error('[FOUNDER_STORY_GRIDFS_DELETE_ERROR]', { message: err?.message });
    }
  } else if (doc.stored_name) {
    try {
      fs.unlinkSync(path.resolve(UPLOAD_DIR, path.basename(doc.stored_name)));
    } catch {
      // ignore cleanup error
    }
  }
  await db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(docId);
}

async function resolveFounderMediaDoc(docId, expectedCategory) {
  if (!docId) return null;
  return await db
    .prepare('SELECT id, category, mime_type, size_bytes, stored_name FROM uploaded_documents WHERE id = ? AND category = ?')
    .get(docId, expectedCategory);
}

function normalizeFounderStoryInput(body, existing = null) {
  const source = body || {};
  const value = (key, fallback = '') =>
    source[key] === undefined || source[key] === null ? fallback : String(source[key]);
  const bool = (key, fallback = false) => {
    if (source[key] === undefined || source[key] === null) return fallback;
    return source[key] === true || source[key] === 1 || String(source[key]).toLowerCase() === 'true';
  };

  const tagsRaw = source.tags;
  let tags = [];
  if (Array.isArray(tagsRaw)) {
    tags = tagsRaw.filter((tag) => typeof tag === 'string');
  } else if (typeof tagsRaw === 'string') {
    tags = tagsRaw
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  if (!tags.length && existing?.tags_json) {
    try {
      const parsed = JSON.parse(existing.tags_json);
      if (Array.isArray(parsed)) tags = parsed.filter((tag) => typeof tag === 'string');
    } catch {
      tags = [];
    }
  }

  const rawVideoDocId = (source.videoDocId !== undefined
    ? String(source.videoDocId ?? '')
    : existing?.video_doc_id || '').trim();
  // An explicit upload or 'upload' mediaType replaces any previous external URL.
  const rawExternalUrl = source.mediaType === 'upload' || (source.videoDocId && !source.externalUrl)
    ? ''
    : (source.externalUrl !== undefined
        ? String(source.externalUrl ?? '')
        : existing?.external_url || '').trim();
  const mediaResolution = resolveStoryMediaType(
    {
      mediaType: source.mediaType,
      externalUrl: rawExternalUrl,
      videoDocId: rawVideoDocId,
    },
    existing
  );

  return {
    founderName: value('founderName', existing?.founder_name || '').trim().slice(0, 160),
    startupName: value('startupName', existing?.startup_name || '').trim().slice(0, 160),
    title: value('title', existing?.title || '').trim().slice(0, 240),
    description: value('description', existing?.description || '').trim().slice(0, 4000),
    category: value('category', existing?.category || 'Founder Story').trim().slice(0, 80) || 'Founder Story',
    tags: [...new Set(tags)].slice(0, 12).map((tag) => tag.trim().slice(0, 40)).filter(Boolean),
    mediaType: mediaResolution.ok ? mediaResolution.mediaType : 'upload',
    mediaError: mediaResolution.ok ? null : mediaResolution.error,
    videoDocId: mediaResolution.ok && mediaResolution.mediaType === 'upload' ? rawVideoDocId : '',
    externalUrl: mediaResolution.ok && mediaResolution.mediaType !== 'upload' ? mediaResolution.externalUrl : '',
    thumbnailDocId: value('thumbnailDocId', existing?.thumbnail_doc_id || '').trim(),
    isFeatured: bool('isFeatured', existing ? Boolean(existing.is_featured) : false),
    displayOrder: Number.isFinite(Number(source.displayOrder))
      ? Math.max(0, Math.min(9999, Math.trunc(Number(source.displayOrder))))
      : Number(existing?.display_order) || 0,
    isPublished: bool('isPublished', existing ? Boolean(existing.is_published) : false),
  };
}

async function validateFounderMedia(normalized, res) {
  if (normalized.mediaError) {
    res.status(400).json({ error: normalized.mediaError });
    return false;
  }
  if (normalized.videoDocId && !await resolveFounderMediaDoc(normalized.videoDocId, 'founder_story_video')) {
    res.status(400).json({ error: 'The selected video is not a valid founder story video.' });
    return false;
  }
  if (
    normalized.thumbnailDocId &&
    !await resolveFounderMediaDoc(normalized.thumbnailDocId, 'founder_story_thumbnail')
  ) {
    res.status(400).json({ error: 'The selected thumbnail is not a valid founder story thumbnail.' });
    return false;
  }
  if (normalized.isPublished && !normalized.videoDocId && !normalized.externalUrl) {
    res.status(400).json({
      error: 'Upload a video or provide a valid Instagram Reel / external video URL before publishing.',
    });
    return false;
  }
  return true;
}

// Public: only published stories, with no admin/internal fields.
app.get('/api/founder-stories', async (req, res) => {
  const rows = await db
    .prepare(`
      SELECT * FROM founder_stories
      WHERE is_published = 1
      ORDER BY is_featured DESC, display_order ASC, created_at ASC
    `)
    .all();
  res.json({ stories: rows.map((row) => serializeFounderStory(row)) });
});

function parseFounderMediaRange(range, fileSize) {
  if (!range) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) return null;
  let start;
  let end;
  if (!match[1] && match[2]) {
    const suffixLength = Number(match[2]);
    start = Math.max(0, fileSize - suffixLength);
    end = fileSize - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= fileSize) {
    return 'invalid';
  }
  return { start, end };
}

async function getAdminRequester(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;
  if (!token) return null;
  try {
    const payload = verifyToken(String(token));
    const user = await db.prepare('SELECT id, role FROM users WHERE id = ?').get(payload.sub);
    return user?.role === 'admin' ? user : null;
  } catch {
    return null;
  }
}

async function serveMediaDoc(req, res, doc) {
  // Production: bytes live in MongoDB Atlas GridFS, never on server disk.
  if (doc.gridfs_file_id) {
    let meta;
    try {
      meta = await getFounderMediaMeta(doc.gridfs_file_id);
    } catch (err) {
      return res.status(503).json({
        error: 'Founder story storage is temporarily unavailable.',
        code: 'GRIDFS_UNAVAILABLE',
      });
    }
    if (!meta) return res.status(404).json({ error: 'Founder story media not found' });

    const fileSize = meta.length;
    const range = parseFounderMediaRange(req.headers.range, fileSize);
    if (range === 'invalid') {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }

    res.setHeader('Content-Type', meta.contentType || doc.mime_type);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Content-Disposition', 'inline');
    if (range) {
      res.status(206);
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${fileSize}`);
      res.setHeader('Content-Length', range.end - range.start + 1);
    } else {
      res.setHeader('Content-Length', fileSize);
    }

    try {
      const stream = await openFounderMediaStream(doc.gridfs_file_id, range || {});
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        return res.status(503).json({ error: 'Founder story media unavailable.', code: 'GRIDFS_UNAVAILABLE' });
      }
      res.destroy();
    }
    return;
  }

  // Local/test fallback: the existing document-store/disk path.
  const filePath = path.resolve(UPLOAD_DIR, path.basename(doc.stored_name));
  if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Founder story media missing on storage.' });
  }

  const fileSize = doc.size_bytes || fs.statSync(filePath).size;
  res.setHeader('Content-Type', doc.mime_type);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Content-Disposition', 'inline');

  const range = parseFounderMediaRange(req.headers.range, fileSize);
  if (range === 'invalid') {
    res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
    return;
  }
  if (range) {
    res.status(206);
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${fileSize}`);
    res.setHeader('Content-Length', range.end - range.start + 1);
    fs.createReadStream(filePath, range).pipe(res);
    return;
  }

  res.setHeader('Content-Length', fileSize);
  fs.createReadStream(filePath).pipe(res);
}

// Public media stream: only files referenced by a published story.
app.get('/api/founder-stories/media/:docId', async (req, res) => {
  const doc = await db
    .prepare(`
      SELECT d.* FROM uploaded_documents d
      INNER JOIN founder_stories f
        ON f.is_published = 1 AND (f.video_doc_id = d.id OR f.thumbnail_doc_id = d.id)
      WHERE d.id = ?
        AND d.category IN ('founder_story_video', 'founder_story_thumbnail')
      LIMIT 1
    `)
    .get(req.params.docId);
  if (!doc) {
    // Draft media previews are permitted for authenticated admins only.
    const draftDoc = await db
      .prepare("SELECT * FROM uploaded_documents WHERE id = ? AND category IN ('founder_story_video', 'founder_story_thumbnail')")
      .get(req.params.docId);
    if (!draftDoc || !await getAdminRequester(req)) {
      return res.status(404).json({ error: 'Founder story media not found' });
    }
    return await serveMediaDoc(req, res, draftDoc);
  }
  return await serveMediaDoc(req, res, doc);
});

// Public/admin CMS media stream: published content references are public;
// unpublished/draft previews require a valid admin session.
app.get('/api/media/:docId', async (req, res) => {
  const doc = await db
    .prepare("SELECT * FROM uploaded_documents WHERE id = ? AND category IN ('cms_image', 'founder_story_thumbnail', 'founder_story_video')")
    .get(req.params.docId);
  if (!doc) return res.status(404).json({ error: 'Media not found' });

  const publiclyUsed = await db
    .prepare(`
      SELECT 1 FROM founder_stories WHERE is_published = 1 AND (video_doc_id = ? OR thumbnail_doc_id = ?)
      UNION ALL SELECT 1 FROM grants WHERE is_published = 1 AND logo_doc_id = ?
      UNION ALL SELECT 1 FROM cms_content WHERE is_published = 1 AND logo_doc_id = ?
      LIMIT 1
    `)
    .get(doc.id, doc.id, doc.id, doc.id);

  if (!publiclyUsed) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    if (!await getAdminRequester(req)) {
      return res.status(403).json({ error: 'Admin authentication required to preview this media.' });
    }
  }
  return await serveMediaDoc(req, res, doc);
});

app.post(
  '/api/admin/founder-stories/media',
  requireAuth,
  requireRole('admin'),
  founderMediaUpload.single('file'),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No valid media file provided.' });
    const kind = req.body?.kind === 'thumbnail' ? 'thumbnail' : 'video';
    const isImage = req.file.mimetype.startsWith('image/');
    if (kind === 'thumbnail' && !isImage) {
      return res.status(400).json({ error: 'Thumbnail must be an image.' });
    }
    if (kind === 'video' && isImage) {
      return res.status(400).json({ error: 'Video must be an MP4 or WebM file.' });
    }

    const docId = `doc-${crypto.randomUUID()}`;
    const category = kind === 'thumbnail' ? 'founder_story_thumbnail' : 'founder_story_video';
    const ext = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    let storedName;
    let gridfsFileId = null;

    if (isGridFsConfigured()) {
      try {
        gridfsFileId = await uploadFounderMedia({
          buffer: req.file.buffer,
          filename: req.file.originalname,
          contentType: req.file.mimetype,
          metadata: { documentId: docId, category, ownerUserId: req.user.id },
        });
      } catch (err) {
        console.error('[FOUNDER_STORY_GRIDFS_UPLOAD_ERROR]', { message: err?.message });
        return res.status(503).json({
          error: 'Founder story storage is temporarily unavailable.',
          code: 'GRIDFS_UNAVAILABLE',
        });
      }
      storedName = req.file.originalname;
    } else {
      storedName = `${crypto.randomUUID()}${ext}`;
      fs.writeFileSync(path.resolve(UPLOAD_DIR, storedName), req.file.buffer);
    }

    await db.prepare(`
      INSERT INTO uploaded_documents (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, gridfs_file_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      docId,
      req.user.id,
      req.file.originalname,
      storedName,
      req.file.mimetype,
      req.file.size,
      category,
      gridfsFileId,
      new Date().toISOString()
    );

    await recordAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'FOUNDER_STORY_MEDIA_UPLOADED',
      targetType: 'uploaded_document',
      targetId: docId,
      metadata: { category, sizeBytes: req.file.size, storage: gridfsFileId ? 'gridfs' : 'document-store' },
    });

    return res.status(201).json({
      id: docId,
      kind,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      storage: gridfsFileId ? 'gridfs' : 'document-store',
      url: `/api/founder-stories/media/${docId}`,
    });
  }
);

// Generic CMS image upload: logos, thumbnails, mentor/investor profile images.
app.post('/api/admin/media', requireAuth, requireRole('admin'), founderMediaUpload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No valid image file provided.' });
  if (!req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ error: 'Only JPG, PNG, or WEBP images are allowed.' });
  }
  if (req.file.size > 10 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image must be 10 MB or smaller.' });
  }

  const docId = `doc-${crypto.randomUUID()}`;
  const category = 'cms_image';
  const ext = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
  let storedName;
  let gridfsFileId = null;

  if (isGridFsConfigured()) {
    try {
      gridfsFileId = await uploadFounderMedia({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        contentType: req.file.mimetype,
        metadata: { documentId: docId, category, ownerUserId: req.user.id },
      });
    } catch (err) {
      console.error('[CMS_MEDIA_GRIDFS_UPLOAD_ERROR]', { message: err?.message });
      return res.status(503).json({ error: 'CMS storage is temporarily unavailable.', code: 'GRIDFS_UNAVAILABLE' });
    }
    storedName = req.file.originalname;
  } else {
    storedName = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.resolve(UPLOAD_DIR, storedName), req.file.buffer);
  }

  await db.prepare(`
    INSERT INTO uploaded_documents (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, gridfs_file_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docId,
    req.user.id,
    req.file.originalname,
    storedName,
    req.file.mimetype,
    req.file.size,
    category,
    gridfsFileId,
    new Date().toISOString()
  );

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'CMS_MEDIA_UPLOADED',
    targetType: 'uploaded_document',
    targetId: docId,
    metadata: { category, sizeBytes: req.file.size, storage: gridfsFileId ? 'gridfs' : 'document-store' },
  });

  return res.status(201).json({
    id: docId,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storage: gridfsFileId ? 'gridfs' : 'document-store',
    url: `/api/media/${docId}`,
  });
});

app.get('/api/admin/founder-stories', requireAuth, requireRole('admin'), async (req, res) => {
  const conditions = [];
  const params = [];
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q) {
    conditions.push('(LOWER(title) LIKE ? OR LOWER(founder_name) LIKE ? OR LOWER(startup_name) LIKE ? OR LOWER(category) LIKE ? OR LOWER(tags_json) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const status = String(req.query.status || 'all').toLowerCase();
  if (status === 'published' || status === 'unpublished') {
    conditions.push('is_published = ?');
    params.push(status === 'published' ? 1 : 0);
  }
  const featured = String(req.query.featured || 'all').toLowerCase();
  if (featured === 'true' || featured === '1') conditions.push('is_featured = 1');
  if (featured === 'false' || featured === '0') conditions.push('is_featured = 0');
  const mediaType = String(req.query.mediaType || 'all').toLowerCase();
  if (['upload', 'instagram', 'external'].includes(mediaType)) {
    conditions.push('media_type = ?');
    params.push(mediaType);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortMap = {
    order: 'display_order ASC, is_featured DESC, created_at ASC',
    newest: 'created_at DESC',
    updated: 'updated_at DESC',
    title: 'title COLLATE NOCASE ASC',
  };
  const sort = sortMap[req.query.sort] || sortMap.order;
  const total = (await db.prepare(`SELECT COUNT(*) AS cnt FROM founder_stories ${where}`).get(...params)).cnt;
  const pageSizeRaw = Number(req.query.pageSize);
  const pageSize = Number.isFinite(pageSizeRaw) && pageSizeRaw > 0
    ? Math.min(100, Math.trunc(pageSizeRaw))
    : null;
  const page = Math.max(1, Math.trunc(Number(req.query.page) || 1));
  let sql = `SELECT * FROM founder_stories ${where} ORDER BY ${sort}`;
  const listParams = [...params];
  if (pageSize) {
    sql += ' LIMIT ? OFFSET ?';
    listParams.push(pageSize, (page - 1) * pageSize);
  }
  const rows = await db.prepare(sql).all(...listParams);
  res.json({
    stories: rows.map((row) => serializeFounderStory(row, { admin: true })),
    total,
    page,
    pageSize: pageSize || total,
    totalPages: pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1,
  });
});

app.post('/api/admin/founder-stories', requireAuth, requireRole('admin'), async (req, res) => {
  const input = normalizeFounderStoryInput(req.body);
  if (!input.title) return res.status(400).json({ error: 'A story title is required.' });
  if (!await validateFounderMedia(input, res)) return;

  const id = `story-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO founder_stories (
      id, founder_name, startup_name, title, description, category, tags_json,
      media_type, external_url, video_doc_id, thumbnail_doc_id,
      is_featured, display_order, is_published,
      created_by, updated_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.founderName,
    input.startupName,
    input.title,
    input.description,
    input.category,
    JSON.stringify(input.tags),
    input.mediaType,
    input.externalUrl || null,
    input.videoDocId || null,
    input.thumbnailDocId || null,
    input.isFeatured ? 1 : 0,
    input.displayOrder,
    input.isPublished ? 1 : 0,
    req.user.id,
    req.user.id,
    now,
    now
  );

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: input.isPublished ? 'FOUNDER_STORY_PUBLISHED' : 'FOUNDER_STORY_CREATED',
    targetType: 'founder_story',
    targetId: id,
    metadata: { title: input.title },
  });

  res.status(201).json({ story: serializeFounderStory(await getFounderStoryRow(id), { admin: true }) });
});

app.patch('/api/admin/founder-stories/reorder', requireAuth, requireRole('admin'), async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => typeof id === 'string') : [];
  if (!ids.length) return res.status(400).json({ error: 'Provide an ordered list of story IDs.' });

  const update = db.prepare('UPDATE founder_stories SET display_order = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  ids.forEach((id, index) => update.run(index, now, id));

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'FOUNDER_STORY_REORDERED',
    targetType: 'founder_story',
    targetId: 'collection',
    metadata: { count: ids.length },
  });

  const rows = await db.prepare('SELECT * FROM founder_stories ORDER BY display_order ASC, created_at ASC').all();
  res.json({ stories: rows.map((row) => serializeFounderStory(row, { admin: true })) });
});

app.patch('/api/admin/founder-stories/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const existing = await getFounderStoryRow(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Founder story not found.' });

  const input = normalizeFounderStoryInput(req.body, existing);
  if (!input.title) return res.status(400).json({ error: 'A story title is required.' });
  if (!await validateFounderMedia(input, res)) return;

  await db.prepare(`
    UPDATE founder_stories SET
      founder_name = ?, startup_name = ?, title = ?, description = ?, category = ?, tags_json = ?,
      media_type = ?, external_url = ?, video_doc_id = ?, thumbnail_doc_id = ?,
      is_featured = ?, display_order = ?, is_published = ?, updated_by = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.founderName,
    input.startupName,
    input.title,
    input.description,
    input.category,
    JSON.stringify(input.tags),
    input.mediaType,
    input.externalUrl || null,
    input.videoDocId || null,
    input.thumbnailDocId || null,
    input.isFeatured ? 1 : 0,
    input.displayOrder,
    input.isPublished ? 1 : 0,
    req.user.id,
    new Date().toISOString(),
    existing.id
  );

  let action = 'FOUNDER_STORY_UPDATED';
  if (!existing.is_published && input.isPublished) action = 'FOUNDER_STORY_PUBLISHED';
  if (existing.is_published && !input.isPublished) action = 'FOUNDER_STORY_UNPUBLISHED';
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action,
    targetType: 'founder_story',
    targetId: existing.id,
    metadata: { title: input.title },
  });

  // Replace semantics: remove the previous media bytes when an admin swaps them.
  const stillReferenced = new Set([input.videoDocId, input.thumbnailDocId].filter(Boolean));
  for (const oldDocId of [existing.video_doc_id, existing.thumbnail_doc_id].filter(Boolean)) {
    if (!stillReferenced.has(oldDocId)) await removeFounderMediaDoc(oldDocId);
  }

  res.json({ story: serializeFounderStory(await getFounderStoryRow(existing.id), { admin: true }) });
});

app.delete('/api/admin/founder-stories/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const existing = await getFounderStoryRow(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Founder story not found.' });

  await db.prepare('DELETE FROM founder_stories WHERE id = ?').run(existing.id);

  // Remove media rows/files only when no other story still references them.
  for (const docId of [existing.video_doc_id, existing.thumbnail_doc_id].filter(Boolean)) {
    const stillUsed = await db
      .prepare('SELECT 1 FROM founder_stories WHERE video_doc_id = ? OR thumbnail_doc_id = ? LIMIT 1')
      .get(docId, docId);
    if (stillUsed) continue;
    await removeFounderMediaDoc(docId);
  }

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'FOUNDER_STORY_DELETED',
    targetType: 'founder_story',
    targetId: existing.id,
    metadata: { title: existing.title },
  });

  res.json({ ok: true });
});

// ------------------------------------------------------------------
// MENTOR & EXPERT REQUESTS + ROLE WORKSPACE
// ------------------------------------------------------------------
app.post('/api/network/requests', requireAuth, async (req, res) => {
  const { targetType, targetId, topic, requirements = '', preferredTime = '' } = req.body || {};
  if (!['mentor', 'expert'].includes(targetType) || !targetId || !topic?.trim()) {
    return res.status(400).json({ error: 'Target type, target ID, and topic are required.' });
  }
  const table = targetType === 'mentor' ? 'mentors' : 'experts';
  const target = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(targetId);
  if (!target) return res.status(404).json({ error: `${targetType} not found.` });

  const id = `req-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO mentorship_requests (id, target_type, target_id, requester_user_id, topic, requirements, preferred_time, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Requested', ?, ?)
  `).run(id, targetType, targetId, req.user.id, topic.trim(), requirements.trim(), preferredTime.trim(), now, now);

  const emailRes = await sendTransactionalEmail({
    userId: target.user_id || null,
    eventType: 'network_request',
    to: target.email,
    subject: `[STUDYLF] New ${targetType} session request from ${req.user.full_name}`,
    text: `Topic: ${topic.trim()}\nRequirements: ${requirements || 'N/A'}\nPreferred Time: ${preferredTime || 'Flexible'}\nRequester: ${req.user.full_name} (${req.user.email})`,
  });

  res.status(201).json({
    request: { id, targetType, targetId, topic, requirements, preferredTime, status: 'Requested', createdAt: now },
    emailResult: emailRes,
  });
});

app.get('/api/network/workspace', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = await db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).get(req.user.id);
  const requests = profile
    ? await db
      .prepare(`
          SELECT mr.*, u.full_name AS requester_name, u.email AS requester_email
          FROM mentorship_requests mr
          JOIN users u ON u.id = mr.requester_user_id
          WHERE mr.target_type = ? AND mr.target_id = ?
          ORDER BY mr.created_at DESC
        `)
      .all(req.user.role, profile.id)
    : [];

  res.json({ profile, requests });
});

app.put('/api/network/profile', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const existing = await db.prepare(`SELECT id FROM ${table} WHERE user_id = ?`).get(req.user.id);
  if (!existing) return res.status(404).json({ error: 'Profile record not found.' });

  const { organization, expertise, industry, experienceYears, description, availability, linkedin, category } = req.body || {};
  if (req.user.role === 'expert') {
    await db.prepare(`
      UPDATE experts SET organization = ?, expertise = ?, industry = ?, category = ?, experience_years = ?, description = ?, availability = ?, linkedin = ?
      WHERE id = ?
    `).run(organization || '', expertise || '', industry || '', category || 'Legal', experienceYears || '', description || '', availability || '', linkedin || '', existing.id);
  } else {
    await db.prepare(`
      UPDATE mentors SET organization = ?, expertise = ?, industry = ?, experience_years = ?, description = ?, availability = ?, linkedin = ?
      WHERE id = ?
    `).run(organization || '', expertise || '', industry || '', experienceYears || '', description || '', availability || '', linkedin || '', existing.id);
  }
  res.json({ ok: true });
});

app.patch('/api/network/requests/:id', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = await db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).get(req.user.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  const requestRow = await db
    .prepare('SELECT * FROM mentorship_requests WHERE id = ? AND target_type = ? AND target_id = ?')
    .get(req.params.id, req.user.role, profile.id);
  if (!requestRow) return res.status(404).json({ error: 'Request not found.' });

  const { status, meetingLink = '', responseNote = '' } = req.body || {};
  if (!['Accepted', 'Scheduled', 'Completed', 'Declined'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  await db.prepare(`
    UPDATE mentorship_requests SET status = ?, meeting_link = ?, response_note = ?, updated_at = ?
    WHERE id = ?
  `).run(status, meetingLink.trim(), responseNote.trim(), new Date().toISOString(), requestRow.id);

  const requester = await db.prepare('SELECT * FROM users WHERE id = ?').get(requestRow.requester_user_id);
  if (requester) {
    await createNotificationAndEmail({
      userId: requester.id,
      recipientEmail: requester.email,
      type: 'network_request_update',
      title: `${req.user.role === 'mentor' ? 'Mentor' : 'Expert'} Request ${status}: ${profile.name}`,
      body: `${profile.name} updated your session request ("${requestRow.topic}") to ${status}.${meetingLink ? `\nMeeting link: ${meetingLink}` : ''
        }${responseNote ? `\nNote: ${responseNote}` : ''}`,
    });
  }
  res.json({ ok: true, status });
});

// ------------------------------------------------------------------
// FOUNDER WORKSPACE ENDPOINTS (RBAC: FOUNDER ONLY)
// ------------------------------------------------------------------
app.get('/api/founder/workspace', requireAuth, requireRole('founder'), async (req, res) => {
  const startupRow = await db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(req.user.id);

  const applications = await Promise.all((await db
    .prepare(`
      SELECT a.*, sp.name AS startup_name, u.full_name AS investor_name, ip.organization AS investor_org
      FROM startup_applications a
      JOIN startup_profiles sp ON sp.id = a.startup_id
      JOIN users u ON u.id = a.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = a.investor_user_id
      WHERE a.founder_user_id = ?
      ORDER BY a.updated_at DESC
    `)
    .all(req.user.id))
    .map(async (appRow) => ({
      ...appRow,
      history: await db
        .prepare("SELECT * FROM activity_history WHERE entity_type = 'application' AND entity_id = ? ORDER BY created_at DESC")
        .all(appRow.id),
    })));

  const grantApplications = await db
    .prepare(`
      SELECT ga.*, g.title AS grant_title, g.provider AS grant_provider, g.deadline AS grant_deadline, g.source_url AS grant_source_url
      FROM grant_applications ga
      JOIN grants g ON g.id = ga.grant_id
      WHERE ga.founder_user_id = ?
      ORDER BY ga.created_at DESC
    `)
    .all(req.user.id);

  const savedGrantIds = (await db
    .prepare('SELECT grant_id FROM saved_grants WHERE user_id = ?')
    .all(req.user.id))
    .map((r) => r.grant_id);

  const assignments = await Promise.all((await db
    .prepare(`
      SELECT asg.*, sp.name AS startup_name, u.full_name AS investor_name, ip.organization AS investor_org
      FROM assignments asg
      JOIN startup_profiles sp ON sp.id = asg.startup_id
      JOIN users u ON u.id = asg.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = asg.investor_user_id
      WHERE asg.founder_user_id = ?
      ORDER BY asg.due_date ASC
    `)
    .all(req.user.id))
    .map(async (asg) => ({
      ...asg,
      comments: await db
        .prepare('SELECT * FROM assignment_comments WHERE assignment_id = ? ORDER BY created_at ASC')
        .all(asg.id),
    })));

  const meetings = await db
    .prepare(`
      SELECT m.*, u.full_name AS investor_name, ip.organization AS investor_org
      FROM meetings m
      LEFT JOIN users u ON u.id = m.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = m.investor_user_id
      WHERE m.founder_user_id = ?
      ORDER BY m.scheduled_at ASC
    `)
    .all(req.user.id);

  const offers = await Promise.all((await db
    .prepare(`
      SELECT o.*, sp.name AS startup_name, u.full_name AS investor_name, u.email AS investor_email, ip.organization AS investor_org
      FROM investment_offers o
      JOIN startup_profiles sp ON sp.id = o.startup_id
      JOIN users u ON u.id = o.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = o.investor_user_id
      WHERE o.founder_user_id = ? AND o.status != 'Draft'
      ORDER BY o.updated_at DESC
    `)
    .all(req.user.id))
    .map(async (o) => ({
      ...o,
      history: await db
        .prepare('SELECT * FROM offer_status_history WHERE offer_id = ? ORDER BY created_at DESC')
        .all(o.id),
    })));

  const documents = await db
    .prepare('SELECT id, original_name, mime_type, size_bytes, category, created_at FROM uploaded_documents WHERE owner_user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);

  const mentorshipRequests = await db
    .prepare(`
      SELECT mr.*,
             COALESCE(m.name, e.name) AS target_name,
             COALESCE(m.organization, e.organization) AS target_org
      FROM mentorship_requests mr
      LEFT JOIN mentors m ON mr.target_type = 'mentor' AND mr.target_id = m.id
      LEFT JOIN experts e ON mr.target_type = 'expert' AND mr.target_id = e.id
      WHERE mr.requester_user_id = ?
      ORDER BY mr.created_at DESC
    `)
    .all(req.user.id);

  const notifications = await db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user.id);

  const recentActivity = await db
    .prepare(`
      SELECT * FROM activity_history
      WHERE actor_user_id = ? OR (entity_type = 'application' AND entity_id IN (SELECT id FROM startup_applications WHERE founder_user_id = ?))
      ORDER BY created_at DESC LIMIT 20
    `)
    .all(req.user.id, req.user.id);

  // Dynamic Overview KPIs computed strictly from real records
  const nowIso = new Date().toISOString();
  const profileCompletion = computeProfileCompletion(startupRow);
  const overview = {
    profileCompletion,
    applicationsSubmitted: applications.length,
    applicationsUnderReview: applications.filter((a) => ['Received', 'Under Review', 'Due Diligence'].includes(a.status)).length,
    shortlistedApplications: applications.filter((a) => a.status === 'Shortlisted').length,
    investorConnections: new Set(applications.filter((a) => a.status !== 'Withdrawn' && a.status !== 'Rejected').map((a) => a.investor_user_id)).size,
    upcomingMeetings: meetings.filter((m) => m.scheduled_at >= nowIso.slice(0, 16) && !['Cancelled', 'Declined', 'Completed'].includes(m.status)).length,
    pendingAssignments: assignments.filter((a) => !['Completed', 'Reviewed'].includes(a.status)).length,
    offersReceived: offers.length,
  };

  res.json({
    overview,
    startup: await formatStartupRow(startupRow, true),
    applications,
    grantApplications,
    savedGrantIds,
    assignments,
    meetings,
    offers,
    documents,
    mentorshipRequests,
    notifications,
    recentActivity,
    aiConfig: getAiProviderStatus(),
  });
});

app.put('/api/founder/startup', requireAuth, requireRole('founder'), async (req, res) => {
  const {
    name,
    logoUrl,
    logoDocId,
    shortDescription,
    description,
    website,
    industry,
    subIndustry,
    stateId,
    stateName,
    headquarters,
    foundingYear,
    legalEntityType,
    founderDetails,
    teamMembers,
    problemStatement,
    solutionUvp,
    businessModel,
    targetCustomers,
    marketInfo,
    productInfo,
    traction,
    revenueRange,
    customerMetrics,
    fundingStage,
    fundingRequirements,
    previousFunding,
    b2bB2c,
    techCategories,
    dpiitRecognized,
    dpiitCertificateDocId,
    pitchDeckDocId,
    financialDocId,
  } = req.body || {};

  if (!name?.trim() || !description?.trim() || !industry?.trim() || !headquarters?.trim()) {
    return res
      .status(400)
      .json({ error: 'Startup name, detailed description, industry, and headquarters are required.' });
  }

  const now = new Date().toISOString();
  const existing = await db
    .prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? LIMIT 1')
    .get(req.user.id);

  const cleanWebsite = website?.trim()
    ? website.trim().startsWith('http')
      ? website.trim()
      : `https://${website.trim()}`
    : '';

  if (existing) {
    await db.prepare(`
      UPDATE startup_profiles SET
        name = ?, logo_url = ?, logo_doc_id = COALESCE(?, logo_doc_id),
        short_description = ?, description = ?, website = ?, industry = ?, sub_industry = ?,
        state_id = ?, state_name = ?, headquarters = ?, founding_year = ?, legal_entity_type = ?,
        founder_details = ?, team_members_json = ?, problem_statement = ?, solution_uvp = ?,
        business_model = ?, target_customers = ?, market_info = ?, product_info = ?,
        traction = ?, revenue_range = ?, customer_metrics = ?, funding_stage = ?,
        funding_requirements = ?, previous_funding = ?, b2b_b2c = ?, tech_categories_json = ?,
        dpiit_recognized = ?, dpiit_certificate_doc_id = COALESCE(?, dpiit_certificate_doc_id),
        pitch_deck_doc_id = COALESCE(?, pitch_deck_doc_id),
        financial_doc_id = COALESCE(?, financial_doc_id),
        updated_at = ?
      WHERE id = ? AND owner_user_id = ?
    `).run(
      name.trim(),
      logoUrl?.trim() || '',
      logoDocId || null,
      (shortDescription?.trim() || description.trim()).slice(0, 220),
      description.trim(),
      cleanWebsite,
      industry.trim(),
      subIndustry?.trim() || '',
      stateId || 'ka',
      stateName || 'Karnataka',
      headquarters.trim(),
      foundingYear ? Number(foundingYear) : null,
      legalEntityType?.trim() || '',
      founderDetails?.trim() || req.user.full_name,
      JSON.stringify(Array.isArray(teamMembers) ? teamMembers : []),
      problemStatement?.trim() || '',
      solutionUvp?.trim() || '',
      businessModel?.trim() || '',
      targetCustomers?.trim() || '',
      marketInfo?.trim() || '',
      productInfo?.trim() || '',
      traction?.trim() || '',
      revenueRange?.trim() || '',
      customerMetrics?.trim() || '',
      fundingStage || 'Seed',
      fundingRequirements?.trim() || '',
      previousFunding?.trim() || '',
      b2bB2c?.trim() || '',
      JSON.stringify(Array.isArray(techCategories) ? techCategories : []),
      dpiitRecognized ? 1 : 0,
      dpiitCertificateDocId || null,
      pitchDeckDocId || null,
      financialDocId || null,
      now,
      existing.id,
      req.user.id
    );
    await recordActivity({
      entityType: 'startup',
      entityId: existing.id,
      actorUserId: req.user.id,
      actorName: req.user.full_name,
      action: 'PROFILE_UPDATED',
      details: `Updated startup profile for ${name.trim()}`,
    });
    const updated = await db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(existing.id);
    return res.json({ startup: await formatStartupRow(updated, true) });
  }

  const id = `stp-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO startup_profiles (
      id, owner_user_id, name, logo_url, logo_doc_id, short_description, description, website,
      industry, sub_industry, state_id, state_name, headquarters, founding_year, legal_entity_type,
      founder_details, team_members_json, problem_statement, solution_uvp, business_model,
      target_customers, market_info, product_info, traction, revenue_range, customer_metrics,
      funding_stage, funding_requirements, previous_funding, b2b_b2c, tech_categories_json,
      dpiit_recognized, dpiit_certificate_doc_id, pitch_deck_doc_id, financial_doc_id,
      is_verified, verification_status, source_name, provenance, popularity_score, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'User submitted', 'User submitted', 'Submitted directly by founder', 55, ?, ?)
  `).run(
    id,
    req.user.id,
    name.trim(),
    logoUrl?.trim() || '',
    logoDocId || null,
    (shortDescription?.trim() || description.trim()).slice(0, 220),
    description.trim(),
    cleanWebsite,
    industry.trim(),
    subIndustry?.trim() || '',
    stateId || 'ka',
    stateName || 'Karnataka',
    headquarters.trim(),
    foundingYear ? Number(foundingYear) : null,
    legalEntityType?.trim() || '',
    founderDetails?.trim() || req.user.full_name,
    JSON.stringify(Array.isArray(teamMembers) ? teamMembers : []),
    problemStatement?.trim() || '',
    solutionUvp?.trim() || '',
    businessModel?.trim() || '',
    targetCustomers?.trim() || '',
    marketInfo?.trim() || '',
    productInfo?.trim() || '',
    traction?.trim() || '',
    revenueRange?.trim() || '',
    customerMetrics?.trim() || '',
    fundingStage || 'Seed',
    fundingRequirements?.trim() || '',
    previousFunding?.trim() || '',
    b2bB2c?.trim() || '',
    JSON.stringify(Array.isArray(techCategories) ? techCategories : []),
    dpiitRecognized ? 1 : 0,
    dpiitCertificateDocId || null,
    pitchDeckDocId || null,
    financialDocId || null,
    now,
    now
  );
  const created = await db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(id);
  res.status(201).json({ startup: await formatStartupRow(created, true) });
});

app.post('/api/founder/applications', requireAuth, requireRole('founder'), async (req, res) => {
  const { investorUserId, pitchNote, pitchDeckDocId, supportingDocId } = req.body || {};
  const startup = await db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? LIMIT 1')
    .get(req.user.id);
  if (!startup) {
    return res.status(400).json({ error: 'Please complete your startup profile before applying.' });
  }
  const investor = await db
    .prepare("SELECT * FROM users WHERE id = ? AND role = 'investor'")
    .get(investorUserId);
  if (!investor) return res.status(404).json({ error: 'Investor not found.' });

  // Prevent duplicate active applications to the same investor
  const duplicate = await db
    .prepare(`
      SELECT id, status FROM startup_applications
      WHERE startup_id = ? AND investor_user_id = ? AND status NOT IN ('Withdrawn', 'Rejected')
    `)
    .get(startup.id, investor.id);
  if (duplicate) {
    return res.status(409).json({
      error: `You already have an active application (${duplicate.status}) with this investor.`,
    });
  }

  const id = `app-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO startup_applications (
      id, startup_id, founder_user_id, investor_user_id, status, pitch_note,
      pitch_deck_doc_id, supporting_doc_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'Received', ?, ?, ?, ?, ?)
  `).run(
    id,
    startup.id,
    req.user.id,
    investor.id,
    pitchNote?.trim() || '',
    pitchDeckDocId || startup.pitch_deck_doc_id || null,
    supportingDocId || null,
    now,
    now
  );

  await recordActivity({
    entityType: 'application',
    entityId: id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'APPLICATION_SUBMITTED',
    details: `${startup.name} applied to ${investor.full_name}`,
  });

  await createNotificationAndEmail({
    userId: investor.id,
    recipientEmail: investor.email,
    type: 'application_received',
    title: `New Startup Application: ${startup.name}`,
    body: `${startup.name} (${startup.industry}, ${startup.headquarters}) submitted an application.\n\nMessage: ${pitchNote || 'See full profile in Investor Workspace.'
      }`,
  });

  res.status(201).json({ applicationId: id, status: 'Received' });
});

app.post('/api/founder/applications/:id/respond', requireAuth, requireRole('founder'), async (req, res) => {
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { responseMessage } = req.body || {};
  if (!responseMessage?.trim()) return res.status(400).json({ error: 'Response message required.' });

  const now = new Date().toISOString();
  await db.prepare('UPDATE startup_applications SET founder_response_message = ?, updated_at = ? WHERE id = ?').run(
    responseMessage.trim(),
    now,
    appRow.id
  );
  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'FOUNDER_RESPONDED',
    details: responseMessage.trim(),
  });

  const investor = await db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.investor_user_id);
  if (investor) {
    await createNotificationAndEmail({
      userId: investor.id,
      recipientEmail: investor.email,
      type: 'application_response',
      title: `Founder Response Received`,
      body: `${req.user.full_name} replied to your information request:\n\n${responseMessage.trim()}`,
    });
  }
  res.json({ ok: true });
});

app.patch('/api/founder/applications/:id/withdraw', requireAuth, requireRole('founder'), async (req, res) => {
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });
  if (['Accepted', 'Rejected', 'Withdrawn'].includes(appRow.status)) {
    return res.status(400).json({ error: `Cannot withdraw application in status ${appRow.status}.` });
  }

  await db.prepare("UPDATE startup_applications SET status = 'Withdrawn', updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    appRow.id
  );
  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'APPLICATION_WITHDRAWN',
    details: 'Withdrawn by founder',
  });
  res.json({ ok: true, status: 'Withdrawn' });
});

app.post('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), async (req, res) => {
  await db.prepare('INSERT OR IGNORE INTO saved_grants (user_id, grant_id, saved_at) VALUES (?, ?, ?)').run(
    req.user.id,
    req.params.grantId,
    new Date().toISOString()
  );
  res.json({ ok: true });
});

app.delete('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), async (req, res) => {
  await db.prepare('DELETE FROM saved_grants WHERE user_id = ? AND grant_id = ?').run(
    req.user.id,
    req.params.grantId
  );
  res.json({ ok: true });
});

app.post('/api/founder/grants/:grantId/apply', requireAuth, requireRole('founder'), async (req, res) => {
  const { statement, documentId } = req.body || {};
  const grant = await db.prepare('SELECT * FROM grants WHERE id = ?').get(req.params.grantId);
  if (!grant) return res.status(404).json({ error: 'Grant not found' });
  if (!statement?.trim()) return res.status(400).json({ error: 'Application statement is required.' });

  const startup = await db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? LIMIT 1').get(req.user.id);
  const id = `ga-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO grant_applications (id, grant_id, founder_user_id, startup_id, statement, document_id, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'Submitted', ?)
  `).run(id, grant.id, req.user.id, startup?.id || null, statement.trim(), documentId || null, now);

  await createNotificationAndEmail({
    userId: req.user.id,
    recipientEmail: req.user.email,
    type: 'grant_application',
    title: `Grant Application Recorded: ${grant.title}`,
    body: `Your grant application for ${grant.title} (${grant.provider}) has been saved in your workspace. Note: Official submission must also be completed on ${grant.source_url || grant.website}.`,
  });

  res.status(201).json({ id, status: 'Submitted' });
});

app.post('/api/founder/assignments/:id/submit', requireAuth, requireRole('founder'), async (req, res) => {
  const asg = await db
    .prepare('SELECT * FROM assignments WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { submissionNotes, submissionDocId } = req.body || {};
  if (!submissionNotes?.trim() && !submissionDocId) {
    return res.status(400).json({ error: 'Provide submission notes or attach a document.' });
  }

  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE assignments SET submission_notes = ?, submission_doc_id = COALESCE(?, submission_doc_id), status = 'Submitted', updated_at = ?
    WHERE id = ? AND founder_user_id = ?
  `).run(submissionNotes?.trim() || '', submissionDocId || null, now, asg.id, req.user.id);

  const investor = await db.prepare('SELECT * FROM users WHERE id = ?').get(asg.investor_user_id);
  if (investor) {
    await createNotificationAndEmail({
      userId: investor.id,
      recipientEmail: investor.email,
      type: 'assignment_submitted',
      title: `Assignment Submitted: ${asg.title}`,
      body: `${req.user.full_name} submitted deliverables for assignment "${asg.title}".`,
    });
  }

  res.json({ ok: true, status: 'Submitted' });
});

app.post('/api/assignments/:id/comments', requireAuth, async (req, res) => {
  const asg = await db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });
  if (asg.founder_user_id !== req.user.id && asg.investor_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  const { comment } = req.body || {};
  if (!comment?.trim()) return res.status(400).json({ error: 'Comment text required.' });

  const id = `asc-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO assignment_comments (id, assignment_id, author_user_id, author_name, author_role, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, asg.id, req.user.id, req.user.full_name, req.user.role, comment.trim(), now);
  res.status(201).json({ id, comment: comment.trim(), created_at: now });
});

app.patch('/api/founder/meetings/:id', requireAuth, requireRole('founder'), async (req, res) => {
  const mtg = await db
    .prepare('SELECT * FROM meetings WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, rescheduleNote, notes } = req.body || {};
  if (status && !['Accepted', 'Declined', 'Reschedule Requested'].includes(status)) {
    return res.status(400).json({ error: 'Invalid founder meeting response.' });
  }

  await db.prepare(`
    UPDATE meetings
    SET status = COALESCE(?, status),
        reschedule_note = COALESCE(?, reschedule_note),
        notes = COALESCE(?, notes),
        attendance_status = CASE WHEN ? = 'Accepted' THEN 'Confirmed' WHEN ? = 'Declined' THEN 'Declined' ELSE attendance_status END
    WHERE id = ?
  `).run(status || null, rescheduleNote?.trim() || null, notes?.trim() || null, status || null, status || null, mtg.id);

  if (status) {
    const investor = await db.prepare('SELECT * FROM users WHERE id = ?').get(mtg.investor_user_id);
    if (investor) {
      await createNotificationAndEmail({
        userId: investor.id,
        recipientEmail: investor.email,
        type: 'meeting_response',
        title: `Meeting ${status}: ${mtg.title}`,
        body: `${req.user.full_name} marked "${mtg.title}" as ${status}.${rescheduleNote ? `\nNote: ${rescheduleNote}` : ''
          }`,
      });
    }
  }
  res.json({ ok: true, status: status || mtg.status });
});

app.patch('/api/founder/offers/:id', requireAuth, requireRole('founder'), async (req, res) => {
  const offer = await db
    .prepare("SELECT * FROM investment_offers WHERE id = ? AND founder_user_id = ? AND status != 'Draft'")
    .get(req.params.id, req.user.id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });

  const { action, responseNote, founderSignatureName } = req.body || {};
  const mapStatus = {
    accept: 'Accepted',
    decline: 'Declined',
    clarify: offer.status,
  };
  if (!mapStatus[action]) return res.status(400).json({ error: 'Invalid offer action.' });
  if (action === 'accept' && !founderSignatureName?.trim()) {
    return res.status(400).json({ error: 'Please type your full name to confirm offer acceptance.' });
  }

  const nextStatus = mapStatus[action];
  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE investment_offers
    SET status = ?, founder_response_note = ?, founder_signature_name = COALESCE(?, founder_signature_name), updated_at = ?
    WHERE id = ?
  `).run(
    nextStatus,
    responseNote?.trim() || offer.founder_response_note || null,
    founderSignatureName?.trim() || null,
    now,
    offer.id
  );

  await db.prepare(`
    INSERT INTO offer_status_history (id, offer_id, status, actor_user_id, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    `osh-${crypto.randomUUID()}`,
    offer.id,
    action === 'clarify' ? 'Clarification Requested' : nextStatus,
    req.user.id,
    responseNote?.trim() || '',
    now
  );

  if (offer.application_id && (action === 'accept' || action === 'decline')) {
    await db.prepare('UPDATE startup_applications SET status = ?, updated_at = ? WHERE id = ?').run(
      action === 'accept' ? 'Accepted' : 'Rejected',
      now,
      offer.application_id
    );
  }

  const investor = await db.prepare('SELECT * FROM users WHERE id = ?').get(offer.investor_user_id);
  if (investor) {
    await createNotificationAndEmail({
      userId: investor.id,
      recipientEmail: investor.email,
      type: 'offer_response',
      title: `Offer Update (${action.toUpperCase()}): ${offer.currency} ${offer.proposed_amount}`,
      body: `Founder ${req.user.full_name} responded (${action}) to your offer proposal.\nNote: ${responseNote || 'None'
        }`,
    });
  }

  res.json({ ok: true, status: nextStatus });
});

// ------------------------------------------------------------------
// INVESTOR WORKSPACE ENDPOINTS (RBAC: INVESTOR ONLY)
// ------------------------------------------------------------------
app.get('/api/investor/workspace', requireAuth, requireRole('investor'), async (req, res) => {
  const profile = await db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(req.user.id);

  const applications = await Promise.all((await db
    .prepare(`
      SELECT a.*,
             sp.name AS startup_name, sp.industry AS startup_industry, sp.sub_industry AS startup_sub_industry,
             sp.headquarters AS startup_hq, sp.state_name AS startup_state, sp.funding_stage AS startup_stage,
             sp.description AS startup_description, sp.website AS startup_website,
             sp.funding_requirements AS startup_funding_req, sp.business_model AS startup_business_model,
             sp.traction AS startup_traction, sp.revenue_range AS startup_revenue_range,
             sp.team_members_json AS startup_team_json, sp.dpiit_recognized AS startup_dpiit,
             sp.pitch_deck_doc_id AS startup_pitch_deck_id, sp.financial_doc_id AS startup_financial_doc_id,
             u.full_name AS founder_name, u.email AS founder_email, u.phone AS founder_phone
      FROM startup_applications a
      JOIN startup_profiles sp ON sp.id = a.startup_id
      JOIN users u ON u.id = a.founder_user_id
      WHERE a.investor_user_id = ?
      ORDER BY a.updated_at DESC
    `)
    .all(req.user.id))
    .map(async (appRow) => ({
      ...appRow,
      teamMembers: JSON.parse(appRow.startup_team_json || '[]'),
      tags: await db
        .prepare('SELECT id, tag, source, approved FROM tags WHERE application_id = ? OR startup_id = ?')
        .all(appRow.id, appRow.startup_id),
      history: await db
        .prepare("SELECT * FROM activity_history WHERE entity_type = 'application' AND entity_id = ? ORDER BY created_at DESC")
        .all(appRow.id),
    })));

  const shortlists = await Promise.all((await db
    .prepare('SELECT * FROM shortlists WHERE investor_user_id = ? ORDER BY created_at DESC')
    .all(req.user.id))
    .map(async (sl) => {
      const itemRows = await db
        .prepare(`
          SELECT si.private_notes, si.added_at, sp.*
          FROM shortlist_items si
          JOIN startup_profiles sp ON sp.id = si.startup_id
          WHERE si.shortlist_id = ?
          ORDER BY si.added_at DESC
        `)
        .all(sl.id);
      const items = await Promise.all(itemRows.map(async (row) => ({
        ...await formatStartupRow(row, false),
        privateNotes: row.private_notes,
        addedAt: row.added_at,
      })));
      return { ...sl, items };
    }));

  const offers = await Promise.all((await db
    .prepare(`
      SELECT o.*, sp.name AS startup_name, u.full_name AS founder_name, u.email AS founder_email
      FROM investment_offers o
      JOIN startup_profiles sp ON sp.id = o.startup_id
      JOIN users u ON u.id = o.founder_user_id
      WHERE o.investor_user_id = ?
      ORDER BY o.updated_at DESC
    `)
    .all(req.user.id))
    .map(async (o) => ({
      ...o,
      history: await db
        .prepare('SELECT * FROM offer_status_history WHERE offer_id = ? ORDER BY created_at DESC')
        .all(o.id),
    })));

  const assignments = await Promise.all((await db
    .prepare(`
      SELECT asg.*, sp.name AS startup_name, u.full_name AS founder_name
      FROM assignments asg
      JOIN startup_profiles sp ON sp.id = asg.startup_id
      JOIN users u ON u.id = asg.founder_user_id
      WHERE asg.investor_user_id = ?
      ORDER BY asg.due_date ASC
    `)
    .all(req.user.id))
    .map(async (asg) => ({
      ...asg,
      comments: await db
        .prepare('SELECT * FROM assignment_comments WHERE assignment_id = ? ORDER BY created_at ASC')
        .all(asg.id),
    })));

  const meetings = await db
    .prepare(`
      SELECT m.*, sp.name AS startup_name, u.full_name AS founder_name, u.email AS founder_email
      FROM meetings m
      LEFT JOIN startup_profiles sp ON sp.id = m.startup_id
      LEFT JOIN users u ON u.id = m.founder_user_id
      WHERE m.investor_user_id = ?
      ORDER BY m.scheduled_at ASC
    `)
    .all(req.user.id);

  const aiConversations = (await db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(req.user.id))
    .map((r) => ({ ...r, response: JSON.parse(r.response_json || '{}') }));

  const notifications = await db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user.id);

  const recentActivity = await db
    .prepare(`
      SELECT * FROM activity_history
      WHERE actor_user_id = ? OR (entity_type = 'application' AND entity_id IN (SELECT id FROM startup_applications WHERE investor_user_id = ?))
      ORDER BY created_at DESC LIMIT 20
    `)
    .all(req.user.id, req.user.id);

  const nowIso = new Date().toISOString().slice(0, 16);
  const uniqueShortlisted = new Set(shortlists.flatMap((sl) => sl.items.map((i) => i.id)));
  const overview = {
    totalApplications: applications.length,
    awaitingReview: applications.filter((a) => ['Received', 'Under Review'].includes(a.status)).length,
    shortlistedStartups: uniqueShortlisted.size,
    meetingsScheduled: meetings.filter((m) => m.scheduled_at >= nowIso && !['Cancelled', 'Declined', 'Completed'].includes(m.status)).length,
    offersSent: offers.filter((o) => o.status !== 'Draft').length,
    offersAccepted: offers.filter((o) => o.status === 'Accepted').length,
    pendingFounderResponses: offers.filter((o) => ['Sent', 'Delivered', 'Viewed'].includes(o.status)).length,
  };

  res.json({
    overview,
    profile: profile
      ? {
        ...profile,
        preferredIndustries: JSON.parse(profile.preferred_industries_json || '[]'),
        investmentStages: JSON.parse(profile.investment_stages_json || '[]'),
      }
      : null,
    applications,
    shortlists,
    offers,
    assignments,
    meetings,
    aiConversations,
    notifications,
    recentActivity,
    emailConfig: getEmailProviderConfig(),
    aiConfig: getAiProviderStatus(),
    calendarConfig: getCalendarConfigStatus(),
  });
});

app.put('/api/investor/profile', requireAuth, requireRole('investor'), async (req, res) => {
  const {
    organization,
    investorType,
    website,
    location,
    preferredIndustries,
    investmentStages,
    investmentRange,
    portfolioInfo,
    investmentPreferences,
    linkedin,
    investmentExperience,
  } = req.body || {};

  await db.prepare(`
    UPDATE investor_profiles
    SET organization = COALESCE(?, organization),
        investor_type = COALESCE(?, investor_type),
        website = COALESCE(?, website),
        location = COALESCE(?, location),
        preferred_industries_json = COALESCE(?, preferred_industries_json),
        investment_stages_json = COALESCE(?, investment_stages_json),
        investment_range = COALESCE(?, investment_range),
        portfolio_info = COALESCE(?, portfolio_info),
        investment_preferences = COALESCE(?, investment_preferences),
        linkedin = COALESCE(?, linkedin),
        investment_experience = COALESCE(?, investment_experience)
    WHERE user_id = ?
  `).run(
    organization !== undefined ? String(organization).trim() : null,
    investorType !== undefined ? String(investorType).trim() : null,
    website !== undefined ? String(website).trim() : null,
    location !== undefined ? String(location).trim() : null,
    Array.isArray(preferredIndustries) ? JSON.stringify(preferredIndustries) : null,
    Array.isArray(investmentStages) ? JSON.stringify(investmentStages) : null,
    investmentRange !== undefined ? String(investmentRange).trim() : null,
    portfolioInfo !== undefined ? String(portfolioInfo).trim() : null,
    investmentPreferences !== undefined ? String(investmentPreferences).trim() : null,
    linkedin !== undefined ? String(linkedin).trim() : null,
    investmentExperience !== undefined ? String(investmentExperience).trim() : null,
    req.user.id
  );

  const updated = await db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(req.user.id);
  res.json({
    profile: updated
      ? {
          ...updated,
          preferredIndustries: JSON.parse(updated.preferred_industries_json || '[]'),
          investmentStages: JSON.parse(updated.investment_stages_json || '[]'),
        }
      : null,
  });
});

app.patch('/api/investor/applications/:id', requireAuth, requireRole('investor'), async (req, res) => {
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { status, decisionReason, internalNotes } = req.body || {};
  const validStatuses = [
    'Received',
    'Under Review',
    'Shortlisted',
    'Meeting Scheduled',
    'Due Diligence',
    'Offer Sent',
    'Accepted',
    'Rejected',
    'Withdrawn',
  ];
  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid application status.' });
  }
  if ((status === 'Accepted' || status === 'Rejected') && !decisionReason?.trim()) {
    return res.status(400).json({ error: 'Please record a reason when accepting or rejecting an application.' });
  }

  const nextStatus = status || appRow.status;
  const now = new Date().toISOString();

  await db.prepare(`
    UPDATE startup_applications
    SET status = ?, decision_reason = COALESCE(?, decision_reason),
        internal_notes = COALESCE(?, internal_notes), updated_at = ?
    WHERE id = ? AND investor_user_id = ?
  `).run(
    nextStatus,
    decisionReason !== undefined ? decisionReason.trim() : null,
    internalNotes !== undefined ? internalNotes.trim() : null,
    now,
    appRow.id,
    req.user.id
  );

  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: status && status !== appRow.status ? `STATUS_${nextStatus.toUpperCase().replace(/\s+/g, '_')}` : 'NOTES_UPDATED',
    details: decisionReason?.trim() || internalNotes?.trim() || `Status: ${nextStatus}`,
  });

  if (status && status !== appRow.status) {
    const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
    const startup = await db.prepare('SELECT name FROM startup_profiles WHERE id = ?').get(appRow.startup_id);
    if (founder) {
      await createNotificationAndEmail({
        userId: founder.id,
        recipientEmail: founder.email,
        type: 'application_status',
        title: `Application Status Updated: ${startup?.name || 'Startup'} -> ${nextStatus}`,
        body: `Your application status was updated to "${nextStatus}" by ${req.user.full_name}.${decisionReason ? `\n\nNotes: ${decisionReason}` : ''
          }`,
      });
    }
  }

  res.json({ ok: true, status: nextStatus });
});

app.post('/api/investor/applications/:id/request-info', requireAuth, requireRole('investor'), async (req, res) => {
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { message } = req.body || {};
  if (!message?.trim()) return res.status(400).json({ error: 'Information request message required.' });

  const now = new Date().toISOString();
  await db.prepare('UPDATE startup_applications SET info_request_message = ?, updated_at = ? WHERE id = ?').run(
    message.trim(),
    now,
    appRow.id
  );
  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'INFO_REQUESTED',
    details: message.trim(),
  });

  const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
  const startup = await db.prepare('SELECT name FROM startup_profiles WHERE id = ?').get(appRow.startup_id);
  if (founder) {
    await createNotificationAndEmail({
      userId: founder.id,
      recipientEmail: founder.email,
      type: 'info_request',
      title: `Additional Information Requested: ${startup?.name || 'Application'}`,
      body: `${req.user.full_name} requested additional information:\n\n${message.trim()}`,
    });
  }
  res.json({ ok: true });
});

// Shortlist CRUD + Export
app.post('/api/investor/shortlists', requireAuth, requireRole('investor'), async (req, res) => {
  const { name } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Shortlist name required.' });
  const id = `sl-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare('INSERT INTO shortlists (id, investor_user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    req.user.id,
    name.trim(),
    now
  );
  res.status(201).json({ id, name: name.trim(), items: [] });
});

app.post('/api/investor/shortlists/:id/items', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  const { startupId, startupIds, privateNotes = '' } = req.body || {};
  const idsToAdd = Array.isArray(startupIds) ? startupIds : startupId ? [startupId] : [];
  if (idsToAdd.length === 0) return res.status(400).json({ error: 'No startupId provided.' });

  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO shortlist_items (shortlist_id, startup_id, private_notes, added_at)
    VALUES (?, ?, ?, ?)
  `);
  for (const sid of idsToAdd) stmt.run(sl.id, sid, privateNotes, now);
  res.status(201).json({ ok: true });
});

app.patch('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  await db.prepare('UPDATE shortlist_items SET private_notes = ? WHERE shortlist_id = ? AND startup_id = ?').run(
    req.body?.privateNotes || '',
    sl.id,
    req.params.startupId
  );
  res.json({ ok: true });
});

app.delete('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  await db.prepare('DELETE FROM shortlist_items WHERE shortlist_id = ? AND startup_id = ?').run(sl.id, req.params.startupId);
  res.json({ ok: true });
});

app.get('/api/investor/shortlists/:id/export', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  const items = await db
    .prepare(`
      SELECT sp.name, sp.industry, sp.headquarters, sp.state_name, sp.funding_stage, sp.website, sp.verification_status, si.private_notes, si.added_at
      FROM shortlist_items si
      JOIN startup_profiles sp ON sp.id = si.startup_id
      WHERE si.shortlist_id = ?
    `)
    .all(sl.id);

  const csvRows = [
    ['Startup', 'Industry', 'City', 'State', 'Stage', 'Website', 'Verification', 'Private Notes', 'Added At'].join(','),
    ...items.map((r) =>
      [r.name, r.industry, r.headquarters, r.state_name, r.funding_stage, r.website, r.verification_status, r.private_notes, r.added_at]
        .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="STUDYLF-${sl.name.replace(/\s+/g, '-')}.csv"`);
  res.send(csvRows.join('\n'));
});

// Offer Letters
app.post('/api/investor/offers', requireAuth, requireRole('investor'), async (req, res) => {
  const {
    applicationId,
    proposedAmount,
    currency = 'INR',
    valuation = '',
    instrumentType = 'CCPS',
    equityTerms = '',
    termsAndConditions,
    additionalConditions = '',
    investorLegalDetails = '',
    startupLegalDetails = '',
    attachmentDocId = null,
    offerDate,
    expiryDate,
    signatureName,
    confirmSend = false,
    recipientEmailOverride,
  } = req.body || {};

  if (!applicationId || !proposedAmount?.trim() || !termsAndConditions?.trim() || !expiryDate || !signatureName?.trim()) {
    return res.status(400).json({
      error: 'Application, proposed investment amount, terms & conditions, expiry date, and authorized signature are required.',
    });
  }

  const appRow = await db
    .prepare(`
      SELECT a.*, sp.name AS startup_name, sp.industry AS startup_industry, sp.headquarters AS startup_hq,
             u.full_name AS founder_name, u.email AS founder_email
      FROM startup_applications a
      JOIN startup_profiles sp ON sp.id = a.startup_id
      JOIN users u ON u.id = a.founder_user_id
      WHERE a.id = ? AND a.investor_user_id = ?
    `)
    .get(applicationId, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found in your workspace.' });

  const investorProfile = await db.prepare('SELECT organization FROM investor_profiles WHERE user_id = ?').get(req.user.id);
  const id = `off-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const effectiveOfferDate = offerDate || now.slice(0, 10);
  const targetEmail = (recipientEmailOverride || appRow.founder_email).trim();

  const offerRecord = {
    id,
    application_id: appRow.id,
    startup_id: appRow.startup_id,
    investor_user_id: req.user.id,
    founder_user_id: appRow.founder_user_id,
    proposed_amount: proposedAmount.trim(),
    currency: currency.trim() || 'INR',
    valuation: valuation.trim(),
    instrument_type: instrumentType.trim(),
    equity_terms: equityTerms.trim(),
    terms_and_conditions: termsAndConditions.trim(),
    additional_conditions: additionalConditions.trim(),
    investor_legal_details: investorLegalDetails.trim(),
    startup_legal_details: startupLegalDetails.trim(),
    attachment_doc_id: attachmentDocId,
    offer_date: effectiveOfferDate,
    expiry_date: expiryDate,
    signature_name: signatureName.trim(),
    founder_signature_name: '',
    status: 'Draft',
    investor_name: req.user.full_name,
    investor_email: req.user.email,
    investor_org: investorProfile?.organization || '',
    startup_name: appRow.startup_name,
    startup_industry: appRow.startup_industry,
    startup_hq: appRow.startup_hq,
    founder_name: appRow.founder_name,
    founder_email: targetEmail,
  };

  let emailResult = null;
  if (confirmSend) {
    const pdfBuffer = await generateOfferPdfBuffer(offerRecord);
    emailResult = await sendTransactionalEmail({
      userId: appRow.founder_user_id,
      eventType: 'offer_sent',
      to: targetEmail,
      subject: `[STUDYLF] Proposed Investment Offer for ${appRow.startup_name}`,
      text: `Dear ${appRow.founder_name},\n\n${req.user.full_name}${investorProfile?.organization ? ` (${investorProfile.organization})` : ''
        } has issued a non-binding Investment Offer Proposal for ${appRow.startup_name}.\n\nProposed Amount: ${offerRecord.currency} ${offerRecord.proposed_amount}\nInstrument: ${offerRecord.instrument_type}\nOffer Expiry: ${expiryDate}\n\nPlease review the attached PDF and respond inside your STUDYLF Founder Workspace.`,
      attachments: [{ filename: `STUDYLF-Offer-${appRow.startup_name.replace(/\s+/g, '-')}.pdf`, content: pdfBuffer }],
    });

    offerRecord.status = 'Sent';
    await db.prepare("UPDATE startup_applications SET status = 'Offer Sent', updated_at = ? WHERE id = ?").run(now, appRow.id);
    await db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, email_status, email_detail, is_read, created_at)
      VALUES (?, ?, 'offer_sent', ?, ?, ?, ?, 0, ?)
    `).run(
      `ntf-${crypto.randomUUID()}`,
      appRow.founder_user_id,
      `Investment Offer Proposal: ${offerRecord.currency} ${offerRecord.proposed_amount}`,
      `${req.user.full_name} issued a proposed investment offer for ${appRow.startup_name} in your STUDYLF Offer Letters vault.`,
      emailResult.sent ? 'sent' : emailResult.status,
      emailResult.sent ? emailResult.messageId || null : emailResult.error || null,
      now
    );
  }

  await db.prepare(`
    INSERT INTO investment_offers (
      id, application_id, startup_id, investor_user_id, founder_user_id,
      proposed_amount, currency, valuation, instrument_type, equity_terms,
      terms_and_conditions, additional_conditions, investor_legal_details, startup_legal_details,
      attachment_doc_id, offer_date, expiry_date, signature_name, status,
      email_provider_message_id, email_error, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    appRow.id,
    appRow.startup_id,
    req.user.id,
    appRow.founder_user_id,
    offerRecord.proposed_amount,
    offerRecord.currency,
    offerRecord.valuation,
    offerRecord.instrument_type,
    offerRecord.equity_terms,
    offerRecord.terms_and_conditions,
    offerRecord.additional_conditions,
    offerRecord.investor_legal_details,
    offerRecord.startup_legal_details,
    offerRecord.attachment_doc_id,
    offerRecord.offer_date,
    offerRecord.expiry_date,
    offerRecord.signature_name,
    offerRecord.status,
    emailResult?.messageId || null,
    emailResult?.sent ? null : emailResult?.error || null,
    now,
    now
  );

  await db.prepare(`
    INSERT INTO offer_status_history (id, offer_id, status, actor_user_id, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    `osh-${crypto.randomUUID()}`,
    id,
    offerRecord.status,
    req.user.id,
    confirmSend
      ? emailResult?.sent
        ? 'Offer sent in-app and via email'
        : `Offer delivered in-app; external email ${emailResult?.status || 'not_configured'}: ${emailResult?.error || ''}`
      : 'Offer draft created',
    now
  );

  res.status(201).json({
    offer: { ...offerRecord, email_error: emailResult?.error || null },
    emailResult,
  });
});

app.patch('/api/investor/offers/:id/withdraw', requireAuth, requireRole('investor'), async (req, res) => {
  const offer = await db
    .prepare('SELECT * FROM investment_offers WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  const now = new Date().toISOString();
  await db.prepare("UPDATE investment_offers SET status = 'Withdrawn', updated_at = ? WHERE id = ?").run(now, offer.id);
  await db.prepare('INSERT INTO offer_status_history (id, offer_id, status, actor_user_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    `osh-${crypto.randomUUID()}`,
    offer.id,
    'Withdrawn',
    req.user.id,
    req.body?.note || 'Withdrawn by investor',
    now
  );
  res.json({ ok: true, status: 'Withdrawn' });
});

app.get('/api/offers/:id/pdf', requireAuth, async (req, res) => {
  const offer = await db
    .prepare(`
      SELECT o.*,
             sp.name AS startup_name, sp.industry AS startup_industry, sp.headquarters AS startup_hq,
             iu.full_name AS investor_name, iu.email AS investor_email, ip.organization AS investor_org,
             fu.full_name AS founder_name, fu.email AS founder_email
      FROM investment_offers o
      JOIN startup_profiles sp ON sp.id = o.startup_id
      JOIN users iu ON iu.id = o.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = o.investor_user_id
      JOIN users fu ON fu.id = o.founder_user_id
      WHERE o.id = ?
    `)
    .get(req.params.id);

  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  if (offer.investor_user_id !== req.user.id && offer.founder_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to download this offer letter.' });
  }

  const pdfBuffer = await generateOfferPdfBuffer(offer);
  const disposition = req.query.disposition === 'inline' ? 'inline' : 'attachment';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="STUDYLF-Offer-${offer.startup_name.replace(/\s+/g, '-')}.pdf"`
  );
  res.send(pdfBuffer);
});

// Assignments
app.post('/api/investor/assignments', requireAuth, requireRole('investor'), async (req, res) => {
  const {
    applicationId,
    title,
    description,
    instructions = '',
    submissionRequirements = '',
    priority = 'Medium',
    dueDate,
    attachmentDocId = null,
  } = req.body || {};

  if (!applicationId || !title?.trim() || !description?.trim() || !dueDate) {
    return res.status(400).json({ error: 'Application, title, description, and due date are required.' });
  }
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(applicationId, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const id = `asg-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO assignments (
      id, application_id, startup_id, investor_user_id, founder_user_id,
      title, description, instructions, submission_requirements, priority, due_date,
      attachment_doc_id, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Assigned', ?, ?)
  `).run(
    id,
    appRow.id,
    appRow.startup_id,
    req.user.id,
    appRow.founder_user_id,
    title.trim(),
    description.trim(),
    instructions.trim(),
    submissionRequirements.trim(),
    ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
    dueDate,
    attachmentDocId,
    now,
    now
  );

  const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
  if (founder) {
    await createNotificationAndEmail({
      userId: founder.id,
      recipientEmail: founder.email,
      type: 'assignment_created',
      title: `New Diligence Assignment (${priority}): ${title.trim()}`,
      body: `${req.user.full_name} assigned a task due ${dueDate}:\n\n${description.trim()}`,
    });
  }

  res.status(201).json({ id, status: 'Assigned' });
});

app.patch('/api/investor/assignments/:id', requireAuth, requireRole('investor'), async (req, res) => {
  const asg = await db
    .prepare('SELECT * FROM assignments WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { status, reviewComments } = req.body || {};
  if (status && !['Assigned', 'In Progress', 'Submitted', 'Revision Requested', 'Reviewed', 'Completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid assignment status.' });
  }

  await db.prepare(`
    UPDATE assignments SET status = COALESCE(?, status), review_comments = COALESCE(?, review_comments), updated_at = ?
    WHERE id = ?
  `).run(status || null, reviewComments?.trim() || null, new Date().toISOString(), asg.id);

  if (status === 'Revision Requested' || status === 'Completed') {
    const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(asg.founder_user_id);
    if (founder) {
      await createNotificationAndEmail({
        userId: founder.id,
        recipientEmail: founder.email,
        type: 'assignment_review',
        title: `Assignment ${status}: ${asg.title}`,
        body: `Investor ${req.user.full_name} updated assignment "${asg.title}" to ${status}.${reviewComments ? `\nComments: ${reviewComments}` : ''
          }`,
      });
    }
  }

  res.json({ ok: true });
});

// Meetings
app.post('/api/investor/meetings', requireAuth, requireRole('investor'), async (req, res) => {
  const {
    applicationId,
    title,
    agenda = '',
    description = '',
    scheduledAt,
    timezone = 'Asia/Kolkata (IST)',
    durationMinutes = 30,
    participants = [],
    meetingLink = '',
    syncCalendar = false,
  } = req.body || {};

  if (!applicationId || !title?.trim() || !scheduledAt) {
    return res.status(400).json({ error: 'Application, title, and date/time are required.' });
  }
  const appRow = await db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(applicationId, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);

  let calendarResult = null;
  let effectiveLink = meetingLink.trim();
  if (syncCalendar) {
    calendarResult = await syncMeetingToGoogleCalendar({
      title: title.trim(),
      description: agenda || description,
      scheduledAtIso: new Date(scheduledAt).toISOString(),
      durationMinutes: Number(durationMinutes) || 30,
      attendeeEmails: [req.user.email, founder?.email],
    });
    if (calendarResult.synced && !effectiveLink && calendarResult.hangoutLink) {
      effectiveLink = calendarResult.hangoutLink;
    }
  }

  const id = `mtg-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO meetings (
      id, application_id, startup_id, investor_user_id, founder_user_id,
      title, agenda, description, scheduled_at, timezone, duration_minutes,
      participants_json, meeting_link, calendar_provider, calendar_event_id,
      status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)
  `).run(
    id,
    appRow.id,
    appRow.startup_id,
    req.user.id,
    appRow.founder_user_id,
    title.trim(),
    agenda.trim(),
    description.trim(),
    scheduledAt,
    timezone,
    Number(durationMinutes) || 30,
    JSON.stringify(Array.isArray(participants) ? participants : [req.user.email, founder?.email].filter(Boolean)),
    effectiveLink,
    calendarResult?.calendarProvider || '',
    calendarResult?.calendarEventId || '',
    now
  );

  await db.prepare("UPDATE startup_applications SET status = 'Meeting Scheduled', updated_at = ? WHERE id = ? AND status IN ('Received', 'Under Review', 'Shortlisted')").run(
    now,
    appRow.id
  );

  if (founder) {
    await createNotificationAndEmail({
      userId: founder.id,
      recipientEmail: founder.email,
      type: 'meeting_scheduled',
      title: `Meeting Invitation: ${title.trim()}`,
      body: `${req.user.full_name} scheduled a meeting for ${scheduledAt} (${timezone}, ${durationMinutes} mins).\nAgenda: ${agenda || description || 'Startup review'
        }\nMeeting Link: ${effectiveLink || 'Not yet provided'}`,
    });
  }

  res.status(201).json({ id, status: 'Scheduled', calendarResult });
});

app.patch('/api/investor/meetings/:id', requireAuth, requireRole('investor'), async (req, res) => {
  const mtg = await db
    .prepare('SELECT * FROM meetings WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, scheduledAt, notes, attendanceStatus, meetingLink } = req.body || {};
  await db.prepare(`
    UPDATE meetings
    SET status = COALESCE(?, status),
        scheduled_at = COALESCE(?, scheduled_at),
        notes = COALESCE(?, notes),
        attendance_status = COALESCE(?, attendance_status),
        meeting_link = COALESCE(?, meeting_link)
    WHERE id = ?
  `).run(status || null, scheduledAt || null, notes?.trim() || null, attendanceStatus || null, meetingLink?.trim() || null, mtg.id);

  if (status || scheduledAt) {
    const founder = await db.prepare('SELECT * FROM users WHERE id = ?').get(mtg.founder_user_id);
    if (founder) {
      await createNotificationAndEmail({
        userId: founder.id,
        recipientEmail: founder.email,
        type: 'meeting_updated',
        title: `Meeting Updated: ${mtg.title}`,
        body: `Meeting "${mtg.title}" updated (${status || mtg.status}, ${scheduledAt || mtg.scheduled_at}).`,
      });
    }
  }
  res.json({ ok: true });
});

// ------------------------------------------------------------------
// TAGS & STUDYLF AI (STRICT REAL LLM INTEGRATION)
// ------------------------------------------------------------------
app.post('/api/tags', requireAuth, async (req, res) => {
  const { startupId, applicationId, tag, source = 'manual', approved = 1 } = req.body || {};
  if (!tag?.trim() || (!startupId && !applicationId)) {
    return res.status(400).json({ error: 'Tag and target startup/application are required.' });
  }
  const id = `tag-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO tags (id, startup_id, application_id, tag, source, approved, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, startupId || null, applicationId || null, tag.trim(), source, approved ? 1 : 0, new Date().toISOString());

  res.status(201).json({ id, tag: tag.trim(), source, approved: Boolean(approved) });
});

app.patch('/api/tags/:id', requireAuth, async (req, res) => {
  const { tag, approved } = req.body || {};
  await db.prepare('UPDATE tags SET tag = COALESCE(?, tag), approved = COALESCE(?, approved) WHERE id = ?').run(
    tag?.trim() || null,
    approved !== undefined ? (approved ? 1 : 0) : null,
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/tags/:id', requireAuth, async (req, res) => {
  await db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/ai/assist', requireAuth, async (req, res) => {
  try {
    const {
      taskType = 'chat',
      prompt = '',
      startupId = null,
      applicationId = null,
      shortlistId = null,
    } = req.body || {};

    const result = await executeStudylfAi({
      user: req.user,
      taskType,
      prompt,
      startupId,
      applicationId,
      shortlistId,
    });

    const reportId = `air-${crypto.randomUUID()}`;
    await db.prepare(`
      INSERT INTO ai_analysis_reports (id, user_id, startup_id, application_id, report_type, ai_mode, summary, structured_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportId,
      req.user.id,
      startupId,
      applicationId,
      taskType,
      result.aiMode,
      result.summary || '',
      JSON.stringify(result),
      new Date().toISOString()
    );

    res.json({ reportId, ...result });
  } catch (err) {
    if (err instanceof AiConfigurationError || err?.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({
        error: err.message,
        code: 'AI_NOT_CONFIGURED',
        configured: false,
        requiredEnv: ['GEMINI_API_KEY', 'OPENAI_API_KEY'],
      });
    }
    console.error('[AI_ASSIST_ERROR]', { message: err?.message });
    res.status(500).json({ error: err?.message || 'AI request failed.' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  await db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.user.id
  );
  res.json({ ok: true });
});

// ------------------------------------------------------------------
// ADMIN CMS (RBAC: ADMIN ONLY)
// ------------------------------------------------------------------
registerCmsRoutes(app, { requireAuth, requireRole, recordAudit, removeFounderMediaDoc });

// ------------------------------------------------------------------
// ADMIN WORKSPACE & MODERATION (RBAC: ADMIN ONLY)
// ------------------------------------------------------------------
app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (req, res) => {
  const users = await db
    .prepare('SELECT id, full_name, email, role, email_verified, created_at FROM users ORDER BY created_at DESC')
    .all();

  const startups = await Promise.all((await db
    .prepare('SELECT * FROM startup_profiles ORDER BY is_reported DESC, is_verified ASC, updated_at DESC')
    .all())
    .map(async (s) => await formatStartupRow(s, true)));

  const investors = await db
    .prepare(`
      SELECT u.id, u.full_name, u.email, ip.*
      FROM users u JOIN investor_profiles ip ON ip.user_id = u.id
    `)
    .all();
  const mentors = await db.prepare('SELECT * FROM mentors').all();
  const experts = await db.prepare('SELECT * FROM experts').all();
  const grants = await db.prepare('SELECT * FROM grants').all();
  const dataSources = await db.prepare('SELECT * FROM data_sources').all();
  const emailLogs = await db.prepare('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 50').all();
  const auditLogs = await db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50').all();

  res.json({
    users,
    startups,
    investors,
    mentors,
    experts,
    grants,
    dataSources,
    emailLogs,
    auditLogs,
    integrations: {
      ai: getAiProviderStatus(),
      email: getEmailProviderConfig(),
      calendar: getCalendarConfigStatus(),
    },
  });
});

app.patch('/api/admin/startups/:id/verify', requireAuth, requireRole('admin'), async (req, res) => {
  const { status, note = '' } = req.body || {};
  if (!['Verified', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be Verified or Rejected.' });
  }
  const now = new Date().toISOString();
  const isVerified = status === 'Verified' ? 1 : 0;
  const verificationStatus = status === 'Verified' ? 'Admin Verified' : 'Rejected';

  await db.prepare(`
    UPDATE startup_profiles
    SET is_verified = ?, verification_status = ?, verification_note = ?, last_verified_at = ?, is_reported = 0, updated_at = ?
    WHERE id = ?
  `).run(isVerified, verificationStatus, note.trim(), now.slice(0, 10), now, req.params.id);

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: `STARTUP_${status.toUpperCase()}`,
    targetType: 'startup',
    targetId: req.params.id,
    metadata: { note },
  });

  res.json({ ok: true });
});

app.patch('/api/admin/investors/:userId/verify', requireAuth, requireRole('admin'), async (req, res) => {
  const verified = req.body?.verified ? 1 : 0;
  await db.prepare('UPDATE investor_profiles SET is_verified = ? WHERE user_id = ?').run(verified, req.params.userId);
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: verified ? 'INVESTOR_VERIFIED' : 'INVESTOR_UNVERIFIED',
    targetType: 'investor',
    targetId: req.params.userId,
  });
  res.json({ ok: true });
});

app.post('/api/admin/grants', requireAuth, requireRole('admin'), async (req, res) => {
  const {
    title,
    provider,
    grantType = 'Government Grant',
    supportSummary,
    fundingAmount = '',
    eligibility,
    industry = 'All Sectors',
    startupStage = 'Early Stage',
    locationRestriction = 'India',
    deadline,
    sourceName,
    sourceUrl,
    description,
  } = req.body || {};
  if (!title?.trim() || !provider?.trim() || !eligibility?.trim() || !deadline?.trim() || !sourceUrl?.trim()) {
    return res.status(400).json({ error: 'Title, provider, eligibility, deadline, and official source URL are required.' });
  }
  const id = `grant-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO grants (
      id, title, provider, grant_type, support_summary, funding_amount, eligibility,
      industry, startup_stage, location_restriction, deadline, website, source_name,
      source_url, retrieved_at, last_verified_at, verification_status, description, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admin Verified', ?, 'Open')
  `).run(
    id,
    title.trim(),
    provider.trim(),
    grantType,
    supportSummary?.trim() || description?.trim() || '',
    fundingAmount.trim(),
    eligibility.trim(),
    industry,
    startupStage,
    locationRestriction,
    deadline.trim(),
    sourceUrl.trim(),
    sourceName?.trim() || provider.trim(),
    sourceUrl.trim(),
    now,
    now.slice(0, 10),
    description?.trim() || ''
  );
  res.status(201).json({ id });
});

app.post('/api/admin/data-sources', requireAuth, requireRole('admin'), async (req, res) => {
  const { sourceName, sourceUrl, provenanceType, limitations = '' } = req.body || {};
  if (!sourceName?.trim() || !sourceUrl?.trim() || !provenanceType?.trim()) {
    return res.status(400).json({ error: 'Source name, URL, and provenance type are required.' });
  }
  const now = new Date().toISOString();
  const id = `src-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO data_sources (id, source_name, source_url, provenance_type, limitations, retrieved_at, last_verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, sourceName.trim(), sourceUrl.trim(), provenanceType.trim(), limitations.trim(), now, now.slice(0, 10));
  res.status(201).json({ id });
});

app.post('/api/admin/email-logs/:id/retry', requireAuth, requireRole('admin'), async (req, res) => {
  const log = await db.prepare('SELECT * FROM email_logs WHERE id = ?').get(req.params.id);
  if (!log) return res.status(404).json({ error: 'Email log not found.' });
  const retryRes = await sendTransactionalEmail({
    userId: log.user_id,
    eventType: log.event_type,
    to: log.recipient_email,
    subject: log.subject,
    text: `Retry delivery for ${log.subject}. Please check your STUDYLF workspace notifications for details.`,
  });
  await db.prepare('UPDATE email_logs SET attempt_count = attempt_count + 1, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    log.id
  );
  res.json({ retryResult: retryRes });
});

// ------------------------------------------------------------------
// FIELD PROVENANCE (PROOF LADDER) & DPDPA PRIVACY CONTROLS
// ------------------------------------------------------------------
app.get('/api/provenance/:entityType/:entityId', async (req, res) => {
  const { entityType, entityId } = req.params;
  let isAdminOrOwner = false;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(authHeader.slice(7).trim());
      if (payload?.role === 'admin') isAdminOrOwner = true;
      if (!isAdminOrOwner && entityType === 'Startup') {
        const owned = await db
          .prepare('SELECT id FROM startup_profiles WHERE id = ? AND owner_user_id = ?')
          .get(entityId, payload.sub);
        if (owned) isAdminOrOwner = true;
      }
    } catch {
      // Public fallback
    }
  }

  const rows = isAdminOrOwner
    ? await db
        .prepare('SELECT * FROM field_provenance WHERE entity_type = ? AND entity_id = ?')
        .all(entityType, entityId)
    : await db
        .prepare(
          "SELECT * FROM field_provenance WHERE entity_type = ? AND entity_id = ? AND visibility_scope = 'PUBLIC'"
        )
        .all(entityType, entityId);

  res.json({ provenance: rows });
});

app.post('/api/provenance', requireAuth, async (req, res) => {
  const {
    entityType,
    entityId,
    fieldName,
    proofTier = 'Self-declared',
    verificationStatus = 'Founder-reported',
    sourceName = 'User submitted',
    sourceUrl = '',
    reportingPeriod = '',
    visibilityScope = 'PUBLIC',
  } = req.body || {};

  const ALLOWED_ENTITY_TYPES = new Set(['Startup', 'InvestorProfile', 'Grant', 'InstitutionProfile']);
  const ALLOWED_TIERS = new Set(['Self-declared', 'Document checked', 'Source connected', 'Auditor certified']);
  const ALLOWED_VISIBILITY = new Set(['PUBLIC', 'VERIFIED_INVESTORS', 'PERMISSIONED_ONLY', 'PRIVATE']);

  if (!entityType || !entityId || !fieldName || !ALLOWED_ENTITY_TYPES.has(entityType)) {
    return res.status(400).json({ error: 'Valid entityType, entityId, and fieldName are required.' });
  }
  if (!ALLOWED_TIERS.has(proofTier) || !ALLOWED_VISIBILITY.has(visibilityScope)) {
    return res.status(400).json({ error: 'Invalid proofTier or visibilityScope.' });
  }
  if (sourceUrl) {
    try {
      const parsed = new URL(String(sourceUrl));
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return res.status(400).json({ error: 'sourceUrl must use http or https.' });
      }
    } catch {
      return res.status(400).json({ error: 'Invalid sourceUrl format.' });
    }
  }

  // Ownership / RBAC check: non-admins may only update provenance for their own entity
  if (req.user.role !== 'admin') {
    if (entityType === 'Startup') {
      const owned = await db
        .prepare('SELECT id FROM startup_profiles WHERE id = ? AND owner_user_id = ?')
        .get(entityId, req.user.id);
      if (!owned) {
        return res.status(403).json({ error: 'You are not authorized to modify provenance for this startup.' });
      }
    } else if (entityType === 'InvestorProfile' || entityType === 'InstitutionProfile') {
      if (entityId !== req.user.id) {
        return res.status(403).json({ error: 'You are not authorized to modify provenance for another profile.' });
      }
    } else {
      return res.status(403).json({ error: 'Only platform admins may modify provenance for this entity type.' });
    }
  }

  // Only admins can assign Source connected / Auditor certified tiers
  const privilegedTiers = ['Source connected', 'Auditor certified'];
  if (privilegedTiers.includes(proofTier) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only platform admins can assign verified provenance tiers.' });
  }

  const now = new Date().toISOString();
  const id = `prov-${crypto.randomUUID()}`;

  await db.prepare(`
    INSERT INTO field_provenance (
      id, entity_type, entity_id, field_name, proof_tier, verification_status,
      source_name, source_url, reporting_period, collected_at, last_checked_at,
      founder_authorized, visibility_scope
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(entity_type, entity_id, field_name) DO UPDATE SET
      proof_tier = excluded.proof_tier,
      verification_status = excluded.verification_status,
      source_name = excluded.source_name,
      source_url = excluded.source_url,
      reporting_period = excluded.reporting_period,
      last_checked_at = excluded.last_checked_at,
      visibility_scope = excluded.visibility_scope
  `).run(
    id,
    entityType,
    entityId,
    fieldName,
    proofTier,
    verificationStatus,
    sourceName,
    sourceUrl,
    reportingPeriod,
    now,
    now,
    visibilityScope
  );

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROVENANCE_UPSERTED',
    targetType: entityType,
    targetId: entityId,
    metadata: { fieldName, proofTier, verificationStatus },
  });

  res.status(201).json({ ok: true, entityType, entityId, fieldName, proofTier });
});

app.get('/api/privacy/consents', requireAuth, async (req, res) => {
  const consents = await db
    .prepare('SELECT * FROM consent_records WHERE user_id = ? ORDER BY granted_at DESC')
    .all(req.user.id);
  res.json({ consents });
});

app.post('/api/privacy/consents', requireAuth, async (req, res) => {
  const { purpose, granted = true } = req.body || {};
  if (!purpose) return res.status(400).json({ error: 'Consent purpose is required.' });
  const now = new Date().toISOString();
  const id = `cons-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO consent_records (id, user_id, purpose, granted, policy_version, granted_at, withdrawn_at)
    VALUES (?, ?, ?, ?, '2026.1', ?, ?)
  `).run(id, req.user.id, purpose, granted ? 1 : 0, now, granted ? null : now);

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: granted ? 'CONSENT_GRANTED' : 'CONSENT_WITHDRAWN',
    targetType: 'consent_record',
    targetId: id,
    metadata: { purpose },
  });

  res.status(201).json({ id, purpose, granted: Boolean(granted), timestamp: now });
});

app.get('/api/privacy/export', requireAuth, async (req, res) => {
  const user = await db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  const consents = await db.prepare('SELECT * FROM consent_records WHERE user_id = ?').all(req.user.id);
  const startups = await db.prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ?').all(req.user.id);
  res.json({ exportedAt: new Date().toISOString(), user, consents, startups });
});

// Error handler
app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ error: err.message || 'Request failed' });
  }
  next();
});

const PORT = Number(process.env.PORT || 3001);
if (process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
  app.listen(PORT, () => {
    console.log(`STUDYLF API running on http://localhost:${PORT}`);
  });
}

export { app };
