import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Award,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  FileText,
  Film,
  ArrowDown,
  ArrowUp,
  Star,
  Upload,
  LayoutDashboard,
  Layers,
  LogOut,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  ScrollText,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const ADMIN_ROLES = ['admin', 'super_admin', 'content_manager', 'moderator'];
const STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
const OPPORTUNITY_TYPES = [
  'grant', 'investor', 'accelerator', 'incubator', 'program',
  'government_scheme', 'competition', 'fellowship', 'mentor', 'other',
];
const CONTENT_KINDS = ['announcement', 'banner', 'faq', 'highlight', 'category', 'other'];
const USER_ROLES = [
  'founder', 'investor', 'mentor', 'expert', 'institution',
  'admin', 'super_admin', 'content_manager', 'moderator',
];

const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, path: '/adminportal' },
  { id: 'opportunities', label: 'Opportunities', icon: Compass },
  { id: 'grants', label: 'Grants', icon: Award },
  { id: 'accelerators', label: 'Accelerators', icon: Rocket },
  { id: 'incubators', label: 'Incubators', icon: Building2 },
  { id: 'programs', label: 'Programs', icon: Layers },
  { id: 'investors', label: 'Investors', icon: Briefcase },
  { id: 'mentors', label: 'Mentors', icon: UserCheck },
  { id: 'founders', label: 'Founders', icon: UserCheck },
  { id: 'stories', label: 'Founder Stories', icon: Film },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'content', label: 'Content', icon: FileText },
  { id: 'blogs', label: 'Blog / Articles', icon: Newspaper },
  { id: 'audit', label: 'Audit Log', icon: ScrollText },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

const OPP_FIELDS = [
  { key: 'title', label: 'Title', type: 'text', required: true },
  { key: 'organization', label: 'Organization / Provider', type: 'text' },
  { key: 'description', label: 'Description', type: 'textarea', rows: 4 },
  { key: 'category', label: 'Category', type: 'text' },
  { key: 'industry', label: 'Industry / Focus area', type: 'text' },
  { key: 'startup_stage', label: 'Startup stage', type: 'text' },
  { key: 'location', label: 'Location', type: 'text' },
  { key: 'deadline', label: 'Deadline / Window', type: 'text' },
  { key: 'funding_info', label: 'Funding / Support (optional)', type: 'text' },
  { key: 'eligibility', label: 'Eligibility', type: 'textarea', rows: 3 },
  { key: 'tags', label: 'Tags (comma separated)', type: 'text' },
  { key: 'website', label: 'Website', type: 'text' },
  { key: 'application_url', label: 'Application URL', type: 'text' },
  { key: 'logo_url', label: 'Logo / Profile image URL', type: 'text' },
  { key: 'contact_info', label: 'Contact info (optional)', type: 'text' },
  { key: 'source_reference', label: 'Source / Reference', type: 'text' },
];

const STORY_FIELDS = [
  { key: 'title', label: 'Story title', type: 'text', required: true },
  { key: 'founder_name', label: 'Founder name', type: 'text' },
  { key: 'founder_handle', label: 'Founder handle', type: 'text', placeholder: '@founder' },
  { key: 'startup_name', label: 'Startup / company', type: 'text' },
  { key: 'category', label: 'Category', type: 'select', options: ['FOUNDERS', 'TRACTION', 'PRODUCT', 'FUNDING', 'COMMUNITY', 'JOURNEY'] },
  { key: 'description', label: 'Description', type: 'textarea', rows: 3 },
  { key: 'tags', label: 'Tags (comma separated)', type: 'text' },
  { key: 'video_doc_id', label: 'Reel video', type: 'file', uploadCategory: 'story_video', accept: 'video/mp4,video/webm', required: true },
  { key: 'thumbnail_doc_id', label: 'Thumbnail image', type: 'file', uploadCategory: 'story_thumbnail', accept: 'image/png,image/jpeg,image/webp' },
  { key: 'profile_image_doc_id', label: 'Founder profile image', type: 'file', uploadCategory: 'story_profile', accept: 'image/png,image/jpeg,image/webp' },
  { key: 'location', label: 'Location (optional)', type: 'text' },
  { key: 'social_url', label: 'Social link (optional)', type: 'text' },
  { key: 'cta_url', label: 'CTA link (optional)', type: 'text' },
  { key: 'displayOrder', label: 'Display order', type: 'number' },
  { key: 'featured', label: 'Featured', type: 'checkbox' },
];

const COLLECTIONS = {
  opportunities: {
    resource: 'opportunities', label: 'Opportunity', plural: 'Opportunities', perm: 'opportunities',
    description: 'All published ecosystem content lives here. Only PUBLISHED records appear in the public product.',
    fields: [{ key: 'type', label: 'Type', type: 'select', options: OPPORTUNITY_TYPES }, ...OPP_FIELDS],
  },
  grants: {
    resource: 'grants', label: 'Grant', plural: 'Grants', perm: 'grants', fixedType: 'grant',
    description: 'Published grants appear automatically in the public Opportunities experience.',
    fields: OPP_FIELDS,
  },
  accelerators: {
    resource: 'accelerators', label: 'Accelerator', plural: 'Accelerators', perm: 'opportunities', fixedType: 'accelerator',
    description: 'Manage accelerator listings shown in the public Opportunities section.',
    fields: OPP_FIELDS,
  },
  incubators: {
    resource: 'incubators', label: 'Incubator', plural: 'Incubators', perm: 'opportunities', fixedType: 'incubator',
    description: 'Manage incubator listings shown in the public Opportunities section.',
    fields: OPP_FIELDS,
  },
  programs: {
    resource: 'programs', label: 'Program', plural: 'Programs', perm: 'opportunities', fixedType: 'program',
    description: 'Manage startup programs shown in the public Opportunities section.',
    fields: OPP_FIELDS,
  },
  investors: {
    resource: 'investors', label: 'Public Investor', plural: 'Investors', perm: 'investors', fixedType: 'investor',
    description: 'Curated public investor ecosystem records. These are NOT private investor user profiles.',
    fields: OPP_FIELDS,
  },
  mentors: {
    resource: 'mentors', label: 'Public Mentor', plural: 'Mentors', perm: 'mentors', fixedType: 'mentor',
    description: 'Curated public mentor/expert records. These are NOT private mentor user profiles.',
    fields: OPP_FIELDS,
  },
  stories: {
    resource: 'founder-stories', label: 'Founder Story', plural: 'Founder Stories', perm: 'content',
    description: 'Manage the founder reels shown in the public Founder Stories carousel. Upload the reel video and thumbnail; only PUBLISHED stories appear publicly.',
    fields: STORY_FIELDS,
    isStories: true,
  },
};

const BLOG_FIELDS = [
  { key: 'title', label: 'Title', type: 'text', required: true },
  { key: 'slug', label: 'Slug', type: 'text', placeholder: 'Auto-generated from title if empty' },
  { key: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 3 },
  { key: 'body', label: 'Body', type: 'textarea', rows: 10 },
  { key: 'category', label: 'Category', type: 'text' },
  { key: 'author_name', label: 'Author', type: 'text' },
  { key: 'cover_image_url', label: 'Cover image URL', type: 'text' },
  { key: 'tags', label: 'Tags (comma separated)', type: 'text' },
  { key: 'seo_title', label: 'SEO title', type: 'text' },
  { key: 'seo_description', label: 'SEO description', type: 'text' },
];

const CONTENT_FIELDS = [
  { key: 'kind', label: 'Kind', type: 'select', options: CONTENT_KINDS },
  { key: 'title', label: 'Title', type: 'text', required: true },
  { key: 'body', label: 'Body', type: 'textarea', rows: 4 },
  { key: 'url', label: 'Link URL (optional)', type: 'text' },
  { key: 'image_url', label: 'Image URL (optional)', type: 'text' },
  { key: 'reference_type', label: 'Reference type (optional)', type: 'text' },
  { key: 'reference_id', label: 'Reference ID (optional)', type: 'text' },
  { key: 'sort_order', label: 'Sort order', type: 'text' },
];

function fmtDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div>
      <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#6B7280] uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0E1012]">{title}</h1>
      {description && <p className="mt-1 max-w-3xl text-sm text-[#6B7280]">{description}</p>}
    </div>
  );
}

function StatusPill({ status }) {
  const tone = status === 'PUBLISHED'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : status === 'ARCHIVED'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : status === 'suspended'
        ? 'bg-red-50 text-red-700 border-red-200'
        : 'bg-slate-50 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      {status || 'DRAFT'}
    </span>
  );
}

function EmptyState({ title, message, action }) {
  return (
    <div className="rounded-xl border border-dashed border-[#DCDCD4] bg-[#FAFAF8] px-6 py-12 text-center">
      <p className="text-base font-semibold text-[#11162B]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#6B7280]">{message}</p>
      {action}
    </div>
  );
}

function Modal({ title, children, onClose, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1012]/60 p-4" onClick={onClose}>
      <div
        className={`max-h-[88vh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
          <h3 className="text-lg font-bold text-[#11162B]">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F4F0]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function FormFields({ fields, form, onChange, labelOverrides = {} }) {
  const [uploads, setUploads] = useState({});

  const uploadFile = async (field, file) => {
    if (!file) return;
    setUploads((prev) => ({ ...prev, [field.key]: { busy: true, name: file.name } }));
    try {
      const uploaded = await api.uploadDocument(file, field.uploadCategory);
      onChange(field.key, uploaded.id);
      setUploads((prev) => ({ ...prev, [field.key]: { busy: false, name: file.name } }));
    } catch (err) {
      setUploads((prev) => ({ ...prev, [field.key]: { busy: false, name: file.name, error: err?.message || 'Upload failed.' } }));
    }
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map((field) => {
        const label = labelOverrides[field.key] || field.label;
        if (field.type === 'file') {
          const upload = uploads[field.key] || {};
          const attached = Boolean(form[field.key]);
          return (
            <label key={field.key} className="text-xs font-medium text-[#374151] sm:col-span-2">
              {label}{field.required ? ' *' : ''}
              <div className="mt-1 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-[#DCDCD4] bg-[#FAFAF8] px-3 py-3">
                <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#11162B] px-3 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5" />
                  {upload.busy ? 'Uploading…' : attached ? 'Replace file' : 'Upload file'}
                </span>
                <input
                  type="file"
                  accept={field.accept}
                  className="hidden"
                  onChange={(e) => { uploadFile(field, e.target.files?.[0]); e.target.value = ''; }}
                />
                <button
                  type="button"
                  className="text-xs font-semibold text-[#3B49DF]"
                  onClick={() => document.getElementById(`story-file-${field.key}`).click()}
                  hidden
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 text-xs text-[#6B7280]">
                  {upload.error ? <span className="text-red-600">{upload.error}</span> : null}
                  {upload.name || (attached ? 'File stored in GridFS.' : 'MP4/WebM for video, PNG/JPEG/WebP for images.')}
                </span>
                {attached && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Uploaded
                  </span>
                )}
              </div>
              <input
                id={`story-file-${field.key}`}
                type="file"
                accept={field.accept}
                className="sr-only"
                onChange={(e) => { uploadFile(field, e.target.files?.[0]); e.target.value = ''; }}
                aria-label={label}
              />
            </label>
          );
        }
        if (field.type === 'checkbox') {
          return (
            <label key={field.key} className="flex items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={Boolean(form[field.key])}
                onChange={(e) => onChange(field.key, e.target.checked)}
                className="h-4 w-4 rounded border border-[#DCDCD4]"
              />
              {label}
            </label>
          );
        }
        if (field.type === 'number') {
          return (
            <label key={field.key} className="text-xs font-medium text-[#374151]">
              {label}
              <input
                type="number"
                value={form[field.key] ?? 0}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#DCDCD4] px-3 text-sm"
              />
            </label>
          );
        }
        const common = {
          value: form[field.key] ?? '',
          onChange: (e) => onChange(field.key, e.target.value),
        };
        if (field.type === 'textarea') {
          return (
            <label key={field.key} className="text-xs font-medium text-[#374151] sm:col-span-2">
              {label}
              <textarea
                {...common}
                rows={field.rows || 3}
                placeholder={field.placeholder}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-sm"
              />
            </label>
          );
        }
        if (field.type === 'select') {
          return (
            <label key={field.key} className="text-xs font-medium text-[#374151]">
              {label}
              <select {...common} className="mt-1 h-10 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                {field.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </label>
          );
        }
        return (
          <label key={field.key} className="text-xs font-medium text-[#374151]">
            {label}{field.required ? ' *' : ''}
            <input
              {...common}
              type="text"
              required={field.required}
              placeholder={field.placeholder}
              className="mt-1 h-10 w-full rounded-lg border border-[#DCDCD4] px-3 text-sm"
            />
          </label>
        );
      })}
    </div>
  );
}

function DataTable({ columns, items, onRowClick, emptyTitle, emptyMessage }) {
  if (!items || items.length === 0) {
    return <EmptyState title={emptyTitle || 'No records yet'} message={emptyMessage || 'Real records will appear here once created.'} />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-[#E5E7EB] text-xs tracking-wide text-[#6B7280] uppercase">
            {columns.map((c) => <th key={c.key} className="py-2 pr-3 font-semibold">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-b border-[#F0F0EA] align-top ${onRowClick ? 'cursor-pointer hover:bg-[#FAFAF8]' : ''}`}
            >
              {columns.map((c) => (
                <td key={c.key} className="py-3 pr-3">
                  {c.render ? c.render(row) : (row[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pagination({ page, total, limit, onPage }) {
  const pages = Math.max(1, Math.ceil((total || 0) / (limit || 20)));
  if (pages <= 1 && !total) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3 text-xs text-[#6B7280]">
      <span>{total || 0} total · page {page} of {pages}</span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Previous
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 font-semibold disabled:opacity-40"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function AdminPortalPage({ userSession, onSignOut, authChecking = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const section = useMemo(() => {
    const id = location.pathname.replace(/^\/adminportal\/?/, '').split('/')[0];
    return NAV.some((n) => n.id === id) ? id : 'overview';
  }, [location.pathname]);

  const [permissions, setPermissions] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // List controls
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('updated');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  // Editor state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const isAdmin = ADMIN_ROLES.includes(userSession?.role);
  const can = useCallback((perm) => permissions.includes(perm), [permissions]);
  const config = COLLECTIONS[section];

  useEffect(() => {
    if (!authChecking && userSession && isAdmin) {
      api.getAdminMe()
        .then((r) => setPermissions(r.permissions || []))
        .catch(() => setPermissions([]));
    }
  }, [authChecking, userSession, isAdmin]);

  useEffect(() => {
    setSearchInput('');
    setQ('');
    setStatus('');
    setSort('updated');
    setPage(1);
    setDetail(null);
    setFormOpen(false);
    setEditingId(null);
    setForm({});
  }, [section]);

  const loadSection = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (q) params.q = q;
      if (status) params.status = status;
      if (config) params.sort = sort;
      let result;
      if (config?.isStories) {
        result = await api.getFounderStoriesAdmin(params);
      } else if (config) {
        result = await api.getAdminCollection(config.resource, params);
      } else if (section === 'overview') {
        result = await api.getAdminOverview();
      } else if (section === 'founders') {
        result = await api.getAdminFounders(params);
      } else if (section === 'users') {
        result = await api.getAdminUsers(params);
      } else if (section === 'content') {
        result = await api.getAdminContent(params);
      } else if (section === 'blogs') {
        result = await api.getAdminBlogPosts(params);
      } else if (section === 'audit') {
        result = await api.getAdminAuditLog(params);
      } else if (section === 'settings') {
        const [perms, ov] = await Promise.all([api.getAdminPermissions(), api.getAdminOverview()]);
        result = { permissions: perms, integrations: ov.integrations };
      } else {
        result = null;
      }
      setData(result);
    } catch (e) {
      setError(e.message || 'Unable to load admin data. The server must be running.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, config, section, page, q, status, sort, refreshKey]);

  useEffect(() => { loadSection(); }, [loadSection]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = (message, tone = 'success') => setToast({ message, tone });

  const runAction = async (action, successMessage) => {
    setError('');
    try {
      await action();
      if (successMessage) notify(successMessage);
      setRefreshKey((k) => k + 1);
      return true;
    } catch (e) {
      setError(e.message || 'Action failed.');
      notify(e.message || 'Action failed.', 'error');
      return false;
    }
  };

  const askConfirm = (title, message, action) => setConfirm({ title, message, action });

  const openCreate = () => {
    let defaults;
    if (config?.isStories) {
      defaults = { category: 'FOUNDERS', featured: false, displayOrder: 0, published: false, tags: '' };
    } else if (config?.fixedType) {
      defaults = { type: config.fixedType };
    } else if (config) {
      defaults = { type: 'grant' };
    } else if (section === 'blogs') {
      defaults = { status: 'DRAFT' };
    } else if (section === 'content') {
      defaults = { kind: 'announcement', status: 'DRAFT', sort_order: 0 };
    } else {
      defaults = {};
    }
    setForm({ ...defaults, status: defaults.status || 'DRAFT', featured: false, tags: '' });
    setEditingId(null);
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setForm({ ...item, tags: Array.isArray(item.tags) ? item.tags.join(', ') : '' });
    setEditingId(item.id);
    setFormOpen(true);
  };

  const saveForm = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = { ...form };
    if (config && config.fixedType) payload.type = config.fixedType;
    let ok;
    if (config?.isStories) {
      ok = await runAction(
        () => editingId
          ? api.updateFounderStoryAdmin(editingId, payload)
          : api.createFounderStoryAdmin(payload),
        editingId ? 'Story updated.' : 'Story created.'
      );
    } else if (config) {
      ok = await runAction(
        () => editingId
          ? api.updateAdminItem(config.resource, editingId, payload)
          : api.createAdminItem(config.resource, payload),
        editingId ? `${config.label} updated.` : `${config.label} created.`
      );
    } else if (section === 'blogs') {
      ok = await runAction(
        () => editingId ? api.updateAdminBlogPost(editingId, payload) : api.createAdminBlogPost(payload),
        editingId ? 'Article updated.' : 'Article created.'
      );
    } else if (section === 'content') {
      ok = await runAction(
        () => editingId
          ? api.updateAdminItem('content', editingId, payload)
          : api.createAdminItem('content', payload),
        editingId ? 'Content updated.' : 'Content created.'
      );
    } else {
      ok = false;
    }
    setSaving(false);
    if (ok) { setFormOpen(false); setEditingId(null); setForm({}); }
  };

  // ---- Route guard: the backend remains the real authority ----
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] text-sm text-[#6B7280]">
        Verifying admin session…
      </div>
    );
  }
  if (!userSession) return <Navigate to="/auth?next=%2Fadminportal" replace />;
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] p-6">
        <div className="max-w-md rounded-2xl border border-[#DCDCD4] bg-white p-8 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#3B49DF]" />
          <h1 className="mt-4 text-xl font-bold text-[#11162B]">Admin access required</h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            Your account does not have administrator permissions. This area is protected on the server.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link to="/" className="rounded-lg border border-[#DCDCD4] px-4 py-2 text-sm font-semibold">Back to STUDYLF</Link>
            <button type="button" onClick={onSignOut} className="rounded-lg bg-[#11162B] px-4 py-2 text-sm font-semibold text-white">Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  const navTo = (id) => navigate(id === 'overview' ? '/adminportal' : `/adminportal/${id}`);
  const search = (e) => {
    e.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  };

  const columnsForCollection = [
    { key: 'title', label: config?.label || 'Title', render: (r) => (
      <div>
        <div className="font-semibold text-[#11162B]">{r.title}</div>
        <div className="text-xs text-[#6B7280]">{r.organization || '—'}</div>
      </div>
    ) },
    { key: 'type', label: 'Type' },
    { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status} /> },
    { key: 'featured', label: 'Featured', render: (r) => (r.featured ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : '—') },
    { key: 'updated_at', label: 'Updated', render: (r) => <span className="text-xs text-[#6B7280]">{fmtDate(r.updated_at)}</span> },
  ];

  const collectionActions = (item) => (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1 hover:bg-[#F4F4F0]" onClick={() => openEdit(item)} disabled={!can(`${config.perm}.update`)}>
        <Pencil className="mr-1 inline h-3 w-3" />Edit
      </button>
      {item.status !== 'PUBLISHED' && (
        <button type="button" className="rounded border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50" disabled={!can(`${config.perm}.publish`)}
          onClick={() => runAction(() => api.publishAdminItem(config.resource, item.id), `${config.label} published.`)}>
          <Eye className="mr-1 inline h-3 w-3" />Publish
        </button>
      )}
      {item.status === 'PUBLISHED' && (
        <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" disabled={!can(`${config.perm}.publish`)}
          onClick={() => askConfirm('Unpublish record?', 'It will be removed from the public product immediately but kept as a draft.', () => runAction(() => api.unpublishAdminItem(config.resource, item.id), `${config.label} unpublished.`))}>
          Unpublish
        </button>
      )}
      {item.status !== 'ARCHIVED' && (
        <button type="button" className="rounded border border-amber-200 px-2 py-1 text-amber-700 hover:bg-amber-50" disabled={!can(`${config.perm}.publish`)}
          onClick={() => askConfirm('Archive record?', 'Archived records are hidden from active results but retained in the database.', () => runAction(() => api.archiveAdminItem(config.resource, item.id), `${config.label} archived.`))}>
          <Archive className="mr-1 inline h-3 w-3" />Archive
        </button>
      )}
      <button type="button" className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50" disabled={!can(`${config.perm}.delete`)}
        onClick={() => askConfirm(`Delete ${config.label.toLowerCase()}?`, 'This permanently deletes the record and cannot be undone. Prefer Archive if you need to retain it.', () => runAction(() => api.deleteAdminItem(config.resource, item.id), `${config.label} deleted.`))}>
        <Trash2 className="mr-1 inline h-3 w-3" />Delete
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0E1012]">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-[#DCDCD4] bg-white p-5 lg:flex">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#3B49DF] uppercase">STUDLYF</p>
            <h1 className="mt-2 text-xl font-bold">Admin Portal</h1>
            <p className="mt-1 text-xs text-[#6B7280]">Content & ecosystem control center</p>
          </div>
          <nav className="mt-6 flex-1 space-y-0.5 overflow-y-auto">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button key={item.id} type="button" onClick={() => navTo(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${active ? 'bg-[#11162B] text-white' : 'text-[#374151] hover:bg-[#F4F4F0]'}`}>
                  <Icon className={`h-4 w-4 ${active ? 'text-[#818CF8]' : 'text-[#6B7280]'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAF8] p-3 text-xs text-[#4E5258]">
            <p className="truncate font-semibold text-[#11162B]">{userSession.email}</p>
            <p className="mt-1">Role: {userSession.role}</p>
            <button type="button" onClick={onSignOut} className="mt-3 inline-flex items-center gap-1 font-semibold text-[#3B49DF] hover:underline">
              <LogOut className="h-3 w-3" />Sign out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-5 lg:p-8">
          {/* Mobile section picker */}
          <div className="mb-4 flex gap-2 overflow-x-auto lg:hidden">
            {NAV.map((item) => (
              <button key={item.id} type="button" onClick={() => navTo(item.id)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold ${section === item.id ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-white'}`}>
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] text-[#6B7280]">
                /adminportal{section === 'overview' ? '' : `/${section}`}
              </p>
              <div className="mt-1">
                <SectionHeading
                  eyebrow="STUDLYF ADMIN"
                  title={config?.plural || NAV.find((n) => n.id === section)?.label || 'Overview'}
                  description={config?.description}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(config || section === 'blogs' || section === 'content') && (
                <button type="button" onClick={openCreate} disabled={saving}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white hover:bg-[#2A3150] disabled:opacity-50">
                  <Plus className="h-4 w-4" />New {config?.label || (section === 'blogs' ? 'article' : 'content')}
                </button>
              )}
              <button type="button" onClick={() => setRefreshKey((k) => k + 1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm font-semibold hover:bg-[#F4F4F0]">
                <RefreshCw className="h-4 w-4" />Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X className="h-4 w-4" /></button>
            </div>
          )}
          {loading && <div className="mt-6 text-sm text-[#6B7280]">Loading real database records…</div>}

          {!loading && (
            <>
              {/* OVERVIEW */}
              {section === 'overview' && (
                <div className="mt-6 space-y-6">
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {[
                      ['Users', data?.counts?.users],
                      ['Founders', data?.counts?.founders],
                      ['Investors', data?.counts?.investors],
                      ['Startups', data?.counts?.startups],
                      ['Published opportunities', data?.counts?.opportunitiesPublished],
                      ['Draft opportunities', data?.counts?.opportunitiesDraft],
                      ['Archived opportunities', data?.counts?.opportunitiesArchived],
                      ['Published articles', data?.counts?.blogPublished],
                      ['Published stories', data?.counts?.storiesPublished],
                      ['Draft stories', data?.counts?.storiesDraft],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl border border-[#DCDCD4] bg-white p-4">
                        <p className="text-xs font-medium text-[#6B7280]">{label}</p>
                        <p className="mt-2 text-2xl font-bold">{value ?? 0}</p>
                        <p className="mt-1 text-[11px] text-[#6B7280]">Real database count</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                      <h3 className="font-semibold">Opportunities by status</h3>
                      {(data?.opportunitiesByStatus || []).length === 0 ? (
                        <p className="mt-3 text-sm text-[#6B7280]">No opportunities recorded yet.</p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {data.opportunitiesByStatus.map((r) => (
                            <div key={r.status} className="flex items-center justify-between text-sm">
                              <StatusPill status={r.status} />
                              <span className="font-semibold">{r.count}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                      <h3 className="font-semibold">Opportunities by type</h3>
                      {(data?.opportunitiesByType || []).length === 0 ? (
                        <p className="mt-3 text-sm text-[#6B7280]">No opportunity types recorded yet.</p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {data.opportunitiesByType.map((r) => (
                            <div key={r.type} className="flex items-center justify-between text-sm">
                              <span>{r.type}</span><span className="font-semibold">{r.count}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">Recent privileged activity</h3>
                      <button type="button" onClick={() => navTo('audit')} className="text-xs font-semibold text-[#3B49DF] hover:underline">View full audit log</button>
                    </div>
                    {(data?.recentAudit || []).length === 0 ? (
                      <p className="mt-3 text-sm text-[#6B7280]">No admin actions recorded yet.</p>
                    ) : (
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead><tr className="border-b border-[#E5E7EB] text-xs text-[#6B7280]"><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Target</th><th className="py-2">Actor</th></tr></thead>
                          <tbody>
                            {data.recentAudit.map((r) => (
                              <tr key={r.id} className="border-b border-[#F0F0EA]">
                                <td className="py-2 pr-3 text-xs text-[#6B7280]">{fmtDate(r.created_at)}</td>
                                <td className="py-2 pr-3 font-medium">{r.action}</td>
                                <td className="py-2 pr-3 text-xs">{r.target_type}:{r.target_id}</td>
                                <td className="py-2 text-xs">{r.actor_role}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* COLLECTION SECTIONS (opportunities, grants, accelerators, ...) */}
              {config && !config.isStories && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                        placeholder={`Search ${config.plural.toLowerCase()}...`}
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                      className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All statuses</option>
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}
                      className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="updated">Sort: Recently updated</option>
                      <option value="created">Sort: Newest</option>
                      <option value="title">Sort: Title A–Z</option>
                      <option value="deadline">Sort: Deadline</option>
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                    {(q || status) && (
                      <button type="button" onClick={() => { setQ(''); setStatus(''); setSearchInput(''); setPage(1); }}
                        className="h-10 rounded-lg border border-[#DCDCD4] px-3 text-sm font-semibold">Clear</button>
                    )}
                  </form>

                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <DataTable
                      columns={columnsForCollection.concat([{ key: 'actions', label: 'Actions', render: collectionActions }])}
                      items={data?.items}
                      onRowClick={(row) => setDetail(row)}
                      emptyTitle={`No ${config.plural.toLowerCase()} yet`}
                      emptyMessage={`Create the first ${config.label.toLowerCase()} using the button above. Published records appear immediately in the public product.`}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* FOUNDER STORIES */}
              {config?.isStories && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search stories by title, founder or startup..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                      className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All</option>
                      <option value="PUBLISHED">Published</option>
                      <option value="DRAFT">Drafts</option>
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                    {(q || status) && (
                      <button type="button" onClick={() => { setQ(''); setStatus(''); setSearchInput(''); setPage(1); }}
                        className="h-10 rounded-lg border border-[#DCDCD4] px-3 text-sm font-semibold">Clear</button>
                    )}
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <DataTable
                      columns={[
                        { key: 'title', label: 'Story', render: (r) => (
                          <div className="flex items-center gap-3">
                            {r.thumbnailUrl ? (
                              <img src={r.thumbnailUrl} alt="" className="h-10 w-16 shrink-0 rounded object-cover" />
                            ) : (
                              <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded bg-[#F4F4F0]">
                                <Film className="h-4 w-4 text-[#6B7280]" />
                              </div>
                            )}
                            <div>
                              <div className="font-semibold text-[#11162B]">{r.title}</div>
                              <div className="text-xs text-[#6B7280]">{r.founder_name || '—'} · {r.startup_name || '—'}</div>
                            </div>
                          </div>
                        ) },
                        { key: 'category', label: 'Category' },
                        { key: 'published', label: 'Status', render: (r) => (
                          <StatusPill status={r.published ? 'PUBLISHED' : 'DRAFT'} />
                        ) },
                        { key: 'featured', label: 'Featured', render: (r) => (r.featured ? <Star className="h-4 w-4 text-amber-500" fill="currentColor" /> : '—') },
                        { key: 'display_order', label: 'Order', render: (r) => r.display_order ?? 0 },
                        { key: 'actions', label: 'Actions', render: (r) => (
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1 text-xs font-semibold" onClick={() => openEdit(r)} disabled={!can('content.update')}>
                              <Pencil className="mr-1 inline h-3 w-3" />Edit
                            </button>
                            {!r.published ? (
                              <button type="button" className="rounded border border-emerald-200 px-2 py-1 text-xs font-semibold text-emerald-700" disabled={!can('content.update')}
                                onClick={() => runAction(() => api.publishFounderStoryAdmin(r.id), 'Story published.')}>
                                <Eye className="mr-1 inline h-3 w-3" />Publish
                              </button>
                            ) : (
                              <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1 text-xs font-semibold" disabled={!can('content.update')}
                                onClick={() => askConfirm('Unpublish story?', 'It will be removed from the public carousel immediately.', () => runAction(() => api.unpublishFounderStoryAdmin(r.id), 'Story unpublished.'))}>
                                Unpublish
                              </button>
                            )}
                            <button type="button" className="rounded border border-amber-200 px-2 py-1 text-xs font-semibold text-amber-700" disabled={!can('content.update')}
                              onClick={() => runAction(() => api.featureFounderStoryAdmin(r.id, !r.featured), r.featured ? 'Story unfeatured.' : 'Story featured.')}>
                              {r.featured ? 'Unfeature' : 'Feature'}
                            </button>
                            <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1 text-xs font-semibold" disabled={!can('content.update')}
                              onClick={() => runAction(() => api.reorderFounderStoriesAdmin(
                                (data?.items || []).map((s, i) => s.id === r.id ? null : s.id).filter(Boolean)
                              ), 'Reordered.')}>
                              <ArrowUp className="mr-1 inline h-3 w-3" />Up
                            </button>
                            <button type="button" className="rounded border border-red-200 px-2 py-1 text-xs font-semibold text-red-700" disabled={!can('content.update')}
                              onClick={() => askConfirm('Delete story?', 'The video and media files will also be permanently deleted.', () => runAction(() => api.deleteFounderStoryAdmin(r.id), 'Story deleted.'))}>
                              <Trash2 className="mr-1 inline h-3 w-3" />Delete
                            </button>
                          </div>
                        ) },
                      ]}
                      items={data?.items}
                      emptyTitle="No founder stories yet"
                      emptyMessage="Upload the first founder reel using the New Founder Story button above. Only Published stories appear in the public carousel."
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* FOUNDERS */}
              {section === 'founders' && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search founders by name or email..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All account statuses</option>
                      <option value="active">Active</option><option value="suspended">Suspended</option>
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <DataTable
                      emptyTitle="No founders registered yet"
                      emptyMessage="Registered founder accounts and their public startup profiles will appear here."
                      onRowClick={(row) => api.getAdminFounder(row.id).then((r) => setDetail(r.item)).catch((e) => setError(e.message))}
                      columns={[
                        { key: 'full_name', label: 'Founder', render: (r) => <div><div className="font-semibold">{r.full_name}</div><div className="text-xs text-[#6B7280]">{r.email}</div></div> },
                        { key: 'startup_name', label: 'Startup' },
                        { key: 'startup_industry', label: 'Industry' },
                        { key: 'startup_verified', label: 'Verified', render: (r) => (r.startup_verified ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : '—') },
                        { key: 'account_status', label: 'Status', render: (r) => <StatusPill status={r.account_status} /> },
                        { key: 'actions', label: 'Actions', render: (r) => (
                          <div className="flex gap-1.5">
                            <button type="button" className="rounded border border-emerald-200 px-2 py-1 text-emerald-700" disabled={!can('founders.update')}
                              onClick={(e) => { e.stopPropagation(); runAction(() => api.updateAdminFounder(r.id, { verificationStatus: 'Verified' }), 'Founder verified.'); }}>Verify</button>
                            <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" disabled={!can('founders.update')}
                              onClick={(e) => { e.stopPropagation(); runAction(() => api.updateAdminFounder(r.id, { featured: !r.startup_featured }), 'Featured state updated.'); }}>
                              {r.startup_featured ? 'Unfeature' : 'Feature'}
                            </button>
                            <button type="button" className="rounded border border-red-200 px-2 py-1 text-red-700" disabled={!can('founders.update') || r.account_status === 'suspended'}
                              onClick={(e) => { e.stopPropagation(); askConfirm('Suspend founder?', 'They will immediately lose access to their account.', () => runAction(() => api.updateAdminFounder(r.id, { accountStatus: 'suspended' }), 'Founder suspended.')); }}>Suspend</button>
                          </div>
                        ) },
                      ]}
                      items={data?.items}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* USERS */}
              {section === 'users' && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search users by name or email..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <p className="mb-3 text-xs text-[#6B7280]">Only safe account metadata is shown. Password hashes, tokens and credentials are never exposed.</p>
                    <DataTable
                      emptyTitle="No users found"
                      emptyMessage="Registered users will appear here."
                      onRowClick={(row) => setDetail(row)}
                      columns={[
                        { key: 'full_name', label: 'User', render: (r) => <div><div className="font-semibold">{r.full_name}</div><div className="text-xs text-[#6B7280]">{r.email}</div></div> },
                        { key: 'role', label: 'Role' },
                        { key: 'profileCompletion', label: 'Profile', render: (r) => `${r.profileCompletion || 0}%` },
                        { key: 'onboarding_completed', label: 'Onboarding', render: (r) => (r.onboarding_completed ? 'Complete' : 'Pending') },
                        { key: 'account_status', label: 'Status', render: (r) => <StatusPill status={r.account_status} /> },
                        { key: 'created_at', label: 'Joined', render: (r) => <span className="text-xs text-[#6B7280]">{fmtDate(r.created_at)}</span> },
                        { key: 'actions', label: 'Actions', render: (r) => (
                          <div className="flex flex-wrap gap-1.5">
                            {r.id !== userSession.id && (
                              <button type="button" className="rounded border border-red-200 px-2 py-1 text-red-700" disabled={!can('users.update')}
                                onClick={(e) => { e.stopPropagation(); const next = r.account_status === 'active' ? 'suspended' : 'active'; askConfirm(`${next === 'suspended' ? 'Suspend' : 'Reactivate'} user?`, `${r.email} will ${next === 'suspended' ? 'lose access immediately' : 'regain access'}.`, () => runAction(() => api.updateAdminUser(r.id, { account_status: next }), `User ${next}.`)); }}>
                                {r.account_status === 'active' ? 'Suspend' : 'Reactivate'}
                              </button>
                            )}
                            {r.id !== userSession.id && ['admin', 'super_admin'].includes(userSession.role) && (
                              <select value={r.role || ''} disabled={!can('users.update')}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  const nextRole = e.target.value;
                                  askConfirm('Change user role?', `This changes ${r.email}'s permissions to ${nextRole}.`, () => runAction(() => api.updateAdminUser(r.id, { role: nextRole }), 'Role updated.'));
                                }}
                                className="h-7 rounded border border-[#DCDCD4] bg-white px-1 text-xs">
                                <option value="" disabled>Role…</option>
                                {USER_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                              </select>
                            )}
                          </div>
                        ) },
                      ]}
                      items={data?.items}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* CONTENT */}
              {section === 'content' && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search managed content..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <p className="mb-3 text-xs text-[#6B7280]">Media is URL-based. Upload real files through the document upload API and reference their URLs here.</p>
                    <DataTable
                      emptyTitle="No managed content yet"
                      emptyMessage="Announcements, banners, FAQs and curated highlights created here are served to the public site."
                      columns={[
                        { key: 'title', label: 'Title', render: (r) => <div><div className="font-semibold">{r.title}</div><div className="text-xs text-[#6B7280]">{r.kind}</div></div> },
                        { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status} /> },
                        { key: 'sort_order', label: 'Order' },
                        { key: 'actions', label: 'Actions', render: (r) => (
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" onClick={() => openEdit(r)} disabled={!can('content.update')}>Edit</button>
                            {r.status !== 'PUBLISHED' && <button type="button" className="rounded border border-emerald-200 px-2 py-1 text-emerald-700" disabled={!can('content.update')} onClick={() => runAction(() => api.publishAdminItem('content', r.id), 'Content published.')}>Publish</button>}
                            {r.status === 'PUBLISHED' && <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" disabled={!can('content.update')} onClick={() => askConfirm('Unpublish content?', 'It will be hidden from the public site.', () => runAction(() => api.unpublishAdminItem('content', r.id), 'Content unpublished.'))}>Unpublish</button>}
                            {r.status !== 'ARCHIVED' && <button type="button" className="rounded border border-amber-200 px-2 py-1 text-amber-700" disabled={!can('content.update')} onClick={() => askConfirm('Archive content?', 'It will be retained but hidden.', () => runAction(() => api.archiveAdminItem('content', r.id), 'Content archived.'))}>Archive</button>}
                            <button type="button" className="rounded border border-red-200 px-2 py-1 text-red-700" disabled={!can('content.update')} onClick={() => askConfirm('Delete content?', 'This permanently deletes the record.', () => runAction(() => api.deleteAdminItem('content', r.id), 'Content deleted.'))}>Delete</button>
                          </div>
                        ) },
                      ]}
                      items={data?.items}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* BLOGS */}
              {section === 'blogs' && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search articles..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                      <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <p className="mb-3 text-xs text-[#6B7280]">Published articles power the public Startup News section and article detail pages.</p>
                    <DataTable
                      emptyTitle="No articles yet"
                      emptyMessage="Create a draft article, then publish it to make it visible on the public site."
                      columns={[
                        { key: 'title', label: 'Article', render: (r) => <div><div className="font-semibold">{r.title}</div><div className="text-xs text-[#6B7280]">/{r.slug}</div></div> },
                        { key: 'status', label: 'Status', render: (r) => <StatusPill status={r.status} /> },
                        { key: 'updated_at', label: 'Updated', render: (r) => <span className="text-xs text-[#6B7280]">{fmtDate(r.updated_at)}</span> },
                        { key: 'actions', label: 'Actions', render: (r) => (
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" onClick={() => openEdit(r)} disabled={!can('blogs.update')}>Edit</button>
                            {r.status !== 'PUBLISHED' && <button type="button" className="rounded border border-emerald-200 px-2 py-1 text-emerald-700" disabled={!can('blogs.publish')} onClick={() => runAction(() => api.publishAdminBlogPost(r.id), 'Article published.')}>Publish</button>}
                            {r.status === 'PUBLISHED' && <button type="button" className="rounded border border-[#DCDCD4] px-2 py-1" disabled={!can('blogs.publish')} onClick={() => askConfirm('Unpublish article?', 'It will be removed from the public site.', () => runAction(() => api.unpublishAdminBlogPost(r.id), 'Article unpublished.'))}>Unpublish</button>}
                            {r.status !== 'ARCHIVED' && <button type="button" className="rounded border border-amber-200 px-2 py-1 text-amber-700" disabled={!can('blogs.publish')} onClick={() => askConfirm('Archive article?', 'It will be retained but hidden.', () => runAction(() => api.archiveAdminBlogPost(r.id), 'Article archived.'))}>Archive</button>}
                            <button type="button" className="rounded border border-red-200 px-2 py-1 text-red-700" disabled={!can('blogs.delete')} onClick={() => askConfirm('Delete article?', 'This permanently deletes the record.', () => runAction(() => api.deleteAdminBlogPost(r.id), 'Article deleted.'))}>Delete</button>
                          </div>
                        ) },
                      ]}
                      items={data?.items}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* AUDIT LOG */}
              {section === 'audit' && (
                <div className="mt-6 space-y-4">
                  <form onSubmit={search} className="flex flex-wrap gap-2 rounded-xl border border-[#DCDCD4] bg-white p-3">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                      <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search actions, targets, actors..."
                        className="h-10 w-full rounded-lg border border-[#DCDCD4] pl-9 pr-3 text-sm" />
                    </div>
                    <button type="submit" className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white">Search</button>
                  </form>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <p className="mb-3 text-xs text-[#6B7280]">Privileged actions are recorded with actor, resource and timestamp. Secrets are never logged.</p>
                    <DataTable
                      emptyTitle="No audit events recorded"
                      emptyMessage="Admin actions will be logged here as they happen."
                      columns={[
                        { key: 'created_at', label: 'Time', render: (r) => <span className="text-xs text-[#6B7280]">{fmtDate(r.created_at)}</span> },
                        { key: 'action', label: 'Action', render: (r) => <span className="font-semibold">{r.action}</span> },
                        { key: 'actor_role', label: 'Actor' },
                        { key: 'target', label: 'Target', render: (r) => `${r.target_type}:${r.target_id}` },
                        { key: 'metadata', label: 'Metadata', render: (r) => <pre className="max-w-xs whitespace-pre-wrap font-sans text-xs text-[#6B7280]">{JSON.stringify(r.metadata || {})}</pre> },
                      ]}
                      items={data?.items}
                    />
                    <Pagination page={data?.page || page} total={data?.total || 0} limit={data?.limit || 20} onPage={setPage} />
                  </div>
                </div>
              )}

              {/* SETTINGS */}
              {section === 'settings' && (
                <div className="mt-6 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <h3 className="font-semibold">Your admin permissions</h3>
                    <p className="mt-1 text-xs text-[#6B7280]">Derived from server-side role and explicit grants — never from the browser.</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {permissions.length === 0 ? <span className="text-sm text-[#6B7280]">No permissions loaded.</span>
                        : permissions.map((p) => <span key={p} className="rounded-full border border-[#DCDCD4] bg-[#FAFAF8] px-2 py-1 font-mono text-[11px]">{p}</span>)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                    <h3 className="font-semibold">Media</h3>
                    <p className="mt-2 text-sm text-[#6B7280]">
                      Image and document management is URL-based. Upload files through the authenticated document API and paste the returned URL into content forms. Binary files are not stored directly in SQLite.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-5 lg:col-span-2">
                    <h3 className="font-semibold">Integration status</h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {['ai', 'email', 'calendar'].map((key) => (
                        <div key={key} className="rounded-lg border border-[#E5E7EB] p-3 text-sm capitalize">
                          {key}: <span className={data?.integrations?.[key]?.configured ? 'font-semibold text-emerald-700' : 'text-[#6B7280]'}>
                            {data?.integrations?.[key]?.configured ? 'Configured' : 'Not configured'}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-[#6B7280]">Detailed configuration is available from GET /api/health.</p>
                  </div>
                  {userSession.role === 'super_admin' && (
                    <div className="rounded-xl border border-[#DCDCD4] bg-white p-5 lg:col-span-2">
                      <h3 className="font-semibold">Permission grants</h3>
                      <p className="mt-1 text-xs text-[#6B7280]">Super admins may grant explicit permissions to individual administrators. Changes are audited.</p>
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead><tr className="border-b border-[#E5E7EB] text-xs text-[#6B7280]"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Permissions</th></tr></thead>
                          <tbody>
                            {(data?.permissions?.users || []).map((u) => {
                              const grants = (data?.permissions?.grants || []).filter((g) => g.user_id === u.id);
                              return (
                                <tr key={u.id} className="border-b border-[#F0F0EA]">
                                  <td className="py-2 pr-3">{u.full_name} <span className="text-xs text-[#6B7280]">({u.role})</span></td>
                                  <td className="py-2 pr-3">
                                    <div className="flex flex-wrap gap-1">
                                      {grants.length === 0 && <span className="text-xs text-[#6B7280]">None</span>}
                                      {grants.map((g) => (
                                        <button key={g.permission} type="button" title="Revoke"
                                          onClick={() => askConfirm('Revoke permission?', `${g.permission} will be removed from ${u.full_name}.`, () => runAction(() => api.revokeAdminPermission(u.id, g.permission), 'Permission revoked.'))}
                                          className="rounded-full border border-[#DCDCD4] px-2 py-0.5 font-mono text-[11px] hover:bg-red-50 hover:text-red-700">
                                          {g.permission} <X className="inline h-3 w-3" />
                                        </button>
                                      ))}
                                      <select
                                        onChange={(e) => {
                                          if (!e.target.value) return;
                                          const p = e.target.value;
                                          e.target.value = '';
                                          askConfirm('Grant permission?', `${p} will be granted to ${u.full_name}.`, () => runAction(() => api.grantAdminPermission(u.id, p), 'Permission granted.'));
                                        }}
                                        className="rounded border border-[#DCDCD4] bg-white px-2 py-0.5 text-xs">
                                        <option value="">+ Grant…</option>
                                        {(data?.permissions?.available || []).map((p) => <option key={p} value={p}>{p}</option>)}
                                      </select>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Editor modal */}
      {formOpen && (
        <Modal title={`${editingId ? 'Edit' : 'Create'} ${config?.label || (section === 'blogs' ? 'article' : 'content')}`} onClose={() => setFormOpen(false)} wide>
          <form onSubmit={saveForm} className="space-y-4">
            <FormFields
              fields={config?.fields || (section === 'blogs' ? BLOG_FIELDS : CONTENT_FIELDS)}
              form={form}
              onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
            />
            <div className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-[#374151]">
                Status
                <select value={form.status || 'DRAFT'} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-[#374151]">
                <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))} />
                Featured
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] pt-4">
              <button type="button" onClick={() => setFormOpen(false)} className="h-10 rounded-lg border border-[#DCDCD4] px-4 text-sm font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[#11162B] px-4 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Detail modal */}
      {detail && !formOpen && (
        <Modal title={detail.title || detail.full_name || 'Record details'} onClose={() => setDetail(null)} wide>
          <div className="space-y-3 text-sm">
            {Object.entries(detail).filter(([key]) => !key.endsWith('_json') && typeof detail[key] !== 'object').map(([key, value]) => (
              <div key={key} className="grid grid-cols-[160px_1fr] gap-3 border-b border-[#F0F0EA] py-1.5">
                <span className="font-mono text-xs text-[#6B7280]">{key}</span>
                <span className="break-words">{String(value ?? '—') || '—'}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setDetail(null)} className="rounded-lg border border-[#DCDCD4] px-4 py-2 text-sm font-semibold">Close</button>
          </div>
        </Modal>
      )}

      {/* Confirmation dialog */}
      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)}>
          <div className="flex gap-3">
            <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" />
            <p className="text-sm text-[#4E5258]">{confirm.message}</p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className="h-10 rounded-lg border border-[#DCDCD4] px-4 text-sm font-semibold">Cancel</button>
            <button type="button" onClick={() => { const action = confirm.action; setConfirm(null); action(); }}
              className="h-10 rounded-lg bg-[#B91C1C] px-4 text-sm font-semibold text-white">Confirm</button>
          </div>
        </Modal>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed right-5 bottom-5 z-[60] flex max-w-sm items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-xl ${toast.tone === 'error' ? 'bg-red-600 text-white' : 'bg-[#11162B] text-white'}`}>
          {toast.tone === 'error' ? <AlertTriangle className="h-4 w-4" /> : <Check className="h-4 w-4 text-emerald-300" />}
          {toast.message}
          <button type="button" onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100" aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </div>
  );
}
