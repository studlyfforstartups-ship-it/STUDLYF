import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, UPLOAD_DIR } from './db.js';
import { requireAuth, requireRole } from './auth.js';
import {
  isGridFsConfigured,
  openDocumentMediaStream,
  uploadDocumentMedia,
} from './services/gridfsStorage.js';
import { TEMPLATE_CATEGORY_LIST } from './templatesSeed.js';
import { applyTemplateVersion } from '../shared/templateContent.js';

const TEMPLATE_UPLOAD_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/markdown',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
]);

const templateFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (TEMPLATE_UPLOAD_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported template file type. Allowed: PDF, DOCX, PPTX, XLSX, CSV, MD, PNG, JPG, SVG, WEBP.'));
  },
});

const LEGAL_CATEGORIES = new Set([
  'HR Templates',
  'Company Structure',
  'Legal, Compliance & Investments',
]);

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

function safeFileName(name, fallback = 'template') {
  return String(name || fallback)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || fallback;
}

function detectFormatFromMime(mime, filename = '') {
  const lower = `${mime} ${filename}`.toLowerCase();
  if (lower.includes('pdf')) return 'PDF';
  if (lower.includes('wordprocessingml') || lower.endsWith('.docx')) return 'DOCX';
  if (lower.includes('presentationml') || lower.endsWith('.pptx')) return 'PPTX';
  if (lower.includes('spreadsheetml') || lower.endsWith('.xlsx')) return 'XLSX';
  if (lower.includes('csv')) return 'CSV';
  if (lower.includes('image/')) return 'Image';
  return 'Markdown';
}

function formatTemplateSummary(row, versionCount = 0) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    summary: row.summary || '',
    description: row.description || '',
    entityTypes: parseJsonArray(row.entity_types_json),
    startupStages: parseJsonArray(row.startup_stages_json),
    tags: parseJsonArray(row.tags_json),
    primaryFormat: row.primary_format || 'Markdown',
    isPopular: Boolean(row.is_popular),
    publishStatus: row.publish_status || 'Published',
    displayOrder: Number(row.display_order) || 0,
    downloadCount: Number(row.download_count) || 0,
    versionCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getTemplateVersions(templateId) {
  const files = await db
    .prepare('SELECT * FROM template_files WHERE template_id = ? ORDER BY created_at ASC')
    .all(templateId);

  const versions = [];
  for (const f of files) {
    let doc = null;
    if (f.document_id) {
      doc = await db
        .prepare('SELECT id, original_name, mime_type, size_bytes FROM uploaded_documents WHERE id = ?')
        .get(f.document_id);
    }
    versions.push({
      id: f.id,
      templateId: f.template_id,
      versionLabel: f.version_label || 'Standard',
      format: f.format || 'Markdown',
      documentId: f.document_id || null,
      hasFile: Boolean(doc),
      fileName: doc?.original_name || null,
      mimeType: doc?.mime_type || 'text/markdown; charset=utf-8',
      sizeBytes: doc?.size_bytes || null,
      externalPreviewUrl: f.external_preview_url || '',
      createdAt: f.created_at,
    });
  }
  return versions;
}

async function streamStoredDocument(doc, res, disposition = 'attachment') {
  const safeName = safeFileName(doc.original_name, 'template-file');
  res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (doc.gridfs_file_id) {
    const stream = openDocumentMediaStream(doc.gridfs_file_id);
    if (!stream) {
      return res.status(404).json({ error: 'Stored template file unavailable.' });
    }
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).json({ error: 'Failed to stream template file.' });
    });
    stream.pipe(res);
    return undefined;
  }

  const baseName = path.basename(doc.stored_name || '');
  const resolved = path.resolve(UPLOAD_DIR, baseName);
  const uploadRoot = path.resolve(UPLOAD_DIR) + path.sep;
  const assetDir = path.resolve(process.cwd(), 'server/assets/templates');
  const assetFallback = path.resolve(assetDir, baseName);
  const assetRoot = assetDir + path.sep;

  if (baseName && resolved.startsWith(uploadRoot) && fs.existsSync(resolved)) {
    fs.createReadStream(resolved).pipe(res);
    return undefined;
  }
  if (baseName && assetFallback.startsWith(assetRoot) && fs.existsSync(assetFallback)) {
    fs.createReadStream(assetFallback).pipe(res);
    return undefined;
  }
  return res.status(404).json({ error: 'Template file not found in storage.' });
}

export function registerTemplateRoutes(app, { audit }) {
  // 1. PUBLIC LIST: GET /api/templates
  app.get('/api/templates', async (req, res) => {
    const {
      category = '',
      q = '',
      entity = '',
      stage = '',
      format = '',
      popular = '',
      page = '1',
      limit = '100',
    } = req.query || {};

    const allPublished = await db
      .prepare(
        "SELECT * FROM templates WHERE publish_status = 'Published' ORDER BY is_popular DESC, display_order ASC, title ASC"
      )
      .all();

    const fileRows = await db.prepare('SELECT id, template_id FROM template_files').all();
    const versionCountByTpl = new Map();
    for (const fr of fileRows) {
      versionCountByTpl.set(fr.template_id, (versionCountByTpl.get(fr.template_id) || 0) + 1);
    }

    // Dynamic DB category counts & facet sets across all Published templates
    const categoryCounts = { All: allPublished.length };
    for (const cat of TEMPLATE_CATEGORY_LIST) categoryCounts[cat] = 0;

    const entitySet = new Set();
    const stageSet = new Set();
    const formatSet = new Set();

    const normalizedAll = allPublished.map((row) => {
      categoryCounts[row.category] = (categoryCounts[row.category] || 0) + 1;
      const item = formatTemplateSummary(row, versionCountByTpl.get(row.id) || 0);
      item.entityTypes.forEach((e) => entitySet.add(e));
      item.startupStages.forEach((s) => stageSet.add(s));
      if (item.primaryFormat) formatSet.add(item.primaryFormat);
      return item;
    });

    const catFilter = String(category || '').trim().toLowerCase();
    const qLower = String(q || '').trim().toLowerCase();
    const entityFilter = String(entity || '').trim().toLowerCase();
    const stageFilter = String(stage || '').trim().toLowerCase();
    const formatFilter = String(format || '').trim().toLowerCase();
    const popularOnly = popular === '1' || popular === 'true';

    const filtered = normalizedAll.filter((item) => {
      if (catFilter && catFilter !== 'all') {
        const catSlug = slugify(item.category);
        if (item.category.toLowerCase() !== catFilter && catSlug !== catFilter) {
          return false;
        }
      }
      if (popularOnly && !item.isPopular) return false;
      if (entityFilter && entityFilter !== 'all') {
        if (!item.entityTypes.some((e) => e.toLowerCase() === entityFilter || slugify(e) === entityFilter)) {
          return false;
        }
      }
      if (stageFilter && stageFilter !== 'all') {
        if (!item.startupStages.some((s) => s.toLowerCase() === stageFilter || slugify(s) === stageFilter)) {
          return false;
        }
      }
      if (formatFilter && formatFilter !== 'all') {
        if (item.primaryFormat.toLowerCase() !== formatFilter) return false;
      }
      if (qLower) {
        const hay = [
          item.title,
          item.summary,
          item.description,
          item.category,
          ...item.tags,
          ...item.entityTypes,
          ...item.startupStages,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
    const offset = (pageNum - 1) * limitNum;
    const paged = filtered.slice(offset, offset + limitNum);

    res.json({
      templates: paged,
      total: filtered.length,
      page: pageNum,
      limit: limitNum,
      categoryCounts,
      facets: {
        categories: TEMPLATE_CATEGORY_LIST,
        entities: Array.from(entitySet).sort(),
        stages: Array.from(stageSet),
        formats: Array.from(formatSet).sort(),
      },
    });
  });

  // 2. PUBLIC DETAIL: GET /api/templates/:slug
  app.get('/api/templates/:slug', async (req, res) => {
    const key = String(req.params.slug || '').trim();
    const row = await db
      .prepare(
        "SELECT * FROM templates WHERE (slug = ? OR id = ?) AND publish_status = 'Published'"
      )
      .get(key, key);

    if (!row) {
      return res.status(404).json({ error: 'Template not found.' });
    }

    const versions = await getTemplateVersions(row.id);
    const base = formatTemplateSummary(row, versions.length);

    // Related templates: prioritize same category, then shared tags
    const candidates = await db
      .prepare(
        "SELECT * FROM templates WHERE publish_status = 'Published' AND id != ? ORDER BY is_popular DESC, display_order ASC"
      )
      .all(row.id);

    const myTags = new Set(base.tags.map((t) => t.toLowerCase()));
    const scored = candidates
      .map((c) => {
        const cTags = parseJsonArray(c.tags_json);
        let score = c.category === row.category ? 10 : 0;
        for (const t of cTags) {
          if (myTags.has(String(t).toLowerCase())) score += 2;
        }
        return { row: c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => formatTemplateSummary(entry.row, 0));

    res.json({
      template: {
        ...base,
        howToUse: parseJsonArray(row.how_to_use_json),
        markdownContent: row.markdown_content || '',
        legalDisclaimer: LEGAL_CATEGORIES.has(row.category)
          ? 'Template for informational purposes only. Not legal advice. Review with a qualified professional before use.'
          : '',
        versions,
      },
      related: scored,
    });
  });

  // 3. PUBLIC SECURE DOWNLOAD: GET /api/templates/:slug/download
  app.get('/api/templates/:slug/download', async (req, res) => {
    const key = String(req.params.slug || '').trim();
    const { versionId = '' } = req.query || {};

    const row = await db
      .prepare(
        "SELECT * FROM templates WHERE (slug = ? OR id = ?) AND publish_status = 'Published'"
      )
      .get(key, key);

    if (!row) {
      return res.status(404).json({ error: 'Template not found.' });
    }

    let selectedVersion = null;
    if (versionId) {
      selectedVersion = await db
        .prepare('SELECT * FROM template_files WHERE id = ? AND template_id = ?')
        .get(String(versionId), row.id);
    } else {
      selectedVersion = await db
        .prepare('SELECT * FROM template_files WHERE template_id = ? AND document_id IS NOT NULL ORDER BY created_at ASC')
        .get(row.id);
    }

    await db
      .prepare('UPDATE templates SET download_count = COALESCE(download_count, 0) + 1 WHERE id = ?')
      .run(row.id);

    if (selectedVersion?.document_id) {
      const doc = await db
        .prepare('SELECT * FROM uploaded_documents WHERE id = ?')
        .get(selectedVersion.document_id);
      if (doc) {
        return streamStoredDocument(doc, res, 'attachment');
      }
    }

    const versionSuffix = selectedVersion?.version_label
      ? `-${slugify(selectedVersion.version_label)}`
      : '';
    const fileName = `${safeFileName(row.slug || row.id)}${versionSuffix}.md`;
    const rawBody = row.markdown_content || `# ${row.title}\n\n${row.summary || ''}\n`;
    const body = applyTemplateVersion(
      rawBody,
      selectedVersion ? { versionLabel: selectedVersion.version_label } : null,
      row
    );

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(body);
  });

  // 4. PUBLIC INLINE PREVIEW FOR UPLOADED PDF/IMAGE: GET /api/templates/:slug/preview
  app.get('/api/templates/:slug/preview', async (req, res) => {
    const key = String(req.params.slug || '').trim();
    const { versionId = '' } = req.query || {};

    const row = await db
      .prepare(
        "SELECT * FROM templates WHERE (slug = ? OR id = ?) AND publish_status = 'Published'"
      )
      .get(key, key);
    if (!row) return res.status(404).json({ error: 'Template not found.' });

    let fileRow = null;
    if (versionId) {
      fileRow = await db
        .prepare('SELECT * FROM template_files WHERE id = ? AND template_id = ?')
        .get(String(versionId), row.id);
    } else {
      fileRow = await db
        .prepare('SELECT * FROM template_files WHERE template_id = ? AND document_id IS NOT NULL ORDER BY created_at ASC')
        .get(row.id);
    }

    if (!fileRow?.document_id) {
      return res.status(404).json({ error: 'No uploaded preview document for this template.' });
    }
    const doc = await db
      .prepare('SELECT * FROM uploaded_documents WHERE id = ?')
      .get(fileRow.document_id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    return streamStoredDocument(doc, res, 'inline');
  });

  // ======================== ADMIN CMS ENDPOINTS ========================

  app.get('/api/admin/templates', requireAuth, requireRole('admin'), async (req, res) => {
    const rows = await db
      .prepare('SELECT * FROM templates ORDER BY display_order ASC, is_popular DESC, title ASC')
      .all();

    const templates = [];
    for (const row of rows) {
      const versions = await getTemplateVersions(row.id);
      templates.push({
        ...formatTemplateSummary(row, versions.length),
        howToUse: parseJsonArray(row.how_to_use_json),
        markdownContent: row.markdown_content || '',
        versions,
      });
    }
    res.json({ templates });
  });

  app.post('/api/admin/templates', requireAuth, requireRole('admin'), async (req, res) => {
    const {
      title,
      slug,
      category,
      summary = '',
      description = '',
      howToUse = [],
      entityTypes = [],
      startupStages = [],
      tags = [],
      primaryFormat = 'Markdown',
      markdownContent = '',
      isPopular = false,
      publishStatus = 'Draft',
      displayOrder = 0,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Template title is required.' });
    }
    if (!category || !String(category).trim()) {
      return res.status(400).json({ error: 'Template category is required.' });
    }

    const cleanSlug = slugify(slug || title);
    if (!cleanSlug) return res.status(400).json({ error: 'Valid template slug is required.' });

    const existing = await db.prepare('SELECT id FROM templates WHERE slug = ?').get(cleanSlug);
    if (existing) {
      return res.status(409).json({ error: 'A template with this slug already exists.' });
    }

    const id = `tpl-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const safeStatus = ['Published', 'Draft', 'Archived'].includes(publishStatus) ? publishStatus : 'Draft';

    await db
      .prepare(`
        INSERT INTO templates (
          id, slug, title, category, summary, description,
          how_to_use_json, entity_types_json, startup_stages_json, tags_json,
          primary_format, markdown_content, is_popular, publish_status,
          display_order, download_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        id,
        cleanSlug,
        String(title).trim(),
        String(category).trim(),
        String(summary || ''),
        String(description || ''),
        JSON.stringify(Array.isArray(howToUse) ? howToUse : []),
        JSON.stringify(Array.isArray(entityTypes) ? entityTypes : []),
        JSON.stringify(Array.isArray(startupStages) ? startupStages : []),
        JSON.stringify(Array.isArray(tags) ? tags : []),
        String(primaryFormat || 'Markdown'),
        String(markdownContent || ''),
        isPopular ? 1 : 0,
        safeStatus,
        Number.isFinite(Number(displayOrder)) ? Number(displayOrder) : 0,
        now,
        now
      );

    await audit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'TEMPLATE_CREATED',
      targetType: 'template',
      targetId: id,
      metadata: { slug: cleanSlug, publishStatus: safeStatus },
    });

    const created = await db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    res.status(201).json({
      template: {
        ...formatTemplateSummary(created, 0),
        howToUse: parseJsonArray(created.how_to_use_json),
        markdownContent: created.markdown_content || '',
        versions: [],
      },
    });
  });

  app.patch('/api/admin/templates/reorder', requireAuth, requireRole('admin'), async (req, res) => {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids array is required.' });
    }
    const now = new Date().toISOString();
    for (let i = 0; i < ids.length; i++) {
      await db
        .prepare('UPDATE templates SET display_order = ?, updated_at = ? WHERE id = ?')
        .run(i + 1, now, String(ids[i]));
    }
    await audit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'TEMPLATES_REORDERED',
      targetType: 'template',
      targetId: 'batch',
      metadata: { count: ids.length },
    });
    res.json({ ok: true });
  });

  app.patch('/api/admin/templates/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const { id } = req.params;
    const existing = await db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Template not found.' });

    const body = req.body || {};
    const nextSlug = body.slug ? slugify(body.slug) : existing.slug;
    if (nextSlug !== existing.slug) {
      const conflict = await db
        .prepare('SELECT id FROM templates WHERE slug = ? AND id != ?')
        .get(nextSlug, id);
      if (conflict) return res.status(409).json({ error: 'Slug already in use.' });
    }

    const nextStatus = body.publishStatus !== undefined
      ? (['Published', 'Draft', 'Archived'].includes(body.publishStatus) ? body.publishStatus : existing.publish_status)
      : existing.publish_status;

    const now = new Date().toISOString();
    await db
      .prepare(`
        UPDATE templates SET
          slug = ?,
          title = ?,
          category = ?,
          summary = ?,
          description = ?,
          how_to_use_json = ?,
          entity_types_json = ?,
          startup_stages_json = ?,
          tags_json = ?,
          primary_format = ?,
          markdown_content = ?,
          is_popular = ?,
          publish_status = ?,
          display_order = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        nextSlug,
        body.title !== undefined ? String(body.title).trim() : existing.title,
        body.category !== undefined ? String(body.category).trim() : existing.category,
        body.summary !== undefined ? String(body.summary) : existing.summary,
        body.description !== undefined ? String(body.description) : existing.description,
        body.howToUse !== undefined ? JSON.stringify(body.howToUse) : existing.how_to_use_json,
        body.entityTypes !== undefined ? JSON.stringify(body.entityTypes) : existing.entity_types_json,
        body.startupStages !== undefined ? JSON.stringify(body.startupStages) : existing.startup_stages_json,
        body.tags !== undefined ? JSON.stringify(body.tags) : existing.tags_json,
        body.primaryFormat !== undefined ? String(body.primaryFormat) : existing.primary_format,
        body.markdownContent !== undefined ? String(body.markdownContent) : existing.markdown_content,
        body.isPopular !== undefined ? (body.isPopular ? 1 : 0) : existing.is_popular,
        nextStatus,
        body.displayOrder !== undefined ? Number(body.displayOrder) : existing.display_order,
        now,
        id
      );

    await audit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'TEMPLATE_UPDATED',
      targetType: 'template',
      targetId: id,
      metadata: { publishStatus: nextStatus },
    });

    const updated = await db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    const versions = await getTemplateVersions(id);
    res.json({
      template: {
        ...formatTemplateSummary(updated, versions.length),
        howToUse: parseJsonArray(updated.how_to_use_json),
        markdownContent: updated.markdown_content || '',
        versions,
      },
    });
  });

  app.delete('/api/admin/templates/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const { id } = req.params;
    const existing = await db.prepare('SELECT id FROM templates WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Template not found.' });

    await db.prepare('DELETE FROM template_files WHERE template_id = ?').run(id);
    await db.prepare('DELETE FROM templates WHERE id = ?').run(id);

    await audit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'TEMPLATE_DELETED',
      targetType: 'template',
      targetId: id,
      metadata: {},
    });

    res.json({ ok: true });
  });

  app.post(
    '/api/admin/templates/:id/files',
    requireAuth,
    requireRole('admin'),
    templateFileUpload.single('file'),
    async (req, res) => {
      const { id } = req.params;
      const tpl = await db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
      if (!tpl) return res.status(404).json({ error: 'Template not found.' });
      if (!req.file) return res.status(400).json({ error: 'Template file is required.' });

      const versionLabel = String(req.body?.versionLabel || 'Standard').trim() || 'Standard';
      const replaceFileId = String(req.body?.replaceFileId || '').trim();
      const format = detectFormatFromMime(req.file.mimetype, req.file.originalname);

      const docId = `doc-${crypto.randomUUID()}`;
      const ext = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      let storedName;
      let gridfsFileId = null;

      if (isGridFsConfigured()) {
        gridfsFileId = await uploadDocumentMedia({
          buffer: req.file.buffer,
          filename: req.file.originalname,
          contentType: req.file.mimetype,
          metadata: { documentId: docId, category: 'template_asset', templateId: id },
        });
        storedName = req.file.originalname;
      } else {
        storedName = `${crypto.randomUUID()}${ext}`;
        fs.writeFileSync(path.resolve(UPLOAD_DIR, storedName), req.file.buffer);
      }

      const now = new Date().toISOString();
      await db
        .prepare(`
          INSERT INTO uploaded_documents (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category, gridfs_file_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, 'template_asset', ?, ?)
        `)
        .run(
          docId,
          req.user.id,
          req.file.originalname,
          storedName,
          req.file.mimetype,
          req.file.size,
          gridfsFileId,
          now
        );

      let fileId = replaceFileId;
      if (replaceFileId) {
        const existingVer = await db
          .prepare('SELECT * FROM template_files WHERE id = ? AND template_id = ?')
          .get(replaceFileId, id);
        if (existingVer) {
          await db
            .prepare('UPDATE template_files SET version_label = ?, format = ?, document_id = ? WHERE id = ?')
            .run(versionLabel, format, docId, replaceFileId);
        } else {
          fileId = '';
        }
      }

      if (!fileId) {
        fileId = `tfile-${crypto.randomUUID()}`;
        await db
          .prepare(`
            INSERT INTO template_files (id, template_id, version_label, format, document_id, external_preview_url, created_at)
            VALUES (?, ?, ?, ?, ?, '', ?)
          `)
          .run(fileId, id, versionLabel, format, docId, now);
      }

      await audit({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'TEMPLATE_FILE_UPLOADED',
        targetType: 'template_file',
        targetId: fileId,
        metadata: { templateId: id, format, versionLabel },
      });

      const versions = await getTemplateVersions(id);
      res.status(201).json({ fileId, documentId: docId, versions });
    }
  );

  app.delete('/api/admin/templates/:id/files/:fileId', requireAuth, requireRole('admin'), async (req, res) => {
    const { id, fileId } = req.params;
    const existing = await db
      .prepare('SELECT * FROM template_files WHERE id = ? AND template_id = ?')
      .get(fileId, id);
    if (!existing) return res.status(404).json({ error: 'Template version file not found.' });

    await db.prepare('DELETE FROM template_files WHERE id = ?').run(fileId);
    const versions = await getTemplateVersions(id);
    res.json({ ok: true, versions });
  });

  app.get('/api/admin/templates/:id/files/:fileId/preview', requireAuth, requireRole('admin'), async (req, res) => {
    const { id, fileId } = req.params;
    const fileRow = await db
      .prepare('SELECT * FROM template_files WHERE id = ? AND template_id = ?')
      .get(fileId, id);
    if (!fileRow?.document_id) return res.status(404).json({ error: 'Uploaded file not found.' });

    const doc = await db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(fileRow.document_id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    return streamStoredDocument(doc, res, 'inline');
  });
}
