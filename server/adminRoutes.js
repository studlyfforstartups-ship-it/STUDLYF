import crypto from 'node:crypto';
import { db } from './db.js';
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
const USER_ROLES = new Set([
  'founder', 'investor', 'mentor', 'expert', 'institution',
  'admin', 'super_admin', 'content_manager', 'moderator',
]);

function nowIso() {
  return new Date().toISOString();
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

function audit(actor, action, targetType, targetId, metadata = {}) {
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `aud-${crypto.randomUUID()}`,
    actor?.id || null,
    actor?.role || '',
    action,
    targetType,
    String(targetId ?? ''),
    JSON.stringify(metadata),
    nowIso()
  );
}

function mapOpportunity(row) {
  if (!row) return null;
  return { ...row, tags: parseJson(row.tags_json, []), featured: Boolean(row.featured) };
}

function mapBlog(row) {
  if (!row) return null;
  return { ...row, tags: parseJson(row.tags_json, []), featured: Boolean(row.featured) };
}

function mapContent(row) {
  if (!row) return null;
  return { ...row, featured: Boolean(row.featured) };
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

/**
 * All curated ecosystem content — grants, investors, accelerators, incubators,
 * programs and other opportunity types — lives in the SAME `opportunities`
 * table. These scoped endpoints are simply filtered views over that table, so
 * admin edits immediately change the public product with no duplicate data.
 */
function registerOpportunityResource(app, { basePath, type: fixedType, perm, actionPrefix }) {
  const list = (req, res) => {
    const { status, q, featured, dateFrom, dateTo } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = [];
    const params = [];
    if (fixedType) {
      where.push('type = ?');
      params.push(fixedType);
    } else if (req.query.type) {
      where.push('type = ?');
      params.push(String(req.query.type).toLowerCase());
    }
    if (status) {
      where.push('status = ?');
      params.push(String(status).toUpperCase());
    }
    if (featured !== undefined) {
      where.push('featured = ?');
      params.push(asBool(featured) ? 1 : 0);
    }
    if (q) {
      where.push('(title LIKE ? OR organization LIKE ? OR description LIKE ? OR industry LIKE ? OR location LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like, like, like, like);
    }
    if (dateFrom) {
      where.push('created_at >= ?');
      params.push(String(dateFrom));
    }
    if (dateTo) {
      where.push('created_at <= ?');
      params.push(String(dateTo));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sort = String(req.query.sort || 'updated');
    const orderBy = sort === 'title'
      ? 'title ASC'
      : sort === 'created'
        ? 'created_at DESC'
        : sort === 'deadline'
          ? 'deadline ASC'
          : 'featured DESC, updated_at DESC';
    const total = db.prepare(`SELECT COUNT(*) as count FROM opportunities ${whereSql}`).get(...params).count;
    const items = db.prepare(`
      SELECT * FROM opportunities ${whereSql}
      ORDER BY ${orderBy} LIMIT ? OFFSET ?
    `).all(...params, limit, offset).map(mapOpportunity);
    res.json({ items, total, page, limit });
  };

  const create = (req, res) => {
    const { data, error } = normalizeOpportunity(req.body || {}, { fixedType });
    if (error) return res.status(400).json({ error });
    const now = nowIso();
    const id = `opp-${crypto.randomUUID()}`;
    const status = data.status || 'DRAFT';
    db.prepare(`
      INSERT INTO opportunities (
        id, type, title, organization, description, category, logo_url, website, application_url,
        deadline, location, eligibility, startup_stage, industry, funding_info, tags_json,
        contact_info, source_reference, status, featured, created_by, updated_by, created_at, updated_at, published_at
      ) VALUES (@id,@type,@title,@organization,@description,@category,@logo_url,@website,@application_url,
        @deadline,@location,@eligibility,@startup_stage,@industry,@funding_info,@tags_json,
        @contact_info,@source_reference,@status,@featured,@created_by,@updated_by,@created_at,@updated_at,@published_at)
    `).run({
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
    audit(req.user, `${actionPrefix}_CREATED`, 'opportunity', id, { type: data.type, status });
    res.status(201).json({ item: mapOpportunity(db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id)) });
  };

  const read = (req, res) => {
    const item = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!item || (fixedType && item.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    res.json({ item: mapOpportunity(item) });
  };

  const update = (req, res) => {
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    const { data, error } = normalizeOpportunity(req.body || {}, { partial: true, fixedType });
    if (error) return res.status(400).json({ error });
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    if (data.status && data.status !== 'PUBLISHED') next.published_at = existing.published_at;
    db.prepare(`
      UPDATE opportunities SET
        type=@type, title=@title, organization=@organization, description=@description, category=@category,
        logo_url=@logo_url, website=@website, application_url=@application_url, deadline=@deadline, location=@location,
        eligibility=@eligibility, startup_stage=@startup_stage, industry=@industry, funding_info=@funding_info,
        tags_json=@tags_json, contact_info=@contact_info, source_reference=@source_reference, status=@status,
        featured=@featured, updated_by=@updated_by, updated_at=@updated_at, published_at=@published_at
      WHERE id=@id
    `).run({
      id: existing.id,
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
    });
    audit(req.user, `${actionPrefix}_UPDATED`, 'opportunity', existing.id, { status: next.status });
    res.json({ item: mapOpportunity(db.prepare('SELECT * FROM opportunities WHERE id = ?').get(existing.id)) });
  };

  const setStatus = (status, action) => (req, res) => {
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    const now = nowIso();
    db.prepare(`
      UPDATE opportunities SET status = ?, updated_at = ?, updated_by = ?, published_at = ? WHERE id = ?
    `).run(
      status,
      now,
      req.user.id,
      status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at,
      existing.id
    );
    audit(req.user, action, 'opportunity', existing.id, { from: existing.status, to: status });
    res.json({ item: mapOpportunity(db.prepare('SELECT * FROM opportunities WHERE id = ?').get(existing.id)) });
  };

  const remove = (req, res) => {
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!existing || (fixedType && existing.type !== fixedType)) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    db.prepare('DELETE FROM opportunities WHERE id = ?').run(existing.id);
    audit(req.user, `${actionPrefix}_DELETED`, 'opportunity', existing.id, { title: existing.title });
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

function safeUserRow(row) {
  if (!row) return null;
  const completion = completionReport(row);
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
  app.use('/api/admin', requireAuth, requireAdmin, (req, _res, next) => {
    req.adminPermissions = permissionsForUser(req.user);
    next();
  });

  app.get('/api/admin/me', (req, res) => {
    res.json({
      ok: true,
      admin: { id: req.user.id, role: req.user.role, email: req.user.email },
      permissions: [...req.adminPermissions],
    });
  });

  app.get('/api/admin/overview', requirePermission('opportunities.read'), (_req, res) => {
    const count = (sql, params = []) => db.prepare(sql).get(...params)?.count || 0;
    const opportunitiesByStatus = db.prepare(
      'SELECT status, COUNT(*) as count FROM opportunities GROUP BY status'
    ).all();
    const opportunitiesByType = db.prepare(
      'SELECT type, COUNT(*) as count FROM opportunities GROUP BY type'
    ).all();
    const recentAudit = db.prepare(
      'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 20'
    ).all().map((r) => ({ ...r, metadata: parseJson(r.metadata_json, {}) }));

    res.json({
      counts: {
        users: count('SELECT COUNT(*) as count FROM users'),
        founders: count("SELECT COUNT(*) as count FROM users WHERE role = 'founder'"),
        investors: count("SELECT COUNT(*) as count FROM users WHERE role = 'investor'"),
        mentors: count("SELECT COUNT(*) as count FROM users WHERE role IN ('mentor','expert')"),
        startups: count('SELECT COUNT(*) as count FROM startup_profiles'),
        opportunitiesPublished: count("SELECT COUNT(*) as count FROM opportunities WHERE status = 'PUBLISHED'"),
        opportunitiesDraft: count("SELECT COUNT(*) as count FROM opportunities WHERE status = 'DRAFT'"),
        opportunitiesArchived: count("SELECT COUNT(*) as count FROM opportunities WHERE status = 'ARCHIVED'"),
        grants: count("SELECT COUNT(*) as count FROM opportunities WHERE type = 'grant'"),
        blogPublished: count("SELECT COUNT(*) as count FROM blog_posts WHERE status = 'PUBLISHED'"),
        blogDraft: count("SELECT COUNT(*) as count FROM blog_posts WHERE status = 'DRAFT'"),
        contentPublished: count("SELECT COUNT(*) as count FROM content_items WHERE status = 'PUBLISHED'"),
      },
      opportunitiesByStatus,
      opportunitiesByType,
      recentAudit,
      integrations: {
        ai: { configured: getAiProviderStatus().configured },
        email: { configured: getEmailProviderConfig().configured },
        calendar: { configured: getCalendarConfigStatus().configured },
      },
    });
  });

  // ---- Curated opportunity content (one table, many admin views) ----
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
  app.get('/api/admin/blog-posts', requirePermission('blogs.read'), (req, res) => {
    const { status, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = [];
    const params = [];
    if (status) { where.push('status = ?'); params.push(String(status).toUpperCase()); }
    if (q) {
      where.push('(title LIKE ? OR excerpt LIKE ? OR category LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM blog_posts ${whereSql}`).get(...params).count;
    const items = db.prepare(`SELECT * FROM blog_posts ${whereSql} ORDER BY updated_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset).map(mapBlog);
    res.json({ items, total, page, limit });
  });

  app.post('/api/admin/blog-posts', requirePermission('blogs.create'), (req, res) => {
    const { data, error } = normalizeBlog(req.body || {});
    if (error) return res.status(400).json({ error });
    const existingSlug = db.prepare('SELECT id FROM blog_posts WHERE slug = ?').get(data.slug);
    if (existingSlug) return res.status(409).json({ error: 'Slug already exists.' });
    const now = nowIso();
    const id = `post-${crypto.randomUUID()}`;
    const status = data.status || 'DRAFT';
    db.prepare(`
      INSERT INTO blog_posts (id,title,slug,excerpt,body,cover_image_url,author_name,category,tags_json,seo_title,seo_description,status,featured,created_by,updated_by,created_at,updated_at,published_at)
      VALUES (@id,@title,@slug,@excerpt,@body,@cover_image_url,@author_name,@category,@tags_json,@seo_title,@seo_description,@status,@featured,@created_by,@updated_by,@created_at,@updated_at,@published_at)
    `).run({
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
    audit(req.user, 'BLOG_CREATED', 'blog_post', id, { status, slug: data.slug });
    res.status(201).json({ item: mapBlog(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(id)) });
  });

  app.get('/api/admin/blog-posts/:id', requirePermission('blogs.read'), (req, res) => {
    const item = mapBlog(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id));
    if (!item) return res.status(404).json({ error: 'Blog post not found.' });
    res.json({ item });
  });

  app.patch('/api/admin/blog-posts/:id', requirePermission('blogs.update'), (req, res) => {
    const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    const { data, error } = normalizeBlog(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    if (data.slug) {
      const slugOwner = db.prepare('SELECT id FROM blog_posts WHERE slug = ? AND id != ?').get(data.slug, existing.id);
      if (slugOwner) return res.status(409).json({ error: 'Slug already exists.' });
    }
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    db.prepare(`
      UPDATE blog_posts SET title=@title,slug=@slug,excerpt=@excerpt,body=@body,cover_image_url=@cover_image_url,
        author_name=@author_name,category=@category,tags_json=@tags_json,seo_title=@seo_title,seo_description=@seo_description,
        status=@status,featured=@featured,updated_by=@updated_by,updated_at=@updated_at,published_at=@published_at
      WHERE id=@id
    `).run({
      id: existing.id,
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
    });
    audit(req.user, 'BLOG_UPDATED', 'blog_post', existing.id, { status: next.status });
    res.json({ item: mapBlog(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(existing.id)) });
  });

  function setBlogStatus(req, res, status, action) {
    const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    const now = nowIso();
    db.prepare('UPDATE blog_posts SET status=?, updated_at=?, updated_by=?, published_at=? WHERE id=?')
      .run(status, now, req.user.id, status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at, existing.id);
    audit(req.user, action, 'blog_post', existing.id, { from: existing.status, to: status });
    res.json({ item: mapBlog(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(existing.id)) });
  }

  app.post('/api/admin/blog-posts/:id/publish', requirePermission('blogs.publish'), (req, res) => setBlogStatus(req, res, 'PUBLISHED', 'BLOG_PUBLISHED'));
  app.post('/api/admin/blog-posts/:id/unpublish', requirePermission('blogs.publish'), (req, res) => setBlogStatus(req, res, 'DRAFT', 'BLOG_UNPUBLISHED'));
  app.post('/api/admin/blog-posts/:id/archive', requirePermission('blogs.publish'), (req, res) => setBlogStatus(req, res, 'ARCHIVED', 'BLOG_ARCHIVED'));
  app.delete('/api/admin/blog-posts/:id', requirePermission('blogs.delete'), (req, res) => {
    const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Blog post not found.' });
    db.prepare('DELETE FROM blog_posts WHERE id = ?').run(existing.id);
    audit(req.user, 'BLOG_DELETED', 'blog_post', existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Site content ----
  app.get('/api/admin/content', requirePermission('content.read'), (req, res) => {
    const { kind, status, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = [];
    const params = [];
    if (kind) { where.push('kind = ?'); params.push(String(kind).toLowerCase()); }
    if (status) { where.push('status = ?'); params.push(String(status).toUpperCase()); }
    if (q) {
      where.push('(title LIKE ? OR body LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM content_items ${whereSql}`).get(...params).count;
    const items = db.prepare(`SELECT * FROM content_items ${whereSql} ORDER BY featured DESC, sort_order ASC, updated_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset).map(mapContent);
    res.json({ items, total, page, limit });
  });

  app.post('/api/admin/content', requirePermission('content.update'), (req, res) => {
    const { data, error } = normalizeContent(req.body || {});
    if (error) return res.status(400).json({ error });
    const now = nowIso();
    const id = `cnt-${crypto.randomUUID()}`;
    const status = data.status || 'DRAFT';
    db.prepare(`
      INSERT INTO content_items (id,kind,title,body,url,image_url,reference_type,reference_id,status,featured,sort_order,created_by,updated_by,created_at,updated_at,published_at)
      VALUES (@id,@kind,@title,@body,@url,@image_url,@reference_type,@reference_id,@status,@featured,@sort_order,@created_by,@updated_by,@created_at,@updated_at,@published_at)
    `).run({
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
    audit(req.user, 'CONTENT_CREATED', 'content_item', id, { kind: data.kind, status });
    res.status(201).json({ item: mapContent(db.prepare('SELECT * FROM content_items WHERE id = ?').get(id)) });
  });

  app.get('/api/admin/content/:id', requirePermission('content.read'), (req, res) => {
    const item = mapContent(db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id));
    if (!item) return res.status(404).json({ error: 'Content item not found.' });
    res.json({ item });
  });

  app.patch('/api/admin/content/:id', requirePermission('content.update'), (req, res) => {
    const existing = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    const { data, error } = normalizeContent(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    const next = { ...existing, ...data, updated_at: nowIso(), updated_by: req.user.id };
    if (data.status === 'PUBLISHED' && !existing.published_at) next.published_at = nowIso();
    if (data.status && data.status !== 'PUBLISHED') next.published_at = existing.published_at;
    db.prepare(`
      UPDATE content_items SET kind=@kind,title=@title,body=@body,url=@url,image_url=@image_url,
        reference_type=@reference_type,reference_id=@reference_id,status=@status,featured=@featured,
        sort_order=@sort_order,updated_by=@updated_by,updated_at=@updated_at,published_at=@published_at WHERE id=@id
    `).run({
      id: existing.id,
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
    });
    audit(req.user, 'CONTENT_UPDATED', 'content_item', existing.id, { status: next.status });
    res.json({ item: mapContent(db.prepare('SELECT * FROM content_items WHERE id = ?').get(existing.id)) });
  });

  function setContentStatus(req, res, status, action) {
    const existing = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    const now = nowIso();
    db.prepare('UPDATE content_items SET status=?, updated_at=?, updated_by=?, published_at=? WHERE id=?')
      .run(status, now, req.user.id, status === 'PUBLISHED' ? (existing.published_at || now) : existing.published_at, existing.id);
    audit(req.user, action, 'content_item', existing.id, { from: existing.status, to: status });
    res.json({ item: mapContent(db.prepare('SELECT * FROM content_items WHERE id = ?').get(existing.id)) });
  }

  app.post('/api/admin/content/:id/publish', requirePermission('content.update'), (req, res) => setContentStatus(req, res, 'PUBLISHED', 'CONTENT_PUBLISHED'));
  app.post('/api/admin/content/:id/unpublish', requirePermission('content.update'), (req, res) => setContentStatus(req, res, 'DRAFT', 'CONTENT_UNPUBLISHED'));
  app.post('/api/admin/content/:id/archive', requirePermission('content.update'), (req, res) => setContentStatus(req, res, 'ARCHIVED', 'CONTENT_ARCHIVED'));
  app.delete('/api/admin/content/:id', requirePermission('content.update'), (req, res) => {
    const existing = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Content item not found.' });
    db.prepare('DELETE FROM content_items WHERE id = ?').run(existing.id);
    audit(req.user, 'CONTENT_DELETED', 'content_item', existing.id, { title: existing.title });
    res.json({ ok: true });
  });

  // ---- Users (safe fields only — never password hashes, tokens, or secrets) ----
  app.get('/api/admin/users', requirePermission('users.read'), (req, res) => {
    const { role, q, status } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = [];
    const params = [];
    if (role) { where.push('role = ?'); params.push(String(role).toLowerCase()); }
    if (status) { where.push('account_status = ?'); params.push(String(status).toLowerCase()); }
    if (q) {
      where.push('(full_name LIKE ? OR email LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM users ${whereSql}`).get(...params).count;
    const rows = db.prepare(`SELECT * FROM users ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);
    res.json({ items: rows.map(safeUserRow), total, page, limit });
  });

  app.get('/api/admin/users/:id', requirePermission('users.read'), (req, res) => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'User not found.' });
    res.json({ item: safeUserRow(row) });
  });

  app.patch('/api/admin/users/:id', requirePermission('users.update'), (req, res) => {
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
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
    const sets = Object.keys(updates).map((k) => `${k} = @${k}`).join(', ');
    db.prepare(`UPDATE users SET ${sets}, updated_at = @updated_at WHERE id = @id`)
      .run({ ...updates, updated_at: nowIso(), id: target.id });
    audit(req.user, 'USER_UPDATED', 'user', target.id, updates);
    res.json({ item: safeUserRow(db.prepare('SELECT * FROM users WHERE id = ?').get(target.id)) });
  });

  // ---- Founders / startups ----
  app.get('/api/admin/founders', requirePermission('founders.read'), (req, res) => {
    const { q, status } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = ["u.role = 'founder'"];
    const params = [];
    if (status) { where.push('u.account_status = ?'); params.push(String(status).toLowerCase()); }
    if (q) {
      where.push('(u.full_name LIKE ? OR u.email LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const total = db.prepare(`SELECT COUNT(*) as count FROM users u ${whereSql}`).get(...params).count;
    const rows = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.account_status, u.onboarding_completed,
             u.created_at, u.updated_at, fp.bio, fp.city, fp.state, fp.looking_for_json,
             sp.id AS startup_id, sp.name AS startup_name, sp.industry AS startup_industry,
             sp.funding_stage AS startup_stage, sp.is_verified AS startup_verified,
             sp.verification_status, sp.featured AS startup_featured
      FROM users u
      LEFT JOIN founder_profiles fp ON fp.user_id = u.id
      LEFT JOIN startup_profiles sp ON sp.owner_user_id = u.id
      ${whereSql}
      ORDER BY u.created_at DESC LIMIT ? OFFSET ?
    `).all(...params, limit, offset).map((r) => ({
      ...r,
      lookingFor: parseJson(r.looking_for_json, []),
      startupVerified: Boolean(r.startup_verified),
      startupFeatured: Boolean(r.startup_featured),
    }));
    res.json({ items: rows, total, page, limit });
  });

  app.get('/api/admin/founders/:id', requirePermission('founders.read'), (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'founder'").get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Founder not found.' });
    const startup = db.prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1').get(user.id);
    res.json({
      item: {
        ...safeUserRow(user),
        founderProfile: db.prepare('SELECT * FROM founder_profiles WHERE user_id = ?').get(user.id) || null,
        startup: startup ? {
          ...startup,
          teamMembers: parseJson(startup.team_members_json, []),
          techCategories: parseJson(startup.tech_categories_json, []),
        } : null,
      },
    });
  });

  app.patch('/api/admin/founders/:id', requirePermission('founders.update'), (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'founder'").get(req.params.id);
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
      db.prepare(`UPDATE users SET account_status = @account_status, updated_at = @updated_at WHERE id = @id`)
        .run({ account_status: updates.account_status, updated_at: nowIso(), id: user.id });
    }
    if (startupKeys.length) {
      const sets = startupKeys.map((k) => `${k} = @${k}`).join(', ');
      db.prepare(`UPDATE startup_profiles SET ${sets}, updated_at = @updated_at WHERE owner_user_id = @id`)
        .run({ ...Object.fromEntries(startupKeys.map((k) => [k, updates[k]])), updated_at: nowIso(), id: user.id });
    }
    audit(req.user, 'FOUNDER_UPDATED', 'user', user.id, updates);
    res.json({ ok: true, updates });
  });

  app.patch('/api/admin/startups/:id/verify', requirePermission('founders.update'), (req, res) => {
    const { status, note = '' } = req.body || {};
    if (!['Verified', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Verified or Rejected.' });
    }
    const now = nowIso();
    db.prepare(`
      UPDATE startup_profiles SET is_verified = ?, verification_status = ?, verification_note = ?,
        last_verified_at = ?, is_reported = 0, updated_at = ? WHERE id = ?
    `).run(status === 'Verified' ? 1 : 0, status === 'Verified' ? 'Admin Verified' : 'Rejected', asText(note, 1000), now.slice(0, 10), now, req.params.id);
    audit(req.user, `STARTUP_${status.toUpperCase()}`, 'startup', req.params.id, { note: asText(note, 1000) });
    res.json({ ok: true });
  });

  app.patch('/api/admin/investors/:userId/verify', requirePermission('investors.update'), (req, res) => {
    const verified = asBool(req.body?.verified) ? 1 : 0;
    db.prepare('UPDATE investor_profiles SET is_verified = ? WHERE user_id = ?').run(verified, req.params.userId);
    audit(req.user, verified ? 'INVESTOR_VERIFIED' : 'INVESTOR_UNVERIFIED', 'investor', req.params.userId);
    res.json({ ok: true });
  });

  // ---- Audit log ----
  app.get('/api/admin/audit-log', requirePermission('audit.read'), (req, res) => {
    const { action, targetType, q } = req.query;
    const { limit, offset, page } = paged(req.query);
    const where = [];
    const params = [];
    if (action) { where.push('action LIKE ?'); params.push(`%${String(action)}%`); }
    if (targetType) { where.push('target_type = ?'); params.push(String(targetType).toLowerCase()); }
    if (q) {
      where.push('(action LIKE ? OR target_id LIKE ? OR actor_role LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM audit_logs ${whereSql}`).get(...params).count;
    const items = db.prepare(`SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset).map((r) => ({ ...r, metadata: parseJson(r.metadata_json, {}) }));
    res.json({ items, total, page, limit });
  });

  // ---- Permission grants (super admin only) ----
  app.get('/api/admin/permissions', requirePermission('settings.read'), (req, res) => {
    const rows = db.prepare('SELECT user_id, permission, granted_by, created_at FROM admin_permissions ORDER BY user_id, permission').all();
    const byUser = db.prepare('SELECT id, full_name, email, role FROM users ORDER BY full_name').all();
    res.json({ available: ADMIN_PERMISSIONS, grants: rows, users: byUser });
  });

  app.post('/api/admin/permissions/:userId/:permission', requirePermission('settings.update'), (req, res) => {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a super admin can grant permissions.' });
    }
    const { userId, permission } = req.params;
    if (!ADMIN_PERMISSIONS.includes(permission)) return res.status(400).json({ error: 'Invalid permission.' });
    const user = db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission, granted_by, created_at) VALUES (?, ?, ?, ?)')
      .run(userId, permission, req.user.id, nowIso());
    audit(req.user, 'PERMISSION_GRANTED', 'user', userId, { permission });
    res.status(201).json({ ok: true });
  });

  app.delete('/api/admin/permissions/:userId/:permission', requirePermission('settings.update'), (req, res) => {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a super admin can revoke permissions.' });
    }
    const { userId, permission } = req.params;
    db.prepare('DELETE FROM admin_permissions WHERE user_id = ? AND permission = ?').run(userId, permission);
    audit(req.user, 'PERMISSION_REVOKED', 'user', userId, { permission });
    res.json({ ok: true });
  });

  // ---- Data sources & email retry (legacy admin tools) ----
  app.post('/api/admin/data-sources', requirePermission('content.update'), (req, res) => {
    const { sourceName, sourceUrl, provenanceType, limitations = '' } = req.body || {};
    if (!asText(sourceName) || !asText(sourceUrl) || !asText(provenanceType)) {
      return res.status(400).json({ error: 'Source name, URL, and provenance type are required.' });
    }
    const now = nowIso();
    const id = `src-${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO data_sources (id, source_name, source_url, provenance_type, limitations, retrieved_at, last_verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, asText(sourceName), asText(sourceUrl), asText(provenanceType), asText(limitations), now, now.slice(0, 10));
    audit(req.user, 'DATA_SOURCE_CREATED', 'data_source', id);
    res.status(201).json({ id });
  });

  app.post('/api/admin/email-logs/:id/retry', requirePermission('settings.update'), async (req, res) => {
    const log = db.prepare('SELECT * FROM email_logs WHERE id = ?').get(req.params.id);
    if (!log) return res.status(404).json({ error: 'Email log not found.' });
    const retryRes = await sendTransactionalEmail({
      userId: log.user_id,
      eventType: log.event_type,
      to: log.recipient_email,
      subject: log.subject,
      text: `Retry delivery for ${log.subject}. Please check your STUDYLF workspace notifications for details.`,
    });
    db.prepare('UPDATE email_logs SET attempt_count = attempt_count + 1, updated_at = ? WHERE id = ?')
      .run(nowIso(), log.id);
    audit(req.user, 'EMAIL_RETRIED', 'email_log', log.id);
    res.json({ retryResult: retryRes });
  });
}
