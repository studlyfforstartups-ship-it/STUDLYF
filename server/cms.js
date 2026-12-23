import crypto from 'node:crypto';
import { db } from './db.js';

/**
 * STUDLYF Admin CMS
 * -----------------
 * Admin-created published content is the public source of truth for ecosystem
 * listings. Every route registered here is mounted behind requireAuth +
 * requireRole('admin') in server/index.js.
 */

export const CMS_TYPES = new Set([
  'opportunity',
  'accelerator',
  'investor',
  'mentor',
  'announcement',
]);

const OPPORTUNITY_STATUSES = new Set(['Open', 'Rolling', 'Cohort-based', 'Closed', 'Upcoming']);

export function validateWebUrl(value, { allowEmpty = true, requireHttps = false } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) {
    return allowEmpty ? { ok: true, value: '' } : { ok: false, error: 'A URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: 'Enter a valid URL starting with https://' };
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return { ok: false, error: 'Only http:// or https:// URLs are allowed.' };
  }
  if (requireHttps && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Use an https:// URL.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs containing credentials are not allowed.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '::1' ||
    host.endsWith('.local') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return { ok: false, error: 'Local or private network URLs are not allowed.' };
  }
  return { ok: true, value: parsed.toString(), host };
}

/**
 * Validates an Instagram Reel/post URL without scraping or bypassing Instagram.
 * Only official instagram.com embed URLs are generated.
 */
export function parseInstagramUrl(value) {
  const checked = validateWebUrl(value, { allowEmpty: false, requireHttps: true });
  if (!checked.ok) return checked;
  const parsed = new URL(checked.value);
  const host = parsed.hostname.toLowerCase();
  if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(host)) {
    return { ok: false, error: 'Enter a valid Instagram URL (https://www.instagram.com/reel/...).' };
  }
  const match = /^\/(reel|p|tv)\/([A-Za-z0-9_-]{5,30})(?:\/|$)/.exec(parsed.pathname);
  if (!match) {
    return {
      ok: false,
      error: 'Instagram URL must point to a reel (/reel/), post (/p/), or video (/tv/).',
    };
  }
  return {
    ok: true,
    mediaType: 'instagram',
    // Store the original URL exactly as provided by the admin.
    url: String(value).trim(),
    canonicalUrl: `https://www.instagram.com/${match[1]}/${match[2]}/`,
    embedUrl: `https://www.instagram.com/${match[1]}/${match[2]}/embed/`,
    shortcode: match[2],
  };
}

/** Direct HTTPS video file URLs that browsers can stream natively. */
export function parseExternalVideoUrl(value) {
  const checked = validateWebUrl(value, { allowEmpty: false, requireHttps: true });
  if (!checked.ok) return checked;
  const parsed = new URL(checked.value);
  if (!/\.(mp4|webm|m4v)$/i.test(parsed.pathname)) {
    return {
      ok: false,
      error: 'External video URLs must link directly to an .mp4, .webm, or .m4v file. Instagram Reels use the Instagram option.',
    };
  }
  return { ok: true, mediaType: 'external', url: checked.value };
}

export function resolveStoryMediaType(body = {}, existing = null) {
  const explicit = String(body?.mediaType ?? existing?.media_type ?? 'upload').trim().toLowerCase();
  const externalUrl = String(body?.externalUrl ?? existing?.external_url ?? '').trim();
  const videoDocId = String(body?.videoDocId ?? existing?.video_doc_id ?? '').trim();

  if (externalUrl) {
    const instagram = parseInstagramUrl(externalUrl);
    if (instagram.ok) return { ok: true, mediaType: 'instagram', externalUrl: instagram.url, embedUrl: instagram.embedUrl };
    if (explicit === 'instagram') return instagram;
    const direct = parseExternalVideoUrl(externalUrl);
    if (direct.ok) return { ok: true, mediaType: 'external', externalUrl: direct.url, embedUrl: null };
    return {
      ok: false,
      error: instagram.error || direct.error,
    };
  }

  if (explicit === 'instagram' || explicit === 'external') {
    return { ok: false, error: `Provide a valid ${explicit === 'instagram' ? 'Instagram Reel' : 'external video'} URL.` };
  }
  return { ok: true, mediaType: 'upload', externalUrl: '', embedUrl: null, videoDocId };
}

function parseList(value) {
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string');
  if (typeof value === 'string') {
    return value.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

function parseJsonList(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function toBool(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  return value === true || value === 1 || String(value).toLowerCase() === 'true';
}

function cleanString(value, fallback = '', max = 4000) {
  const raw = value === undefined || value === null ? fallback : String(value);
  return raw.trim().slice(0, max);
}

async function validateOptionalImageDoc(docId, res) {
  if (!docId) return true;
  const doc = await db
    .prepare("SELECT id FROM uploaded_documents WHERE id = ? AND category IN ('cms_image', 'founder_story_thumbnail')")
    .get(docId);
  if (!doc) {
    res.status(400).json({ error: 'The selected image is not a valid uploaded CMS image.' });
    return false;
  }
  return true;
}

const GRANT_COLUMNS = [
  'id', 'title', 'provider', 'grant_type', 'support_summary', 'funding_amount',
  'eligibility', 'industry', 'startup_stage', 'location_restriction', 'opening_date',
  'deadline', 'required_documents', 'website', 'source_name', 'source_url',
  'retrieved_at', 'last_verified_at', 'verification_status', 'description', 'status',
  'is_published', 'is_featured', 'display_order', 'application_link', 'tags_json',
  'logo_doc_id', 'logo_url', 'created_by', 'updated_by', 'created_at', 'updated_at',
];

const CMS_COLUMNS = [
  'id', 'content_type', 'title', 'organization', 'description', 'summary',
  'opportunity_type', 'category', 'eligibility', 'location', 'funding_support',
  'application_link', 'official_website', 'deadline', 'status', 'stages_json',
  'sectors_json', 'tags_json', 'logo_doc_id', 'logo_url', 'linkedin', 'role_title',
  'is_featured', 'is_published', 'display_order', 'created_by', 'updated_by',
  'created_at', 'updated_at',
];

/**
 * Public serializer for grants — preserves existing snake_case fields consumed by
 * the platform while never exposing admin/audit internals.
 */
export function serializePublicGrant(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    provider: row.provider,
    grant_type: row.grant_type,
    support_summary: row.support_summary,
    funding_amount: row.funding_amount || '',
    eligibility: row.eligibility,
    industry: row.industry || 'All Sectors',
    startup_stage: row.startup_stage || '',
    location_restriction: row.location_restriction || '',
    opening_date: row.opening_date || '',
    deadline: row.deadline,
    required_documents: row.required_documents || '',
    website: row.website || '',
    source_name: row.source_name || '',
    source_url: row.source_url || '',
    retrieved_at: row.retrieved_at || '',
    last_verified_at: row.last_verified_at || '',
    verification_status: row.verification_status || '',
    description: row.description,
    status: row.status || 'Open',
    application_link: row.application_link || row.website || row.source_url || '',
    tags: parseJsonList(row.tags_json),
    logoUrl: row.logo_doc_id
      ? `/api/media/${encodeURIComponent(row.logo_doc_id)}`
      : row.logo_url || '',
    isFeatured: Boolean(row.is_featured),
    displayOrder: Number(row.display_order) || 0,
  };
}

/** Public serializer for all other CMS content types. */
export function serializePublicCms(row) {
  if (!row) return null;
  return {
    id: row.id,
    contentType: row.content_type,
    title: row.title,
    organization: row.organization || '',
    description: row.description || '',
    summary: row.summary || '',
    opportunityType: row.opportunity_type || '',
    category: row.category || '',
    eligibility: row.eligibility || '',
    location: row.location || '',
    fundingSupport: row.funding_support || '',
    applicationLink: row.application_link || '',
    officialWebsite: row.official_website || '',
    deadline: row.deadline || '',
    status: row.status || 'Open',
    stages: parseJsonList(row.stages_json),
    sectors: parseJsonList(row.sectors_json),
    tags: parseJsonList(row.tags_json),
    logoUrl: row.logo_doc_id
      ? `/api/media/${encodeURIComponent(row.logo_doc_id)}`
      : row.logo_url || '',
    linkedin: row.linkedin || '',
    roleTitle: row.role_title || '',
    isFeatured: Boolean(row.is_featured),
    displayOrder: Number(row.display_order) || 0,
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
  };
}

export async function getPublishedCmsByType(type) {
  if (type === 'opportunity') {
    return (await db
      .prepare('SELECT * FROM grants WHERE is_published = 1 ORDER BY is_featured DESC, display_order ASC, title ASC')
      .all())
      .map(serializePublicGrant);
  }
  return (await db
    .prepare(`
      SELECT * FROM cms_content
      WHERE content_type = ? AND is_published = 1
      ORDER BY is_featured DESC, display_order ASC, created_at ASC
    `)
    .all(type))
    .map(serializePublicCms);
}

function serializeAdminItem(row, type) {
  if (type === 'opportunity') {
    return {
      ...serializePublicGrant(row),
      applicationLink: row.application_link || row.website || row.source_url || '',
      logoDocId: row.logo_doc_id || null,
      isPublished: Boolean(row.is_published),
      isFeatured: Boolean(row.is_featured),
      displayOrder: Number(row.display_order) || 0,
      createdBy: row.created_by || null,
      updatedBy: row.updated_by || null,
      createdAt: row.created_at || '',
      updatedAt: row.updated_at || '',
      statusLabel: row.is_published ? 'Published' : 'Draft',
      // Keep legacy camelCase support for existing admin forms.
      opportunityType: row.grant_type,
      organization: row.provider,
      fundingSupport: row.funding_amount || row.support_summary || '',
      applicationUrl: row.application_link || row.website || '',
      officialWebsite: row.website || row.source_url || '',
    };
  }
  return {
    ...serializePublicCms(row),
    logoDocId: row.logo_doc_id || null,
    isPublished: Boolean(row.is_published),
    isFeatured: Boolean(row.is_featured),
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    statusLabel: row.is_published ? 'Published' : 'Draft',
  };
}

function normalizeCmsInput(type, body, existingRow = null) {
  const src = body || {};
  const existing = existingRow ? serializeAdminItem(existingRow, type) : null;
  const field = (key, fallback = '', max = 4000) =>
    cleanString(src[key], existing?.[key] ?? fallback, max);
  const bool = (key, fallback = false) => toBool(src[key], fallback);
  const order =
    src.displayOrder !== undefined && Number.isFinite(Number(src.displayOrder))
      ? Math.max(0, Math.min(9999, Math.trunc(Number(src.displayOrder))))
      : Number(existingRow?.display_order) || 0;

  const base = {
    title: field('title', '', 240),
    organization: field('organization', '', 200),
    description: field('description', '', 4000),
    summary: field('summary', '', 400),
    opportunityType: field('opportunityType', '', 80),
    category: field('category', '', 80),
    eligibility: field('eligibility', '', 2000),
    location: field('location', '', 200),
    fundingSupport: field('fundingSupport', '', 400),
    applicationLink: field('applicationLink', '', 500),
    officialWebsite: field('officialWebsite', '', 500),
    deadline: field('deadline', '', 160),
    status: field('status', 'Open', 40),
    stages: parseList(src.stages ?? existing?.stages ?? []),
    sectors: parseList(src.sectors ?? existing?.sectors ?? []),
    tags: parseList(src.tags ?? existing?.tags ?? []),
    logoDocId: src.logoDocId !== undefined
      ? cleanString(src.logoDocId, '', 120)
      : existingRow?.logo_doc_id || '',
    logoUrl: field('logoUrl', '', 500),
    linkedin: field('linkedin', '', 500),
    roleTitle: field('roleTitle', '', 200),
    isFeatured: bool('isFeatured', existing ? Boolean(existing.isFeatured) : false),
    isPublished: bool('isPublished', existing ? Boolean(existing.isPublished) : false),
    displayOrder: order,
  };

  if (type === 'opportunity') {
    const grantSource = existingRow || {};
    return {
      ...base,
      title: field('title', '', 240),
      provider: cleanString(src.provider, src.organization ?? (existing ? existing.organization : grantSource.provider || ''), 200),
      grantType: cleanString(src.grantType, src.opportunityType ?? (existing ? existing.opportunityType : grantSource.grant_type || 'Government Schemes'), 80),
      supportSummary: cleanString(src.supportSummary, src.summary ?? (existing ? existing.summary : grantSource.support_summary || ''), 400),
      fundingAmount: cleanString(src.fundingAmount, src.fundingSupport ?? (existing ? existing.fundingSupport : grantSource.funding_amount || ''), 400),
      industry: cleanString(src.industry, src.category ?? (existing ? existing.category : grantSource.industry || 'All Sectors'), 80),
      startupStage: cleanString(src.startupStage, grantSource.startup_stage || 'Early Stage', 80),
      locationRestriction: cleanString(src.locationRestriction, src.location ?? (existing ? existing.location : grantSource.location_restriction || 'India'), 200),
      requiredDocuments: cleanString(src.requiredDocuments, grantSource.required_documents || '', 1000),
      sourceName: cleanString(src.sourceName, grantSource.source_name || '', 200),
      sourceUrl: cleanString(src.sourceUrl, src.officialWebsite ?? (existing ? existing.officialWebsite : grantSource.source_url || ''), 500),
      openingDate: cleanString(src.openingDate, grantSource.opening_date || '', 120),
      website: cleanString(src.website, src.applicationLink ?? src.officialWebsite ?? (existing ? existing.officialWebsite : grantSource.website || ''), 500),
      applicationLink: cleanString(src.applicationLink, grantSource.application_link || '', 500),
    };
  }
  return base;
}

async function validateCmsInput(type, input, res) {
  if (!input.title) {
    res.status(400).json({ error: 'Title / name is required.' });
    return false;
  }
  if (type === 'opportunity' && !input.provider) {
    res.status(400).json({ error: 'Organization / provider is required.' });
    return false;
  }

  const urls = [
    ['applicationLink', input.applicationLink],
    ['officialWebsite', input.officialWebsite],
    ['logoUrl', input.logoUrl],
    ['linkedin', input.linkedin],
  ];
  if (type === 'opportunity') {
    urls.push(['sourceUrl', input.sourceUrl]);
  }
  for (const [label, value] of urls) {
    if (!value) continue;
    const checked = validateWebUrl(value);
    if (!checked.ok) {
      res.status(400).json({ error: `${label}: ${checked.error}` });
      return false;
    }
  }
  if (!await validateOptionalImageDoc(input.logoDocId, res)) return false;

  if (type === 'opportunity' && input.status && !OPPORTUNITY_STATUSES.has(input.status)) {
    res.status(400).json({ error: 'Status must be Open, Rolling, Cohort-based, Closed, or Upcoming.' });
    return false;
  }
  return true;
}

// Exact column order of the INSERT INTO grants statement (32 columns).
function grantInsertParams(input, id, now, actorId, createdBy = actorId) {
  return [
    id,                                                           // 1  id
    input.title,                                                  // 2  title
    input.provider,                                               // 3  provider
    input.grantType || 'Government Schemes',                      // 4  grant_type
    input.supportSummary || input.description || '',              // 5  support_summary
    input.fundingAmount || '',                                    // 6  funding_amount
    input.eligibility || '',                                      // 7  eligibility
    input.industry || 'All Sectors',                              // 8  industry
    input.startupStage || 'Early Stage',                          // 9  startup_stage
    input.locationRestriction || 'India',                         // 10 location_restriction
    input.openingDate || '',                                      // 11 opening_date
    input.deadline || '',                                         // 12 deadline
    input.requiredDocuments || '',                                // 13 required_documents
    input.website || input.officialWebsite || input.sourceUrl || '', // 14 website
    input.sourceName || input.provider || '',                     // 15 source_name
    input.sourceUrl || input.officialWebsite || '',               // 16 source_url
    now.slice(0, 10),                                             // 17 retrieved_at
    now.slice(0, 10),                                             // 18 last_verified_at
    'Admin Verified',                                             // 19 verification_status
    input.description || '',                                      // 20 description
    input.status || 'Open',                                       // 21 status
    input.isPublished ? 1 : 0,                                    // 22 is_published
    input.isFeatured ? 1 : 0,                                     // 23 is_featured
    input.displayOrder,                                           // 24 display_order
    input.applicationLink || input.website || '',                 // 25 application_link
    JSON.stringify(input.tags),                                   // 26 tags_json
    input.logoDocId || null,                                      // 27 logo_doc_id
    input.logoUrl || '',                                          // 28 logo_url
    createdBy,                                                    // 29 created_by
    actorId,                                                      // 30 updated_by
    now,                                                          // 31 created_at
    now,                                                          // 32 updated_at
  ];
}

function cmsInsertParams(type, input, id, now, actorId, createdBy = actorId) {
  return [
    id,
    type,
    input.title,
    input.organization,
    input.description,
    input.summary,
    input.opportunityType,
    input.category,
    input.eligibility,
    input.location,
    input.fundingSupport,
    input.applicationLink,
    input.officialWebsite,
    input.deadline,
    input.status,
    JSON.stringify(input.stages),
    JSON.stringify(input.sectors),
    JSON.stringify(input.tags),
    input.logoDocId || null,
    input.logoUrl,
    input.linkedin,
    input.roleTitle,
    input.isFeatured ? 1 : 0,
    input.isPublished ? 1 : 0,
    input.displayOrder,
    createdBy,
    actorId,
    now,
    now,
  ];
}

async function getCmsRow(type, id) {
  if (type === 'opportunity') {
    return await db.prepare('SELECT * FROM grants WHERE id = ?').get(id);
  }
  return await db.prepare('SELECT * FROM cms_content WHERE content_type = ? AND id = ?').get(type, id);
}

function buildListWhere(type, query) {
  const clauses = type === 'opportunity' ? [] : ['content_type = ?'];
  const params = type === 'opportunity' ? [] : [type];

  const q = String(query.q || '').trim().toLowerCase();
  if (q) {
    if (type === 'opportunity') {
      clauses.push(`(LOWER(title) LIKE ? OR LOWER(provider) LIKE ? OR LOWER(description) LIKE ? OR LOWER(grant_type) LIKE ?)`);
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    } else {
      clauses.push(`(LOWER(title) LIKE ? OR LOWER(organization) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ? OR LOWER(opportunity_type) LIKE ?)`);
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
  }
  const status = String(query.status || 'all').toLowerCase();
  if (status === 'published' || status === 'unpublished') {
    clauses.push('is_published = ?');
    params.push(status === 'published' ? 1 : 0);
  }
  const featured = String(query.featured || 'all').toLowerCase();
  if (featured === 'true' || featured === '1') clauses.push('is_featured = 1');
  if (featured === 'false' || featured === '0') clauses.push('is_featured = 0');

  const category = String(query.category || 'all');
  if (category && category !== 'all') {
    if (type === 'opportunity') {
      clauses.push('grant_type = ?');
    } else {
      clauses.push('(opportunity_type = ? OR category = ?)');
      params.push(category);
    }
    params.push(category);
  }

  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

function getSortSql(sort) {
  switch (sort) {
    case 'newest':
      return 'created_at DESC, display_order ASC';
    case 'updated':
      return 'updated_at DESC, display_order ASC';
    case 'title':
      return 'title COLLATE NOCASE ASC';
    case 'order':
    default:
      return 'display_order ASC, is_featured DESC, created_at ASC';
  }
}

async function auditForCms(recordAudit, req, action, type, id, metadata = {}) {
  await recordAudit({
    actorUserId: req.user.id,
    actorRole: req.user.role,
    action,
    targetType: `cms_${type}`,
    targetId: id,
    metadata,
  });
}

/**
 * Registers all admin CMS routes. Caller MUST mount with requireAuth +
 * requireRole('admin').
 */
export function registerCmsRoutes(app, { requireAuth, requireRole, recordAudit, removeFounderMediaDoc }) {
  const admin = [requireAuth, requireRole('admin')];

  // ---- Dashboard: real database counts only ----
  app.get('/api/admin/dashboard', ...admin, async (req, res) => {
    const count = async (sql, ...params) => (await db.prepare(sql).get(...params)).cnt;
    const recentAudit = (await db
      .prepare(`
        SELECT a.id, a.action, a.actor_user_id, a.actor_role, a.target_type, a.target_id, a.metadata_json, a.created_at,
               u.full_name AS actor_name
        FROM audit_logs a
        LEFT JOIN users u ON u.id = a.actor_user_id
        WHERE a.target_type LIKE 'cms_%' OR a.target_type IN ('founder_story', 'uploaded_document')
        ORDER BY a.created_at DESC
        LIMIT 12
      `)
      .all())
      .map((row) => ({
        id: row.id,
        action: row.action,
        actorName: row.actor_name || 'System',
        actorRole: row.actor_role,
        targetType: row.target_type,
        targetId: row.target_id,
        createdAt: row.created_at,
      }));

    res.json({
      metrics: {
        founderStoriesPublished: await count('SELECT COUNT(*) AS cnt FROM founder_stories WHERE is_published = 1'),
        founderStoriesUnpublished: await count('SELECT COUNT(*) AS cnt FROM founder_stories WHERE is_published = 0'),
        opportunitiesPublished: await count('SELECT COUNT(*) AS cnt FROM grants WHERE is_published = 1'),
        opportunitiesUnpublished: await count('SELECT COUNT(*) AS cnt FROM grants WHERE is_published = 0'),
        acceleratorsPublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'accelerator' AND is_published = 1"),
        acceleratorsUnpublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'accelerator' AND is_published = 0"),
        investorsPublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'investor' AND is_published = 1"),
        investorsUnpublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'investor' AND is_published = 0"),
        mentorsPublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'mentor' AND is_published = 1"),
        mentorsUnpublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'mentor' AND is_published = 0"),
        announcementsPublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'announcement' AND is_published = 1"),
        announcementsUnpublished: await count("SELECT COUNT(*) AS cnt FROM cms_content WHERE content_type = 'announcement' AND is_published = 0"),
        startups: await count('SELECT COUNT(*) AS cnt FROM startup_profiles'),
        registeredInvestors: await count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'investor'"),
        mediaFiles: await count("SELECT COUNT(*) AS cnt FROM uploaded_documents WHERE category IN ('cms_image','founder_story_video','founder_story_thumbnail')"),
      },
      recentAudit,
    });
  });

  // ---- Generic collection endpoints ----
  app.get('/api/admin/cms/:type', ...admin, async (req, res) => {
    const type = req.params.type;
    if (!CMS_TYPES.has(type)) return res.status(404).json({ error: 'Unknown CMS content type.' });

    const { where, params } = buildListWhere(type, req.query);
    const table = type === 'opportunity' ? 'grants' : 'cms_content';
    const total = (await db.prepare(`SELECT COUNT(*) AS cnt FROM ${table} ${where}`).get(...params)).cnt;
    const sort = getSortSql(req.query.sort);
    const pageSizeRaw = Number(req.query.pageSize);
    const pageSize = Number.isFinite(pageSizeRaw) && pageSizeRaw > 0
      ? Math.min(100, Math.trunc(pageSizeRaw))
      : null;
    const page = Math.max(1, Math.trunc(Number(req.query.page) || 1));
    let sql = `SELECT * FROM ${table} ${where} ORDER BY ${sort}`;
    const listParams = [...params];
    if (pageSize) {
      sql += ' LIMIT ? OFFSET ?';
      listParams.push(pageSize, (page - 1) * pageSize);
    }
    const rows = await db.prepare(sql).all(...listParams);
    res.json({
      items: rows.map((row) => serializeAdminItem(row, type)),
      total,
      page,
      pageSize: pageSize || total,
      totalPages: pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1,
    });
  });

  app.post('/api/admin/cms/:type', ...admin, async (req, res) => {
    const type = req.params.type;
    if (!CMS_TYPES.has(type)) return res.status(404).json({ error: 'Unknown CMS content type.' });
    const input = normalizeCmsInput(type, req.body);
    if (!await validateCmsInput(type, input, res)) return;

    const id = `${type === 'opportunity' ? 'grant' : 'cms'}-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    if (type === 'opportunity') {
      await db.prepare(`
        INSERT INTO grants (
          id, title, provider, grant_type, support_summary, funding_amount, eligibility,
          industry, startup_stage, location_restriction, opening_date, deadline,
          required_documents, website, source_name, source_url, retrieved_at, last_verified_at,
          verification_status, description, status, is_published, is_featured, display_order,
          application_link, tags_json, logo_doc_id, logo_url, created_by, updated_by, created_at, updated_at
        ) VALUES (${new Array(32).fill('?').join(', ')})
      `).run(...grantInsertParams(input, id, now, req.user.id));
    } else {
      await db.prepare(`
        INSERT INTO cms_content (
          id, content_type, title, organization, description, summary, opportunity_type,
          category, eligibility, location, funding_support, application_link, official_website,
          deadline, status, stages_json, sectors_json, tags_json, logo_doc_id, logo_url,
          linkedin, role_title, is_featured, is_published, display_order, created_by,
          updated_by, created_at, updated_at
        ) VALUES (${new Array(29).fill('?').join(', ')})
      `).run(...cmsInsertParams(type, input, id, now, req.user.id));
    }

    await auditForCms(recordAudit, req, input.isPublished ? 'CMS_PUBLISHED' : 'CMS_CREATED', type, id, {
      title: input.title,
    });
    res.status(201).json({ item: serializeAdminItem(await getCmsRow(type, id), type) });
  });

  app.patch('/api/admin/cms/:type/reorder', ...admin, async (req, res) => {
    const type = req.params.type;
    if (!CMS_TYPES.has(type)) return res.status(404).json({ error: 'Unknown CMS content type.' });
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => typeof id === 'string') : [];
    if (!ids.length) return res.status(400).json({ error: 'Provide an ordered list of item IDs.' });

    const table = type === 'opportunity' ? 'grants' : 'cms_content';
    const where = type === 'opportunity' ? 'id = ?' : 'id = ? AND content_type = ?';
    const update = db.prepare(`UPDATE ${table} SET display_order = ?, updated_at = ? WHERE ${where}`);
    const now = new Date().toISOString();
    for (let index = 0; index < ids.length; index += 1) {
      const id = ids[index];
      if (type === 'opportunity') await update.run(index, now, id);
      else await update.run(index, now, id, type);
    }
    await auditForCms(recordAudit, req, 'CMS_REORDERED', type, 'collection', { count: ids.length });
    res.json({ ok: true });
  });

  app.patch('/api/admin/cms/:type/:id', ...admin, async (req, res) => {
    const type = req.params.type;
    if (!CMS_TYPES.has(type)) return res.status(404).json({ error: 'Unknown CMS content type.' });
    const existing = await getCmsRow(type, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });

    const input = normalizeCmsInput(type, req.body, existing);
    if (!await validateCmsInput(type, input, res)) return;

    const now = new Date().toISOString();
    if (type === 'opportunity') {
      const params = grantInsertParams(input, existing.id, now, req.user.id, existing.created_by);
      // Preserve existing provenance metadata on content edits.
      params[16] = existing.retrieved_at || params[16];
      params[17] = existing.last_verified_at || params[17];
      params[18] = existing.verification_status || params[18];
      // Avoid overwriting immutable provenance columns from an admin edit.
      await db.prepare(`
        UPDATE grants SET
          title = ?, provider = ?, grant_type = ?, support_summary = ?, funding_amount = ?,
          eligibility = ?, industry = ?, startup_stage = ?, location_restriction = ?, opening_date = ?,
          deadline = ?, required_documents = ?, website = ?, source_name = ?, source_url = ?,
          retrieved_at = ?, last_verified_at = ?, verification_status = ?, description = ?, status = ?,
          is_published = ?, is_featured = ?, display_order = ?, application_link = ?, tags_json = ?,
          logo_doc_id = ?, logo_url = ?, created_by = ?, updated_by = ?, created_at = ?, updated_at = ?
        WHERE id = ?
      `).run(...params.slice(1, 32), existing.id);
    } else {
      const params = cmsInsertParams(type, input, existing.id, now, req.user.id, existing.created_by);
      await db.prepare(`
        UPDATE cms_content SET
          title = ?, organization = ?, description = ?, summary = ?, opportunity_type = ?,
          category = ?, eligibility = ?, location = ?, funding_support = ?, application_link = ?,
          official_website = ?, deadline = ?, status = ?, stages_json = ?, sectors_json = ?, tags_json = ?,
          logo_doc_id = ?, logo_url = ?, linkedin = ?, role_title = ?, is_featured = ?, is_published = ?,
          display_order = ?, created_by = ?, updated_by = ?, created_at = ?, updated_at = ?
        WHERE id = ? AND content_type = ?
      `).run(...params.slice(2), existing.id, type);
    }

    let action = 'CMS_UPDATED';
    if (!existing.is_published && input.isPublished) action = 'CMS_PUBLISHED';
    if (existing.is_published && !input.isPublished) action = 'CMS_UNPUBLISHED';
    await auditForCms(recordAudit, req, action, type, existing.id, { title: input.title });

    const oldLogo = existing.logo_doc_id;
    if (oldLogo && oldLogo !== input.logoDocId) {
      await awaitCleanupUnusedImage(oldLogo, removeFounderMediaDoc);
    }
    res.json({ item: serializeAdminItem(await getCmsRow(type, existing.id), type) });
  });

  app.delete('/api/admin/cms/:type/:id', ...admin, async (req, res) => {
    const type = req.params.type;
    if (!CMS_TYPES.has(type)) return res.status(404).json({ error: 'Unknown CMS content type.' });
    const existing = await getCmsRow(type, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });

    const table = type === 'opportunity' ? 'grants' : 'cms_content';
    if (type === 'opportunity') {
      // Preserve FK integrity for saved grants & grant applications by unpublishing
      // records that have applicant activity instead of hard-deleting them.
      const hasActivity = (await db
        .prepare('SELECT (SELECT COUNT(*) FROM saved_grants WHERE grant_id = ?) + (SELECT COUNT(*) FROM grant_applications WHERE grant_id = ?) AS cnt')
        .get(existing.id, existing.id)).cnt;
      if (hasActivity > 0) {
        await db.prepare('UPDATE grants SET is_published = 0, updated_by = ?, updated_at = ? WHERE id = ?')
          .run(req.user.id, new Date().toISOString(), existing.id);
        await auditForCms(recordAudit, req, 'CMS_UNPUBLISHED_ON_DELETE', type, existing.id, {
          title: existing.title,
          reason: 'Referenced by saved grants or applications',
        });
        return res.json({ ok: true, unpublished: true, message: 'Item had grant activity and was unpublished instead of deleted.' });
      }
      await db.prepare('DELETE FROM grants WHERE id = ?').run(existing.id);
    } else {
      await db.prepare('DELETE FROM cms_content WHERE id = ? AND content_type = ?').run(existing.id, type);
    }

    if (existing.logo_doc_id) await awaitCleanupUnusedImage(existing.logo_doc_id, removeFounderMediaDoc);
    await auditForCms(recordAudit, req, 'CMS_DELETED', type, existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Media library: uploaded CMS media + where it is used ----
  app.get('/api/admin/media-library', ...admin, async (req, res) => {
    const docs = await db
      .prepare(`
        SELECT d.*, u.full_name AS uploader_name
        FROM uploaded_documents d
        LEFT JOIN users u ON u.id = d.owner_user_id
        WHERE d.category IN ('cms_image', 'founder_story_video', 'founder_story_thumbnail')
        ORDER BY d.created_at DESC
      `)
      .all();

    const stories = await db
      .prepare('SELECT id, title, video_doc_id, thumbnail_doc_id, is_published FROM founder_stories')
      .all();
    const grants = await db.prepare('SELECT id, title, logo_doc_id FROM grants WHERE logo_doc_id IS NOT NULL').all();
    const cms = await db.prepare('SELECT id, title, content_type, logo_doc_id FROM cms_content WHERE logo_doc_id IS NOT NULL').all();

    const items = docs.map((doc) => {
      const usedBy = [];
      stories.forEach((s) => {
        if (s.video_doc_id === doc.id || s.thumbnail_doc_id === doc.id) {
          usedBy.push({ type: 'Founder Story', id: s.id, title: s.title, published: Boolean(s.is_published) });
        }
      });
      grants.forEach((g) => {
        if (g.logo_doc_id === doc.id) usedBy.push({ type: 'Funding Opportunity', id: g.id, title: g.title });
      });
      cms.forEach((c) => {
        if (c.logo_doc_id === doc.id) usedBy.push({ type: c.content_type, id: c.id, title: c.title });
      });
      return {
        id: doc.id,
        originalName: doc.original_name,
        mimeType: doc.mime_type,
        sizeBytes: doc.size_bytes,
        category: doc.category,
        storage: doc.gridfs_file_id ? 'gridfs' : 'document-store',
        uploadedBy: doc.uploader_name || 'Admin',
        createdAt: doc.created_at,
        url: `/api/media/${encodeURIComponent(doc.id)}`,
        usedBy,
      };
    });
    res.json({ items, total: items.length });
  });
}

async function awaitCleanupUnusedImage(docId, removeFounderMediaDoc) {
  const stillUsed =
    await db.prepare('SELECT 1 FROM founder_stories WHERE video_doc_id = ? OR thumbnail_doc_id = ? LIMIT 1').get(docId, docId) ||
    await db.prepare('SELECT 1 FROM grants WHERE logo_doc_id = ? LIMIT 1').get(docId) ||
    await db.prepare('SELECT 1 FROM cms_content WHERE logo_doc_id = ? LIMIT 1').get(docId);
  if (stillUsed) return;
  try {
    await removeFounderMediaDoc(docId);
  } catch (err) {
    console.error('[CMS_MEDIA_CLEANUP_ERROR]', { message: err?.message });
  }
}
