import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  ConfirmDialog,
  EmptyState,
  FeaturedBadge,
  Pagination,
  StatusBadge,
  formatDateTime,
} from './ui';

const TYPE_CONFIG = {
  opportunity: {
    eyebrow: 'Public Website · Funding & Opportunities',
    title: 'Funding Opportunities',
    subtitle: 'Grants, government schemes, funding programs, competitions and fellowships. Admin-created records are the public source of truth.',
    newLabel: 'New opportunity',
    typeLabel: 'Opportunity type',
    typeOptions: ['', 'Grants', 'Government Schemes', 'Startup Programs', 'Funding Programs', 'Competitions', 'Fellowships', 'Incubation', 'Other'],
    statusOptions: ['Open', 'Rolling', 'Cohort-based', 'Upcoming', 'Closed'],
    fields: [
      'organization', 'opportunityType', 'category', 'fundingSupport', 'eligibility',
      'location', 'deadline', 'status', 'applicationLink', 'officialWebsite',
      'stages', 'sectors', 'tags', 'summary', 'description',
    ],
  },
  accelerator: {
    eyebrow: 'Public Website · Ecosystem Programs',
    title: 'Accelerators & Programs',
    subtitle: 'Manage accelerators, incubators, startup programs, government programs and fellowships.',
    newLabel: 'New program',
    typeLabel: 'Program type',
    typeOptions: ['', 'Accelerator', 'Incubator', 'Startup Program', 'Government Program', 'Fellowship Program', 'Other'],
    statusOptions: ['Open', 'Rolling', 'Cohort-based', 'Upcoming', 'Closed'],
    fields: [
      'organization', 'opportunityType', 'category', 'fundingSupport', 'eligibility',
      'location', 'deadline', 'status', 'applicationLink', 'officialWebsite',
      'stages', 'sectors', 'tags', 'summary', 'description',
    ],
  },
  investor: {
    eyebrow: 'Public Website · Capital Network',
    title: 'Investors & Funds',
    subtitle: 'Curate publicly displayed investor profiles. Registered investor accounts remain separate and unaffected.',
    newLabel: 'New investor',
    typeLabel: 'Investor type',
    typeOptions: ['', 'Angel Investor', 'Venture Capital', 'Micro VC', 'Corporate VC', 'Government Fund', 'Family Office', 'Impact Fund'],
    statusOptions: ['Open', 'Closed'],
    fields: [
      'organization', 'opportunityType', 'fundingSupport', 'stages', 'sectors',
      'location', 'officialWebsite', 'linkedin', 'tags', 'summary', 'description',
    ],
  },
  mentor: {
    eyebrow: 'Public Website · Mentors & Experts',
    title: 'Mentors & Experts',
    subtitle: 'Manage publicly displayed mentor and advisor profiles. Mentorship request routing is unchanged.',
    newLabel: 'New mentor / expert',
    typeLabel: 'Profile category',
    typeOptions: ['', 'Mentor', 'Expert', 'Legal', 'Financial', 'Marketing', 'Technology', 'Business Development', 'Startup Compliance'],
    statusOptions: ['Open'],
    fields: [
      'roleTitle', 'organization', 'opportunityType', 'sectors', 'category',
      'location', 'officialWebsite', 'linkedin', 'tags', 'summary', 'description',
    ],
  },
  announcement: {
    eyebrow: 'Public Website · Homepage',
    title: 'Announcements',
    subtitle: 'Time-sensitive notices surfaced on the public homepage when published.',
    newLabel: 'New announcement',
    typeLabel: 'Announcement type',
    typeOptions: ['', 'Announcement', 'Program Update', 'Deadline Notice', 'Ecosystem News'],
    statusOptions: ['Open', 'Closed'],
    fields: ['summary', 'deadline', 'applicationLink', 'officialWebsite', 'tags', 'description'],
  },
};

const FIELD_META = {
  organization: { label: 'Organization / company', placeholder: 'Organization name' },
  roleTitle: { label: 'Role / title', placeholder: 'Former VP Product, Operator' },
  opportunityType: { label: 'Type', select: true },
  category: { label: 'Category / industry', placeholder: 'All Sectors' },
  fundingSupport: { label: 'Funding / support description', placeholder: 'e.g. Up to ₹50L non-dilutive grant or ₹50L – ₹2Cr ticket' },
  eligibility: { label: 'Eligibility', textarea: true, placeholder: 'Who can apply?' },
  location: { label: 'Location', placeholder: 'India / Bengaluru, Karnataka' },
  deadline: { label: 'Deadline / dates', placeholder: '2026-12-31 or Rolling' },
  status: { label: 'Status', select: true },
  applicationLink: { label: 'Application link', placeholder: 'https://…', url: true },
  officialWebsite: { label: 'Official website', placeholder: 'https://…', url: true },
  linkedin: { label: 'LinkedIn / profile URL', placeholder: 'https://linkedin.com/in/…', url: true },
  stages: { label: 'Stages (comma separated)', placeholder: 'Pre-Seed, Seed' },
  sectors: { label: 'Sectors / expertise (comma separated)', placeholder: 'AI, DeepTech, FinTech' },
  tags: { label: 'Tags (comma separated)', placeholder: 'Government Scheme, Non-Dilutive' },
  summary: { label: 'Short summary', placeholder: 'One-line summary shown in listings' },
  description: { label: 'Description', textarea: true, placeholder: 'Full details displayed to visitors' },
};

function emptyDraft(type) {
  return {
    id: null,
    title: '',
    organization: '',
    roleTitle: '',
    opportunityType: type === 'opportunity' ? 'Grants' : type === 'accelerator' ? 'Accelerator' : '',
    category: '',
    description: '',
    summary: '',
    eligibility: '',
    location: '',
    fundingSupport: '',
    applicationLink: '',
    officialWebsite: '',
    deadline: '',
    status: 'Open',
    stagesText: '',
    sectorsText: '',
    tagsText: '',
    logoDocId: '',
    linkedin: '',
    isFeatured: false,
    isPublished: false,
    displayOrder: 0,
  };
}

function toDraft(item, type, order) {
  return {
    id: item.id,
    title: item.title || '',
    organization: item.organization || '',
    roleTitle: item.roleTitle || '',
    opportunityType: item.opportunityType || item.grantType || (type === 'opportunity' ? 'Grants' : ''),
    category: item.category || item.industry || '',
    description: item.description || '',
    summary: item.summary || item.supportSummary || '',
    eligibility: item.eligibility || '',
    location: item.location || item.locationRestriction || '',
    fundingSupport: item.fundingSupport || item.fundingAmount || '',
    applicationLink: item.applicationLink || item.applicationUrl || '',
    officialWebsite: item.officialWebsite || '',
    deadline: item.deadline || '',
    status: item.status || 'Open',
    stagesText: (item.stages || item.investmentStages || []).join(', '),
    sectorsText: (item.sectors || item.preferredIndustries || []).join(', '),
    tagsText: (item.tags || []).join(', '),
    logoDocId: item.logoDocId || '',
    linkedin: item.linkedin || '',
    isFeatured: Boolean(item.isFeatured),
    isPublished: Boolean(item.isPublished),
    displayOrder: Number(item.displayOrder) || order,
  };
}

function toPayload(draft) {
  const split = (s) => String(s || '').split(',').map((v) => v.trim()).filter(Boolean);
  return {
    title: draft.title,
    organization: draft.organization,
    roleTitle: draft.roleTitle,
    opportunityType: draft.opportunityType,
    category: draft.category,
    description: draft.description,
    summary: draft.summary,
    eligibility: draft.eligibility,
    location: draft.location,
    fundingSupport: draft.fundingSupport,
    applicationLink: draft.applicationLink,
    officialWebsite: draft.officialWebsite,
    deadline: draft.deadline,
    status: draft.status,
    stages: split(draft.stagesText),
    sectors: split(draft.sectorsText),
    tags: split(draft.tagsText),
    logoDocId: draft.logoDocId || null,
    linkedin: draft.linkedin,
    isFeatured: Boolean(draft.isFeatured),
    isPublished: Boolean(draft.isPublished),
    displayOrder: Number.isFinite(Number(draft.displayOrder)) ? Number(draft.displayOrder) : 0,
  };
}

const PAGE_SIZE = 8;

export function CmsCollectionManager({ type, onNotify }) {
  const config = TYPE_CONFIG[type];
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [featured, setFeatured] = useState('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('order');
  const [draft, setDraft] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const notify = onNotify || (() => {});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getCmsItems(type, {
        q: query,
        status,
        featured,
        category,
        sort,
        page,
        pageSize: PAGE_SIZE,
      });
      setItems(res?.items || []);
      setTotal(Number(res?.total) || 0);
      setTotalPages(Number(res?.totalPages) || 1);
    } catch (err) {
      setError(err?.message || `Unable to load ${config.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [type, query, status, featured, category, sort, page, config.title]);

  useEffect(() => {
    load();
  }, [load]);

  const categoryOptions = useMemo(() => {
    const opts = new Set();
    items.forEach((item) => {
      if (item.opportunityType || item.grantType) opts.add(item.opportunityType || item.grantType);
    });
    return ['all', ...Array.from(opts).sort()];
  }, [items]);

  const updateDraft = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;
    setUploading(true);
    setError('');
    try {
      const res = await api.uploadCmsImage(file);
      updateDraft('logoDocId', res.id);
      notify('Image uploaded. Save the form to apply it.');
    } catch (err) {
      setError(err?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      setError('A name / title is required.');
      return;
    }
    if (type === 'opportunity' && !draft.organization.trim()) {
      setError('Organization / provider is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = toPayload(draft);
      if (draft.id) await api.updateCmsItem(type, draft.id, payload);
      else await api.createCmsItem(type, payload);
      setDraft(null);
      notify(draft.isPublished ? 'Saved and published.' : 'Draft saved.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to save.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (item) => {
    setError('');
    try {
      await api.updateCmsItem(type, item.id, { isPublished: !item.isPublished });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isPublished: !item.isPublished } : x)));
      notify(item.isPublished ? 'Unpublished from public site.' : 'Published to public site.');
    } catch (err) {
      setError(err?.message || 'Unable to update publish state.');
    }
  };

  const toggleFeatured = async (item) => {
    setError('');
    try {
      await api.updateCmsItem(type, item.id, { isFeatured: !item.isFeatured });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isFeatured: !item.isFeatured } : x)));
      notify(item.isFeatured ? 'Featured flag removed.' : 'Marked as featured.');
    } catch (err) {
      setError(err?.message || 'Unable to update featured state.');
    }
  };

  const move = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setError('');
    try {
      await api.reorderCmsItems(type, next.map((x) => x.id));
      setItems(next.map((x, idx) => ({ ...x, displayOrder: idx })));
      notify('Display order updated.');
    } catch (err) {
      setError(err?.message || 'Unable to reorder items.');
      load();
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await api.deleteCmsItem(type, pendingDelete.id);
      setPendingDelete(null);
      notify('Item deleted.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to delete.');
    }
  };

  const renderField = (key) => {
    const meta = FIELD_META[key] || { label: key };
    const gridClass = meta.textarea || ['description', 'eligibility'].includes(key) ? 'sm:col-span-2' : '';
    const fieldValue = draft[key] ?? '';

    if (key === 'opportunityType' || key === 'status') {
      const options = key === 'status' ? config.statusOptions : config.typeOptions;
      return (
        <div key={key} className={`cms-field ${gridClass}`}>
          <label className="cms-field-label" htmlFor={`cms-${key}`}>{config.typeLabel && key === 'opportunityType' ? config.typeLabel : meta.label}</label>
          <select
            id={`cms-${key}`}
            className="cms-select"
            value={fieldValue}
            onChange={(e) => updateDraft(key, e.target.value)}
          >
            {options.map((opt) => <option key={opt || 'none'} value={opt}>{opt || 'Select…'}</option>)}
          </select>
        </div>
      );
    }
    if (['stages', 'sectors', 'tags'].includes(key)) {
      const draftKey = `${key}Text`;
      return (
        <div key={key} className={`cms-field ${gridClass}`}>
          <label className="cms-field-label" htmlFor={`cms-${key}`}>{meta.label}</label>
          <input
            id={`cms-${key}`}
            className="cms-input"
            value={draft[draftKey] || ''}
            onChange={(e) => updateDraft(draftKey, e.target.value)}
            placeholder={meta.placeholder}
          />
        </div>
      );
    }
    if (meta.textarea) {
      return (
        <div key={key} className={`cms-field ${gridClass}`}>
          <label className="cms-field-label" htmlFor={`cms-${key}`}>{meta.label}</label>
          <textarea
            id={`cms-${key}`}
            className="cms-textarea"
            value={fieldValue}
            onChange={(e) => updateDraft(key, e.target.value)}
            placeholder={meta.placeholder}
          />
        </div>
      );
    }
    return (
      <div key={key} className={`cms-field ${gridClass}`}>
        <label className="cms-field-label" htmlFor={`cms-${key}`}>{meta.label}</label>
        <input
          id={`cms-${key}`}
          type={meta.url ? 'url' : 'text'}
          className="cms-input"
          value={fieldValue}
          onChange={(e) => updateDraft(key, e.target.value)}
          placeholder={meta.placeholder}
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="cms-page-header">
        <div>
          <span className="cms-eyebrow">{config.eyebrow}</span>
          <h2 className="cms-page-title">{config.title}</h2>
          <p className="cms-page-subtitle">{config.subtitle}</p>
        </div>
        <button
          type="button"
          className="cms-btn cms-btn-primary"
          onClick={() => { setDraft({ ...emptyDraft(type), displayOrder: total }); setError(''); }}
        >
          <Plus className="h-3.5 w-3.5" /> {config.newLabel}
        </button>
      </div>

      {error && <p role="alert" className="cms-alert">{error}</p>}

      {draft && (
        <form onSubmit={handleSave} className="cms-form-panel">
          <div className="cms-form-header">
            <h3 className="text-[14px] font-semibold">{draft.id ? `Edit ${config.title.toLowerCase()}` : config.newLabel}</h3>
            <button type="button" className="cms-btn cms-btn-sm cms-btn-icon" onClick={() => setDraft(null)} aria-label="Close editor">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="cms-form-body space-y-4">
            <div className="cms-form-grid">
              <div className="cms-field sm:col-span-2">
                <label className="cms-field-label cms-required" htmlFor="cms-title">
                  {type === 'investor' ? 'Investor / fund name' : type === 'mentor' ? 'Full name' : type === 'announcement' ? 'Announcement title' : 'Opportunity / program name'}
                </label>
                <input
                  id="cms-title"
                  className="cms-input"
                  value={draft.title}
                  onChange={(e) => updateDraft('title', e.target.value)}
                  maxLength={240}
                  required
                />
              </div>
              {config.fields.map(renderField)}
              <div className="cms-field sm:col-span-2">
                <span className="cms-field-label">Logo / profile image</span>
                <div className="cms-media-drop">
                  <div className="cms-media-preview">
                    {draft.logoDocId ? (
                      <img src={api.getMediaUrl(draft.logoDocId, { authenticated: true })} alt="Image preview" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <ImageIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="cms-btn cms-btn-sm cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Uploading…' : 'Upload image'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={handleImageUpload}
                        disabled={uploading}
                      />
                    </label>
                    {draft.logoDocId && (
                      <button
                        type="button"
                        className="cms-btn cms-btn-sm ml-2"
                        onClick={() => updateDraft('logoDocId', '')}
                      >
                        Remove
                      </button>
                    )}
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">JPG, PNG or WEBP · up to 10 MB · stored in MongoDB GridFS.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="cms-form-footer">
              <div className="cms-checkbox-row">
                <label className="cms-checkbox">
                  <input type="checkbox" checked={draft.isFeatured} onChange={(e) => updateDraft('isFeatured', e.target.checked)} />
                  Featured
                </label>
                <label className="cms-checkbox">
                  <input type="checkbox" checked={draft.isPublished} onChange={(e) => updateDraft('isPublished', e.target.checked)} />
                  Published
                </label>
                <label className="inline-flex items-center gap-2 text-[12px] font-semibold">
                  Display order
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    className="cms-input !w-20"
                    value={draft.displayOrder}
                    onChange={(e) => updateDraft('displayOrder', e.target.value)}
                  />
                </label>
              </div>
              <button type="button" className="cms-btn" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="cms-btn cms-btn-primary" disabled={saving || uploading}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="cms-card">
        <div className="cms-toolbar">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              className="cms-input !pl-9"
              placeholder="Search name, organization, description…"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            />
          </div>
          <select className="cms-select !w-auto" aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="unpublished">Draft</option>
          </select>
          <select className="cms-select !w-auto" aria-label="Filter by featured" value={featured} onChange={(e) => { setFeatured(e.target.value); setPage(1); }}>
            <option value="all">All items</option>
            <option value="true">Featured only</option>
            <option value="false">Not featured</option>
          </select>
          <select className="cms-select !w-auto" aria-label="Filter by type" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            {categoryOptions.map((opt) => (
              <option key={opt} value={opt}>{opt === 'all' ? 'All types' : opt}</option>
            ))}
          </select>
          <select className="cms-select !w-auto" aria-label="Sort items" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="order">Display order</option>
            <option value="newest">Newest</option>
            <option value="updated">Recently updated</option>
            <option value="title">Name A–Z</option>
          </select>
        </div>

        {loading ? (
          <div className="cms-empty">Loading {config.title.toLowerCase()}…</div>
        ) : items.length === 0 ? (
          <EmptyState
            title={total === 0 ? `No ${config.title.toLowerCase()} yet` : 'No matching items'}
            description={
              total === 0
                ? 'Create the first record and publish it to make it visible on the public platform.'
                : 'Adjust the search or filters to find items.'
            }
          />
        ) : (
          <div className="cms-list">
            {items.map((item, index) => (
              <div key={item.id} className="cms-row">
                <span className="cms-row-index">{String((page - 1) * PAGE_SIZE + index + 1).padStart(2, '0')}</span>
                <div className="cms-row-thumb">
                  {item.logoUrl ? <img src={item.logoUrl} alt="" /> : <ImageIcon className="h-4 w-4" />}
                </div>
                <div className="cms-row-body">
                  <div className="cms-row-title">
                    <span>{item.title}</span>
                    <StatusBadge published={item.isPublished} />
                    <FeaturedBadge featured={item.isFeatured} />
                  </div>
                  <p className="cms-row-meta">
                    {[item.organization, item.opportunityType || item.grantType, item.location, item.fundingSupport || item.fundingAmount]
                      .filter(Boolean).join(' · ') || 'No additional details'}
                  </p>
                  <p className="cms-row-submeta">
                    Order {item.displayOrder} · {item.status || 'Open'} · Updated {formatDateTime(item.updatedAt)}
                  </p>
                </div>
                <div className="cms-row-actions">
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-icon"
                    disabled={index === 0 || sort !== 'order'}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${item.title} earlier`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-icon"
                    disabled={index === items.length - 1 || sort !== 'order'}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${item.title} later`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() => toggleFeatured(item)}
                    title="Toggle featured"
                  >
                    <Star className={`h-3.5 w-3.5 ${item.isFeatured ? 'fill-current text-[var(--accent-text)]' : ''}`} />
                  </button>
                  <button type="button" className="cms-btn cms-btn-sm" onClick={() => togglePublish(item)}>
                    {item.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {item.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() => { setDraft(toDraft(item, type, item.displayOrder)); setError(''); }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-danger cms-btn-icon"
                    onClick={() => setPendingDelete(item)}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPage={setPage} />
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Are you sure you want to delete this?"
          message={`Delete "${pendingDelete.title}"? Published visitors will immediately stop seeing it. Items linked to saved grants or applications are unpublished instead of deleted to preserve references.`}
          onConfirm={remove}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
