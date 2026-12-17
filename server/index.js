import './loadEnv.js';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { initSchema } from './db.js';
import {
  findOne,
  find,
  insertOne,
  updateOne,
  updateMany,
  deleteOne,
  deleteMany,
  count,
  aggregate,
  upsert,
  withTransaction,
  newId,
  now,
  like,
} from './store.js';
import {
  connectMongo,
  closeMongo,
  pingMongo,
  requireMongoConfig,
} from './mongo.js';
import {
  initStorage,
  closeStorage,
  getStorageProvider,
  validateUpload as validateStorageUpload,
  buildObjectKey,
  hasMagicBytes,
  putObject,
  getObjectStream,
  objectExists,
  deleteObject,
} from './storage.js';
import { getFileInfo } from './services/gridfs.js';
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
import { requestOtp, verifyOtp, pruneOtpRecords, isOtpError } from './services/otpService.js';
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
const otpRequestLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 40 });
const otpVerifyLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 40 });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/google', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/request-otp', otpRequestLimiter);
app.use('/api/auth/verify-otp', otpVerifyLimiter);
app.use('/api/ai/assist', aiLimiter);

// File upload rules. Buffers are written through the storage abstraction so
// production uses object storage and local development may use disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    try {
      validateStorageUpload(file);
      cb(null, true);
    } catch (err) {
      cb(err);
    }
  },
});

async function recordActivity({ entityType, entityId, actorUserId = null, actorName = '', action, details = '' }) {
  await insertOne('activity_history', {
    id: newId('act'),
    entity_type: entityType,
    entity_id: entityId,
    actor_user_id: actorUserId,
    actor_name: actorName,
    action,
    details,
    created_at: now(),
  });
}

async function recordAudit({ actorUserId = null, actorRole = '', action, targetType = '', targetId = '', metadata = {} }) {
  await insertOne('audit_logs', {
    id: newId('aud'),
    actor_user_id: actorUserId,
    actor_role: actorRole,
    action,
    target_type: targetType,
    target_id: targetId,
    metadata_json: JSON.stringify(metadata),
    created_at: now(),
  });
}

async function sendStorageStream(res, stream) {
  if (!stream) throw new Error('Empty file stream.');
  if (typeof stream.pipe === 'function') {
    await new Promise((resolve, reject) => {
      stream.once('error', reject);
      stream.once('end', resolve);
      stream.pipe(res);
    });
    return;
  }
  if (typeof stream.getReader === 'function') {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
    return;
  }
  res.end(Buffer.from(stream));
}

async function formatStartupRow(row, includePrivate = false) {
  if (!row) return null;
  const tags = await find('tags', { startup_id: row.id, approved: 1 }, { projection: { id: 1, tag: 1, source: 1, approved: 1 } });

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
app.get('/api/health', async (_req, res) => {
  try {
    const ok = await pingMongo();
    if (!ok) throw new Error('MongoDB ping failed');
    res.status(200).json({
      ok: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: 'ok',
      databaseProvider: 'mongodb',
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

app.get('/api/public/avatars/:id', async (req, res) => {
  const doc = await findOne('uploaded_documents', { id: req.params.id, category: 'profile_photo' });
  if (!doc) return res.status(404).end();
  res.setHeader('Content-Type', doc.mime_type);
  if (doc.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  try {
    if (!(await objectExists(doc.gridfs_file_id))) return res.status(404).end();
    await sendStorageStream(res, await getObjectStream(doc.gridfs_file_id));
  } catch (err) {
    console.error('[PUBLIC_AVATAR_ERROR]', { message: err?.message });
    if (!res.headersSent) res.status(404).end();
    else res.end();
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
    const existing = await findOne('users', { email: normalizedEmail }, { projection: { id: 1 } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // SECURITY: a brand-new account owns no documents. Never accept document
    // IDs from a registration request — doing so allowed any caller to steal
    // another user's document by reassigning its owner. Documents are attached
    // only after sign-in via the authenticated document APIs.
    logoDocId = null;
    pitchDeckDocId = null;

    const userId = newId('usr');
    const createdAt = now();
    const passwordHash = await bcrypt.hash(password, 10);

    try {
      await withTransaction(async () => {
        await insertOne('users', {
          id: userId,
          full_name: fullName.trim(),
          email: normalizedEmail,
          phone: phone?.trim() || '',
          password_hash: passwordHash,
          role: selectedRole,
          email_verified: 0,
          auth_provider: 'email',
          provider_account_id: null,
          onboarding_completed: selectedRole ? 1 : 0,
          avatar_url: '',
          created_at: createdAt,
          updated_at: createdAt,
        });

        if (selectedRole === 'founder') {
          if (!startupName?.trim() || !industry?.trim() || !headquarters?.trim() || !startupDescription?.trim()) {
            throw new Error('VALIDATION:Startup name, industry, headquarters, and description are required.');
          }

          await insertOne('founder_profiles', {
            user_id: userId,
            bio: startupDescription.trim(),
            linkedin: linkedin?.trim() || '',
            location: `${headquarters.trim()}, ${stateName || ''}`,
            updated_at: createdAt,
          });

          const startupId = newId('stp');
          const cleanWebsite = website?.trim()
            ? website.trim().startsWith('http')
              ? website.trim()
              : `https://${website.trim()}`
            : '';

          await insertOne('startup_profiles', {
            id: startupId,
            owner_user_id: userId,
            name: startupName.trim(),
            logo_url: '',
            logo_doc_id: null,
            short_description: startupDescription.trim().slice(0, 180),
            description: startupDescription.trim(),
            website: cleanWebsite,
            industry: industry.trim(),
            state_id: stateId || 'ka',
            state_name: stateName || 'Karnataka',
            headquarters: headquarters.trim(),
            founding_year: foundingYear ? Number(foundingYear) : null,
            founder_details: fullName.trim(),
            problem_statement: problemStatement?.trim() || '',
            solution_uvp: solutionUvp?.trim() || '',
            business_model: businessModel?.trim() || '',
            traction: traction?.trim() || '',
            revenue_range: revenueRange?.trim() || '',
            customer_metrics: teamSize ? `Team size: ${String(teamSize).trim()}` : '',
            funding_stage: fundingStage || 'Pre-Seed',
            funding_requirements: fundingRequirements?.trim() || '',
            pitch_deck_doc_id: null,
            is_verified: 0,
            verification_status: 'User submitted',
            source_name: 'User submitted',
            provenance: 'Submitted directly by founder during registration',
            popularity_score: 55,
            created_at: createdAt,
            updated_at: createdAt,
          });
        } else if (selectedRole === 'investor') {
          await insertOne('investor_profiles', {
            user_id: userId,
            organization: organization?.trim() || '',
            investor_type: investorType?.trim() || 'Angel Investor',
            website: website?.trim() || '',
            location: location?.trim() || '',
            preferred_industries_json: JSON.stringify(Array.isArray(preferredIndustries) ? preferredIndustries : []),
            investment_stages_json: JSON.stringify(Array.isArray(investmentStages) ? investmentStages : []),
            preferred_locations_json: JSON.stringify(Array.isArray(preferredLocations) ? preferredLocations : []),
            investment_range: investmentRange?.trim() || '',
            portfolio_info: portfolioInfo?.trim() || '',
            investment_preferences: investmentPreferences?.trim() || '',
            linkedin: linkedin?.trim() || '',
            investment_experience: investmentExperience?.trim() || '',
            bio: bio?.trim() || '',
            is_verified: 0,
            updated_at: createdAt,
          });

          await insertOne('shortlists', {
            id: newId('sl'),
            investor_user_id: userId,
            name: 'Primary Watchlist',
            created_at: createdAt,
          });
        } else if (selectedRole === 'mentor') {
          await insertOne('mentors', {
            id: newId('mtr'),
            user_id: userId,
            name: fullName.trim(),
            email: normalizedEmail,
            experience_years: experienceYears?.trim() || '',
            expertise: expertise?.trim() || '',
            industry: industry?.trim() || 'Cross-Sector',
            organization: organization?.trim() || '',
            description: profileDescription?.trim() || '',
            availability: availability?.trim() || 'By Appointment',
            linkedin: linkedin?.trim() || '',
            is_verified: 0,
          });
        } else if (selectedRole === 'expert') {
          await insertOne('experts', {
            id: newId('exp'),
            user_id: userId,
            name: fullName.trim(),
            email: normalizedEmail,
            category: expertCategory?.trim() || 'Legal and compliance',
            experience_years: experienceYears?.trim() || '',
            expertise: expertise?.trim() || '',
            industry: industry?.trim() || 'Cross-Sector',
            organization: organization?.trim() || '',
            description: profileDescription?.trim() || '',
            availability: availability?.trim() || 'By Appointment',
            linkedin: linkedin?.trim() || '',
            is_verified: 0,
          });
        } else if (selectedRole === 'institution') {
          await insertOne('institution_profiles', {
            user_id: userId,
            institution_name: organization?.trim() || fullName.trim(),
            institution_type: 'Incubator',
            city: headquarters?.trim() || '',
            state: stateName || '',
            website: website?.trim() || '',
            created_at: createdAt,
          });
        }
      });
    } catch (txErr) {
      if (txErr.message?.startsWith('VALIDATION:')) {
        return res.status(400).json({ error: txErr.message.replace('VALIDATION:', '') });
      }
      throw txErr;
    }

    await recordAudit({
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

    const user = await getAuthUser(userId);
    res.status(201).json({
      ...(await buildAuthResponse(user)),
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
      row = await findOne('users', { email: email.trim().toLowerCase() });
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

    return res.json(await buildAuthResponse(await getAuthUser(row.id)));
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
    const timestamp = now();
    let user = await findOne('users', {
      $or: [
        { google_id: identity.googleId },
        { auth_provider: 'google', provider_account_id: identity.googleId },
      ],
    });

    if (!user) {
      const byEmail = await findOne('users', { email: identity.email });
      if (byEmail) {
        // Safe linking: only link when Google says the email is verified. Never create a duplicate.
        if (!byEmail.email_verified) {
          return res.status(409).json({
            error: 'An account with this email exists. Sign in with your password to verify it, then link Google.',
            code: 'LINK_REQUIRES_EMAIL_VERIFICATION',
          });
        }
        await updateOne('users', { id: byEmail.id }, {
          $set: {
            google_id: identity.googleId,
            provider_account_id: identity.googleId,
            auth_provider: 'google',
            avatar_url: byEmail.avatar_url || identity.picture,
            email_verified: 1,
            updated_at: timestamp,
          },
        });
        user = await getAuthUser(byEmail.id);
      } else {
        const userId = newId('usr');
        await insertOne('users', {
          id: userId,
          full_name: identity.name,
          email: identity.email,
          phone: '',
          password_hash: null,
          role: null,
          email_verified: 1,
          auth_provider: 'google',
          provider_account_id: identity.googleId,
          onboarding_completed: 0,
          google_id: identity.googleId,
          avatar_url: identity.picture,
          created_at: timestamp,
          updated_at: timestamp,
        });
        await recordAudit({
          actorUserId: userId,
          actorRole: 'unassigned',
          action: 'USER_REGISTERED_GOOGLE',
          targetType: 'user',
          targetId: userId,
        });
        user = await getAuthUser(userId);
      }
    } else if (identity.picture && (!user.avatar_url || user.avatar_url !== identity.picture)) {
      await updateOne('users', { id: user.id }, { $set: { avatar_url: identity.picture, updated_at: timestamp } });
      user = await getAuthUser(user.id);
    }

    return res.json(await buildAuthResponse(user));
  } catch (err) {
    console.error('[GOOGLE_AUTH_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Unable to complete Google sign-in. Please try again.' });
  }
});

app.post('/api/auth/request-otp', async (req, res) => {
  try {
    requireBody(req.body);
    const result = await requestOtp({
      email: req.body.email,
      ip: req.ip || req.socket?.remoteAddress || 'unknown',
    });
    return res.json({
      ok: true,
      message: 'If the address is eligible, a verification code has been sent.',
      resendAvailableAt: result.resendAvailableAt,
    });
  } catch (err) {
    if (isClientError(err) || isOtpError(err)) return res.status(err.status).json(clientErrorResponse(err));
    console.error('[AUTH_OTP_REQUEST_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Unable to process the request. Please try again.', code: 'SERVER_ERROR' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    requireBody(req.body);
    const result = await verifyOtp({
      email: req.body.email,
      code: req.body.code,
      ip: req.ip || req.socket?.remoteAddress || 'unknown',
    });
    return res.json({ token: result.token, user: result.user, onboarding: result.onboarding });
  } catch (err) {
    if (isClientError(err) || isOtpError(err)) return res.status(err.status).json(clientErrorResponse(err));
    console.error('[AUTH_OTP_VERIFY_ERROR]', { message: err?.message });
    return res.status(500).json({ error: 'Unable to verify the code. Please try again.', code: 'SERVER_ERROR' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req, res) => {
  const revoked = await revokeToken(req.authToken);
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

  const user = await findOne('users', { email: email.trim().toLowerCase() });
  if (user) {
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600000).toISOString();
    await updateOne('users', { id: user.id }, { $set: { reset_token: resetToken, reset_expires_at: expires } });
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
  const user = await findOne('users', { reset_token: String(token).trim() });
  if (!user || !user.reset_expires_at || new Date(user.reset_expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await updateOne('users', { id: user.id }, {
    $set: {
      password_hash: hash,
      reset_token: null,
      reset_expires_at: null,
      token_version: (user.token_version || 0) + 1,
      updated_at: now(),
    },
  });
  res.json({ ok: true, message: 'Password updated successfully.' });
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await getAuthUser(req.user.id);
  res.json({ user: safeUser(user), onboarding: await onboardingStatus(user) });
});

// ------------------------------------------------------------------
// PUBLIC ECOSYSTEM AGGREGATES (database-derived; no fabricated figures)
// ------------------------------------------------------------------
app.get('/api/public/stats', async (_req, res) => {
  // All values are derived from real MongoDB records. The landing-page demo
  // startup entries are frontend-only and never reach these aggregates.
  const groupBy = async (collection, filter, field) => {
    const rows = await find(collection, filter);
    const totals = new Map();
    for (const row of rows) {
      const label = row[field];
      if (!label) continue;
      totals.set(label, (totals.get(label) || 0) + 1);
    }
    return [...totals.entries()]
      .map(([label, total]) => ({ label, count: total }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  };

  const startupsBySector = (await groupBy('startup_profiles', {}, 'industry')).slice(0, 20);
  const opportunitiesByType = await groupBy('opportunities', { status: 'PUBLISHED' }, 'type');

  res.json({
    stats: {
      startups: await count('startup_profiles'),
      founders: await count('users', { role: 'founder' }),
      investors: await count('users', { role: 'investor' }),
      mentors: await count('users', { role: { $in: ['mentor', 'expert'] } }),
      opportunities: await count('opportunities', { status: 'PUBLISHED' }),
      grants: await count('opportunities', { status: 'PUBLISHED', type: 'grant' }),
      accelerators: await count('opportunities', { status: 'PUBLISHED', type: 'accelerator' }),
      programs: await count('opportunities', {
        status: 'PUBLISHED',
        type: { $in: ['program', 'government_scheme', 'competition', 'fellowship'] },
      }),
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

app.get('/api/public/map-markers', async (_req, res) => {
  const rows = await find('map_markers', { status: 'PUBLISHED' }, {
    sort: { published_at: -1, created_at: -1 },
    limit: 500,
  });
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

  let rows = await find('startup_profiles');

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
    rows.slice((pageNum - 1) * limitNum, pageNum * limitNum).map((r) => formatStartupRow(r, false))
  );

  res.json({ total, page: pageNum, limit: limitNum, startups: paginated });
});

app.get('/api/startups/:id', optionalAuth, async (req, res) => {
  const row = await findOne('startup_profiles', { id: req.params.id });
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
      const approved = await findOne('startup_applications', {
        startup_id: row.id,
        investor_user_id: req.user.id,
        status: { $in: ['Accepted', 'Shortlisted', 'Meeting Scheduled', 'Offer Extended'] },
      });
      if (approved) authorized = true;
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

function safeParseJson(value, fallback) {
  try { const p = JSON.parse(value || ''); return p ?? fallback; } catch { return fallback; }
}

app.get('/api/opportunities', async (req, res) => {
  const includeClosed = req.query.includeClosed === 'true';
  const grantFilter = includeClosed ? {} : { $or: [{ status: { $exists: false } }, { status: { $ne: 'Closed' } }] };
  const grants = await find('grants', grantFilter);
  const mentors = await find('mentors');
  const experts = await find('experts');
  const dataSources = await find('data_sources');

  // Real investor accounts are returned straight from MongoDB. A verified
  // investor appears automatically in the public Funders section; nothing is
  // hardcoded in the frontend.
  const [investorUsers, investorProfiles] = await Promise.all([
    find('users', { role: 'investor' }),
    find('investor_profiles'),
  ]);
  const profileByUser = new Map(investorProfiles.map((p) => [p.user_id, p]));
  const investors = investorUsers.map((u) => {
    const inv = profileByUser.get(u.id) || {};
    return {
      id: u.id,
      name: u.full_name,
      organization: inv.organization,
      investorType: inv.investor_type,
      website: inv.website,
      location: inv.location,
      preferredIndustries: safeParseJson(inv.preferred_industries_json, []),
      investmentStages: safeParseJson(inv.investment_stages_json, []),
      investmentRange: inv.investment_range,
      portfolioInfo: inv.portfolio_info,
      investmentPreferences: inv.investment_preferences,
      linkedin: inv.linkedin || '',
      investmentExperience: inv.investment_experience || '',
      isVerified: Boolean(inv.is_verified),
    };
  });

  // Admin-managed published opportunities (single source of truth for ecosystem content).
  const publishedOpportunities = (
    await find('opportunities', { status: 'PUBLISHED' }, { sort: { featured: -1, updated_at: -1 } })
  ).map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));

  res.json({ grants, investors, mentors, experts, dataSources, opportunities: publishedOpportunities });
});

app.get('/api/public/opportunities', async (req, res) => {
  const { type, q, featured } = req.query;
  const filter = { status: 'PUBLISHED' };
  if (type) filter.type = String(type).toLowerCase();
  if (featured !== undefined) filter.featured = featured === 'true' || featured === '1' ? 1 : 0;
  if (q) {
    const matcher = like(String(q).trim());
    filter.$or = [
      { title: matcher }, { organization: matcher }, { description: matcher },
      { industry: matcher }, { location: matcher },
    ];
  }
  const items = (
    await find('opportunities', filter, { sort: { featured: -1, updated_at: -1 }, limit: 200 })
  ).map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));
  res.json({ items, total: items.length });
});

// Public detail view — respects the publishing workflow (PUBLISHED only).
app.get('/api/public/opportunities/:id', async (req, res) => {
  const row = await findOne('opportunities', { id: req.params.id, status: 'PUBLISHED' });
  if (!row) return res.status(404).json({ error: 'Opportunity not found.' });
  res.json({ item: { ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) } });
});

// Public, admin-managed site content (announcements, banners, FAQs, highlights).
app.get('/api/public/content', async (req, res) => {
  const { kind } = req.query;
  const filter = { status: 'PUBLISHED' };
  if (kind) filter.kind = String(kind).toLowerCase();
  const items = (
    await find('content_items', filter, { sort: { featured: -1, sort_order: 1, published_at: -1 }, limit: 100 })
  ).map((row) => ({ ...row, featured: Boolean(row.featured) }));
  res.json({ items });
});

app.get('/api/public/blog', async (_req, res) => {
  const items = (
    await find('blog_posts', { status: 'PUBLISHED' }, {
      sort: { featured: -1, published_at: -1, updated_at: -1 }, limit: 100,
    })
  ).map((row) => ({ ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) }));
  res.json({ items });
});

app.get('/api/public/blog/:slug', async (req, res) => {
  const row = await findOne('blog_posts', { slug: req.params.slug, status: 'PUBLISHED' });
  if (!row) return res.status(404).json({ error: 'Article not found.' });
  res.json({ item: { ...row, tags: safeParseJson(row.tags_json, []), featured: Boolean(row.featured) } });
});

app.post('/api/startups/:id/report', requireAuth, async (req, res) => {
  const startup = await findOne('startup_profiles', { id: req.params.id });
  if (!startup) return res.status(404).json({ error: 'Startup not found.' });
  const reason = req.body?.reason?.trim() || 'Flagged for admin verification review.';
  await updateOne('startup_profiles', { id: startup.id }, { $set: { is_reported: 1, report_reason: reason } });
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
  const doc = await findOne('uploaded_documents', { id: req.params.id, category: 'startup_logo' });
  if (!doc) return res.status(404).end();
  res.setHeader('Content-Type', doc.mime_type);
  if (doc.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  try {
    if (!(await objectExists(doc.gridfs_file_id))) return res.status(404).end();
    await sendStorageStream(res, await getObjectStream(doc.gridfs_file_id));
  } catch (err) {
    console.error('[PUBLIC_LOGO_ERROR]', { message: err?.message });
    if (!res.headersSent) res.status(404).end();
    else res.end();
  }
});

// ------------------------------------------------------------------
// FOUNDER STORIES (admin-managed reels) + PUBLIC STORY MEDIA
// ------------------------------------------------------------------

// Only these uploaded-document categories are publicly streamable. Pitch
// decks, financials and every other private category remain 404 here.
const STORY_MEDIA_CATEGORIES = new Set(['story_video', 'story_thumbnail', 'story_profile']);

function storyMediaUrl(docId) {
  return docId ? `/api/public/story-media/${docId}` : null;
}

function publicStoryRow(row) {
  return {
    id: row.id,
    founderName: row.founder_name || '',
    founderHandle: row.founder_handle || '',
    startupName: row.startup_name || '',
    title: row.title,
    description: row.description || '',
    category: row.category || '',
    tags: safeParseJson(row.tags_json, []),
    videoUrl: storyMediaUrl(row.video_doc_id),
    thumbnailUrl: storyMediaUrl(row.thumbnail_doc_id),
    profileImageUrl: storyMediaUrl(row.profile_image_doc_id),
    featured: Boolean(row.featured),
    displayOrder: row.display_order ?? 0,
    publishedAt: row.published_at || null,
    updatedAt: row.updated_at || null,
  };
}

app.get('/api/founder-stories', async (_req, res) => {
  // Only PUBLISHED stories are public. Drafts/archived never leave the server.
  const rows = await find('founder_stories', { published: 1 }, {
    sort: { featured: -1, display_order: 1, updated_at: -1 },
    limit: 50,
  });
  res.json({ items: rows.map(publicStoryRow), total: rows.length });
});

app.get('/api/public/story-media/:id', async (req, res) => {
  const doc = await findOne('uploaded_documents', { id: req.params.id });
  if (!doc || !STORY_MEDIA_CATEGORIES.has(doc.category)) {
    return res.status(404).end();
  }

  let length = Number(doc.size_bytes) || 0;
  try {
    const info = await getFileInfo(doc.gridfs_file_id);
    if (info?.length) length = info.length;
  } catch {
    // Fall back to the stored metadata size.
  }

  res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (doc.mime_type === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  }

  const rangeHeader = String(req.headers.range || '');
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (match && length > 0) {
    const start = match[1] === '' ? 0 : Math.min(Number(match[1]) || 0, length - 1);
    const requestedEnd = match[2] === '' ? length - 1 : Number(match[2]);
    const end = Math.max(start, Math.min(Number.isFinite(requestedEnd) ? requestedEnd : length - 1, length - 1));
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${length}`);
    res.setHeader('Content-Length', String(end - start + 1));
    try {
      await sendStorageStream(res, await getObjectStream(doc.gridfs_file_id, { start, end }));
    } catch (err) {
      console.error('[STORY_MEDIA_RANGE_ERROR]', { message: err?.message });
      if (!res.headersSent) res.status(502).end();
      else res.end();
    }
    return;
  }

  if (length > 0) res.setHeader('Content-Length', String(length));
  try {
    if (!(await objectExists(doc.gridfs_file_id))) return res.status(404).end();
    await sendStorageStream(res, await getObjectStream(doc.gridfs_file_id));
  } catch (err) {
    console.error('[STORY_MEDIA_ERROR]', { message: err?.message });
    if (!res.headersSent) res.status(404).end();
    else res.end();
  }
});

// ------------------------------------------------------------------
// SECURE DOCUMENT UPLOAD & RBAC DOWNLOAD
// ------------------------------------------------------------------

// Upload categories are an explicit allowlist. In particular, a user must not
// be able to self-declare an arbitrary category that grants public visibility
// (e.g. 'startup_logo') for a private file.
const ALLOWED_DOCUMENT_CATEGORIES = new Set([
  'general',
  'profile_photo',
  'startup_logo',
  'pitch_deck',
  'business_plan',
  'financials',
  'financial_doc',
  'incorporation',
  'dpiit_certificate',
  'product_doc',
  'investor_requested',
  'supporting_document',
  'offer_attachment',
  'assignment_attachment',
  'story_video',
  'story_thumbnail',
  'story_profile',
]);

/**
 * A document ID supplied by a client may only be attached to that client's
 * own records if the client already owns the document. This closes the IDOR
 * where a caller referenced another user's document to unlock private reads.
 */
async function assertDocumentOwnership(userId, docId) {
  if (!docId) return null;
  const doc = await findOne('uploaded_documents', { id: docId });
  if (!doc || doc.owner_user_id !== userId) {
    const err = new Error('Document not found or you are not its owner.');
    err.status = 400;
    err.code = 'DOCUMENT_OWNERSHIP_REQUIRED';
    throw err;
  }
  return doc;
}

app.post('/api/documents/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No valid file provided.' });
  try {
    validateStorageUpload(req.file);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  if (!hasMagicBytes(req.file.buffer, req.file.mimetype)) {
    return res.status(400).json({ error: 'File signature does not match declared MIME type.' });
  }

  const category = req.body?.category || 'general';
  if (!ALLOWED_DOCUMENT_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid document category.', code: 'INVALID_CATEGORY' });
  }
  const ownerId = req.user.id;
  const key = buildObjectKey({ ownerId, mimetype: req.file.mimetype });

  let stored;
  try {
    stored = await putObject({
      key,
      body: req.file.buffer,
      mimetype: req.file.mimetype,
      metadata: { owner_user_id: ownerId, category },
    });
  } catch (err) {
    console.error('[STORAGE_UPLOAD_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'File storage is temporarily unavailable.' });
  }

  const docId = newId('doc');
  const createdAt = now();

  try {
    await insertOne('uploaded_documents', {
      id: docId,
      owner_user_id: ownerId,
      original_name: req.file.originalname,
      gridfs_file_id: stored.fileId,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
      category,
      created_at: createdAt,
      updated_at: createdAt,
    });
  } catch (err) {
    await deleteObject(stored.fileId).catch(() => {});
    throw err;
  }

  return res.status(201).json({
    id: docId,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    category,
  });
});

app.get('/api/documents/:id', requireAuth, async (req, res) => {
  const doc = await findOne('uploaded_documents', { id: req.params.id });
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  // All admin roles are treated consistently here (same set as auth.js).
  const isAdmin = isAdminRole(req.user.role);
  const isOwner = doc.owner_user_id === req.user.id;

  // A document can be reached through an application only when the current
  // user is a party to that application AND the document was legitimately
  // attached to it. Document IDs are validated on attachment (see
  // assertDocumentOwnership), so an arbitrary ID can no longer unlock a file.
  const startupsWithDoc = await find('startup_profiles', {
    $or: [
      { pitch_deck_doc_id: doc.id },
      { financial_doc_id: doc.id },
      { dpiit_certificate_doc_id: doc.id },
    ],
  }, { projection: { id: 1 } });
  const startupIds = new Set(startupsWithDoc.map((s) => s.id));
  const appFilter = {
    status: { $ne: 'Withdrawn' },
    $and: [{
      $or: [
        { pitch_deck_doc_id: doc.id },
        { supporting_doc_id: doc.id },
        ...(startupIds.size ? [{ startup_id: { $in: [...startupIds] } }] : []),
      ],
    }],
    $or: [{ founder_user_id: req.user.id }, { investor_user_id: req.user.id }],
  };
  const hasAppAccess = Boolean(await findOne('startup_applications', appFilter));
  const hasAssignmentAccess = Boolean(await findOne('assignments', {
    $or: [{ attachment_doc_id: doc.id }, { submission_doc_id: doc.id }],
    $and: [{ $or: [{ founder_user_id: req.user.id }, { investor_user_id: req.user.id }] }],
  }));
  const hasOfferAccess = Boolean(await findOne('investment_offers', {
    attachment_doc_id: doc.id,
    $or: [{ founder_user_id: req.user.id }, { investor_user_id: req.user.id }],
  }));

  if (!isAdmin && !isOwner && !hasAppAccess && !hasAssignmentAccess && !hasOfferAccess) {
    return res.status(403).json({ error: 'You are not authorized to access this private document.' });
  }

  try {
    if (!(await objectExists(doc.gridfs_file_id))) {
      return res.status(404).json({ error: 'File missing on storage.' });
    }
  } catch (err) {
    console.error('[STORAGE_READ_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'File storage is temporarily unavailable.' });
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
  try {
    await sendStorageStream(res, await getObjectStream(doc.gridfs_file_id));
  } catch (err) {
    console.error('[STREAM_ERROR]', { message: err?.message });
    if (!res.headersSent) res.status(502).json({ error: 'Unable to serve this file.' });
    else res.end();
  }
});

/**
 * Delete a document (object-store binary + MongoDB metadata). Only the owner
 * or an admin may delete. References in other documents are cleared so no
 * dangling doc IDs remain.
 */
app.delete('/api/documents/:id', requireAuth, async (req, res) => {
  const doc = await findOne('uploaded_documents', { id: req.params.id });
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (!isAdminRole(req.user.role) && doc.owner_user_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not authorized to delete this document.' });
  }

  try {
    await deleteObject(doc.gridfs_file_id);
  } catch (err) {
    console.error('[STORAGE_DELETE_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'File storage is temporarily unavailable.' });
  }

  const referenceFields = [
    'logo_doc_id', 'pitch_deck_doc_id', 'financial_doc_id', 'dpiit_certificate_doc_id',
  ];
  for (const field of referenceFields) {
    await updateMany('startup_profiles', { [field]: doc.id }, { $set: { [field]: null } });
  }
  // Founder-story media references are cleared so public URLs never dangle.
  await updateMany('founder_stories', { video_doc_id: doc.id }, { $set: { video_doc_id: null } });
  await updateMany('founder_stories', { thumbnail_doc_id: doc.id }, { $set: { thumbnail_doc_id: null } });
  await updateMany('founder_stories', { profile_image_doc_id: doc.id }, { $set: { profile_image_doc_id: null } });
  await updateMany('uploaded_documents', { id: doc.id }, { $set: { deleted_at: now() } });
  await deleteOne('uploaded_documents', { id: doc.id });
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'DOCUMENT_DELETED',
    targetType: 'uploaded_document',
    targetId: doc.id,
    metadata: { category: doc.category },
  });
  res.json({ ok: true });
});

/** Replace a document's binary in place, keeping the same stable document ID. */
app.put('/api/documents/:id/replace', requireAuth, upload.single('file'), async (req, res) => {
  const doc = await findOne('uploaded_documents', { id: req.params.id });
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (!isAdminRole(req.user.role) && doc.owner_user_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not authorized to replace this document.' });
  }
  if (!req.file) return res.status(400).json({ error: 'No valid file provided.' });
  if (!hasMagicBytes(req.file.buffer, req.file.mimetype)) {
    return res.status(400).json({ error: 'File signature does not match declared MIME type.' });
  }

  const key = buildObjectKey({ ownerId: doc.owner_user_id, mimetype: req.file.mimetype });
  let stored;
  try {
    stored = await putObject({
      key,
      body: req.file.buffer,
      mimetype: req.file.mimetype,
      metadata: { owner_user_id: doc.owner_user_id, category: doc.category },
    });
  } catch (err) {
    console.error('[STORAGE_REPLACE_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'File storage is temporarily unavailable.' });
  }

  const previousFileId = doc.gridfs_file_id;
  let updated;
  try {
    updated = await updateOne('uploaded_documents', { id: doc.id, gridfs_file_id: previousFileId }, {
      $set: {
        original_name: req.file.originalname,
        gridfs_file_id: stored.fileId,
        mime_type: req.file.mimetype,
        size_bytes: req.file.size,
        updated_at: now(),
      },
    });
  } catch (err) {
    await deleteObject(stored.fileId).catch(() => {});
    console.error('[STORAGE_REPLACE_METADATA_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'Unable to update the document. Please try again.' });
  }
  if (updated.matchedCount !== 1) {
    await deleteObject(stored.fileId).catch(() => {});
    return res.status(409).json({ error: 'This document was changed elsewhere. Please reload and try again.' });
  }
  try {
    if (previousFileId && previousFileId !== stored.fileId) await deleteObject(previousFileId);
  } catch (err) {
    console.error('[STORAGE_CLEANUP_ERROR]', { message: err?.message });
  }
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'DOCUMENT_REPLACED',
    targetType: 'uploaded_document',
    targetId: doc.id,
    metadata: { category: doc.category },
  });
  res.json({
    id: doc.id,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    category: doc.category,
  });
});

const PROFILE_PHOTO_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

app.post('/api/profile/photo', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No valid file provided.' });
  try {
    validateStorageUpload(req.file);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  if (!PROFILE_PHOTO_MIME.has(req.file.mimetype) || !hasMagicBytes(req.file.buffer, req.file.mimetype)) {
    return res.status(400).json({ error: 'Profile photos must be a valid PNG, JPEG or WebP image.' });
  }

  const ownerId = req.user.id;
  const previous = await findOne('uploaded_documents', { owner_user_id: ownerId, category: 'profile_photo' });
  const key = buildObjectKey({ ownerId, mimetype: req.file.mimetype });
  let stored;
  try {
    stored = await putObject({
      key,
      body: req.file.buffer,
      mimetype: req.file.mimetype,
      metadata: { owner_user_id: ownerId, category: 'profile_photo' },
    });
  } catch (err) {
    console.error('[PROFILE_PHOTO_UPLOAD_ERROR]', { message: err?.message });
    return res.status(502).json({ error: 'File storage is temporarily unavailable.' });
  }

  const docId = newId('doc');
  const timestamp = now();
  try {
    await insertOne('uploaded_documents', {
      id: docId,
      owner_user_id: ownerId,
      original_name: req.file.originalname,
      gridfs_file_id: stored.fileId,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
      category: 'profile_photo',
      created_at: timestamp,
      updated_at: timestamp,
    });
  } catch (err) {
    await deleteObject(stored.fileId).catch(() => {});
    throw err;
  }

  const avatarUrl = `/api/public/avatars/${docId}`;
  await updateOne('users', { id: ownerId }, {
    $set: { avatar_url: avatarUrl, avatar_file_id: docId, updated_at: timestamp },
  });
  for (const table of ['founder_profiles', 'investor_profiles', 'mentors', 'experts']) {
    await updateMany(table, { user_id: ownerId }, { $set: { profile_image_url: avatarUrl } });
  }
  if (previous) {
    await deleteObject(previous.gridfs_file_id).catch(() => {});
    await deleteOne('uploaded_documents', { id: previous.id });
  }
  await recordAudit({
    actorUserId: ownerId,
    actorRole: req.user.role,
    action: 'PROFILE_PHOTO_UPDATED',
    targetType: 'uploaded_document',
    targetId: docId,
  });
  return res.json({
    id: docId,
    avatarUrl,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
  });
});

app.delete('/api/profile/photo', requireAuth, async (req, res) => {
  const user = await findOne('users', { id: req.user.id });
  const doc = user?.avatar_file_id
    ? await findOne('uploaded_documents', { id: user.avatar_file_id, owner_user_id: req.user.id })
    : await findOne('uploaded_documents', { owner_user_id: req.user.id, category: 'profile_photo' });
  if (!doc) return res.status(404).json({ error: 'No profile photo to remove.' });

  await deleteObject(doc.gridfs_file_id).catch(() => {});
  await deleteOne('uploaded_documents', { id: doc.id });
  await updateOne('users', { id: req.user.id }, {
    $set: { updated_at: now() },
    $unset: { avatar_url: '', avatar_file_id: '' },
  });
  for (const table of ['founder_profiles', 'investor_profiles', 'mentors', 'experts']) {
    await updateMany(table, { user_id: req.user.id }, { $unset: { profile_image_url: '' } });
  }
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROFILE_PHOTO_REMOVED',
    targetType: 'uploaded_document',
    targetId: doc.id,
  });
  return res.json({ ok: true });
});

// ------------------------------------------------------------------
// MENTOR & EXPERT REQUESTS + ROLE WORKSPACE
// ------------------------------------------------------------------
app.post('/api/network/requests', requireAuth, async (req, res) => {
  const { targetType, targetId, topic, requirements = '', preferredTime = '' } = req.body || {};
  if (!['mentor', 'expert'].includes(targetType) || !targetId || !topic?.trim()) {
    return res.status(400).json({ error: 'Target type, target ID, and topic are required.' });
  }
  const collection = targetType === 'mentor' ? 'mentors' : 'experts';
  const target = await findOne(collection, { id: targetId });
  if (!target) return res.status(404).json({ error: `${targetType} not found.` });

  const id = newId('req');
  const createdAt = now();
  await insertOne('mentorship_requests', {
    id,
    target_type: targetType,
    target_id: targetId,
    requester_user_id: req.user.id,
    topic: topic.trim(),
    requirements: requirements.trim(),
    preferred_time: preferredTime.trim(),
    status: 'Requested',
    created_at: createdAt,
    updated_at: createdAt,
  });

  const emailRes = await sendTransactionalEmail({
    userId: target.user_id || null,
    eventType: 'network_request',
    to: target.email,
    subject: `[STUDYLF] New ${targetType} session request from ${req.user.full_name}`,
    text: `Topic: ${topic.trim()}\nRequirements: ${requirements || 'N/A'}\nPreferred Time: ${preferredTime || 'Flexible'}\nRequester: ${req.user.full_name} (${req.user.email})`,
  });

  res.status(201).json({
    request: { id, targetType, targetId, topic, requirements, preferredTime, status: 'Requested', createdAt },
    emailResult: emailRes,
  });
});

app.get('/api/network/workspace', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const collection = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = await findOne(collection, { user_id: req.user.id });
  let requests = [];
  if (profile) {
    const rows = await find('mentorship_requests', {
      target_type: req.user.role,
      target_id: profile.id,
    }, { sort: { created_at: -1 } });
    const requesterIds = [...new Set(rows.map((r) => r.requester_user_id))];
    const users = requesterIds.length ? await find('users', { id: { $in: requesterIds } }) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));
    requests = rows.map((row) => {
      const u = userMap.get(row.requester_user_id) || {};
      return { ...row, requester_name: u.full_name, requester_email: u.email };
    });
  }

  res.json({ profile, requests });
});

app.put('/api/network/profile', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const collection = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const existing = await findOne(collection, { user_id: req.user.id });
  if (!existing) return res.status(404).json({ error: 'Profile record not found.' });

  const { organization, expertise, industry, experienceYears, description, availability, linkedin, category } = req.body || {};
  const fields = {
    organization: String(organization || ''),
    expertise: String(expertise || ''),
    industry: String(industry || ''),
    experience_years: String(experienceYears || ''),
    description: String(description || ''),
    availability: String(availability || ''),
    linkedin: String(linkedin || ''),
  };
  if (req.user.role === 'expert') fields.category = String(category || 'Legal');
  await updateOne(collection, { id: existing.id }, { $set: fields });
  res.json({ ok: true });
});

app.patch('/api/network/requests/:id', requireAuth, requireRole('mentor', 'expert'), async (req, res) => {
  const collection = req.user.role === 'mentor' ? 'mentors' : 'experts';
  const profile = await findOne(collection, { user_id: req.user.id });
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  const requestRow = await findOne('mentorship_requests', {
    id: req.params.id,
    target_type: req.user.role,
    target_id: profile.id,
  });
  if (!requestRow) return res.status(404).json({ error: 'Request not found.' });

  const { status, meetingLink = '', responseNote = '' } = req.body || {};
  if (!['Accepted', 'Scheduled', 'Completed', 'Declined'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  await updateOne('mentorship_requests', { id: requestRow.id }, {
    $set: { status, meeting_link: meetingLink.trim(), response_note: responseNote.trim(), updated_at: now() },
  });

  const requester = await findOne('users', { id: requestRow.requester_user_id });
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
  const userId = req.user.id;
  const startupRows = await find('startup_profiles', { owner_user_id: userId }, {
    sort: { updated_at: -1 }, limit: 1,
  });
  const startupRow = startupRows[0] || null;

  // Bulk-load related records once instead of per-row SQL joins.
  const [applicationRows, grantApplicationRows, savedGrants, savedOpportunities,
    assignmentRows, meetingRows, offerRows, documents, mentorshipRequestRows,
    notifications] = await Promise.all([
      find('startup_applications', { founder_user_id: userId }, { sort: { updated_at: -1 } }),
      find('grant_applications', { founder_user_id: userId }, { sort: { created_at: -1 } }),
      find('saved_grants', { user_id: userId }, { projection: { grant_id: 1 } }),
      find('saved_opportunities', { user_id: userId }, { projection: { opportunity_id: 1 } }),
      find('assignments', { founder_user_id: userId }, { sort: { due_date: 1 } }),
      find('meetings', { founder_user_id: userId }, { sort: { scheduled_at: 1 } }),
      find('investment_offers', { founder_user_id: userId, status: { $ne: 'Draft' } }, { sort: { updated_at: -1 } }),
      find('uploaded_documents', { owner_user_id: userId }, {
        sort: { created_at: -1 },
        projection: { id: 1, original_name: 1, mime_type: 1, size_bytes: 1, category: 1, created_at: 1 },
      }),
      find('mentorship_requests', { requester_user_id: userId }, { sort: { created_at: -1 } }),
      find('notifications', { user_id: userId }, { sort: { created_at: -1 }, limit: 30 }),
    ]);

  const ids = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))];
  const recentActivityRows = await find('activity_history', {
    $or: [
      { actor_user_id: userId },
      { entity_type: 'application', entity_id: { $in: ids(applicationRows, 'id') } },
    ],
  }, { sort: { created_at: -1 }, limit: 20 });
  const [startups, users, investorProfiles, grants, historyRows, comments, offerHistory, mentors, experts] = await Promise.all([
    find('startup_profiles', { id: { $in: ids([...applicationRows, ...assignmentRows, ...offerRows], 'startup_id') } }),
    find('users', { id: { $in: ids([...applicationRows, ...assignmentRows, ...meetingRows, ...offerRows], 'investor_user_id') } }),
    find('investor_profiles', { user_id: { $in: ids([...applicationRows, ...assignmentRows, ...meetingRows, ...offerRows], 'investor_user_id') } }),
    find('grants', { id: { $in: ids(grantApplicationRows, 'grant_id') } }),
    find('activity_history', { entity_type: 'application', entity_id: { $in: ids(applicationRows, 'id') } }, { sort: { created_at: -1 } }),
    find('assignment_comments', { assignment_id: { $in: ids(assignmentRows, 'id') } }, { sort: { created_at: 1 } }),
    find('offer_status_history', { offer_id: { $in: ids(offerRows, 'id') } }, { sort: { created_at: -1 } }),
    find('mentors'),
    find('experts'),
  ]);

  const startupMap = new Map(startups.map((s) => [s.id, s]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const profileMap = new Map(investorProfiles.map((p) => [p.user_id, p]));
  const grantMap = new Map(grants.map((g) => [g.id, g]));
  const mentorMap = new Map(mentors.map((m) => [m.id, m]));
  const expertMap = new Map(experts.map((e) => [e.id, e]));
  const group = (rows, key) => {
    const out = new Map();
    for (const row of rows) {
      if (!out.has(row[key])) out.set(row[key], []);
      out.get(row[key]).push(row);
    }
    return out;
  };
  const historyByApp = group(historyRows, 'entity_id');
  const commentsByAssignment = group(comments, 'assignment_id');
  const offerHistoryByOffer = group(offerHistory, 'offer_id');
  const investorView = (investorId) => ({
    investor_name: userMap.get(investorId)?.full_name,
    investor_org: profileMap.get(investorId)?.organization,
  });

  const applications = applicationRows.map((a) => ({
    ...a,
    startup_name: startupMap.get(a.startup_id)?.name,
    ...investorView(a.investor_user_id),
    history: historyByApp.get(a.id) || [],
  }));
  const grantApplications = grantApplicationRows.map((ga) => {
    const g = grantMap.get(ga.grant_id) || {};
    return {
      ...ga,
      grant_title: g.title,
      grant_provider: g.provider,
      grant_deadline: g.deadline,
      grant_source_url: g.source_url,
    };
  });
  const savedGrantIds = savedGrants.map((r) => r.grant_id);
  const savedOpportunityIds = savedOpportunities.map((r) => r.opportunity_id);

  const assignments = assignmentRows.map((asg) => ({
    ...asg,
    startup_name: startupMap.get(asg.startup_id)?.name,
    ...investorView(asg.investor_user_id),
    comments: commentsByAssignment.get(asg.id) || [],
  }));
  const meetings = meetingRows.map((m) => ({ ...m, ...investorView(m.investor_user_id) }));
  const offers = offerRows.map((o) => ({
    ...o,
    startup_name: startupMap.get(o.startup_id)?.name,
    ...investorView(o.investor_user_id),
    investor_email: userMap.get(o.investor_user_id)?.email,
    history: offerHistoryByOffer.get(o.id) || [],
  }));

  const mentorshipRequests = mentorshipRequestRows.map((mr) => {
    const target = mr.target_type === 'mentor' ? mentorMap.get(mr.target_id) : expertMap.get(mr.target_id);
    return {
      ...mr,
      target_name: target?.name,
      target_org: target?.organization,
    };
  });

  // Dynamic Overview KPIs computed strictly from real MongoDB records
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
    startup: await formatStartupRow(startupRow, true),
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
    recentActivity: recentActivityRows,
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

  // SECURITY: only documents already owned by this founder may be attached.
  try {
    await Promise.all([
      assertDocumentOwnership(req.user.id, logoDocId),
      assertDocumentOwnership(req.user.id, dpiitCertificateDocId),
      assertDocumentOwnership(req.user.id, pitchDeckDocId),
      assertDocumentOwnership(req.user.id, financialDocId),
    ]);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  const timestamp = now();
  const existing = await findOne('startup_profiles', { owner_user_id: req.user.id }, { sort: { updated_at: -1 } });

  const cleanWebsite = website?.trim()
    ? website.trim().startsWith('http')
      ? website.trim()
      : `https://${website.trim()}`
    : '';

  const baseFields = {
    name: name.trim(),
    logo_url: logoUrl?.trim() || '',
    short_description: (shortDescription?.trim() || description.trim()).slice(0, 220),
    description: description.trim(),
    website: cleanWebsite,
    industry: industry.trim(),
    sub_industry: subIndustry?.trim() || '',
    state_id: stateId || 'ka',
    state_name: stateName || 'Karnataka',
    headquarters: headquarters.trim(),
    founding_year: foundingYear ? Number(foundingYear) : null,
    legal_entity_type: legalEntityType?.trim() || '',
    founder_details: founderDetails?.trim() || req.user.full_name,
    team_members_json: JSON.stringify(Array.isArray(teamMembers) ? teamMembers : []),
    problem_statement: problemStatement?.trim() || '',
    solution_uvp: solutionUvp?.trim() || '',
    business_model: businessModel?.trim() || '',
    target_customers: targetCustomers?.trim() || '',
    market_info: marketInfo?.trim() || '',
    product_info: productInfo?.trim() || '',
    traction: traction?.trim() || '',
    revenue_range: revenueRange?.trim() || '',
    customer_metrics: customerMetrics?.trim() || '',
    funding_stage: fundingStage || 'Seed',
    funding_requirements: fundingRequirements?.trim() || '',
    previous_funding: previousFunding?.trim() || '',
    b2b_b2c: b2bB2c?.trim() || '',
    tech_categories_json: JSON.stringify(Array.isArray(techCategories) ? techCategories : []),
    dpiit_recognized: dpiitRecognized ? 1 : 0,
  };
  // COALESCE semantics: only overwrite a document reference when supplied.
  for (const [key, value] of Object.entries({
    logo_doc_id: logoDocId,
    dpiit_certificate_doc_id: dpiitCertificateDocId,
    pitch_deck_doc_id: pitchDeckDocId,
    financial_doc_id: financialDocId,
  })) {
    if (value) baseFields[key] = value;
  }

  if (existing) {
    await updateOne('startup_profiles', { id: existing.id, owner_user_id: req.user.id }, {
      $set: { ...baseFields, updated_at: timestamp },
    });
    await recordActivity({
      entityType: 'startup',
      entityId: existing.id,
      actorUserId: req.user.id,
      actorName: req.user.full_name,
      action: 'PROFILE_UPDATED',
      details: `Updated startup profile for ${name.trim()}`,
    });
    const updated = await findOne('startup_profiles', { id: existing.id });
    return res.json({ startup: await formatStartupRow(updated, true) });
  }

  const id = newId('stp');
  await insertOne('startup_profiles', {
    id,
    owner_user_id: req.user.id,
    ...baseFields,
    is_verified: 0,
    verification_status: 'User submitted',
    source_name: 'User submitted',
    provenance: 'Submitted directly by founder',
    popularity_score: 55,
    created_at: timestamp,
    updated_at: timestamp,
  });
  const created = await findOne('startup_profiles', { id });
  res.status(201).json({ startup: await formatStartupRow(created, true) });
});

app.post('/api/founder/applications', requireAuth, requireRole('founder'), async (req, res) => {
  const { investorUserId, pitchNote, pitchDeckDocId, supportingDocId } = req.body || {};
  const startup = await findOne('startup_profiles', { owner_user_id: req.user.id }, { sort: { updated_at: -1 } });
  if (!startup) {
    return res.status(400).json({ error: 'Please complete your startup profile before applying.' });
  }
  const investor = await findOne('users', { id: investorUserId, role: 'investor' });
  if (!investor) return res.status(404).json({ error: 'Investor not found.' });

  // SECURITY: documents attached to an application must belong to the caller.
  try {
    await Promise.all([
      assertDocumentOwnership(req.user.id, pitchDeckDocId),
      assertDocumentOwnership(req.user.id, supportingDocId),
    ]);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  // Prevent duplicate active applications to the same investor
  const duplicate = await findOne('startup_applications', {
    startup_id: startup.id,
    investor_user_id: investor.id,
    status: { $nin: ['Withdrawn', 'Rejected'] },
  });
  if (duplicate) {
    return res.status(409).json({
      error: `You already have an active application (${duplicate.status}) with this investor.`,
    });
  }

  const id = newId('app');
  const createdAt = now();
  await insertOne('startup_applications', {
    id,
    startup_id: startup.id,
    founder_user_id: req.user.id,
    investor_user_id: investor.id,
    status: 'Received',
    pitch_note: pitchNote?.trim() || '',
    pitch_deck_doc_id: pitchDeckDocId || startup.pitch_deck_doc_id || null,
    supporting_doc_id: supportingDocId || null,
    created_at: createdAt,
    updated_at: createdAt,
  });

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
  const appRow = await findOne('startup_applications', { id: req.params.id, founder_user_id: req.user.id });
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { responseMessage } = req.body || {};
  if (!responseMessage?.trim()) return res.status(400).json({ error: 'Response message required.' });

  await updateOne('startup_applications', { id: appRow.id }, {
    $set: { founder_response_message: responseMessage.trim(), updated_at: now() },
  });
  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'FOUNDER_RESPONDED',
    details: responseMessage.trim(),
  });

  const investor = await findOne('users', { id: appRow.investor_user_id });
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
  const appRow = await findOne('startup_applications', { id: req.params.id, founder_user_id: req.user.id });
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });
  if (['Accepted', 'Rejected', 'Withdrawn'].includes(appRow.status)) {
    return res.status(400).json({ error: `Cannot withdraw application in status ${appRow.status}.` });
  }

  await updateOne('startup_applications', { id: appRow.id }, {
    $set: { status: 'Withdrawn', updated_at: now() },
  });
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

// Curated opportunities are saved against the SAME table the admin portal manages.
app.get('/api/founder/opportunities/saved', requireAuth, requireRole('founder'), async (req, res) => {
  const rows = await find('saved_opportunities', { user_id: req.user.id }, { sort: { saved_at: -1 } });
  res.json({ ids: rows.map((r) => r.opportunity_id) });
});

app.post('/api/founder/opportunities/:id/save', requireAuth, requireRole('founder'), async (req, res) => {
  const opportunity = await findOne('opportunities', { id: req.params.id, status: 'PUBLISHED' });
  if (!opportunity) return res.status(404).json({ error: 'Published opportunity not found.' });
  await updateOne('saved_opportunities', { user_id: req.user.id, opportunity_id: opportunity.id }, {
    $set: { user_id: req.user.id, opportunity_id: opportunity.id, saved_at: now() },
  }, { upsert: true });
  res.json({ ok: true });
});

app.delete('/api/founder/opportunities/:id/save', requireAuth, requireRole('founder'), async (req, res) => {
  await deleteOne('saved_opportunities', { user_id: req.user.id, opportunity_id: req.params.id });
  res.json({ ok: true });
});

app.post('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), async (req, res) => {
  const grant = await findOne('grants', { id: req.params.grantId });
  if (!grant) return res.status(404).json({ error: 'Grant not found.' });
  await updateOne('saved_grants', { user_id: req.user.id, grant_id: grant.id }, {
    $set: { user_id: req.user.id, grant_id: grant.id, saved_at: now() },
  }, { upsert: true });
  res.json({ ok: true });
});

app.delete('/api/founder/grants/:grantId/save', requireAuth, requireRole('founder'), async (req, res) => {
  await deleteOne('saved_grants', { user_id: req.user.id, grant_id: req.params.grantId });
  res.json({ ok: true });
});

app.post('/api/founder/grants/:grantId/apply', requireAuth, requireRole('founder'), async (req, res) => {
  const { statement, documentId } = req.body || {};
  const grant = await findOne('grants', { id: req.params.grantId });
  if (!grant) return res.status(404).json({ error: 'Grant not found' });
  if (!statement?.trim()) return res.status(400).json({ error: 'Application statement is required.' });

  try {
    await assertDocumentOwnership(req.user.id, documentId);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  const startup = await findOne('startup_profiles', { owner_user_id: req.user.id }, { sort: { updated_at: -1 } });
  const id = newId('ga');
  await insertOne('grant_applications', {
    id,
    grant_id: grant.id,
    founder_user_id: req.user.id,
    startup_id: startup?.id || null,
    statement: statement.trim(),
    document_id: documentId || null,
    status: 'Submitted',
    created_at: now(),
  });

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
  const asg = await findOne('assignments', { id: req.params.id, founder_user_id: req.user.id });
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { submissionNotes, submissionDocId } = req.body || {};
  if (!submissionNotes?.trim() && !submissionDocId) {
    return res.status(400).json({ error: 'Provide submission notes or attach a document.' });
  }

  try {
    await assertDocumentOwnership(req.user.id, submissionDocId);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  const updateFields = {
    submission_notes: submissionNotes?.trim() || '',
    status: 'Submitted',
    updated_at: now(),
  };
  if (submissionDocId) updateFields.submission_doc_id = submissionDocId;
  await updateOne('assignments', { id: asg.id, founder_user_id: req.user.id }, { $set: updateFields });

  const investor = await findOne('users', { id: asg.investor_user_id });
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
  const asg = await findOne('assignments', { id: req.params.id });
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });
  if (asg.founder_user_id !== req.user.id && asg.investor_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  const { comment } = req.body || {};
  if (!comment?.trim()) return res.status(400).json({ error: 'Comment text required.' });

  const id = newId('asc');
  const createdAt = now();
  await insertOne('assignment_comments', {
    id,
    assignment_id: asg.id,
    author_user_id: req.user.id,
    author_name: req.user.full_name,
    author_role: req.user.role,
    comment: comment.trim(),
    created_at: createdAt,
  });
  res.status(201).json({ id, comment: comment.trim(), created_at: createdAt });
});

app.patch('/api/founder/meetings/:id', requireAuth, requireRole('founder'), async (req, res) => {
  const mtg = await findOne('meetings', { id: req.params.id, founder_user_id: req.user.id });
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, rescheduleNote, notes } = req.body || {};
  if (status && !['Accepted', 'Declined', 'Reschedule Requested'].includes(status)) {
    return res.status(400).json({ error: 'Invalid founder meeting response.' });
  }

  const meetingUpdates = {};
  if (status) {
    meetingUpdates.status = status;
    meetingUpdates.attendance_status = status === 'Accepted' ? 'Confirmed' : status === 'Declined' ? 'Declined' : mtg.attendance_status;
  }
  if (rescheduleNote?.trim()) meetingUpdates.reschedule_note = rescheduleNote.trim();
  if (notes?.trim()) meetingUpdates.notes = notes.trim();
  if (Object.keys(meetingUpdates).length) {
    await updateOne('meetings', { id: mtg.id }, { $set: meetingUpdates });
  }

  if (status) {
    const investor = await findOne('users', { id: mtg.investor_user_id });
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
  const offer = await findOne('investment_offers', {
    id: req.params.id, founder_user_id: req.user.id, status: { $ne: 'Draft' },
  });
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
  const timestamp = now();
  const offerUpdates = {
    status: nextStatus,
    founder_response_note: responseNote?.trim() || offer.founder_response_note || null,
    updated_at: timestamp,
  };
  if (founderSignatureName?.trim()) offerUpdates.founder_signature_name = founderSignatureName.trim();
  await updateOne('investment_offers', { id: offer.id }, { $set: offerUpdates });

  await insertOne('offer_status_history', {
    id: newId('osh'),
    offer_id: offer.id,
    status: action === 'clarify' ? 'Clarification Requested' : nextStatus,
    actor_user_id: req.user.id,
    note: responseNote?.trim() || '',
    created_at: timestamp,
  });

  if (offer.application_id && (action === 'accept' || action === 'decline')) {
    await updateOne('startup_applications', { id: offer.application_id }, {
      $set: { status: action === 'accept' ? 'Accepted' : 'Rejected', updated_at: timestamp },
    });
  }

  const investor = await findOne('users', { id: offer.investor_user_id });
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
  const userId = req.user.id;
  const profile = await findOne('investor_profiles', { user_id: userId });

  const [applicationRows, shortlistRows, offerRows, assignmentRows, meetingRows,
    aiConversationRows, notificationRows] = await Promise.all([
    find('startup_applications', { investor_user_id: userId }, { sort: { updated_at: -1 } }),
    find('shortlists', { investor_user_id: userId }, { sort: { created_at: -1 } }),
    find('investment_offers', { investor_user_id: userId }, { sort: { updated_at: -1 } }),
    find('assignments', { investor_user_id: userId }, { sort: { due_date: 1 } }),
    find('meetings', { investor_user_id: userId }, { sort: { scheduled_at: 1 } }),
    find('ai_conversations', { user_id: userId }, { sort: { created_at: -1 }, limit: 20 }),
    find('notifications', { user_id: userId }, { sort: { created_at: -1 }, limit: 30 }),
  ]);

  const ids = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))];
  const [startups, founders, tags, appHistory, shortlistItems, offerHistory, assignmentComments, recentActivityRows] = await Promise.all([
    find('startup_profiles', {
      id: { $in: ids([...applicationRows, ...offerRows, ...assignmentRows, ...meetingRows], 'startup_id') },
    }),
    find('users', { id: { $in: ids([...applicationRows, ...offerRows, ...assignmentRows, ...meetingRows], 'founder_user_id') } }),
    find('tags', { $or: [
      { application_id: { $in: ids(applicationRows, 'id') } },
      { startup_id: { $in: ids(applicationRows, 'startup_id') } },
    ] }),
    find('activity_history', { entity_type: 'application', entity_id: { $in: ids(applicationRows, 'id') } }, { sort: { created_at: -1 } }),
    find('shortlist_items', { shortlist_id: { $in: ids(shortlistRows, 'id') } }, { sort: { added_at: -1 } }),
    find('offer_status_history', { offer_id: { $in: ids(offerRows, 'id') } }, { sort: { created_at: -1 } }),
    find('assignment_comments', { assignment_id: { $in: ids(assignmentRows, 'id') } }, { sort: { created_at: 1 } }),
    find('activity_history', {
      $or: [
        { actor_user_id: userId },
        { entity_type: 'application', entity_id: { $in: ids(applicationRows, 'id') } },
      ],
    }, { sort: { created_at: -1 }, limit: 20 }),
  ]);

  const startupMap = new Map(startups.map((s) => [s.id, s]));
  const founderMap = new Map(founders.map((u) => [u.id, u]));
  const group = (rows, key) => {
    const out = new Map();
    for (const row of rows) {
      if (!out.has(row[key])) out.set(row[key], []);
      out.get(row[key]).push(row);
    }
    return out;
  };
  const tagsByApp = group(tags, 'application_id');
  const historyByApp = group(appHistory, 'entity_id');
  const itemsByShortlist = group(shortlistItems, 'shortlist_id');
  const offerHistoryByOffer = group(offerHistory, 'offer_id');
  const commentsByAssignment = group(assignmentComments, 'assignment_id');

  const applications = applicationRows.map((a) => {
    const sp = startupMap.get(a.startup_id) || {};
    const founder = founderMap.get(a.founder_user_id) || {};
    return {
      ...a,
      startup_name: sp.name,
      startup_industry: sp.industry,
      startup_sub_industry: sp.sub_industry,
      startup_hq: sp.headquarters,
      startup_state: sp.state_name,
      startup_stage: sp.funding_stage,
      startup_description: sp.description,
      startup_website: sp.website,
      startup_funding_req: sp.funding_requirements,
      startup_business_model: sp.business_model,
      startup_traction: sp.traction,
      startup_revenue_range: sp.revenue_range,
      startup_team_json: sp.team_members_json,
      startup_dpiit: sp.dpiit_recognized,
      startup_pitch_deck_id: sp.pitch_deck_doc_id,
      startup_financial_doc_id: sp.financial_doc_id,
      founder_name: founder.full_name,
      founder_email: founder.email,
      founder_phone: founder.phone,
      teamMembers: safeParseJson(sp.team_members_json, []),
      tags: tagsByApp.get(a.id) || [],
      history: historyByApp.get(a.id) || [],
    };
  });

  const shortlists = [];
  for (const sl of shortlistRows) {
    const items = [];
    for (const si of itemsByShortlist.get(sl.id) || []) {
      const startup = startupMap.get(si.startup_id);
      if (!startup) continue;
      items.push({
        ...(await formatStartupRow(startup, false)),
        privateNotes: si.private_notes,
        addedAt: si.added_at,
      });
    }
    shortlists.push({ ...sl, items });
  }

  const offers = offerRows.map((o) => ({
    ...o,
    startup_name: startupMap.get(o.startup_id)?.name,
    founder_name: founderMap.get(o.founder_user_id)?.full_name,
    founder_email: founderMap.get(o.founder_user_id)?.email,
    history: offerHistoryByOffer.get(o.id) || [],
  }));
  const assignments = assignmentRows.map((asg) => ({
    ...asg,
    startup_name: startupMap.get(asg.startup_id)?.name,
    founder_name: founderMap.get(asg.founder_user_id)?.full_name,
    comments: commentsByAssignment.get(asg.id) || [],
  }));
  const meetings = meetingRows.map((m) => ({
    ...m,
    startup_name: startupMap.get(m.startup_id)?.name,
    founder_name: founderMap.get(m.founder_user_id)?.full_name,
    founder_email: founderMap.get(m.founder_user_id)?.email,
  }));
  const aiConversations = aiConversationRows.map((r) => ({ ...r, response: safeParseJson(r.response_json, {}) }));
  const notifications = notificationRows;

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
    recentActivity: recentActivityRows,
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

  const updates = {};
  const setIfProvided = (key, value) => {
    if (value !== undefined && value !== null) updates[key] = String(value).trim();
  };
  setIfProvided('organization', organization);
  setIfProvided('investor_type', investorType);
  setIfProvided('website', website);
  setIfProvided('location', location);
  setIfProvided('investment_range', investmentRange);
  setIfProvided('portfolio_info', portfolioInfo);
  setIfProvided('investment_preferences', investmentPreferences);
  setIfProvided('linkedin', linkedin);
  setIfProvided('investment_experience', investmentExperience);
  if (Array.isArray(preferredIndustries)) updates.preferred_industries_json = JSON.stringify(preferredIndustries);
  if (Array.isArray(investmentStages)) updates.investment_stages_json = JSON.stringify(investmentStages);
  if (Object.keys(updates).length) {
    await updateOne('investor_profiles', { user_id: req.user.id }, { $set: updates });
  }

  const updated = await findOne('investor_profiles', { user_id: req.user.id });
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
  const appRow = await findOne('startup_applications', { id: req.params.id, investor_user_id: req.user.id });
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
  const appUpdates = { status: nextStatus, updated_at: now() };
  if (decisionReason !== undefined) appUpdates.decision_reason = decisionReason.trim();
  if (internalNotes !== undefined) appUpdates.internal_notes = internalNotes.trim();
  await updateOne('startup_applications', { id: appRow.id, investor_user_id: req.user.id }, { $set: appUpdates });

  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: status && status !== appRow.status ? `STATUS_${nextStatus.toUpperCase().replace(/\s+/g, '_')}` : 'NOTES_UPDATED',
    details: decisionReason?.trim() || internalNotes?.trim() || `Status: ${nextStatus}`,
  });

  if (status && status !== appRow.status) {
    const founder = await findOne('users', { id: appRow.founder_user_id });
    const startup = await findOne('startup_profiles', { id: appRow.startup_id });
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
  const appRow = await findOne('startup_applications', { id: req.params.id, investor_user_id: req.user.id });
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const { message } = req.body || {};
  if (!message?.trim()) return res.status(400).json({ error: 'Information request message required.' });

  await updateOne('startup_applications', { id: appRow.id }, {
    $set: { info_request_message: message.trim(), updated_at: now() },
  });
  await recordActivity({
    entityType: 'application',
    entityId: appRow.id,
    actorUserId: req.user.id,
    actorName: req.user.full_name,
    action: 'INFO_REQUESTED',
    details: message.trim(),
  });

  const founder = await findOne('users', { id: appRow.founder_user_id });
  const startup = await findOne('startup_profiles', { id: appRow.startup_id });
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
  const id = newId('sl');
  await insertOne('shortlists', { id, investor_user_id: req.user.id, name: name.trim(), created_at: now() });
  res.status(201).json({ id, name: name.trim(), items: [] });
});

app.post('/api/investor/shortlists/:id/items', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await findOne('shortlists', { id: req.params.id, investor_user_id: req.user.id });
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  const { startupId, startupIds, privateNotes = '' } = req.body || {};
  const idsToAdd = Array.isArray(startupIds) ? startupIds : startupId ? [startupId] : [];
  if (idsToAdd.length === 0) return res.status(400).json({ error: 'No startupId provided.' });

  const addedAt = now();
  for (const sid of idsToAdd) {
    await updateOne('shortlist_items', { shortlist_id: sl.id, startup_id: sid }, {
      $set: { shortlist_id: sl.id, startup_id: sid, private_notes: String(privateNotes), added_at: addedAt },
    }, { upsert: true });
  }
  res.status(201).json({ ok: true });
});

app.patch('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await findOne('shortlists', { id: req.params.id, investor_user_id: req.user.id });
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  await updateMany('shortlist_items', { shortlist_id: sl.id, startup_id: req.params.startupId }, {
    $set: { private_notes: String(req.body?.privateNotes || '') },
  });
  res.json({ ok: true });
});

app.delete('/api/investor/shortlists/:id/items/:startupId', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await findOne('shortlists', { id: req.params.id, investor_user_id: req.user.id });
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  await deleteMany('shortlist_items', { shortlist_id: sl.id, startup_id: req.params.startupId });
  res.json({ ok: true });
});

app.get('/api/investor/shortlists/:id/export', requireAuth, requireRole('investor'), async (req, res) => {
  const sl = await findOne('shortlists', { id: req.params.id, investor_user_id: req.user.id });
  if (!sl) return res.status(404).json({ error: 'Shortlist not found.' });

  const shortlistItems = await find('shortlist_items', { shortlist_id: sl.id });
  const startups = await find('startup_profiles', { id: { $in: shortlistItems.map((i) => i.startup_id) } });
  const startupMap = new Map(startups.map((s) => [s.id, s]));
  const items = shortlistItems.map((si) => {
    const sp = startupMap.get(si.startup_id) || {};
    return {
      name: sp.name,
      industry: sp.industry,
      headquarters: sp.headquarters,
      state_name: sp.state_name,
      funding_stage: sp.funding_stage,
      website: sp.website,
      verification_status: sp.verification_status,
      private_notes: si.private_notes,
      added_at: si.added_at,
    };
  });

  const csvRows = [
    ['Startup', 'Industry', 'City', 'State', 'Stage', 'Website', 'Verification', 'Private Notes', 'Added At'].join(','),
    ...items.map((r) =>
      [r.name, r.industry, r.headquarters, r.state_name, r.funding_stage, r.website, r.verification_status, r.private_notes, r.added_at]
        .map((v) => {
          let safe = String(v ?? '');
          // Prevent CSV formula injection when opened in a spreadsheet.
          if (/^[=+\-@\t\r]/.test(safe)) safe = `'${safe}`;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv');
  const safeFilename = sl.name.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80);
  res.setHeader('Content-Disposition', `attachment; filename="STUDYLF-${safeFilename}.csv"`);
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

  const application = await findOne('startup_applications', { id: applicationId, investor_user_id: req.user.id });
  if (!application) return res.status(404).json({ error: 'Application not found in your workspace.' });
  const [startup, founder] = await Promise.all([
    findOne('startup_profiles', { id: application.startup_id }),
    findOne('users', { id: application.founder_user_id }),
  ]);
  const appRow = {
    ...application,
    startup_name: startup?.name,
    startup_industry: startup?.industry,
    startup_hq: startup?.headquarters,
    founder_name: founder?.full_name,
    founder_email: founder?.email,
  };

  try {
    await assertDocumentOwnership(req.user.id, attachmentDocId);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  const investorProfile = await findOne('investor_profiles', { user_id: req.user.id });
  const id = newId('off');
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
    await updateOne('startup_applications', { id: appRow.id }, {
      $set: { status: 'Offer Sent', updated_at: now },
    });
    await insertOne('notifications', {
      id: newId('ntf'),
      user_id: appRow.founder_user_id,
      type: 'offer_sent',
      title: `Investment Offer Proposal: ${offerRecord.currency} ${offerRecord.proposed_amount}`,
      body: `${req.user.full_name} issued a proposed investment offer for ${appRow.startup_name} in your STUDYLF Offer Letters vault.`,
      email_status: emailResult.sent ? 'sent' : emailResult.status,
      email_detail: emailResult.sent ? emailResult.messageId || null : emailResult.error || null,
      is_read: 0,
      created_at: now,
    });
  }

  await insertOne('investment_offers', {
    ...offerRecord,
    email_provider_message_id: emailResult?.messageId || null,
    email_error: emailResult?.sent ? null : emailResult?.error || null,
    created_at: now,
    updated_at: now,
  });

  await insertOne('offer_status_history', {
    id: newId('osh'),
    offer_id: id,
    status: offerRecord.status,
    actor_user_id: req.user.id,
    note: confirmSend
      ? emailResult?.sent
        ? 'Offer sent in-app and via email'
        : `Offer delivered in-app; external email ${emailResult?.status || 'not_configured'}: ${emailResult?.error || ''}`
      : 'Offer draft created',
    created_at: now,
  });

  res.status(201).json({
    offer: { ...offerRecord, email_error: emailResult?.error || null },
    emailResult,
  });
});

app.patch('/api/investor/offers/:id/withdraw', requireAuth, requireRole('investor'), async (req, res) => {
  const offer = await findOne('investment_offers', { id: req.params.id, investor_user_id: req.user.id });
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  const timestamp = now();
  await updateOne('investment_offers', { id: offer.id }, { $set: { status: 'Withdrawn', updated_at: timestamp } });
  await insertOne('offer_status_history', {
    id: newId('osh'),
    offer_id: offer.id,
    status: 'Withdrawn',
    actor_user_id: req.user.id,
    note: req.body?.note || 'Withdrawn by investor',
    created_at: timestamp,
  });
  res.json({ ok: true, status: 'Withdrawn' });
});

app.get('/api/offers/:id/pdf', requireAuth, async (req, res) => {
  const offerRow = await findOne('investment_offers', { id: req.params.id });
  if (!offerRow) return res.status(404).json({ error: 'Offer not found.' });
  const [startup, investor, investorProfile, founder] = await Promise.all([
    findOne('startup_profiles', { id: offerRow.startup_id }),
    findOne('users', { id: offerRow.investor_user_id }),
    findOne('investor_profiles', { user_id: offerRow.investor_user_id }),
    findOne('users', { id: offerRow.founder_user_id }),
  ]);
  const offer = {
    ...offerRow,
    startup_name: startup?.name,
    startup_industry: startup?.industry,
    startup_hq: startup?.headquarters,
    investor_name: investor?.full_name,
    investor_email: investor?.email,
    investor_org: investorProfile?.organization,
    founder_name: founder?.full_name,
    founder_email: founder?.email,
  };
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
  const appRow = await findOne('startup_applications', { id: applicationId, investor_user_id: req.user.id });
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  try {
    await assertDocumentOwnership(req.user.id, attachmentDocId);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message, code: err.code });
  }

  const id = newId('asg');
  const createdAt = now();
  await insertOne('assignments', {
    id,
    application_id: appRow.id,
    startup_id: appRow.startup_id,
    investor_user_id: req.user.id,
    founder_user_id: appRow.founder_user_id,
    title: title.trim(),
    description: description.trim(),
    instructions: instructions.trim(),
    submission_requirements: submissionRequirements.trim(),
    priority: ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
    due_date: dueDate,
    attachment_doc_id: attachmentDocId || null,
    status: 'Assigned',
    created_at: createdAt,
    updated_at: createdAt,
  });

  const founder = await findOne('users', { id: appRow.founder_user_id });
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
  const asg = await findOne('assignments', { id: req.params.id, investor_user_id: req.user.id });
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { status, reviewComments } = req.body || {};
  if (status && !['Assigned', 'In Progress', 'Submitted', 'Revision Requested', 'Reviewed', 'Completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid assignment status.' });
  }

  const updates = { updated_at: now() };
  if (status) updates.status = status;
  if (reviewComments?.trim()) updates.review_comments = reviewComments.trim();
  await updateOne('assignments', { id: asg.id }, { $set: updates });

  if (status === 'Revision Requested' || status === 'Completed') {
    const founder = await findOne('users', { id: asg.founder_user_id });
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
  const appRow = await findOne('startup_applications', { id: applicationId, investor_user_id: req.user.id });
  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  const founder = await findOne('users', { id: appRow.founder_user_id });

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

  const id = newId('mtg');
  const createdAt = now();
  await insertOne('meetings', {
    id,
    application_id: appRow.id,
    startup_id: appRow.startup_id,
    investor_user_id: req.user.id,
    founder_user_id: appRow.founder_user_id,
    title: title.trim(),
    agenda: agenda.trim(),
    description: description.trim(),
    scheduled_at: scheduledAt,
    timezone,
    duration_minutes: Number(durationMinutes) || 30,
    participants_json: JSON.stringify(Array.isArray(participants) ? participants : [req.user.email, founder?.email].filter(Boolean)),
    meeting_link: effectiveLink,
    calendar_provider: calendarResult?.calendarProvider || '',
    calendar_event_id: calendarResult?.calendarEventId || '',
    status: 'Scheduled',
    created_at: createdAt,
  });

  if (['Received', 'Under Review', 'Shortlisted'].includes(appRow.status)) {
    await updateOne('startup_applications', { id: appRow.id }, {
      $set: { status: 'Meeting Scheduled', updated_at: createdAt },
    });
  }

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
  const mtg = await findOne('meetings', { id: req.params.id, investor_user_id: req.user.id });
  if (!mtg) return res.status(404).json({ error: 'Meeting not found.' });

  const { status, scheduledAt, notes, attendanceStatus, meetingLink } = req.body || {};
  const meetingUpdates = {};
  if (status) meetingUpdates.status = status;
  if (scheduledAt) meetingUpdates.scheduled_at = scheduledAt;
  if (notes?.trim()) meetingUpdates.notes = notes.trim();
  if (attendanceStatus) meetingUpdates.attendance_status = attendanceStatus;
  if (meetingLink?.trim()) meetingUpdates.meeting_link = meetingLink.trim();
  if (Object.keys(meetingUpdates).length) {
    await updateOne('meetings', { id: mtg.id }, { $set: meetingUpdates });
  }

  if (status || scheduledAt) {
    const founder = await findOne('users', { id: mtg.founder_user_id });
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
async function isPrivilegedTagManager(user) {
  if (!user || !isAdminRole(user.role)) return false;
  const perms = await permissionsForUser(user);
  return perms.has('tags.manage');
}

async function ownsStartup(user, startupId) {
  if (!startupId) return false;
  const row = await findOne('startup_profiles', { id: startupId }, { projection: { owner_user_id: 1 } });
  return Boolean(row && row.owner_user_id === user.id);
}

async function isApplicationParty(user, applicationId) {
  if (!applicationId) return false;
  const row = await findOne('startup_applications', { id: applicationId }, {
    projection: { founder_user_id: 1, investor_user_id: 1 },
  });
  return Boolean(row && (row.founder_user_id === user.id || row.investor_user_id === user.id));
}

async function canManageTag(user, tagRow) {
  if (await isPrivilegedTagManager(user)) return true;
  if (await ownsStartup(user, tagRow.startup_id)) return true;
  if (await isApplicationParty(user, tagRow.application_id)) return true;
  return false;
}

app.post('/api/tags', requireAuth, async (req, res) => {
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
  if (!(await isPrivilegedTagManager(req.user))) {
    const allowed = (startupId && await ownsStartup(req.user, startupId)) ||
      (applicationId && await isApplicationParty(req.user, applicationId));
    if (!allowed) {
      return res.status(403).json({ error: 'You are not authorized to tag this resource.' });
    }
  }

  const id = newId('tag');
  await insertOne('tags', {
    id,
    startup_id: startupId,
    application_id: applicationId,
    tag: tagValue,
    source,
    approved: body.approved === false || body.approved === 0 ? 0 : 1,
    created_at: now(),
  });

  res.status(201).json({ id, tag: tagValue, source, approved: body.approved !== false && body.approved !== 0 });
});

app.patch('/api/tags/:id', requireAuth, async (req, res) => {
  const existing = await findOne('tags', { id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Tag not found.' });
  if (!(await canManageTag(req.user, existing))) {
    return res.status(403).json({ error: 'You are not authorized to modify this tag.' });
  }
  const body = requireBody(req.body);
  const tagValue = body.tag === undefined ? null : text(body.tag, 'tag', { required: true, max: 100 });
  const approved = body.approved === undefined
    ? null
    : body.approved === true || body.approved === 1 ? 1 : 0;
  const updates = {};
  if (tagValue !== null) updates.tag = tagValue;
  if (approved !== null) updates.approved = approved;
  if (Object.keys(updates).length) await updateOne('tags', { id: existing.id }, { $set: updates });
  res.json({ ok: true });
});

app.delete('/api/tags/:id', requireAuth, async (req, res) => {
  const existing = await findOne('tags', { id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Tag not found.' });
  if (!(await canManageTag(req.user, existing))) {
    return res.status(403).json({ error: 'You are not authorized to delete this tag.' });
  }
  await deleteOne('tags', { id: existing.id });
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

    const reportId = newId('air');
    await insertOne('ai_analysis_reports', {
      id: reportId,
      user_id: req.user.id,
      startup_id: startupId,
      application_id: applicationId,
      report_type: taskType,
      ai_mode: result.aiMode,
      summary: result.summary || '',
      structured_json: JSON.stringify(result),
      created_at: now(),
    });

    res.json({ reportId, ...result });
  } catch (err) {
    if (err instanceof AiConfigurationError || err?.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({
        error: err.message,
        code: 'AI_NOT_CONFIGURED',
        configured: false,
        requiredEnv: ['GEMINI_API_KEY'],
      });
    }
    console.error('[AI_ASSIST_ERROR]', { message: err?.message });
    res.status(500).json({ error: 'AI request failed. Please try again.', code: 'AI_PROVIDER_ERROR' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  await updateOne('notifications', { id: req.params.id, user_id: req.user.id }, { $set: { is_read: 1 } });
  res.json({ ok: true });
});

// ------------------------------------------------------------------
// ADMIN WORKSPACE & MODERATION (server-side RBAC; deny by default)
// ------------------------------------------------------------------
registerAdminRoutes(app);

// ------------------------------------------------------------------
// FIELD PROVENANCE (PROOF LADDER) & DPDPA PRIVACY CONTROLS
// ------------------------------------------------------------------
app.get('/api/provenance/:entityType/:entityId', optionalAuth, async (req, res) => {
  const { entityType, entityId } = req.params;
  let isAdminOrOwner = false;
  if (req.user && isAdminRole(req.user.role)) {
    isAdminOrOwner = true;
  } else if (req.user && entityType === 'Startup') {
    const owned = await findOne('startup_profiles', { id: entityId, owner_user_id: req.user.id }, { projection: { id: 1 } });
    if (owned) isAdminOrOwner = true;
  }

  const filter = { entity_type: entityType, entity_id: entityId };
  if (!isAdminOrOwner) filter.visibility_scope = 'PUBLIC';
  const rows = await find('field_provenance', filter);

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
      const owned = await findOne('startup_profiles', { id: entityId, owner_user_id: req.user.id }, { projection: { id: 1 } });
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
    !(isAdminRole(req.user.role) && (await permissionsForUser(req.user)).has('settings.update'))
  ) {
    return res.status(403).json({ error: 'Only platform admins can assign verified provenance tiers.' });
  }

  const timestamp = now();
  const cleanEntityId = text(entityId, 'entityId', { required: true, max: 200 });
  const safeSourceUrl = sourceUrl ? validateUrl(sourceUrl, 'sourceUrl') : '';

  await updateOne('field_provenance', {
    entity_type: entityType, entity_id: cleanEntityId, field_name: safeFieldName,
  }, {
    $set: {
      proof_tier: proofTier,
      verification_status: safeVerificationStatus,
      source_name: safeSourceName,
      source_url: safeSourceUrl,
      reporting_period: safeReportingPeriod,
      last_checked_at: timestamp,
      visibility_scope: visibilityScope,
    },
    $setOnInsert: {
      id: newId('prov'),
      entity_type: entityType,
      entity_id: cleanEntityId,
      field_name: safeFieldName,
      founder_authorized: 1,
      collected_at: timestamp,
    },
  }, { upsert: true });

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: 'PROVENANCE_UPSERTED',
    targetType: entityType,
    targetId: entityId,
    metadata: { fieldName: safeFieldName, proofTier, verificationStatus: safeVerificationStatus },
  });

  res.status(201).json({ ok: true, entityType, entityId, fieldName: safeFieldName, proofTier });
});

app.get('/api/privacy/consents', requireAuth, async (req, res) => {
  const consents = await find('consent_records', { user_id: req.user.id }, { sort: { granted_at: -1 } });
  res.json({ consents });
});

app.post('/api/privacy/consents', requireAuth, async (req, res) => {
  const { purpose, granted = true } = req.body || {};
  if (!purpose) return res.status(400).json({ error: 'Consent purpose is required.' });
  const timestamp = now();
  const id = newId('cons');
  await insertOne('consent_records', {
    id,
    user_id: req.user.id,
    purpose,
    granted: granted ? 1 : 0,
    policy_version: '2026.1',
    granted_at: timestamp,
    withdrawn_at: granted ? null : timestamp,
  });

  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action: granted ? 'CONSENT_GRANTED' : 'CONSENT_WITHDRAWN',
    targetType: 'consent_record',
    targetId: id,
    metadata: { purpose },
  });

  res.status(201).json({ id, purpose, granted: Boolean(granted), timestamp });
});

app.get('/api/privacy/export', requireAuth, async (req, res) => {
  const [user, consents, startups] = await Promise.all([
    findOne('users', { id: req.user.id }, { projection: { id: 1, full_name: 1, email: 1, phone: 1, role: 1, created_at: 1 } }),
    find('consent_records', { user_id: req.user.id }),
    find('startup_profiles', { owner_user_id: req.user.id }),
  ]);
  res.json({ exportedAt: now(), user, consents, startups });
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

async function bootstrap() {
  try {
    if (process.env.MONGODB_TEST_MODE === '1' || !isTest) {
      // Production fails clearly if MongoDB is not configured. No SQLite fallback.
      await connectMongo();
      await pruneOtpRecords();
      if (process.env.NODE_ENV === 'production') requireMongoConfig();
    }
    initStorage();
    if (!isTest) {

      // Railway/container hosting routes traffic to 0.0.0.0 on the injected PORT.
      httpServer = app.listen(PORT, '0.0.0.0', () => {
        console.log(
          JSON.stringify({
            event: 'server_started',
            port: PORT,
            environment: process.env.NODE_ENV || 'development',
            database: 'mongodb',
            storage: getStorageProvider(),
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
  } catch (err) {
    console.error(JSON.stringify({ event: 'startup_failed', message: err?.message }));
    process.exit(1);
  }
}

await bootstrap();

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ event: 'shutdown_started', signal }));

  const finish = async (code) => {
    try {
      await closeMongo();
      await closeStorage();
    } catch (err) {
      console.error(JSON.stringify({ event: 'resource_close_error', message: err?.message }));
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
