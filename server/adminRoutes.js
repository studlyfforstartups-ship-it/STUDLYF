import {
  findOne,
  find,
  insertOne,
  updateOne,
  updateMany,
  deleteOne,
  deleteMany,
  count,
  newId,
  like,
} from './store.js';
/* alias for media-cleanup helpers — same module, avoids shadowing the
   top-level `findOne` already imported from store.js  */
const findDocument = findOne;
import {
  requireAuth,
  requireAdmin,
  requirePermission,
  permissionsForUser,
  ADMIN_PERMISSIONS,
} from './auth.js';
import { completionReport } from './onboarding.js';
import { sendTransactionalEmail, getEmailProviderConfig } from './services/emailService.js';
import { getAiProviderStatus } from './services/aiService.js';
import { getCalendarConfigStatus } from './services/calendarService.js';
import { deleteObject } from './storage.js';

/**
 * Every route in this module is mounted behind `requireAuth` + `requireAdmin`,
 * which read the user/role from the database on every request. Authorization is
 * centralized here and deny-by-default: no client-supplied role is trusted.
 */

export const OPPORTUNITY_TYPES = Object.freeze([
  'grant',
  'investor',
  'accelerator',
  'incubator',
  'program',
  'government_scheme',
  'competition',
  'fellowship',
  'mentor',
  'other',
]);

const VALID_TYPES = new Set(OPPORTUNITY_TYPES);
const STATUSES = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const CONTENT_KINDS = new Set(['announcement', 'banner', 'faq', 'highlight', 'category', 'other']);
const STORY_CATEGORIES = new Set([
  'FOUNDERS', 'TRACTION', 'PRODUCT', 'FUNDING', 'COMMUNITY', 'JOURNEY',
]);
const USER_ROLES = new Set([
  'founder', 'investor', 'mentor', 'expert', 'institution',
  'admin', 'super_admin', 'content_manager', 'moderator',
]);

function nowIso() {
  return new Date().toISOString();
}

/** MongoDB adds its own `_id`; admin responses keep the original SQL shape. */
function withoutMongoId(row) {
  if (!row) return null;
  const { _id, ...rest } = row;
  return rest;
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value || '');
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function asText(value, max = 5000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function asBool(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || `post-${Date.now()}`;
}

async function audit(actor, action, targetType, targetId, metadata = {}) {
  await insertOne('audit_logs', {
    id: newId('aud'),
    actor_user_id: actor?.id || null,
    actor_role: actor?.role || '',
    action,
    target_type: targetType,
    target_id: String(targetId ?? ''),
    metadata_json: JSON.stringify(metadata),
    created_at: nowIso(),
  });
}

function mapOpportunity(row) {
  if (!row) return null;
  const clean = withoutMongoId(row);
  return { ...clean, tags: parseJson(clean.tags_json, []), featured: Boolean(clean.featured) };
}

function mapBlog(row) {
  if (!row) return null;
  const clean = withoutMongoId(row);
  return { ...clean, tags: parseJson(clean.tags_json, []), featured: Boolean(clean.featured) };
}

function mapContent(row) {
  if (!row) return null;
  const clean = withoutMongoId(row);
  return { ...clean, featured: Boolean(clean.featured) };
}

function mapStory(row) {
  if (!row) return null;
  const clean = withoutMongoId(row);
  return {
    ...clean,
    tags: parseJson(clean.tags_json, []),
    featured: Boolean(clean.featured),
    published: Boolean(clean.published),
    videoUrl: clean.video_doc_id ? `/api/public/story-media/${clean.video_doc_id}` : null,
    thumbnailUrl: clean.thumbnail_doc_id ? `/api/public/story-media/${clean.thumbnail_doc_id}` : null,
    profileImageUrl: clean.profile_image_doc_id ? `/api/public/story-media/${clean.profile_image_doc_id}` : null,
  };
}

/**
 * Founder Stories are content-managed records (content.* permissions), not
 * accounts. Media files are uploaded through the GridFS-backed document API
 * with the story_video/story_thumbnail/story_profile categories and referenced
 * here by document id, mirroring how startup logos reference documents.
 */
async function assertStoryMediaOwned(userId, docId, allowedCategories) {
  if (!docId) return null;
  const doc = await findDocument('uploaded_documents', { id: docId });
  if (!doc || doc.owner_user_id !== userId || !allowedCategories.includes(doc.category)) {
    const err = new Error('Story media must be uploaded through the founder-story upload controls.');
    err.status = 400;
    err.code = 'STORY_MEDIA_REQUIRED';
    throw err;
  }
  return doc;
}

function normalizeStory(body, { partial = false } = {}) {
  const data = {};
  const set = (key, value) => {
    if (value !== undefined) data[key] = value;
  };
  const title = asText(body.title, 200);
  if (!partial || body.title !== undefined) {
    if (!title && !partial) return { error: 'Story title is required.' };
    if (title) set('title', title);
  }
  for (const [key, max] of Object.entries({
    founder_name: 160,
    founder_handle: 80,
    startup_name: 200,
    description: 3000,
    cta_url: 1000,
    social_url: 1000,
    location: 200,
  })) {
    if (!partial || body[key] !== undefined) set(key, asText(body[key], max));
  }
  if (!partial || body.category !== undefined) {
    const category = asText(body.category || 'FOUNDERS', 40).toUpperCase();
    if (!STORY_CATEGORIES.has(category)) return { error: 'Invalid story category.' };
    set('category', category);
  }
  if (!partial || body.tags !== undefined) {
    const tags = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
        ? body.tags.split(',')
        : [];
    set('tags_json', JSON.stringify(tags.map((t) => asText(t, 40)).filter(Boolean).slice(0, 12)));
  }
  for (const key of ['video_doc_id', 'thumbnail_doc_id', 'profile_image_doc_id']) {
    if (!partial || body[key] !== undefined) set(key, asText(body[key], 200) || null);
  }
  if (!partial || body.displayOrder !== undefined) {
    const order = Number(body.displayOrder);
    set('display_order', Number.isFinite(order) ? Math.trunc(order) : 0);
  }
  if (!partial || body.featured !== undefined) set('featured', asBool(body.featured) ? 1 : 0);
  if (!partial || body.published !== undefined) set('published', asBool(body.published) ? 1 : 0);
  return { data };
}

async function deleteStoryMedia(row) {
  for (const docId of [row.video_doc_id, row.thumbnail_doc_id, row.profile_image_doc_id]) {
    if (!docId) continue;
    const doc = await findDocument('uploaded_documents', { id: docId });
    if (!doc) continue;
    await deleteObject(doc.gridfs_file_id).catch(() => {});
    await deleteOne('uploaded_documents', { id: docId });
  }
}

const OPPORTUNITY_TEXT_FIELDS = {
  title: 200,
  organization: 200,
  description: 10000,
  category: 120,
  logo_url: 1000,
  website: 1000,
  application_url: 1000,
  deadline: 120,
  location: 200,
  eligibility: 4000,
  startup_stage: 120,
  industry: 120,
  funding_info: 500,
  contact_info: 1000,
  source_reference: 1000,
};

function normalizeOpportunity(body, { partial = false, fixedType = null } = {}) {
  const data = {};
  const set = (key, value) => {
    if (value !== undefined) data[key] = value;
  };
  if (fixedType) {
    set('type', fixedType);
  } else if (!partial || body.type !== undefined) {
    const type = asText(body.type || 'grant', 50).toLowerCase();
    if (!VALID_TYPES.has(type)) return { error: 'Invalid opportunity type.' };
    set('type', type);
  }
  for (const [key, max] of Object.entries(OPPORTUNITY_TEXT_FIELDS)) {
    if (!partial || body[key] !== undefined) set(key, asText(body[key], max));
  }
  if (!partial) {
    if (!data.title) return { error: 'Title is required.' };
  } else if (body.title !== undefined && !asText(body.title, 200)) {
    return { error: 'Title cannot be empty.' };
  }
  if (!partial || body.tags !== undefined) {
    const tags = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
        ? body.tags.split(',')
        : [];
    set('tags_json', JSON.stringify(tags.map((t) => asText(t, 50)).filter(Boolean).slice(0, 20)));
  }
  if (!partial || body.status !== undefined) {
    const status = asText(body.status || 'DRAFT', 20).toUpperCase();
    if (!STATUSES.has(status)) return { error: 'Invalid status.' };
    set('status', status);
  }
  if (!partial || body.featured !== undefined) set('featured', asBool(body.featured) ? 1 : 0);
  return { data };
}

function normalizeBlog(body, { partial = false } = {}) {
  const data = {};
  const set = (key, value) => {
    if (value !== undefined) data[key] = value;
  };
  const title = asText(body.title, 200);
  if (!partial || body.title !== undefined) {
    if (!title && !partial) return { error: 'Title is required.' };
    if (title) set('title', title);
  }
  if (!partial || body.slug !== undefined || title) {
    const slug = slugify(body.slug || title);
    if (slug) set('slug', slug);
  }
  if (!partial || body.excerpt !== undefined) set('excerpt', asText(body.excerpt, 1000));
  if (!partial || body.body !== undefined) set('body', asText(body.body, 100000));
  if (!partial || body.cover_image_url !== undefined) set('cover_image_url', asText(body.cover_image_url, 1000));
  if (!partial || body.author_name !== undefined) set('author_name', asText(body.author_name, 120));
  if (!partial || body.category !== undefined) set('category', asText(body.category, 120));
  if (!partial || body.seo_title !== undefined) set('seo_title', asText(body.seo_title, 200));
  if (!partial || body.seo_description !== undefined) set('seo_description', asText(body.seo_description, 300));
  if (!partial || body.tags !== undefined) {
    const tags = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
        ? body.tags.split(',')
        : [];
    set('tags_json', JSON.stringify(tags.map((t) => asText(t, 50)).filter(Boolean).slice(0, 20)));
  }
  if (!partial || body.status !== undefined) {
    const status = asText(body.status || 'DRAFT', 20).toUpperCase();
    if (!STATUSES.has(status)) return { error: 'Invalid status.' };
    set('status', status);
  }
  if (!partial || body.featured !== undefined) set('featured', asBool(body.featured) ? 1 : 0);
  return { data };
}

function normalizeContent(body, { partial = false } = {}) {
  const data = {};
  const set = (key, value) => {
    if (value !== undefined) data[key] = value;
  };
  if (!partial || body.kind !== undefined) {
    const kind = asText(body.kind || 'announcement', 40).toLowerCase();
    if (!CONTENT_KINDS.has(kind)) return { error: 'Invalid content kind.' };
    set('kind', kind);
  }
  if (!partial || body.title !== undefined) {
    const title = asText(body.title, 200);
    if (!title && !partial) return { error: 'Title is required.' };
    if (title) set('title', title);
  }
  for (const key of ['body', 'url', 'image_url', 'reference_type', 'reference_id']) {
    if (!partial || body[key] !== undefined) set(key, asText(body[key], 10000));
  }
  if (!partial || body.sort_order !== undefined) {
    set('sort_order', Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0);
  }
  if (!partial || body.status !== undefined) {
    const status = asText(body.status || 'DRAFT', 20).toUpperCase();
    if (!STATUSES.has(status)) return { error: 'Invalid status.' };
    set('status', status);
  }
  if (!partial || body.featured !== undefined) set('featured', asBool(body.featured) ? 1 : 0);
  return { data };
}

function paged({ page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  return { limit: safeLimit, offset: (safePage - 1) * safeLimit, page: safePage };
}

/** Emulates the old `SELECT key, COUNT(*) ... GROUP BY key` output shape. */
function groupCountRows(rows, key) {
  const byValue = new Map();
  for (const row of rows) {
    const value = row[key] ?? null;
    if (!byValue.has(value)) byValue.set(value, { [key]: value, count: 0 });
    byValue.get(value).count += 1;
  }
  return [...byValue.values()].sort((a, b) =>
    String(a[key] ?? '').localeCompare(String(b[key] ?? '')));
}

/**
 * All curated ecosystem content — grants, investors, accelerators, incubators,
 * programs and other opportunity types — lives in the SAME `opportunities`
 * collection. These scoped endpoints are simply filtered views over that
 * collection, so admin edits immediately change the public product with no
 * duplicate data.
 */
function registerOpportunityResource(app, { basePath, type: fixedType, perm, actionPrefix }) {
  const list = async (req, res) => {
    const { status, q, featured, dateFrom, dateTo } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (fixedType) {
      filter.type = fixedType;
    } else if (req.query.type) {
      filter.type = String(req.query.type).toLowerCase();
    }
    if (status) filter.status = String(status).toUpperCase();
    if (featured !== undefined) filter.featured = asBool(featured) ? 1 : 0;
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [
        { title: matcher },
        { organization: matcher },
        { description: matcher },
        { industry: matcher },
        { location: matcher },
      ];
    }
    if (dateFrom || dateTo) {
      const dateRange = {};
      if (dateFrom) dateRange.$gte = String(dateFrom);
      if (dateTo) dateRange.$lte = String(dateTo);
      filter.created_at = dateRange;
    }
    const sort = String(req.query.sort || 'updated');
    const sortSpec = sort === 'title'
      ? { title: 1 }
      : sort === 'created'
        ? { created_at: -1 }
        : sort === 'deadline'
          ? { deadline: 1 }
          : { featured: -1, updated_at: -1 };
    const total = await count('opportunities', filter);
    const items = (await find('opportunities', filter, { sort: sortSpec, skip: offset, limit }))
      .map(mapOpportunity);
    res.json({ items, total, page, limit });
  };

  const create = async (req, res) => {
    const { data, error } = normalizeOpportunity(req.body || {}, { fixedType });
    if (error) return res.status(400).json({ error });
    const now = nowIso();
    const id = newId('opp');
    const status = data.status || 'DRAFT';
    await insertOne('opportunities', {
      id,
      type: data.type || fixedType || 'other',
      title: data.title,
      organization: data.organization || '',
      description: data.description || '',
      category: data.category || '',
      logo_url: data.logo_url || '',
      website: data.website || '',
      application_url: data.application_url || '',
      deadline: data.deadline || '',
      location: data.location || '',
      eligibility: data.eligibility || '',
      startup_stage: data.startup_stage || '',
      industry: data.industry || '',
      funding_info: data.funding_info || '',
      tags_json: data.tags_json || '[]',
      contact_info: data.contact_info || '',
      source_reference: data.source_reference || '',
      status,
      featured: data.featured ? 1 : 0,
      created_by: req.user.id,
      updated_by: req.user.id,
      created_at: now,
      updated_at: now,
      published_at: status === 'PUBLISHED' ? now : null,
    });
    await audit(req.user, `${actionPrefix}_CREATED`, 'opportunity', id, { type: data.type, status });
    const item = await findOne('opportunities', { id });
    res.status(201).json({ item: mapOpportunity(item) });
  };

  const read = async (req, res) => {
    const item = await findOne('opportunities', { id: req.params.id });
    if (!item || (fixedType && item.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    res.json({ item: mapOpportunity(item) });
  };

  const update = async (req, res) => {
    const existing = await findOne('opportunities', { id: req.params.id });
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    const { data, error } = normalizeOpportunity(req.body || {}, { partial: true, fixedType });
    if (error) return res.status(400).json({ error });
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    if (data.status && data.status !== 'PUBLISHED') next.published_at = existing.published_at;
    await updateOne('opportunities', { id: existing.id }, {
      $set: {
        type: next.type,
        title: next.title,
        organization: next.organization,
        description: next.description,
        category: next.category,
        logo_url: next.logo_url,
        website: next.website,
        application_url: next.application_url,
        deadline: next.deadline,
        location: next.location,
        eligibility: next.eligibility,
        startup_stage: next.startup_stage,
        industry: next.industry,
        funding_info: next.funding_info,
        tags_json: next.tags_json,
        contact_info: next.contact_info,
        source_reference: next.source_reference,
        status: next.status,
        featured: next.featured,
        updated_by: next.updated_by,
        updated_at: next.updated_at,
        published_at: next.published_at,
      },
    });
    await audit(req.user, `${actionPrefix}_UPDATED`, 'opportunity', existing.id, { status: next.status });
    const item = await findOne('opportunities', { id: existing.id });
    res.json({ item: mapOpportunity(item) });
  };

  const setStatus = (status, action) => async (req, res) => {
    const existing = await findOne('opportunities', { id: req.params.id });
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    const now = nowIso();
    await updateOne('opportunities', { id: existing.id }, {
      $set: {
        status,
        updated_at: now,
        updated_by: req.user.id,
        published_at: status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at,
      },
    });
    await audit(req.user, action, 'opportunity', existing.id, { from: existing.status, to: status });
    const item = await findOne('opportunities', { id: existing.id });
    res.json({ item: mapOpportunity(item) });
  };

  const remove = async (req, res) => {
    const existing = await findOne('opportunities', { id: req.params.id });
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    await deleteOne('opportunities', { id: existing.id });
    await audit(req.user, `${actionPrefix}_DELETED`, 'opportunity', existing.id, { title: existing.title });
    res.json({ ok: true });
  };

  app.get(basePath, requirePermission(`${perm}.read`), list);
  app.post(basePath, requirePermission(`${perm}.create`), create);
  app.get(`${basePath}/:id`, requirePermission(`${perm}.read`), read);
  app.patch(`${basePath}/:id`, requirePermission(`${perm}.update`), update);
  app.post(`${basePath}/:id/publish`, requirePermission(`${perm}.publish`), setStatus('PUBLISHED', `${actionPrefix}_PUBLISHED`));
  app.post(`${basePath}/:id/unpublish`, requirePermission(`${perm}.publish`), setStatus('DRAFT', `${actionPrefix}_UNPUBLISHED`));
  app.post(`${basePath}/:id/archive`, requirePermission(`${perm}.publish`), setStatus('ARCHIVED', `${actionPrefix}_ARCHIVED`));
  app.delete(`${basePath}/:id`, requirePermission(`${perm}.delete`), remove);
}

async function safeUserRow(row) {
  if (!row) return null;
  const completion = await completionReport(row);
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone || '',
    role: row.role || null,
    email_verified: Boolean(row.email_verified),
    account_status: row.account_status || 'active',
    onboarding_completed: Boolean(row.onboarding_completed),
    auth_provider: row.auth_provider || 'email',
    created_at: row.created_at,
    updated_at: row.updated_at || null,
    profileCompletion: completion.percent,
    missingRequired: completion.required.missing,
  };
}

export function registerAdminRoutes(app) {
  // Central guard: authenticate, verify an admin role from the DB, attach
  // server-derived permissions. Every route below is protected by default.
  app.use('/api/admin', requireAuth, requireAdmin, async (req, _res, next) => {
    try {
      req.adminPermissions = await permissionsForUser(req.user);
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/me', (req, res) => {
    res.json({
      ok: true,
      admin: { id: req.user.id, role: req.user.role, email: req.user.email },
      permissions: [...req.adminPermissions],
    });
  });

  app.get('/api/admin/overview', requirePermission('opportunities.read'), async (_req, res) => {
    const [
      usersCount,
      foundersCount,
      investorsCount,
      mentorsCount,
      startupsCount,
      opportunitiesPublished,
      opportunitiesDraft,
      opportunitiesArchived,
      grantsCount,
      blogPublished,
      blogDraft,
      contentPublished,
      storiesPublished,
      storiesDraft,
      opportunityRows,
      auditRows,
    ] = await Promise.all([
      count('users', {}),
      count('users', { role: 'founder' }),
      count('users', { role: 'investor' }),
      count('users', { role: { $in: ['mentor', 'expert'] } }),
      count('startup_profiles', {}),
      count('opportunities', { status: 'PUBLISHED' }),
      count('opportunities', { status: 'DRAFT' }),
      count('opportunities', { status: 'ARCHIVED' }),
      count('opportunities', { type: 'grant' }),
      count('blog_posts', { status: 'PUBLISHED' }),
      count('blog_posts', { status: 'DRAFT' }),
      count('content_items', { status: 'PUBLISHED' }),
      count('founder_stories', { published: 1 }),
      count('founder_stories', { published: 0 }),
      find('opportunities', {}, { projection: { status: 1, type: 1 } }),
      find('audit_logs', {}, { sort: { created_at: -1 }, limit: 20 }),
    ]);

    const recentAudit = auditRows.map((r) => ({
      ...withoutMongoId(r),
      metadata: parseJson(r.metadata_json, {}),
    }));

    res.json({
      counts: {
        users: usersCount,
        founders: foundersCount,
        investors: investorsCount,
        mentors: mentorsCount,
        startups: startupsCount,
        opportunitiesPublished,
        opportunitiesDraft,
        opportunitiesArchived,
        grants: grantsCount,
        blogPublished,
        blogDraft,
        contentPublished,
        storiesPublished,
        storiesDraft,
      },
      opportunitiesByStatus: groupCountRows(opportunityRows, 'status'),
      opportunitiesByType: groupCountRows(opportunityRows, 'type'),
      recentAudit,
      integrations: {
        ai: { configured: getAiProviderStatus().configured },
        email: { configured: getEmailProviderConfig().configured },
        calendar: { configured: getCalendarConfigStatus().configured },
      },
    });
  });

  // ---- Curated opportunity content (one collection, many admin views) ----
  registerOpportunityResource(app, {
    basePath: '/api/admin/opportunities', type: null, perm: 'opportunities', actionPrefix: 'OPPORTUNITY',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/grants', type: 'grant', perm: 'grants', actionPrefix: 'GRANT',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/accelerators', type: 'accelerator', perm: 'opportunities', actionPrefix: 'ACCELERATOR',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/incubators', type: 'incubator', perm: 'opportunities', actionPrefix: 'INCUBATOR',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/programs', type: 'program', perm: 'opportunities', actionPrefix: 'PROGRAM',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/investors', type: 'investor', perm: 'investors', actionPrefix: 'INVESTOR',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/mentors', type: 'mentor', perm: 'mentors', actionPrefix: 'MENTOR',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/schemes', type: 'government_scheme', perm: 'opportunities', actionPrefix: 'SCHEME',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/competitions', type: 'competition', perm: 'opportunities', actionPrefix: 'COMPETITION',
  });
  registerOpportunityResource(app, {
    basePath: '/api/admin/fellowships', type: 'fellowship', perm: 'opportunities', actionPrefix: 'FELLOWSHIP',
  });

  // ---- Blog posts ----
  app.get('/api/admin/blog-posts', requirePermission('blogs.read'), async (req, res) => {
    const { status, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (status) filter.status = String(status).toUpperCase();
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [{ title: matcher }, { excerpt: matcher }, { category: matcher }];
    }
    const total = await count('blog_posts', filter);
    const items = (await find('blog_posts', filter, { sort: { updated_at: -1 }, skip: offset, limit }))
      .map(mapBlog);
    res.json({ items, total, page, limit });
  });

  app.post('/api/admin/blog-posts', requirePermission('blogs.create'), async (req, res) => {
    const { data, error } = normalizeBlog(req.body || {});
    if (error) return res.status(400).json({ error });
    const existingSlug = await findOne('blog_posts', { slug: data.slug });
    if (existingSlug) return res.status(409).json({ error: 'Slug already exists.' });
    const now = nowIso();
    const id = newId('post');
    const status = data.status || 'DRAFT';
    await insertOne('blog_posts', {
      id,
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt || '',
      body: data.body || '',
      cover_image_url: data.cover_image_url || '',
      author_name: data.author_name || '',
      category: data.category || '',
      tags_json: data.tags_json || '[]',
      seo_title: data.seo_title || '',
      seo_description: data.seo_description || '',
      status,
      featured: data.featured ? 1 : 0,
      created_by: req.user.id,
      updated_by: req.user.id,
      created_at: now,
      updated_at: now,
      published_at: status === 'PUBLISHED' ? now : null,
    });
    await audit(req.user, 'BLOG_CREATED', 'blog_post', id, { status, slug: data.slug });
    const item = await findOne('blog_posts', { id });
    res.status(201).json({ item: mapBlog(item) });
  });

  app.get('/api/admin/blog-posts/:id', requirePermission('blogs.read'), async (req, res) => {
    const item = mapBlog(await findOne('blog_posts', { id: req.params.id }));
    if (!item) return res.status(404).json({ error: 'Blog post not found.' });
    res.json({ item });
  });

  app.patch('/api/admin/blog-posts/:id', requirePermission('blogs.update'), async (req, res) => {
    const existing = await findOne('blog_posts', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    const { data, error } = normalizeBlog(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    if (data.slug) {
      const slugOwner = await findOne('blog_posts', { slug: data.slug, id: { $ne: existing.id } });
      if (slugOwner) return res.status(409).json({ error: 'Slug already exists.' });
    }
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    await updateOne('blog_posts', { id: existing.id }, {
      $set: {
        title: next.title,
        slug: next.slug,
        excerpt: next.excerpt,
        body: next.body,
        cover_image_url: next.cover_image_url,
        author_name: next.author_name,
        category: next.category,
        tags_json: next.tags_json,
        seo_title: next.seo_title,
        seo_description: next.seo_description,
        status: next.status,
        featured: next.featured,
        updated_by: next.updated_by,
        updated_at: next.updated_at,
        published_at: next.published_at,
      },
    });
    await audit(req.user, 'BLOG_UPDATED', 'blog_post', existing.id, { status: next.status });
    const item = await findOne('blog_posts', { id: existing.id });
    res.json({ item: mapBlog(item) });
  });

  async function setBlogStatus(req, res, status, action) {
    const existing = await findOne('blog_posts', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    const now = nowIso();
    await updateOne('blog_posts', { id: existing.id }, {
      $set: {
        status,
        updated_at: now,
        updated_by: req.user.id,
        published_at: status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at,
      },
    });
    await audit(req.user, action, 'blog_post', existing.id, { from: existing.status, to: status });
    const item = await findOne('blog_posts', { id: existing.id });
    res.json({ item: mapBlog(item) });
  }

  app.post('/api/admin/blog-posts/:id/publish', requirePermission('blogs.publish'), async (req, res) => setBlogStatus(req, res, 'PUBLISHED', 'BLOG_PUBLISHED'));
  app.post('/api/admin/blog-posts/:id/unpublish', requirePermission('blogs.publish'), async (req, res) => setBlogStatus(req, res, 'DRAFT', 'BLOG_UNPUBLISHED'));
  app.post('/api/admin/blog-posts/:id/archive', requirePermission('blogs.publish'), async (req, res) => setBlogStatus(req, res, 'ARCHIVED', 'BLOG_ARCHIVED'));
  app.delete('/api/admin/blog-posts/:id', requirePermission('blogs.delete'), async (req, res) => {
    const existing = await findOne('blog_posts', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    await deleteOne('blog_posts', { id: existing.id });
    await audit(req.user, 'BLOG_DELETED', 'blog_post', existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Founder Stories (public reel carousel; content permissions) ----
  app.get('/api/admin/founder-stories', requirePermission('content.read'), async (req, res) => {
    const { status, q, featured } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (status === 'PUBLISHED') filter.published = 1;
    if (status === 'DRAFT') filter.published = 0;
    if (featured !== undefined) filter.featured = asBool(featured) ? 1 : 0;
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [
        { title: matcher },
        { founder_name: matcher },
        { startup_name: matcher },
        { description: matcher },
      ];
    }
    const total = await count('founder_stories', filter);
    const items = (await find('founder_stories', filter, {
      sort: { display_order: 1, updated_at: -1 }, skip: offset, limit,
    })).map(mapStory);
    res.json({ items, total, page, limit });
  });

  app.post('/api/admin/founder-stories', requirePermission('content.update'), async (req, res) => {
    const { data, error } = normalizeStory(req.body || {});
    if (error) return res.status(400).json({ error });
    if (!data.video_doc_id) {
      return res.status(400).json({ error: 'A founder-story reel video upload is required.' });
    }
    try {
      await Promise.all([
        assertStoryMediaOwned(req.user.id, data.video_doc_id, ['story_video']),
        assertStoryMediaOwned(req.user.id, data.thumbnail_doc_id, ['story_thumbnail']),
        assertStoryMediaOwned(req.user.id, data.profile_image_doc_id, ['story_profile']),
      ]);
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message, code: err.code });
    }
    const now = nowIso();
    const id = newId('story');
    await insertOne('founder_stories', {
      id,
      title: data.title,
      founder_name: data.founder_name || '',
      founder_handle: data.founder_handle || '',
      startup_name: data.startup_name || '',
      description: data.description || '',
      category: data.category || 'FOUNDERS',
      tags_json: data.tags_json || '[]',
      video_doc_id: data.video_doc_id,
      thumbnail_doc_id: data.thumbnail_doc_id || null,
      profile_image_doc_id: data.profile_image_doc_id || null,
      cta_url: data.cta_url || '',
      social_url: data.social_url || '',
      location: data.location || '',
      display_order: data.display_order || 0,
      featured: data.featured ? 1 : 0,
      published: data.published ? 1 : 0,
      created_by: req.user.id,
      updated_by: req.user.id,
      created_at: now,
      updated_at: now,
      published_at: data.published ? now : null,
    });
    await audit(req.user, 'STORY_CREATED', 'founder_story', id, { published: data.published ? 1 : 0 });
    const item = await findOne('founder_stories', { id });
    res.status(201).json({ item: mapStory(item) });
  });

  app.get('/api/admin/founder-stories/:id', requirePermission('content.read'), async (req, res) => {
    const item = mapStory(await findOne('founder_stories', { id: req.params.id }));
    if (!item) return res.status(404).json({ error: 'Founder story not found.' });
    res.json({ item });
  });

  app.patch('/api/admin/founder-stories/:id', requirePermission('content.update'), async (req, res) => {
    const existing = await findOne('founder_stories', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Founder story not found.' });
    const { data, error } = normalizeStory(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    try {
      await Promise.all([
        assertStoryMediaOwned(req.user.id, data.video_doc_id, ['story_video']),
        assertStoryMediaOwned(req.user.id, data.thumbnail_doc_id, ['story_thumbnail']),
        assertStoryMediaOwned(req.user.id, data.profile_image_doc_id, ['story_profile']),
      ]);
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message, code: err.code });
    }
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.published === 1 && !existing.published_at) next.published_at = nowIso();
    if (data.published === 0) next.published_at = existing.published_at;
    // Replacing media frees the previous GridFS file immediately.
    for (const [field, docId] of [
      ['video_doc_id', existing.video_doc_id],
      ['thumbnail_doc_id', existing.thumbnail_doc_id],
      ['profile_image_doc_id', existing.profile_image_doc_id],
    ]) {
      if (data[field] && data[field] !== docId) {
        const doc = docId ? await findDocument('uploaded_documents', { id: docId }) : null;
        if (doc) {
          await deleteObject(doc.gridfs_file_id).catch(() => {});
          await deleteOne('uploaded_documents', { id: docId });
        }
      }
    }
    await updateOne('founder_stories', { id: existing.id }, {
      $set: {
        title: next.title,
        founder_name: next.founder_name,
        founder_handle: next.founder_handle,
        startup_name: next.startup_name,
        description: next.description,
        category: next.category,
        tags_json: next.tags_json,
        video_doc_id: next.video_doc_id,
        thumbnail_doc_id: next.thumbnail_doc_id,
        profile_image_doc_id: next.profile_image_doc_id,
        cta_url: next.cta_url,
        social_url: next.social_url,
        location: next.location,
        display_order: next.display_order,
        featured: next.featured,
        published: next.published,
        updated_by: next.updated_by,
        updated_at: next.updated_at,
        published_at: next.published_at,
      },
    });
    await audit(req.user, 'STORY_UPDATED', 'founder_story', existing.id, { published: next.published });
    const item = await findOne('founder_stories', { id: existing.id });
    res.json({ item: mapStory(item) });
  });

  async function setStoryPublished(req, res, published, action) {
    const existing = await findOne('founder_stories', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Founder story not found.' });
    const now = nowIso();
    await updateOne('founder_stories', { id: existing.id }, {
      $set: {
        published,
        updated_at: now,
        updated_by: req.user.id,
        published_at: published ? (existing.published_at || now) : existing.published_at,
      },
    });
    await audit(req.user, action, 'founder_story', existing.id, { from: existing.published, to: published });
    const item = await findOne('founder_stories', { id: existing.id });
    res.json({ item: mapStory(item) });
  }

  app.post('/api/admin/founder-stories/:id/publish', requirePermission('content.update'), async (req, res) => setStoryPublished(req, res, 1, 'STORY_PUBLISHED'));
  app.post('/api/admin/founder-stories/:id/unpublish', requirePermission('content.update'), async (req, res) => setStoryPublished(req, res, 0, 'STORY_UNPUBLISHED'));
  app.post('/api/admin/founder-stories/:id/feature', requirePermission('content.update'), async (req, res) => {
    const existing = await findOne('founder_stories', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Founder story not found.' });
    const featured = asBool(req.body?.featured) ? 1 : 0;
    await updateOne('founder_stories', { id: existing.id }, {
      $set: { featured, updated_at: nowIso(), updated_by: req.user.id },
    });
    await audit(req.user, featured ? 'STORY_FEATURED' : 'STORY_UNFEATURED', 'founder_story', existing.id);
    const item = await findOne('founder_stories', { id: existing.id });
    res.json({ item: mapStory(item) });
  });
  app.post('/api/admin/founder-stories/reorder', requirePermission('content.update'), async (req, res) => {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
    if (orderedIds.length === 0) return res.status(400).json({ error: 'orderedIds is required.' });
    const rows = await find('founder_stories', {});
    const known = new Set(rows.map((r) => r.id));
    if (!orderedIds.every((id) => known.has(id))) {
      return res.status(400).json({ error: 'Unknown founder story id in reorder list.' });
    }
    for (let idx = 0; idx < orderedIds.length; idx += 1) {
      await updateOne('founder_stories', { id: orderedIds[idx] }, {
        $set: { display_order: idx, updated_at: nowIso(), updated_by: req.user.id },
      });
    }
    await audit(req.user, 'STORY_REORDERED', 'founder_story', orderedIds[0], { count: orderedIds.length });
    const items = (await find('founder_stories', {}, {
      sort: { display_order: 1, updated_at: -1 }, limit: 100,
    })).map(mapStory);
    res.json({ items });
  });
  app.delete('/api/admin/founder-stories/:id', requirePermission('content.update'), async (req, res) => {
    const existing = await findOne('founder_stories', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Founder story not found.' });
    await deleteStoryMedia(existing);
    await deleteOne('founder_stories', { id: existing.id });
    await audit(req.user, 'STORY_DELETED', 'founder_story', existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Site content ----
  app.get('/api/admin/content', requirePermission('content.read'), async (req, res) => {
    const { kind, status, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (kind) filter.kind = String(kind).toLowerCase();
    if (status) filter.status = String(status).toUpperCase();
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [{ title: matcher }, { body: matcher }];
    }
    const total = await count('content_items', filter);
    const items = (await find('content_items', filter, {
      sort: { featured: -1, sort_order: 1, updated_at: -1 }, skip: offset, limit,
    })).map(mapContent);
    res.json({ items, total, page, limit });
  });

  app.post('/api/admin/content', requirePermission('content.update'), async (req, res) => {
    const { data, error } = normalizeContent(req.body || {});
    if (error) return res.status(400).json({ error });
    const now = nowIso();
    const id = newId('cnt');
    const status = data.status || 'DRAFT';
    await insertOne('content_items', {
      id,
      kind: data.kind || 'announcement',
      title: data.title,
      body: data.body || '',
      url: data.url || '',
      image_url: data.image_url || '',
      reference_type: data.reference_type || '',
      reference_id: data.reference_id || '',
      status,
      featured: data.featured ? 1 : 0,
      sort_order: data.sort_order || 0,
      created_by: req.user.id,
      updated_by: req.user.id,
      created_at: now,
      updated_at: now,
      published_at: status === 'PUBLISHED' ? now : null,
    });
    await audit(req.user, 'CONTENT_CREATED', 'content_item', id, { kind: data.kind, status });
    const item = await findOne('content_items', { id });
    res.status(201).json({ item: mapContent(item) });
  });

  app.get('/api/admin/content/:id', requirePermission('content.read'), async (req, res) => {
    const item = mapContent(await findOne('content_items', { id: req.params.id }));
    if (!item) return res.status(404).json({ error: 'Content item not found.' });
    res.json({ item });
  });

  app.patch('/api/admin/content/:id', requirePermission('content.update'), async (req, res) => {
    const existing = await findOne('content_items', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    const { data, error } = normalizeContent(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    if (data.status && data.status !== 'PUBLISHED') next.published_at = existing.published_at;
    await updateOne('content_items', { id: existing.id }, {
      $set: {
        kind: next.kind,
        title: next.title,
        body: next.body,
        url: next.url,
        image_url: next.image_url,
        reference_type: next.reference_type,
        reference_id: next.reference_id,
        status: next.status,
        featured: next.featured,
        sort_order: next.sort_order,
        updated_by: next.updated_by,
        updated_at: next.updated_at,
        published_at: next.published_at,
      },
    });
    await audit(req.user, 'CONTENT_UPDATED', 'content_item', existing.id, { status: next.status });
    const item = await findOne('content_items', { id: existing.id });
    res.json({ item: mapContent(item) });
  });

  async function setContentStatus(req, res, status, action) {
    const existing = await findOne('content_items', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    const now = nowIso();
    await updateOne('content_items', { id: existing.id }, {
      $set: {
        status,
        updated_at: now,
        updated_by: req.user.id,
        published_at: status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at,
      },
    });
    await audit(req.user, action, 'content_item', existing.id, { from: existing.status, to: status });
    const item = await findOne('content_items', { id: existing.id });
    res.json({ item: mapContent(item) });
  }

  app.post('/api/admin/content/:id/publish', requirePermission('content.update'), async (req, res) => setContentStatus(req, res, 'PUBLISHED', 'CONTENT_PUBLISHED'));
  app.post('/api/admin/content/:id/unpublish', requirePermission('content.update'), async (req, res) => setContentStatus(req, res, 'DRAFT', 'CONTENT_UNPUBLISHED'));
  app.post('/api/admin/content/:id/archive', requirePermission('content.update'), async (req, res) => setContentStatus(req, res, 'ARCHIVED', 'CONTENT_ARCHIVED'));
  app.delete('/api/admin/content/:id', requirePermission('content.update'), async (req, res) => {
    const existing = await findOne('content_items', { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    await deleteOne('content_items', { id: existing.id });
    await audit(req.user, 'CONTENT_DELETED', 'content_item', existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Users (safe fields only — never password hashes, tokens, or secrets) ----
  app.get('/api/admin/users', requirePermission('users.read'), async (req, res) => {
    const { role, q, status } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (role) filter.role = String(role).toLowerCase();
    if (status) filter.account_status = String(status).toLowerCase();
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [{ full_name: matcher }, { email: matcher }];
    }
    const total = await count('users', filter);
    const rows = await find('users', filter, { sort: { created_at: -1 }, skip: offset, limit });
    res.json({ items: await Promise.all(rows.map(safeUserRow)), total, page, limit });
  });

  app.get('/api/admin/users/:id', requirePermission('users.read'), async (req, res) => {
    const row = await findOne('users', { id: req.params.id });
    if (!row) return res.status(404).json({ error: 'User not found.' });
    res.json({ item: await safeUserRow(row) });
  });

  app.patch('/api/admin/users/:id', requirePermission('users.update'), async (req, res) => {
    const target = await findOne('users', { id: req.params.id });
    if (!target) return res.status(404).json({ error: 'User not found.' });
    const updates = {};
    if (req.body.account_status !== undefined) {
      const status = asText(req.body.account_status, 20).toLowerCase();
      if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Invalid account status.' });
      if (target.id === req.user.id && status !== 'active') return res.status(400).json({ error: 'You cannot suspend your own account.' });
      updates.account_status = status;
    }
    if (req.body.role !== undefined) {
      // Never allow self role changes. Only admin/super_admin may change roles.
      const nextRole = asText(req.body.role, 30).toLowerCase();
      if (!USER_ROLES.has(nextRole)) return res.status(400).json({ error: 'Invalid role.' });
      if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own role.' });
      if (!['admin', 'super_admin'].includes(req.user.role)) return res.status(403).json({ error: 'Only an admin can change roles.' });
      updates.role = nextRole;
    }
    if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No valid updates.' });
    await updateOne('users', { id: target.id }, {
      $set: { ...updates, updated_at: nowIso() },
    });
    await audit(req.user, 'USER_UPDATED', 'user', target.id, updates);
    const row = await findOne('users', { id: target.id });
    res.json({ item: await safeUserRow(row) });
  });

  // ---- Founders / startups ----
  app.get('/api/admin/founders', requirePermission('founders.read'), async (req, res) => {
    const { q, status } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = { role: 'founder' };
    if (status) filter.account_status = String(status).toLowerCase();
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [{ full_name: matcher }, { email: matcher }];
    }
    const total = await count('users', filter);
    const users = await find('users', filter, { sort: { created_at: -1 }, skip: offset, limit });
    const rows = await Promise.all(users.map(async (u) => {
      const fp = await findOne('founder_profiles', { user_id: u.id });
      const sp = await findOne('startup_profiles', { owner_user_id: u.id });
      return {
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        account_status: u.account_status,
        onboarding_completed: u.onboarding_completed,
        created_at: u.created_at,
        updated_at: u.updated_at,
        bio: fp?.bio ?? null,
        city: fp?.city ?? null,
        state: fp?.state ?? null,
        looking_for_json: fp?.looking_for_json ?? null,
        startup_id: sp?.id ?? null,
        startup_name: sp?.name ?? null,
        startup_industry: sp?.industry ?? null,
        startup_stage: sp?.funding_stage ?? null,
        startup_verified: sp?.is_verified ?? null,
        verification_status: sp?.verification_status ?? null,
        startup_featured: sp?.featured ?? null,
        lookingFor: parseJson(fp?.looking_for_json, []),
        startupVerified: Boolean(sp?.is_verified),
        startupFeatured: Boolean(sp?.featured),
      };
    }));
    res.json({ items: rows, total, page, limit });
  });

  app.get('/api/admin/founders/:id', requirePermission('founders.read'), async (req, res) => {
    const user = await findOne('users', { id: req.params.id, role: 'founder' });
    if (!user) return res.status(404).json({ error: 'Founder not found.' });
    const startups = await find('startup_profiles', { owner_user_id: user.id }, {
      sort: { updated_at: -1 }, limit: 1,
    });
    const startup = startups[0] || null;
    const founderProfile = await findOne('founder_profiles', { user_id: user.id });
    res.json({
      item: {
        ...(await safeUserRow(user)),
        founderProfile: withoutMongoId(founderProfile),
        startup: startup ? {
          ...withoutMongoId(startup),
          teamMembers: parseJson(startup.team_members_json, []),
          techCategories: parseJson(startup.tech_categories_json, []),
        } : null,
      },
    });
  });

  app.patch('/api/admin/founders/:id', requirePermission('founders.update'), async (req, res) => {
    const user = await findOne('users', { id: req.params.id, role: 'founder' });
    if (!user) return res.status(404).json({ error: 'Founder not found.' });
    const { accountStatus, featured, verificationStatus } = req.body || {};
    const updates = {};
    if (accountStatus !== undefined) {
      const status = asText(accountStatus, 20).toLowerCase();
      if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Invalid account status.' });
      updates.account_status = status;
    }
    if (featured !== undefined) updates.featured = asBool(featured) ? 1 : 0;
    if (verificationStatus !== undefined) {
      if (!['Verified', 'Rejected', 'User submitted'].includes(asText(verificationStatus, 40))) {
        return res.status(400).json({ error: 'Invalid verification status.' });
      }
      updates.verification_status = asText(verificationStatus, 40);
      updates.is_verified = updates.verification_status === 'Verified' ? 1 : 0;
    }
    const keys = Object.keys(updates);
    if (keys.length === 0) return res.status(400).json({ error: 'No valid updates.' });
    const startupKeys = keys.filter((k) => k !== 'account_status');
    const userKeys = keys.filter((k) => k === 'account_status');
    if (userKeys.length) {
      await updateOne('users', { id: user.id }, {
        $set: { account_status: updates.account_status, updated_at: nowIso() },
      });
    }
    if (startupKeys.length) {
      const startupUpdates = Object.fromEntries(startupKeys.map((k) => [k, updates[k]]));
      await updateMany('startup_profiles', { owner_user_id: user.id }, {
        $set: { ...startupUpdates, updated_at: nowIso() },
      });
    }
    await audit(req.user, 'FOUNDER_UPDATED', 'user', user.id, updates);
    res.json({ ok: true, updates });
  });

  app.patch('/api/admin/startups/:id/verify', requirePermission('founders.update'), async (req, res) => {
    const { status, note = '' } = req.body || {};
    if (!['Verified', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Verified or Rejected.' });
    }
    const now = nowIso();
    await updateOne('startup_profiles', { id: req.params.id }, {
      $set: {
        is_verified: status === 'Verified' ? 1 : 0,
        verification_status: status === 'Verified' ? 'Admin Verified' : 'Rejected',
        verification_note: asText(note, 1000),
        last_verified_at: now.slice(0, 10),
        is_reported: 0,
        updated_at: now,
      },
    });
    await audit(req.user, `STARTUP_${status.toUpperCase()}`, 'startup', req.params.id, { note: asText(note, 1000) });
    res.json({ ok: true });
  });

  app.patch('/api/admin/investors/:userId/verify', requirePermission('investors.update'), async (req, res) => {
    const verified = asBool(req.body?.verified) ? 1 : 0;
    await updateMany('investor_profiles', { user_id: req.params.userId }, {
      $set: { is_verified: verified },
    });
    await audit(req.user, verified ? 'INVESTOR_VERIFIED' : 'INVESTOR_UNVERIFIED', 'investor', req.params.userId);
    res.json({ ok: true });
  });

  // ---- Audit log ----
  app.get('/api/admin/audit-log', requirePermission('audit.read'), async (req, res) => {
    const { action, targetType, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const filter = {};
    if (action) filter.action = like(String(action));
    if (targetType) filter.target_type = String(targetType).toLowerCase();
    if (q) {
      const matcher = like(String(q).trim());
      filter.$or = [{ action: matcher }, { target_id: matcher }, { actor_role: matcher }];
    }
    const total = await count('audit_logs', filter);
    const items = (await find('audit_logs', filter, { sort: { created_at: -1 }, skip: offset, limit }))
      .map((r) => ({ ...withoutMongoId(r), metadata: parseJson(r.metadata_json, {}) }));
    res.json({ items, total, page, limit });
  });

  // ---- Permission grants (super admin only) ----
  app.get('/api/admin/permissions', requirePermission('settings.read'), async (_req, res) => {
    const grantRows = await find('admin_permissions', {}, { sort: { user_id: 1, permission: 1 } });
    const rows = grantRows.map((r) => ({
      user_id: r.user_id,
      permission: r.permission,
      granted_by: r.granted_by,
      created_at: r.created_at,
    }));
    const userRows = await find('users', {}, { sort: { full_name: 1 } });
    const byUser = userRows.map((r) => ({
      id: r.id,
      full_name: r.full_name,
      email: r.email,
      role: r.role,
    }));
    res.json({ available: ADMIN_PERMISSIONS, grants: rows, users: byUser });
  });

  app.post('/api/admin/permissions/:userId/:permission', requirePermission('settings.update'), async (req, res) => {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a super admin can grant permissions.' });
    }
    const { userId, permission } = req.params;
    if (!ADMIN_PERMISSIONS.includes(permission)) return res.status(400).json({ error: 'Invalid permission.' });
    const user = await findOne('users', { id: userId });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const existing = await findOne('admin_permissions', { user_id: userId, permission });
    if (!existing) {
      await insertOne('admin_permissions', {
        id: newId('perm'),
        user_id: userId,
        permission,
        granted_by: req.user.id,
        created_at: nowIso(),
      });
    }
    await audit(req.user, 'PERMISSION_GRANTED', 'user', userId, { permission });
    res.status(201).json({ ok: true });
  });

  app.delete('/api/admin/permissions/:userId/:permission', requirePermission('settings.update'), async (req, res) => {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a super admin can revoke permissions.' });
    }
    const { userId, permission } = req.params;
    await deleteMany('admin_permissions', { user_id: userId, permission });
    await audit(req.user, 'PERMISSION_REVOKED', 'user', userId, { permission });
    res.json({ ok: true });
  });

  // ---- Data sources & email retry (legacy admin tools) ----
  app.post('/api/admin/data-sources', requirePermission('content.update'), async (req, res) => {
    const { sourceName, sourceUrl, provenanceType, limitations = '' } = req.body || {};
    if (!asText(sourceName) || !asText(sourceUrl) || !asText(provenanceType)) {
      return res.status(400).json({ error: 'Source name, URL, and provenance type are required.' });
    }
    const now = nowIso();
    const id = newId('src');
    await insertOne('data_sources', {
      id,
      source_name: asText(sourceName),
      source_url: asText(sourceUrl),
      provenance_type: asText(provenanceType),
      limitations: asText(limitations),
      retrieved_at: now,
      last_verified_at: now.slice(0, 10),
    });
    await audit(req.user, 'DATA_SOURCE_CREATED', 'data_source', id);
    res.status(201).json({ id });
  });

  app.post('/api/admin/email-logs/:id/retry', requirePermission('settings.update'), async (req, res) => {
    const log = await findOne('email_logs', { id: req.params.id });
    if (!log) return res.status(404).json({ error: 'Email log not found.' });
    const retryRes = await sendTransactionalEmail({
      userId: log.user_id,
      eventType: log.event_type,
      to: log.recipient_email,
      subject: log.subject,
      text: `Retry delivery for ${log.subject}. Please check your STUDYLF workspace notifications for details.`,
    });
    await updateOne('email_logs', { id: log.id }, {
      $inc: { attempt_count: 1 },
      $set: { updated_at: nowIso() },
    });
    await audit(req.user, 'EMAIL_RETRIED', 'email_log', log.id);
    res.json({ retryResult: retryRes });
  });
}
