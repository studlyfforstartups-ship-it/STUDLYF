import './loadEnv.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { db, initSchema, UPLOAD_DIR } from './db.js';
import {
  requireAuth,
  optionalAuth,
  requireRole,
  signToken,
  revokeToken,
  isAdminRole,
  permissionsForUser,
} from './auth.js';
import {
  ValidationError,
  isClientError,
  clientErrorResponse,
  requireBody,
  text,
  optionalText,
  email as validateEmail,
  phone as validatePhone,
  normalizedUrl,
  url as validateUrl,
  year as validateYear,
  isoDate,
  enumValue,
  integerInRange,
  stringArray,
} from './validation.js';
import { verifyGoogleIdToken } from './googleAuth.js';
import { registerAdminRoutes } from './adminRoutes.js';
import {
  buildAuthResponse,
  getAuthUser,
  onboardingStatus,
  safeUser,
  registerOnboardingRoutes,
} from './onboarding.js';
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

initSchema();
// No reference/demo records are seeded at startup. An empty database stays empty
// until an administrator creates records through /adminportal.

const app = express();

/**
 * CORS allowlist. No wildcard origin for authenticated APIs.
 * - FRONTEND_ORIGIN (or CORS_ALLOWED_ORIGINS, comma separated) is authoritative.
 * - In production, the deployed STUDLYF frontend is allowed by default.
 * - Local Vite origins are allowed only in development.
 * - Requests without an Origin header (Railway health checks, curl, server-to-server)
 *   are not browser cross-origin requests and remain unaffected.
 */
const PRODUCTION_FRONTEND_ORIGIN = 'https://stud-lyf.vercel.app';
const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];
const configuredOrigins = String(process.env.FRONTEND_ORIGIN || process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set(
  configuredOrigins.length > 0
    ? configuredOrigins
    : process.env.NODE_ENV === 'production'
      ? [PRODUCTION_FRONTEND_ORIGIN]
      : DEFAULT_DEV_ORIGINS
);
const isOriginAllowed = (origin) => !origin || allowedOrigins.has(origin);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !isOriginAllowed(origin)) {
    return res.status(403).json({ error: 'Origin not allowed.', code: 'ORIGIN_NOT_ALLOWED' });
  }
  next();
});
app.use(
  cors({
    origin: (origin, callback) => callback(null, origin ? isOriginAllowed(origin) : false),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  })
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

function recordActivity({ entityType, entityId, actorUserId = null, actorName = '', action, details = '' }) {
  db.prepare(`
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

function recordAudit({ actorUserId = null, actorRole = '', action, targetType = '', targetId = '', metadata = {} }) {
  db.prepare(`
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

function formatStartupRow(row, includePrivate = false) {
  if (!row) return null;
  const tags = db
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
// Safe liveness/readiness response. Never expose provider configuration,
// environment values, file paths or credentials here.
app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.status(200).json({
      ok: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: 'ok',
      // Public, non-sensitive: the sign-in page uses this to show/hide the Google button.
      google: {
        configured: Boolean(
          (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim()
        ),
      },
    });
  } catch {
    res.status(503).json({ ok: false, status: 'error', error: 'Database unavailable' });
  }
});

// ------------------------------------------------------------------
// AUTHENTICATION & REGISTRATION
// ------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  try {
    let {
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

    requireBody(req.body);

    // Server-side validation. Frontend validation is never trusted.
    fullName = text(fullName, 'fullName', { required: true, max: 200 });
    email = validateEmail(email, 'email', { required: true });
    phone = validatePhone(phone, 'phone');
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) {
      return res.status(400).json({
        error: 'Full name, valid email, and password (6-200 characters) are required.',
        code: 'INVALID_INPUT',
      });
    }
    startupName = text(startupName, 'startupName', { max: 200 });
    website = normalizedUrl(website, 'website', { max: 1000 });
    industry = text(industry, 'industry', { max: 120 });
    stateId = text(stateId, 'stateId', { max: 20 });
    stateName = text(stateName, 'stateName', { max: 120 });
    headquarters = text(headquarters, 'headquarters', { max: 200 });
    foundingYear = validateYear(foundingYear, 'foundingYear');
    fundingStage = text(fundingStage, 'fundingStage', { max: 120 });
    fundingRequirements = text(fundingRequirements, 'fundingRequirements', { max: 2000 });
    startupDescription = text(startupDescription, 'startupDescription', { max: 20000 });
    problemStatement = text(problemStatement, 'problemStatement', { max: 10000 });
    solutionUvp = text(solutionUvp, 'solutionUvp', { max: 10000 });
    businessModel = text(businessModel, 'businessModel', { max: 5000 });
    traction = text(traction, 'traction', { max: 10000 });
    revenueRange = text(revenueRange, 'revenueRange', { max: 200 });
    teamSize = integerInRange(teamSize, 'teamSize', { min: 1, max: 100000, fallback: null });
    logoDocId = text(logoDocId, 'logoDocId', { max: 200 });
    pitchDeckDocId = text(pitchDeckDocId, 'pitchDeckDocId', { max: 200 });
    organization = text(organization, 'organization', { max: 200 });
    investorType = text(investorType, 'investorType', { max: 120 });
    location = text(location, 'location', { max: 200 });
    preferredIndustries = stringArray(preferredIndustries, 'preferredIndustries');
    investmentStages = stringArray(investmentStages, 'investmentStages');
    preferredLocations = stringArray(preferredLocations, 'preferredLocations');
    investmentRange = text(investmentRange, 'investmentRange', { max: 200 });
    portfolioInfo = text(portfolioInfo, 'portfolioInfo', { max: 10000 });
    investmentPreferences = text(investmentPreferences, 'investmentPreferences', { max: 10000 });
    investmentExperience = text(investmentExperience, 'investmentExperience', { max: 5000 });
    bio = text(bio, 'bio', { max: 10000 });
    experienceYears = text(experienceYears, 'experienceYears', { max: 100 });
    expertise = text(expertise, 'expertise', { max: 5000 });
    expertCategory = text(expertCategory, 'expertCategory', { max: 120 });
    profileDescription = text(profileDescription, 'profileDescription', { max: 10000 });
    availability = text(availability, 'availability', { max: 200 });
    linkedin = validateUrl(linkedin, 'linkedin', { max: 1000 });

    // Public registration never permits 'admin' role escalation.
    // Role is optional: a basic account can be created first, then role selected in onboarding.
    const allowedRoles = ['founder', 'investor', 'mentor', 'expert', 'institution'];
    const selectedRole = role ? String(role).trim() : null;
    if (selectedRole && !allowedRoles.includes(selectedRole)) {
      return res.status(400).json({ error: 'Invalid registration role.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = await bcrypt.hash(password, 10);

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`
        INSERT INTO users (
          id, full_name, email, phone, password_hash, role, email_verified,
          auth_provider, provider_account_id, onboarding_completed, avatar_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 'email', NULL, ?, '', ?, ?)
      `).run(
        userId,
        fullName.trim(),
        normalizedEmail,
        phone?.trim() || '',
        passwordHash,
        selectedRole,
        selectedRole ? 1 : 0,
        now,
        now
      );

      if (selectedRole === 'founder') {
        if (!startupName?.trim() || !industry?.trim() || !headquarters?.trim() || !startupDescription?.trim()) {
          throw new Error('VALIDATION:Startup name, industry, headquarters, and description are required.');
        }

        db.prepare('INSERT INTO founder_profiles (user_id, bio, linkedin, location) VALUES (?, ?, ?, ?)').run(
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

        db.prepare(`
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
          db.prepare('UPDATE uploaded_documents SET owner_user_id = ? WHERE id = ?').run(userId, pitchDeckDocId);
        }
        if (logoDocId) {
          db.prepare('UPDATE uploaded_documents SET owner_user_id = ? WHERE id = ?').run(userId, logoDocId);
        }
      } else if (selectedRole === 'investor') {
        db.prepare(`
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

        db.prepare('INSERT INTO shortlists (id, investor_user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
          `sl-${crypto.randomUUID()}`,
          userId,
          'Primary Watchlist',
          now
        );
      } else if (selectedRole === 'mentor') {
        db.prepare(`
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
      } else if (selectedRole === 'expert') {
        db.prepare(`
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
      } else if (selectedRole === 'institution') {
        db.prepare(`
          INSERT INTO institution_profiles (
            user_id, institution_name, institution_type, city, state, website, created_at
          ) VALUES (?, ?, 'Incubator', ?, ?, ?, ?)
        `).run(
          userId,
          organization?.trim() || fullName.trim(),
          headquarters?.trim() || '',
          stateName || '',
          website?.trim() || '',
          now
        );
      }

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      if (txErr.message?.startsWith('VALIDATION:')) {
        return res.status(400).json({ error: txErr.message.replace('VALIDATION:', '') });
      }
      throw txErr;
    }

    recordAudit({
      actorUserId: userId,
      actorRole: selectedRole || 'unassigned',
      action: 'USER_REGISTERED',
      targetType: 'user',
      targetId: userId,
    });

    const emailNotification = await createNotificationAndEmail({
      userId,
      recipientEmail: normalizedEmail,
      type: 'registration',
      title: 'Welcome to STUDYLF',
      body: `Hello ${fullName.trim()}, your STUDYLF account has been created.`,
    });

    const user = getAuthUser(userId);
    res.status(201).json({
      ...buildAuthResponse(user),
      emailNotification: emailNotification.emailResult,
    });
  } catch (err) {
    if (isClientError(err)) {
      return res.status(err.status).json(clientErrorResponse(err));
    }
    console.error('[AUTH_REGISTER_ERROR]', { message: err?.message });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    requireBody(req.body);
    const email = validateEmail(req.body.email, 'email', { required: true });
    const password = text(req.body.password, 'password', { required: true, max: 200 });

    let row;
    try {
      row = db
        .prepare('SELECT id, full_name, email, phone, role, email_verified, password_hash, created_at FROM users WHERE email = ?')
        .get(email.trim().toLowerCase());
    } catch (dbErr) {
      console.error('[AUTH_LOGIN_DB_ERROR]', { message: dbErr?.message });
      return res.status(503).json({
        error: 'Unable to connect to the server.',
        code: 'DB_UNAVAILABLE',
      });
    }

    if (!row) {
      return res.status(401).json({
        error: 'Incorrect email or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }
    if (!row.password_hash || typeof row.password_hash !== 'string') {
      return res.status(401).json({
        error: 'This account uses Google sign-in. Please continue with Google.',
        code: 'OAUTH_ONLY_ACCOUNT',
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

    return res.json(buildAuthResponse(getAuthUser(row.id)));
  } catch (err) {
    if (isClientError(err)) {
      return res.status(err.status).json(clientErrorResponse(err));
    }
    console.error('[AUTH_LOGIN_UNEXPECTED_ERROR]', { message: err?.message });
    return res.status(500).json({
      error: 'Something went wrong. Please try again.',
      code: 'SERVER_ERROR',
    });
  }
});

/**
 * Google Sign-In via Google Identity Services ID token.
 * The token is verified cryptographically against Google's JWKS (server/googleAuth.js).
 * This flow needs an Authorized JavaScript Origin, not a backend redirect URI.
 */
app.post('/api/auth/google', async (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) {
    return res.status(503).json({
      error: 'Google sign-in is not configured. Set GOOGLE_CLIENT_ID on the server.',
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
    });
  }
  const credential = req.body?.credential;
  if (typeof credential !== 'string' || !credential.trim()) {
    return res.status(400).json({ error: 'Missing Google credential.', code: 'INVALID_GOOGLE_TOKEN' });
  }

  let identity;
  try {
    identity = await verifyGoogleIdToken(credential.trim(), clientId);
  } catch (err) {
    console.error('[GOOGLE_VERIFY_ERROR]', { code: err?.code || 'UNKNOWN' });
    const status = err?.code === 'GOOGLE_OAUTH_NOT_CONFIGURED' ? 503 : 401;
    return res.status(status).json({
      error: err?.message || 'Google sign-in could not be verified.',
      code: err?.code || 'INVALID_GOOGLE_TOKEN',
    });
  }

  try {
    const now = new Date().toISOString();
    let user = db.prepare(`
      SELECT * FROM users
      WHERE google_id = ? OR (auth_provider = 'google' AND provider_account_id = ?)
      LIMIT 1
    `).get(identity.googleId, identity.googleId);

    if (!user) {
      const byEmail = db.prepare('SELECT * FROM users WHERE email = ?').get(identity.email);
      if (byEmail) {
        // Safe linking: only link when Google says the email is verified. Never create a duplicate.
        if (!byEmail.email_verified) {
          return res.status(409).json({
            error: 'An account with this email exists. Sign in with your password to verify it, then link Google.',
            code: 'LINK_REQUIRES_EMAIL_VERIFICATION',
          });
        }
        db.prepare(`
          UPDATE users SET
            google_id = ?, provider_account_id = ?, auth_provider = 'google',
            avatar_url = COALESCE(NULLIF(avatar_url, ''), ?), email_verified = 1, updated_at = ?
          WHERE id = ?
        `).run(identity.googleId, identity.googleId, identity.picture, now, byEmail.id);
        user = getAuthUser(byEmail.id);
      } else {
        const userId = `usr-${crypto.randomUUID()}`;
        db.prepare(`
          INSERT INTO users (
            id, full_name, email, phone, password_hash, role, email_verified,
            auth_provider, provider_account_id, onboarding_completed,
            google_id, avatar_url, created_at, updated_at
          ) VALUES (?, ?, ?, '', NULL, NULL, 1, 'google', ?, 0, ?, ?, ?, ?)
        `).run(
          userId,
          identity.name,
          identity.email,
          identity.googleId,
          identity.googleId,
          identity.picture,
          now,
          now
        );
        recordAudit({
          actorUserId: userId,
          actorRole: 'unassigned',
          action: 'USER_REGISTERED_GOOGLE',
          targetType: 'user',
          targetId: userId,
        });
        user = getAuthUser(userId);
      }
    } else if (identity.picture && (!user.avatar_url || user.avatar_url !== identity.picture)) {
      db.prepare('UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?')
        .run(identity.picture, now, user.id);
      user = getAuthUser(user.id);
    }

    return res.json(buildAuthResponse(user));
  } catch (err) {
    console.error('[GOOGLE_AUTH_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Unable to complete Google sign-in. Please try again.' });
  }
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const revoked = revokeToken(req.authToken);
  res.json({ ok: revoked });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  requireBody(req.body);
  const email = validateEmail(req.body.email, 'email', { required: true });
  const emailCfg = getEmailProviderConfig();
  if (!emailCfg.configured) {
    return res.status(503).json({
      error: 'Password reset emails require an active email provider (SMTP or Resend) on the server.',
      code: 'EMAIL_NOT_CONFIGURED',
    });
  }

  const user = db.prepare('SELECT id, full_name, email FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (user) {
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600000).toISOString();
    db.prepare('UPDATE users SET reset_token = ?, reset_expires_at = ? WHERE id = ?').run(resetToken, expires, user.id);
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
  requireBody(req.body);
  const token = text(req.body.token, 'token', { required: true, max: 200 });
  if (!/^[a-f0-9]{48}$/i.test(token)) {
    return res.status(400).json({
      error: 'Valid reset token and password (min 6 chars) are required.',
      code: 'INVALID_INPUT',
    });
  }
  const newPassword = text(req.body.newPassword, 'newPassword', { required: true, max: 200, min: 6 });
  const user = db.prepare('SELECT id, reset_expires_at FROM users WHERE reset_token = ?').get(String(token).trim());
  if (!user || !user.reset_expires_at || new Date(user.reset_expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  db.prepare(`UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires_at = NULL,
    token_version = COALESCE(token_version, 0) + 1, updated_at = ? WHERE id = ?`).run(
    hash,
    new Date().toISOString(),
    user.id
  );
  res.json({ ok: true, message: 'Password updated successfully.' });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = getAuthUser(req.user.id);
  res.json({ user: safeUser(user), onboarding: onboardingStatus(user) });
});

// ------------------------------------------------------------------
// PUBLIC ECOSYSTEM AGGREGATES (database-derived; no fabricated figures)
// ------------------------------------------------------------------
app.get('/api/public/stats', (_req, res) => {
  const count = (sql, params = []) => db.prepare(sql).get(...params)?.count || 0;
  const startupsBySector = db
    .prepare(`
      SELECT industry AS label, COUNT(*) AS count FROM startup_profiles
      WHERE industry IS NOT NULL AND industry != ''
      GROUP BY industry ORDER BY count DESC, label ASC LIMIT 20
    `)
    .all();
  const opportunitiesByType = db
    .prepare(`
      SELECT type AS label, COUNT(*) AS count FROM opportunities
      WHERE status = 'PUBLISHED'
      GROUP BY type ORDER BY count DESC, label ASC
    `)
    .all();

  res.json({
    stats: {
      startups: count('SELECT COUNT(*) AS count FROM startup_profiles'),
      founders: count("SELECT COUNT(*) AS count FROM users WHERE role = 'founder'"),
      investors: count("SELECT COUNT(*) AS count FROM users WHERE role = 'investor'"),
      mentors: count("SELECT COUNT(*) AS count FROM users WHERE role IN ('mentor', 'expert')"),
      opportunities: count("SELECT COUNT(*) AS count FROM opportunities WHERE status = 'PUBLISHED'"),
      grants: count("SELECT COUNT(*) AS count FROM opportunities WHERE status = 'PUBLISHED' AND type = 'grant'"),
      accelerators: count("SELECT COUNT(*) AS count FROM opportunities WHERE status = 'PUBLISHED' AND type = 'accelerator'"),
      programs: count(
        "SELECT COUNT(*) AS count FROM opportunities WHERE status = 'PUBLISHED' AND type IN ('program', 'government_scheme', 'competition', 'fellowship')"
      ),
    },
    startupsBySector,
    opportunitiesByType,
  });
});

// ------------------------------------------------------------------
// PUBLIC MAP LOCATIONS (admin-managed, published records only)
// ------------------------------------------------------------------
function safeMarkerLink(link) {
  if (typeof link !== 'string') return '';
  const value = link.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return '';
}

app.get('/api/public/map-markers', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT id, type, name, city, state, state_id, latitude, longitude,
             description, category, link, status, published_at
      FROM map_markers WHERE status = 'PUBLISHED'
      ORDER BY published_at DESC, created_at DESC LIMIT 500
    `)
    .all();
  res.json({
    items: rows.map((row) => ({
      id: row.id,
      type: row.type,
      name: row.name,
      city: row.city || '',
      state: row.state || '',
      stateId: row.state_id || '',
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      description: row.description || '',
      category: row.category || '',
      link: safeMarkerLink(row.link),
      status: row.status,
    })),
    total: rows.length,
  });
});

// ------------------------------------------------------------------
// PUBLIC ECOSYSTEM DIRECTORY & DISCOVERY FILTERS
// ------------------------------------------------------------------
app.get('/api/startups', (req, res) => {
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

  let rows = db.prepare('SELECT * FROM startup_profiles').all();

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
  const paginated = rows.slice((pageNum - 1) * limitNum, pageNum * limitNum).map((r) => formatStartupRow(r, false));

  res.json({ total, page: pageNum, limit: limitNum, startups: paginated });
});

app.get('/api/startups/:id', optionalAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Startup profile not found.' });
  }

  // Identity, role and account state come from optionalAuth (which respects
  // revocation and suspension). Nothing is read from the client here.
  let authorized = false;
  if (req.user) {
    if (req.user.id === row.owner_user_id || isAdminRole(req.user.role)) {
      authorized = true;
    } else if (req.user.role === 'investor') {
      const approved = db
        .prepare(
          "SELECT id FROM startup_applications WHERE startup_id = ? AND investor_user_id = ? AND status IN ('Accepted', 'Shortlisted', 'Meeting Scheduled', 'Offer Extended')"
        )
        .get(row.id, req.user.id);
      if (approved) authorized = true;
    }
  }

  const formatted = formatStartupRow(row, authorized);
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

function safeParseJson(value, fallback) {
  try { const p = JSON.parse(value || ''); return p ?? fallback; } catch { return fallback; }
}

app.get('/api/opportunities', (req, res) => {
  const includeClosed = req.query.includeClosed === 'true';
  const grants = includeClosed
    ? db.prepare('SELECT * FROM grants').all()
    : db.prepare("SELECT * FROM grants WHERE COALESCE(status, 'Open') != 'Closed'").all();
  const mentors = db.prepare('SELECT * FROM mentors').all();
  const experts = db.prepare('SELECT * FROM experts').all();
  const dataSources = db.prepare('SELECT * FROM data_sources').all();

  const investors = db
    .prepare(`
      SELECT u.id, u.full_name, ip.organization, ip.investor_type, ip.website,
             ip.location, ip.preferred_industries_json, ip.investment_stages_json,
             ip.investment_range, ip.portfolio_info, ip.investment_preferences,
             ip.linkedin, ip.investment_experience, ip.is_verified
      FROM users u
      JOIN investor_profiles ip ON ip.user_id = u.id
      WHERE u.role = 'investor'
    `)
    .all()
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
    }));

  // Admin-managed published opportunities (single source of truth for ecosystem content).
  const publishedOpportunities = db.prepare(`
    SELECT * FROM opportunities WHERE status = 'PUBLISHED' ORDER BY featured DESC, updated_at DESC
  `).all().map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));

  res.json({ grants, investors, mentors, experts, dataSources, opportunities: publishedOpportunities });
});

app.get('/api/public/opportunities', (req, res) => {
  const { type, q, featured } = req.query;
  const where = ["status = 'PUBLISHED'"];
  const params = [];
  if (type) { where.push('type = ?'); params.push(String(type).toLowerCase()); }
  if (featured !== undefined) { where.push('featured = ?'); params.push(featured === 'true' || featured === '1' ? 1 : 0); }
  if (q) {
    where.push('(title LIKE ? OR organization LIKE ? OR description LIKE ? OR industry LIKE ? OR location LIKE ?)');
    const like = `%${String(q).trim()}%`;
    params.push(like, like, like, like, like);
  }
  const items = db.prepare(`SELECT * FROM opportunities WHERE ${where.join(' AND ')} ORDER BY featured DESC, updated_at DESC LIMIT 200`).all(...params)
    .map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));
  res.json({ items, total: items.length });
});

// Public detail view — respects the publishing workflow (PUBLISHED only).
app.get('/api/public/opportunities/:id', (req, res) => {
  const row = db.prepare("SELECT * FROM opportunities WHERE id = ? AND status = 'PUBLISHED'").get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Opportunity not found.' });
  res.json({ item: { ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) } });
});

// Public, admin-managed site content (announcements, banners, FAQs, highlights).
app.get('/api/public/content', (req, res) => {
  const { kind } = req.query;
  const where = ["status = 'PUBLISHED'"];
  const params = [];
  if (kind) { where.push('kind = ?'); params.push(String(kind).toLowerCase()); }
  const items = db.prepare(`
    SELECT id, kind, title, body, url, image_url, reference_type, reference_id, featured, sort_order, published_at
    FROM content_items WHERE ${where.join(' AND ')}
    ORDER BY featured DESC, sort_order ASC, published_at DESC LIMIT 100
  `).all(...params).map((row) => ({ ...row, featured: Boolean(row.featured) }));
  res.json({ items });
});

app.get('/api/public/blog', (_req, res) => {
  const items = db.prepare(`
    SELECT id, title, slug, excerpt, cover_image_url, author_name, category, tags_json, seo_title, seo_description, status, featured, published_at, updated_at
    FROM blog_posts WHERE status = 'PUBLISHED' ORDER BY featured DESC, published_at DESC, updated_at DESC LIMIT 100
  `).all().map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));
  res.json({ items });
});

app.get('/api/public/blog/:slug', (req, res) => {
  const row = db.prepare(`SELECT * FROM blog_posts WHERE slug = ? AND status = 'PUBLISHED'`).get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'Article not found.' });
  res.json({ item: { ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) } });
});

app.post('/api/startups/:id/report', requireAuth, (req, res) => {
  const startup = db.prepare('SELECT id, name FROM startup_profiles WHERE id = ?').get(req.params.id);
  if (!startup) return res.status(404).json({ error: 'Startup not found.' });
  const reason = req.body?.reason?.trim() || 'Flagged for admin verification review.';
  db.prepare('UPDATE startup_profiles SET is_reported = 1, report_reason = ? WHERE id = ?').run(reason, startup.id);
  recordAudit({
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
app.get('/api/public/logos/:id', (req, res) => {
  const doc = db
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
app.post('/api/documents/upload', requireAuth, upload.single('file'), (req, res) => {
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

  db.prepare(`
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

app.get('/api/documents/:id', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const isAdmin = req.user.role === 'admin';
  const isOwner = doc.owner_user_id === req.user.id;
  const hasAppAccess = db
    .prepare(`
      SELECT id FROM startup_applications
      WHERE status != 'Withdrawn'
        AND (pitch_deck_doc_id = ? OR supporting_doc_id = ? OR startup_id IN (
          SELECT id FROM startup_profiles WHERE pitch_deck_doc_id = ? OR financial_doc_id = ? OR dpiit_certificate_doc_id = ?
        )) AND (founder_user_id = ? OR investor_user_id = ?)
    `)
    .get(doc.id, doc.id, doc.id, doc.id, doc.id, req.user.id, req.user.id);
  const hasAssignmentAccess = db
    .prepare(`
      SELECT id FROM assignments
      WHERE (attachment_doc_id = ? OR submission_doc_id = ?)
        AND (founder_user_id = ? OR investor_user_id = ?)
    `)
    .get(doc.id, doc.id, req.user.id, req.user.id);
  const hasOfferAccess = db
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

  recordAudit({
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
// MENTOR & EXPERT REQUESTS + ROLE WORKSPACE
// ------------------------------------------------------------------
app.post('/api/network/requests', requireAuth, async (req, res) => {
  const { targetType, targetId, topic, requirements = '', preferredTime = '' } = req.body || {};
  if (!['mentor', 'expert'].includes(targetType) || !targetId || !topic?.trim()) {
    return res.status(400).json({ error: 'Target type, target ID, and topic are required.' });
  }
  const table = targetType === 'mentor' ? 'mentors' : 'experts';
  const target = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(targetId);
  if (!target) return res.status(404).json({ error: `${targetType} not found.` });

  const id = `req-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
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

app.get('/api/network/workspace', requireAuth, requireRole('mentor', 'expert'), (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).get(req.user.id);
  const requests = profile
    ? db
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

app.put('/api/network/profile', requireAuth, requireRole('mentor', 'expert'), (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const existing = db.prepare(`SELECT id FROM ${table} WHERE user_id = ?`).get(req.user.id);
  if (!existing) return res.status(404).json({ error: 'Profile record not found.' });

  const { organization, expertise, industry, experienceYears, description, availability, linkedin, category } = req.body || {};
  if (req.user.role === 'expert') {
    db.prepare(`
      UPDATE experts SET organization = ?, expertise = ?, industry = ?, category = ?, experience_years = ?, description = ?, availability = ?, linkedin = ?
      WHERE id = ?
    `).run(organization || '', expertise || '', industry || '', category || 'Legal', experienceYears || '', description || '', availability || '', linkedin || '', existing.id);
  } else {
    db.prepare(`
      UPDATE mentors SET organization = ?, expertise = ?, industry = ?, experience_years = ?, description = ?, availability = ?, linkedin = ?
      WHERE id = ?
    `).run(organization || '', expertise || '', industry || '', experienceYears || '', description || '', availability || '', linkedin || '', existing.id);
  }
  res.json({ ok: true });
});

app.patch('/api/network/requests/:id', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const table = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).get(req.user.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  const requestRow = db
    .prepare('SELECT * FROM mentorship_requests WHERE id = ? AND target_type = ? AND target_id = ?')
    .get(req.params.id, req.user.role, profile.id);
  if (!requestRow) return res.status(404).json({ error: 'Request not found.' });

  const { status, meetingLink = '', responseNote = '' } = req.body || {};
  if (!['Accepted', 'Scheduled', 'Completed', 'Declined'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  db.prepare(`
    UPDATE mentorship_requests SET status = ?, meeting_link = ?, response_note = ?, updated_at = ?
    WHERE id = ?
  `).run(status, meetingLink.trim(), responseNote.trim(), new Date().toISOString(), requestRow.id);

  const requester = db.prepare('SELECT * FROM users WHERE id = ?').get(requestRow.requester_user_id);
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
app.get('/api/founder/workspace', requireAuth, requireRole('founder'), (req, res) => {
  const startupRow = db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(req.user.id);

  const applications = db
    .prepare(`
      SELECT a.*, sp.name AS startup_name, u.full_name AS investor_name, ip.organization AS investor_org
      FROM startup_applications a
      JOIN startup_profiles sp ON sp.id = a.startup_id
      JOIN users u ON u.id = a.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = a.investor_user_id
      WHERE a.founder_user_id = ?
      ORDER BY a.updated_at DESC
    `)
    .all(req.user.id)
    .map((appRow) => ({
      ...appRow,
      history: db
        .prepare("SELECT * FROM activity_history WHERE entity_type = 'application' AND entity_id = ? ORDER BY created_at DESC")
        .all(appRow.id),
    }));

  const grantApplications = db
    .prepare(`
      SELECT ga.*, g.title AS grant_title, g.provider AS grant_provider, g.deadline AS grant_deadline, g.source_url AS grant_source_url
      FROM grant_applications ga
      JOIN grants g ON g.id = ga.grant_id
      WHERE ga.founder_user_id = ?
      ORDER BY ga.created_at DESC
    `)
    .all(req.user.id);

  const savedGrantIds = db
    .prepare('SELECT grant_id FROM saved_grants WHERE user_id = ?')
    .all(req.user.id)
    .map((r) => r.grant_id);

  const savedOpportunityIds = db
    .prepare('SELECT opportunity_id FROM saved_opportunities WHERE user_id = ?')
    .all(req.user.id)
    .map((r) => r.opportunity_id);

  const assignments = db
    .prepare(`
      SELECT asg.*, sp.name AS startup_name, u.full_name AS investor_name, ip.organization AS investor_org
      FROM assignments asg
      JOIN startup_profiles sp ON sp.id = asg.startup_id
      JOIN users u ON u.id = asg.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = asg.investor_user_id
      WHERE asg.founder_user_id = ?
      ORDER BY asg.due_date ASC
    `)
    .all(req.user.id)
    .map((asg) => ({
      ...asg,
      comments: db
        .prepare('SELECT * FROM assignment_comments WHERE assignment_id = ? ORDER BY created_at ASC')
        .all(asg.id),
    }));

  const meetings = db
    .prepare(`
      SELECT m.*, u.full_name AS investor_name, ip.organization AS investor_org
      FROM meetings m
      LEFT JOIN users u ON u.id = m.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = m.investor_user_id
      WHERE m.founder_user_id = ?
      ORDER BY m.scheduled_at ASC
    `)
    .all(req.user.id);

  const offers = db
    .prepare(`
      SELECT o.*, sp.name AS startup_name, u.full_name AS investor_name, u.email AS investor_email, ip.organization AS investor_org
      FROM investment_offers o
      JOIN startup_profiles sp ON sp.id = o.startup_id
      JOIN users u ON u.id = o.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = o.investor_user_id
      WHERE o.founder_user_id = ? AND o.status != 'Draft'
      ORDER BY o.updated_at DESC
    `)
    .all(req.user.id)
    .map((o) => ({
      ...o,
      history: db
        .prepare('SELECT * FROM offer_status_history WHERE offer_id = ? ORDER BY created_at DESC')
        .all(o.id),
    }));

  const documents = db
    .prepare('SELECT id, original_name, mime_type, size_bytes, category, created_at FROM uploaded_documents WHERE owner_user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);

  const mentorshipRequests = db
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

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user.id);

  const recentActivity = db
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
    savedOpportunities: savedOpportunityIds.length,
  };

  res.json({
    overview,
    startup: formatStartupRow(startupRow, true),
    applications,
    grantApplications,
    savedGrantIds,
    savedOpportunityIds,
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

app.put('/api/founder/startup', requireAuth, requireRole('founder'), (req, res) => {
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
  const existing = db
    .prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? LIMIT 1')
    .get(req.user.id);

  const cleanWebsite = website?.trim()
    ? website.trim().startsWith('http')
      ? website.trim()
      : `https://${website.trim()}`
    : '';

  if (existing) {
    db.prepare(`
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
    recordActivity({
      entityType: 'startup',
      entityId: existing.id,
      actorUserId: req.user.id,
      actorName: req.user.full_name,
      action: 'PROFILE_UPDATED',
      details: `Updated startup profile for ${name.trim()}`,
    });
    const updated = db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(existing.id);
    return res.json({ startup: formatStartupRow(updated, true) });
  }

  const id = `stp-${crypto.randomUUID()}`;
  db.prepare(`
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
  const created = db.prepare('SELECT * FROM startup_profiles WHERE id = ?').get(id);
  res.status(201).json({ startup: formatStartupRow(created, true) });
});

app.post('/api/founder/applications', requireAuth, requireRole('founder'), async (req, res) => {
  const { investorUserId, pitchNote, pitchDeckDocId, supportingDocId } = req.body || {};
  const startup = db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? LIMIT 1')
    .get(req.user.id);
  if (!startup) {
    return res.status(400).json({ error: 'Please complete your startup profile before applying.' });
  }
  const investor = db
    .prepare("SELECT * FROM users WHERE id = ? AND role = 'investor'")
    .get(investorUserId);
  if (!investor) return res.status(404).json({ error: 'Investor not found.' });

  // Prevent duplicate active applications to the same investor
  const duplicate = db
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
  db.prepare(`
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

  recordActivity({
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
  const appRow = db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { responseMessage } = req.body || {};
  if (!responseMessage?.trim()) return res.status(400).json({ error: 'Response message required.' });

  const now = new Date().toISOString();
  db.prepare('UPDATE startup_applications SET founder_response_message = ?, updated_at = ? WHERE id = ?').run(
    responseMessage.trim(),
    now,
    appRow.id
  );
  recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'FOUNDER_RESPONDED',
    details: responseMessage.trim(),
  });

  const investor = db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.investor_user_id);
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

app.patch('/api/founder/applications/:id/withdraw', requireAuth, requireRole('founder'), (req, res) => {
  const appRow = db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });
  if (['Accepted', 'Rejected', 'Withdrawn'].includes(appRow.status)) {
    return res.status(400).json({ error: `Cannot withdraw application in status ${appRow.status}.` });
  }

  db.prepare("UPDATE startup_applications SET status = 'Withdrawn', updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    appRow.id
  );
  recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'APPLICATION_WITHDRAWN',
    details: 'Withdrawn by founder',
  });
  res.json({ ok: true, status: 'Withdrawn' });
});

// Curated opportunities are saved against the SAME table the admin portal manages.
app.get('/api/founder/opportunities/saved', requireAuth, requireRole('founder'), (req, res) => {
  const ids = db
    .prepare('SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? ORDER BY saved_at DESC')
    .all(req.user.id)
    .map((r) => r.opportunity_id);
  res.json({ ids });
});

app.post('/api/founder/opportunities/:id/save', requireAuth, requireRole('founder'), (req, res) => {
  const opportunity = db.prepare("SELECT id FROM opportunities WHERE id = ? AND status = 'PUBLISHED'").get(req.params.id);
  if (!opportunity) return res.status(404).json({ error: 'Published opportunity not found.' });
  db.prepare('INSERT OR IGNORE INTO saved_opportunities (user_id, opportunity_id, saved_at) VALUES (?, ?, ?)')
    .run(req.user.id, opportunity.id, new Date().toISOString());
  res.json({ ok: true });
});

app.delete('/api/founder/opportunities/:id/save', requireAuth, requireRole('founder'), (req, res) => {
  db.prepare('DELETE FROM saved_opportunities WHERE user_id = ? AND opportunity_id = ?')
    .run(req.user.id, req.params.id);
  res.json({ ok: true });
});

app.post('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), (req, res) => {
  db.prepare('INSERT OR IGNORE INTO saved_grants (user_id, grant_id, saved_at) VALUES (?, ?, ?)').run(
    req.user.id,
    req.params.grantId,
    new Date().toISOString()
  );
  res.json({ ok: true });
});

app.delete('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), (req, res) => {
  db.prepare('DELETE FROM saved_grants WHERE user_id = ? AND grant_id = ?').run(
    req.user.id,
    req.params.grantId
  );
  res.json({ ok: true });
});

app.post('/api/founder/grants/:grantId/apply', requireAuth, requireRole('founder'), async (req, res) => {
  const { statement, documentId } = req.body || {};
  const grant = db.prepare('SELECT * FROM grants WHERE id = ?').get(req.params.grantId);
  if (!grant) return res.status(404).json({ error: 'Grant not found' });
  if (!statement?.trim()) return res.status(400).json({ error: 'Application statement is required.' });

  const startup = db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? LIMIT 1').get(req.user.id);
  const id = `ga-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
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
  const asg = db
    .prepare('SELECT * FROM assignments WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { submissionNotes, submissionDocId } = req.body || {};
  if (!submissionNotes?.trim() && !submissionDocId) {
    return res.status(400).json({ error: 'Provide submission notes or attach a document.' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE assignments SET submission_notes = ?, submission_doc_id = COALESCE(?, submission_doc_id), status = 'Submitted', updated_at = ?
    WHERE id = ? AND founder_user_id = ?
  `).run(submissionNotes?.trim() || '', submissionDocId || null, now, asg.id, req.user.id);

  const investor = db.prepare('SELECT * FROM users WHERE id = ?').get(asg.investor_user_id);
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

app.post('/api/assignments/:id/comments', requireAuth, (req, res) => {
  const asg = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });
  if (asg.founder_user_id !== req.user.id && asg.investor_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  const { comment } = req.body || {};
  if (!comment?.trim()) return res.status(400).json({ error: 'Comment text required.' });

  const id = `asc-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO assignment_comments (id, assignment_id, author_user_id, author_name, author_role, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, asg.id, req.user.id, req.user.full_name, req.user.role, comment.trim(), now);
  res.status(201).json({ id, comment: comment.trim(), created_at: now });
});

app.patch('/api/founder/meetings/:id', requireAuth, requireRole('founder'), async (req, res) => {
  const mtg = db
    .prepare('SELECT * FROM meetings WHERE id = ? AND founder_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, rescheduleNote, notes } = req.body || {};
  if (status && !['Accepted', 'Declined', 'Reschedule Requested'].includes(status)) {
    return res.status(400).json({ error: 'Invalid founder meeting response.' });
  }

  db.prepare(`
    UPDATE meetings
    SET status = COALESCE(?, status),
        reschedule_note = COALESCE(?, reschedule_note),
        notes = COALESCE(?, notes),
        attendance_status = CASE WHEN ? = 'Accepted' THEN 'Confirmed' WHEN ? = 'Declined' THEN 'Declined' ELSE attendance_status END
    WHERE id = ?
  `).run(status || null, rescheduleNote?.trim() || null, notes?.trim() || null, status || null, status || null, mtg.id);

  if (status) {
    const investor = db.prepare('SELECT * FROM users WHERE id = ?').get(mtg.investor_user_id);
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
  const offer = db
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
  db.prepare(`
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

  db.prepare(`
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
    db.prepare('UPDATE startup_applications SET status = ?, updated_at = ? WHERE id = ?').run(
      action === 'accept' ? 'Accepted' : 'Rejected',
      now,
      offer.application_id
    );
  }

  const investor = db.prepare('SELECT * FROM users WHERE id = ?').get(offer.investor_user_id);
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
app.get('/api/investor/workspace', requireAuth, requireRole('investor'), (req, res) => {
  const profile = db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(req.user.id);

  const applications = db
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
    .all(req.user.id)
    .map((appRow) => ({
      ...appRow,
      teamMembers: JSON.parse(appRow.startup_team_json || '[]'),
      tags: db
        .prepare('SELECT id, tag, source, approved FROM tags WHERE application_id = ? OR startup_id = ?')
        .all(appRow.id, appRow.startup_id),
      history: db
        .prepare("SELECT * FROM activity_history WHERE entity_type = 'application' AND entity_id = ? ORDER BY created_at DESC")
        .all(appRow.id),
    }));

  const shortlists = db
    .prepare('SELECT * FROM shortlists WHERE investor_user_id = ? ORDER BY created_at DESC')
    .all(req.user.id)
    .map((sl) => {
      const items = db
        .prepare(`
          SELECT si.private_notes, si.added_at, sp.*
          FROM shortlist_items si
          JOIN startup_profiles sp ON sp.id = si.startup_id
          WHERE si.shortlist_id = ?
          ORDER BY si.added_at DESC
        `)
        .all(sl.id)
        .map((row) => ({
          ...formatStartupRow(row, false),
          privateNotes: row.private_notes,
          addedAt: row.added_at,
        }));
      return { ...sl, items };
    });

  const offers = db
    .prepare(`
      SELECT o.*, sp.name AS startup_name, u.full_name AS founder_name, u.email AS founder_email
      FROM investment_offers o
      JOIN startup_profiles sp ON sp.id = o.startup_id
      JOIN users u ON u.id = o.founder_user_id
      WHERE o.investor_user_id = ?
      ORDER BY o.updated_at DESC
    `)
    .all(req.user.id)
    .map((o) => ({
      ...o,
      history: db
        .prepare('SELECT * FROM offer_status_history WHERE offer_id = ? ORDER BY created_at DESC')
        .all(o.id),
    }));

  const assignments = db
    .prepare(`
      SELECT asg.*, sp.name AS startup_name, u.full_name AS founder_name
      FROM assignments asg
      JOIN startup_profiles sp ON sp.id = asg.startup_id
      JOIN users u ON u.id = asg.founder_user_id
      WHERE asg.investor_user_id = ?
      ORDER BY asg.due_date ASC
    `)
    .all(req.user.id)
    .map((asg) => ({
      ...asg,
      comments: db
        .prepare('SELECT * FROM assignment_comments WHERE assignment_id = ? ORDER BY created_at ASC')
        .all(asg.id),
    }));

  const meetings = db
    .prepare(`
      SELECT m.*, sp.name AS startup_name, u.full_name AS founder_name, u.email AS founder_email
      FROM meetings m
      LEFT JOIN startup_profiles sp ON sp.id = m.startup_id
      LEFT JOIN users u ON u.id = m.founder_user_id
      WHERE m.investor_user_id = ?
      ORDER BY m.scheduled_at ASC
    `)
    .all(req.user.id);

  const aiConversations = db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(req.user.id)
    .map((r) => ({ ...r, response: JSON.parse(r.response_json || '{}') }));

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user.id);

  const recentActivity = db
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

app.put('/api/investor/profile', requireAuth, requireRole('investor'), (req, res) => {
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

  db.prepare(`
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

  const updated = db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(req.user.id);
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
  const appRow = db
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

  db.prepare(`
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

  recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: status && status !== appRow.status ? `STATUS_${nextStatus.toUpperCase().replace(/\s+/g, '_')}` : 'NOTES_UPDATED',
    details: decisionReason?.trim() || internalNotes?.trim() || `Status: ${nextStatus}`,
  });

  if (status && status !== appRow.status) {
    const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
    const startup = db.prepare('SELECT name FROM startup_profiles WHERE id = ?').get(appRow.startup_id);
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
  const appRow = db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { message } = req.body || {};
  if (!message?.trim()) return res.status(400).json({ error: 'Information request message required.' });

  const now = new Date().toISOString();
  db.prepare('UPDATE startup_applications SET info_request_message = ?, updated_at = ? WHERE id = ?').run(
    message.trim(),
    now,
    appRow.id
  );
  recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'INFO_REQUESTED',
    details: message.trim(),
  });

  const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
  const startup = db.prepare('SELECT name FROM startup_profiles WHERE id = ?').get(appRow.startup_id);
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
app.post('/api/investor/shortlists', requireAuth, requireRole('investor'), (req, res) => {
  const { name } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Shortlist name required.' });
  const id = `sl-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare('INSERT INTO shortlists (id, investor_user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    req.user.id,
    name.trim(),
    now
  );
  res.status(201).json({ id, name: name.trim(), items: [] });
});

app.post('/api/investor/shortlists/:id/items', requireAuth, requireRole('investor'), (req, res) => {
  const sl = db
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

app.patch('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), (req, res) => {
  const sl = db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  db.prepare('UPDATE shortlist_items SET private_notes = ? WHERE shortlist_id = ? AND startup_id = ?').run(
    req.body?.privateNotes || '',
    sl.id,
    req.params.startupId
  );
  res.json({ ok: true });
});

app.delete('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), (req, res) => {
  const sl = db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  db.prepare('DELETE FROM shortlist_items WHERE shortlist_id = ? AND startup_id = ?').run(sl.id, req.params.startupId);
  res.json({ ok: true });
});

app.get('/api/investor/shortlists/:id/export', requireAuth, requireRole('investor'), (req, res) => {
  const sl = db
    .prepare('SELECT * FROM shortlists WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  const items = db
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
  const body = requireBody(req.body);
  const applicationId = text(body.applicationId, 'applicationId', { required: true, max: 200 });
  const proposedAmount = text(body.proposedAmount, 'proposedAmount', { required: true, max: 100 });
  const currency = text(body.currency ?? 'INR', 'currency', { max: 10 }) || 'INR';
  const valuation = text(body.valuation ?? '', 'valuation', { max: 100 });
  const instrumentType = text(body.instrumentType ?? 'CCPS', 'instrumentType', { max: 100 }) || 'CCPS';
  const equityTerms = text(body.equityTerms ?? '', 'equityTerms', { max: 2000 });
  const termsAndConditions = text(body.termsAndConditions, 'termsAndConditions', { required: true, max: 20000 });
  const additionalConditions = text(body.additionalConditions ?? '', 'additionalConditions', { max: 10000 });
  const investorLegalDetails = text(body.investorLegalDetails ?? '', 'investorLegalDetails', { max: 5000 });
  const startupLegalDetails = text(body.startupLegalDetails ?? '', 'startupLegalDetails', { max: 5000 });
  const attachmentDocId = optionalText(body.attachmentDocId, 'attachmentDocId', 200);
  const offerDate = isoDate(body.offerDate, 'offerDate') || new Date().toISOString().slice(0, 10);
  const expiryDate = isoDate(body.expiryDate, 'expiryDate', { required: true });
  const signatureName = text(body.signatureName, 'signatureName', { required: true, max: 200 });
  const confirmSend = body.confirmSend === true || body.confirmSend === 1;

  const appRow = db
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

  const investorProfile = db.prepare('SELECT organization FROM investor_profiles WHERE user_id = ?').get(req.user.id);
  const id = `off-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const effectiveOfferDate = offerDate;
  // The recipient is always the authoritative founder email from the database.
  // Client-supplied recipient overrides are intentionally ignored.
  const targetEmail = appRow.founder_email;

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
    db.prepare("UPDATE startup_applications SET status = 'Offer Sent', updated_at = ? WHERE id = ?").run(now, appRow.id);
    db.prepare(`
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

  db.prepare(`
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

  db.prepare(`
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

app.patch('/api/investor/offers/:id/withdraw', requireAuth, requireRole('investor'), (req, res) => {
  const offer = db
    .prepare('SELECT * FROM investment_offers WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  const now = new Date().toISOString();
  db.prepare("UPDATE investment_offers SET status = 'Withdrawn', updated_at = ? WHERE id = ?").run(now, offer.id);
  db.prepare('INSERT INTO offer_status_history (id, offer_id, status, actor_user_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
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
  const offer = db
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
  const body = requireBody(req.body);
  const applicationId = text(body.applicationId, 'applicationId', { required: true, max: 200 });
  const title = text(body.title, 'title', { required: true, max: 200 });
  const description = text(body.description, 'description', { required: true, max: 10000 });
  const instructions = text(body.instructions ?? '', 'instructions', { max: 10000 });
  const submissionRequirements = text(body.submissionRequirements ?? '', 'submissionRequirements', { max: 5000 });
  const priority = enumValue(body.priority ?? 'Medium', ['Low', 'Medium', 'High'], 'priority', 'Medium');
  const dueDate = isoDate(body.dueDate, 'dueDate', { required: true });
  const attachmentDocId = optionalText(body.attachmentDocId, 'attachmentDocId', 200);
  const appRow = db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(applicationId, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const id = `asg-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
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

  const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);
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
  const asg = db
    .prepare('SELECT * FROM assignments WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { status, reviewComments } = req.body || {};
  if (status && !['Assigned', 'In Progress', 'Submitted', 'Revision Requested', 'Reviewed', 'Completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid assignment status.' });
  }

  db.prepare(`
    UPDATE assignments SET status = COALESCE(?, status), review_comments = COALESCE(?, review_comments), updated_at = ?
    WHERE id = ?
  `).run(status || null, reviewComments?.trim() || null, new Date().toISOString(), asg.id);

  if (status === 'Revision Requested' || status === 'Completed') {
    const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(asg.founder_user_id);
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
  const body = requireBody(req.body);
  const applicationId = text(body.applicationId, 'applicationId', { required: true, max: 200 });
  const title = text(body.title, 'title', { required: true, max: 200 });
  const agenda = text(body.agenda ?? '', 'agenda', { max: 5000 });
  const description = text(body.description ?? '', 'description', { max: 10000 });
  const scheduledAt = isoDate(body.scheduledAt, 'scheduledAt', { required: true });
  const timezone = text(body.timezone ?? 'Asia/Kolkata (IST)', 'timezone', { max: 100 }) || 'Asia/Kolkata (IST)';
  const durationMinutes = integerInRange(body.durationMinutes ?? 30, 'durationMinutes', {
    min: 5,
    max: 480,
    fallback: 30,
  });
  const participants = stringArray(body.participants ?? [], 'participants', { maxItems: 20, maxLength: 200 });
  const meetingLink = body.meetingLink ? validateUrl(body.meetingLink, 'meetingLink') : '';
  const syncCalendar = body.syncCalendar === true || body.syncCalendar === 1;
  const appRow = db
    .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
    .get(applicationId, req.user.id);
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(appRow.founder_user_id);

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
  db.prepare(`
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

  db.prepare("UPDATE startup_applications SET status = 'Meeting Scheduled', updated_at = ? WHERE id = ? AND status IN ('Received', 'Under Review', 'Shortlisted')").run(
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
  const mtg = db
    .prepare('SELECT * FROM meetings WHERE id = ? AND investor_user_id = ?')
    .get(req.params.id, req.user.id);
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, scheduledAt, notes, attendanceStatus, meetingLink } = req.body || {};
  db.prepare(`
    UPDATE meetings
    SET status = COALESCE(?, status),
        scheduled_at = COALESCE(?, scheduled_at),
        notes = COALESCE(?, notes),
        attendance_status = COALESCE(?, attendance_status),
        meeting_link = COALESCE(?, meeting_link)
    WHERE id = ?
  `).run(status || null, scheduledAt || null, notes?.trim() || null, attendanceStatus || null, meetingLink?.trim() || null, mtg.id);

  if (status || scheduledAt) {
    const founder = db.prepare('SELECT * FROM users WHERE id = ?').get(mtg.founder_user_id);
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
function isPrivilegedTagManager(user) {
  return Boolean(
    user && isAdminRole(user.role) && permissionsForUser(user).has('tags.manage')
  );
}

function ownsStartup(user, startupId) {
  if (!startupId) return false;
  const row = db.prepare('SELECT owner_user_id FROM startup_profiles WHERE id = ?').get(startupId);
  return Boolean(row && row.owner_user_id === user.id);
}

function isApplicationParty(user, applicationId) {
  if (!applicationId) return false;
  const row = db
    .prepare('SELECT founder_user_id, investor_user_id FROM startup_applications WHERE id = ?')
    .get(applicationId);
  return Boolean(row && (row.founder_user_id === user.id || row.investor_user_id === user.id));
}

function canManageTag(user, tagRow) {
  if (isPrivilegedTagManager(user)) return true;
  if (ownsStartup(user, tagRow.startup_id)) return true;
  if (isApplicationParty(user, tagRow.application_id)) return true;
  return false;
}

app.post('/api/tags', requireAuth, (req, res) => {
  const body = requireBody(req.body);
  const startupId = text(body.startupId, 'startupId', { max: 200 }) || null;
  const applicationId = text(body.applicationId, 'applicationId', { max: 200 }) || null;
  const tagValue = text(body.tag, 'tag', { required: true, max: 100 });
  const source = enumValue(
    body.source,
    ['manual', 'ai', 'system', 'admin', 'import'],
    'source',
    'manual'
  );
  if (!startupId && !applicationId) {
    return res.status(400).json({ error: 'Tag and target startup/application are required.' });
  }
  // Ownership is checked against server-side records, never client-supplied roles/IDs.
  if (!isPrivilegedTagManager(req.user)) {
    const allowed = (startupId && ownsStartup(req.user, startupId)) ||
      (applicationId && isApplicationParty(req.user, applicationId));
    if (!allowed) {
      return res.status(403).json({ error: 'You are not authorized to tag this resource.' });
    }
  }

  const id = `tag-${crypto.randomUUID()}`;
  db.prepare(`
    INSERT INTO tags (id, startup_id, application_id, tag, source, approved, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    startupId,
    applicationId,
    tagValue,
    source,
    body.approved === false || body.approved === 0 ? 0 : 1,
    new Date().toISOString()
  );

  res.status(201).json({ id, tag: tagValue, source, approved: body.approved !== false && body.approved !== 0 });
});

app.patch('/api/tags/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM tags WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Tag not found.' });
  if (!canManageTag(req.user, existing)) {
    return res.status(403).json({ error: 'You are not authorized to modify this tag.' });
  }
  const body = requireBody(req.body);
  const tagValue = body.tag === undefined ? null : text(body.tag, 'tag', { required: true, max: 100 });
  const approved = body.approved === undefined
    ? null
    : body.approved === true || body.approved === 1 ? 1 : 0;
  db.prepare('UPDATE tags SET tag = COALESCE(?, tag), approved = COALESCE(?, approved) WHERE id = ?').run(
    tagValue,
    approved,
    existing.id
  );
  res.json({ ok: true });
});

app.delete('/api/tags/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM tags WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Tag not found.' });
  if (!canManageTag(req.user, existing)) {
    return res.status(403).json({ error: 'You are not authorized to delete this tag.' });
  }
  db.prepare('DELETE FROM tags WHERE id = ?').run(existing.id);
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
    db.prepare(`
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

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.user.id
  );
  res.json({ ok: true });
});

// ------------------------------------------------------------------
// ADMIN WORKSPACE & MODERATION (server-side RBAC; deny by default)
// ------------------------------------------------------------------
registerAdminRoutes(app);

// ------------------------------------------------------------------
// FIELD PROVENANCE (PROOF LADDER) & DPDPA PRIVACY CONTROLS
// ------------------------------------------------------------------
app.get('/api/provenance/:entityType/:entityId', optionalAuth, (req, res) => {
  const { entityType, entityId } = req.params;
  let isAdminOrOwner = false;
  if (req.user && isAdminRole(req.user.role)) {
    isAdminOrOwner = true;
  } else if (req.user && entityType === 'Startup') {
    const owned = db
      .prepare('SELECT id FROM startup_profiles WHERE id = ? AND owner_user_id = ?')
      .get(entityId, req.user.id);
    if (owned) isAdminOrOwner = true;
  }

  const rows = isAdminOrOwner
    ? db
        .prepare('SELECT * FROM field_provenance WHERE entity_type = ? AND entity_id = ?')
        .all(entityType, entityId)
    : db
        .prepare(
          "SELECT * FROM field_provenance WHERE entity_type = ? AND entity_id = ? AND visibility_scope = 'PUBLIC'"
        )
        .all(entityType, entityId);

  res.json({ provenance: rows });
});

app.post('/api/provenance', requireAuth, (req, res) => {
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

  if (!entityType || !entityId || !ALLOWED_ENTITY_TYPES.has(entityType)) {
    return res.status(400).json({ error: 'Valid entityType, entityId, and fieldName are required.' });
  }
  const safeFieldName = text(fieldName, 'fieldName', { required: true, max: 120 });
  const safeVerificationStatus = text(verificationStatus, 'verificationStatus', { max: 120 });
  const safeSourceName = text(sourceName, 'sourceName', { max: 200 });
  const safeReportingPeriod = text(reportingPeriod, 'reportingPeriod', { max: 120 });
  if (!ALLOWED_TIERS.has(proofTier) || !ALLOWED_VISIBILITY.has(visibilityScope)) {
    return res.status(400).json({ error: 'Invalid proofTier or visibilityScope.' });
  }
  if (sourceUrl) {
    validateUrl(sourceUrl, 'sourceUrl');
  }

  // Ownership / RBAC check: non-admin roles may only update provenance for their own entity.
  // Uses the central admin-role system (admin, super_admin, content_manager, moderator).
  if (!isAdminRole(req.user.role)) {
    if (entityType === 'Startup') {
      const owned = db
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

  // Privileged proof tiers require an admin role AND the settings.update permission
  // (deny by default; content_manager/moderator need an explicit grant).
  const privilegedTiers = ['Source connected', 'Auditor certified'];
  if (
    privilegedTiers.includes(proofTier) &&
    !(isAdminRole(req.user.role) && permissionsForUser(req.user).has('settings.update'))
  ) {
    return res.status(403).json({ error: 'Only platform admins can assign verified provenance tiers.' });
  }

  const now = new Date().toISOString();
  const id = `prov-${crypto.randomUUID()}`;

  db.prepare(`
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
    text(entityId, 'entityId', { required: true, max: 200 }),
    safeFieldName,
    proofTier,
    safeVerificationStatus,
    safeSourceName,
    sourceUrl ? validateUrl(sourceUrl, 'sourceUrl') : '',
    safeReportingPeriod,
    now,
    now,
    visibilityScope
  );

  recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROVENANCE_UPSERTED',
    targetType: entityType,
    targetId: entityId,
    metadata: { fieldName: safeFieldName, proofTier, verificationStatus: safeVerificationStatus },
  });

  res.status(201).json({ ok: true, entityType, entityId, fieldName: safeFieldName, proofTier });
});

app.get('/api/privacy/consents', requireAuth, (req, res) => {
  const consents = db
    .prepare('SELECT * FROM consent_records WHERE user_id = ? ORDER BY granted_at DESC')
    .all(req.user.id);
  res.json({ consents });
});

app.post('/api/privacy/consents', requireAuth, (req, res) => {
  const { purpose, granted = true } = req.body || {};
  if (!purpose) return res.status(400).json({ error: 'Consent purpose is required.' });
  const now = new Date().toISOString();
  const id = `cons-${crypto.randomUUID()}`;
  db.prepare(`
    INSERT INTO consent_records (id, user_id, purpose, granted, policy_version, granted_at, withdrawn_at)
    VALUES (?, ?, ?, ?, '2026.1', ?, ?)
  `).run(id, req.user.id, purpose, granted ? 1 : 0, now, granted ? null : now);

  recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: granted ? 'CONSENT_GRANTED' : 'CONSENT_WITHDRAWN',
    targetType: 'consent_record',
    targetId: id,
    metadata: { purpose },
  });

  res.status(201).json({ id, purpose, granted: Boolean(granted), timestamp: now });
});

app.get('/api/privacy/export', requireAuth, (req, res) => {
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  const consents = db.prepare('SELECT * FROM consent_records WHERE user_id = ?').all(req.user.id);
  const startups = db.prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ?').all(req.user.id);
  res.json({ exportedAt: new Date().toISOString(), user, consents, startups });
});

// Onboarding, role selection and profile APIs
registerOnboardingRoutes(app);

app.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Error handler — never leak raw errors or stack traces to clients
app.use((err, req, res, _next) => {
  const explicitClientError = isClientError(err);
  // multer reports upload rejections without an HTTP status; they are client errors.
  const uploadClientError =
    ['LIMIT_FILE_SIZE', 'LIMIT_UNEXPECTED_FILE', 'LIMIT_FILE_COUNT'].includes(err?.code) ||
    /^(Unsupported file type|File too large|Invalid file)/i.test(err?.message || '');
  const status = explicitClientError ? err.status : uploadClientError ? 400 : 500;
  if (status >= 500) {
    console.error('[UNHANDLED_ERROR]', {
      method: req.method,
      path: req.path,
      message: err?.message,
    });
  }
  res.status(status).json(
    status < 500
      ? clientErrorResponse({ message: err.message, code: err.code || 'INVALID_INPUT' })
      : { error: 'Something went wrong. Please try again.', code: err?.code || 'SERVER_ERROR' }
  );
});

const PORT = Number(process.env.PORT || 3001);
const isTest = process.env.NODE_ENV === 'test';
let httpServer = null;
let shuttingDown = false;

if (!isTest) {
  // Railway/container hosting routes traffic to 0.0.0.0 on the injected PORT.
  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        event: 'server_started',
        port: PORT,
        environment: process.env.NODE_ENV || 'development',
        googleSignIn: Boolean(
          (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim()
        ),
      })
    );
  });
  httpServer.on('error', (err) => {
    console.error(JSON.stringify({ event: 'server_error', message: err?.message }));
    process.exit(1);
  });
}

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ event: 'shutdown_started', signal }));

  const finish = (code) => {
    try {
      db.close();
    } catch {
      /* already closed */
    }
    console.log(JSON.stringify({ event: 'shutdown_complete', code }));
    process.exit(code);
  };

  if (!httpServer) {
    finish(0);
    return;
  }

  httpServer.close((err) => {
    if (err) {
      console.error(JSON.stringify({ event: 'shutdown_error', message: err.message }));
    }
    finish(err ? 1 : 0);
  });

  // Never hang on a stuck connection during a Railway deploy/restart.
  setTimeout(() => {
    console.error(
      JSON.stringify({ event: 'shutdown_timeout', message: 'Forcing exit after 10 seconds' })
    );
    finish(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => {
  console.error(
    JSON.stringify({ event: 'fatal', type: 'uncaughtException', message: err?.message })
  );
  shutdown('uncaughtException');
});
process.on('unhandledRejection', (reason) => {
  console.error(
    JSON.stringify({
      event: 'fatal',
      type: 'unhandledRejection',
      message: reason?.message || String(reason),
    })
  );
});

export { app };
