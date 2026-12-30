import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../services/api';

const CATEGORIES = [
  'HR Templates',
  'Company Structure',
  'Legal, Compliance & Investments',
  'Sales & Partnerships',
  'Startup Pitch Decks',
];

const ENTITY_OPTIONS = [
  'Private Limited',
  'LLP',
  'Partnership',
  'Sole Proprietorship',
  'Startup/General',
];

const STAGE_OPTIONS = ['Idea', 'Pre-Seed', 'Seed', 'Early Growth', 'Growth'];

const EMPTY_FORM = {
  id: null,
  title: '',
  slug: '',
  category: 'Legal, Compliance & Investments',
  summary: '',
  description: '',
  entityTypes: ['Private Limited'],
  startupStages: ['Pre-Seed', 'Seed'],
  tagsText: '',
  primaryFormat: 'DOCX / Markdown',
  howToUseText: '',
  markdownContent: '',
  isPopular: false,
  publishStatus: 'Draft',
  displayOrder: 0,
};

function toForm(tpl) {
  return {
    id: tpl.id,
    title: tpl.title || '',
    slug: tpl.slug || '',
    category: tpl.category || CATEGORIES[0],
    summary: tpl.summary || '',
    description: tpl.description || '',
    entityTypes: Array.isArray(tpl.entityTypes) ? tpl.entityTypes : [],
    startupStages: Array.isArray(tpl.startupStages) ? tpl.startupStages : [],
    tagsText: (tpl.tags || []).join(', '),
    primaryFormat: tpl.primaryFormat || 'Markdown',
    howToUseText: (tpl.howToUse || []).join('\n'),
    markdownContent: tpl.markdownContent || '',
    isPopular: Boolean(tpl.isPopular),
    publishStatus: tpl.publishStatus || 'Draft',
    displayOrder: Number(tpl.displayOrder) || 0,
  };
}

export function TemplatesManager({ onNotify }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('All');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [versionLabel, setVersionLabel] = useState('Private Limited');
  const [activeVersions, setActiveVersions] = useState([]);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getTemplatesAdmin();
      setTemplates(res?.templates || []);
    } catch (e) {
      setErr(e?.message || 'Failed to load templates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setErr('');
    setForm({ ...EMPTY_FORM, displayOrder: templates.length + 1 });
    setActiveVersions([]);
  };

  const openEdit = (tpl) => {
    setErr('');
    setForm(toForm(tpl));
    setActiveVersions(tpl.versions || []);
  };

  const toggleMulti = (field, value) => {
    setForm((prev) => {
      const list = prev[field] || [];
      const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
      return { ...prev, [field]: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form?.title.trim()) {
      setErr('Title is required.');
      return;
    }
    setSaving(true);
    setErr('');
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      category: form.category,
      summary: form.summary,
      description: form.description,
      entityTypes: form.entityTypes,
      startupStages: form.startupStages,
      tags: form.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      primaryFormat: form.primaryFormat,
      howToUse: form.howToUseText.split('\n').map((s) => s.trim()).filter(Boolean),
      markdownContent: form.markdownContent,
      isPopular: form.isPopular,
      publishStatus: form.publishStatus,
      displayOrder: Number(form.displayOrder) || 0,
    };

    try {
      if (form.id) {
        await api.updateTemplateAdmin(form.id, payload);
        onNotify?.('Template updated.');
      } else {
        const res = await api.createTemplateAdmin(payload);
        setForm(toForm(res.template));
        setActiveVersions(res.template.versions || []);
        onNotify?.('Template created.');
      }
      await load();
    } catch (e2) {
      setErr(e2?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadVersion = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !form?.id) return;
    setUploading(true);
    setErr('');
    try {
      const res = await api.uploadTemplateFileAdmin(form.id, file, versionLabel || 'Standard');
      setActiveVersions(res.versions || []);
      await load();
      onNotify?.(`Uploaded ${file.name}.`);
    } catch (e2) {
      setErr(e2?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteVersion = async (fileId) => {
    if (!form?.id) return;
    const res = await api.deleteTemplateFileAdmin(form.id, fileId);
    setActiveVersions(res.versions || []);
    await load();
    onNotify?.('Removed template version.');
  };

  const handleStatusToggle = async (tpl, nextStatus) => {
    await api.updateTemplateAdmin(tpl.id, { publishStatus: nextStatus });
    await load();
    onNotify?.(`${tpl.title} marked ${nextStatus}.`);
  };

  const handlePopularToggle = async (tpl) => {
    await api.updateTemplateAdmin(tpl.id, { isPopular: !tpl.isPopular });
    await load();
  };

  const handleDelete = async (tpl) => {
    await api.deleteTemplateAdmin(tpl.id);
    if (form?.id === tpl.id) setForm(null);
    await load();
    onNotify?.(`Deleted ${tpl.title}.`);
  };

  const handleMove = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= templates.length) return;
    const next = templates.slice();
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setTemplates(next);
    await api.reorderTemplatesAdmin(next.map((t) => t.id));
  };

  const visibleList = catFilter === 'All'
    ? templates
    : templates.filter((t) => t.category === catFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCDCD4] bg-white p-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0E1012]">
            Startup Templates CMS ({templates.length})
          </h2>
          <p className="text-xs text-[#4E5258]">
            Manage templates, upload DOCX/PDF/PPTX/XLSX versions, and control visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter CMS templates by category"
            className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E1012]"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F3CC8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2530A8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Template</span>
          </button>
        </div>
      </div>

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}

      {form && (
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[#2F3CC8]/30 bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#ECECE6] pb-3">
            <h3 className="font-serif text-lg font-semibold text-[#0E1012]">
              {form.id ? `Edit: ${form.title}` : 'Create New Template'}
            </h3>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-full p-1 text-[#4E5258] hover:text-[#0E1012]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="block text-xs font-semibold text-[#0E1012]">
              Title *
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-[#0E1012]">
              Slug (auto if blank)
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 font-mono text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-[#0E1012]">
              Category *
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="block text-xs font-semibold text-[#0E1012]">
              Publish Status
              <select
                value={form.publishStatus}
                onChange={(e) => setForm({ ...form, publishStatus: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-xs"
              >
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Archived">Archived</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#0E1012]">
              Primary Format
              <input
                type="text"
                value={form.primaryFormat}
                onChange={(e) => setForm({ ...form, primaryFormat: e.target.value })}
                placeholder="DOCX / PDF / PPTX / XLSX"
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-[#0E1012]">
              <input
                type="checkbox"
                checked={form.isPopular}
                onChange={(e) => setForm({ ...form, isPopular: e.target.checked })}
              />
              <span>Mark as Most Popular</span>
            </label>
          </div>

          <label className="block text-xs font-semibold text-[#0E1012]">
            Summary
            <input
              type="text"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-[#0E1012]">
            Detailed Description
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-[#0E1012]">Entity Applicability</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ENTITY_OPTIONS.map((ent) => (
                  <button
                    key={ent}
                    type="button"
                    onClick={() => toggleMulti('entityTypes', ent)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      form.entityTypes.includes(ent)
                        ? 'border-[#2F3CC8] bg-[#EEF2FF] text-[#2F3CC8]'
                        : 'border-[#DCDCD4] bg-white text-[#4E5258]'
                    }`}
                  >
                    {ent}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-xs font-semibold text-[#0E1012]">Startup Stages</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {STAGE_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleMulti('startupStages', st)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      form.startupStages.includes(st)
                        ? 'border-[#2F3CC8] bg-[#EEF2FF] text-[#2F3CC8]'
                        : 'border-[#DCDCD4] bg-white text-[#4E5258]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="block text-xs font-semibold text-[#0E1012]">
              How-To-Use Steps (1 per line)
              <textarea
                rows={4}
                value={form.howToUseText}
                onChange={(e) => setForm({ ...form, howToUseText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-[#0E1012]">
              Inline Template Content (Markdown)
              <textarea
                rows={4}
                value={form.markdownContent}
                onChange={(e) => setForm({ ...form, markdownContent: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] px-3 py-2 font-mono text-xs"
              />
            </label>
          </div>

          {/* File Versions Uploader (available once template record exists) */}
          {form.id && (
            <div className="rounded-xl border border-[#ECECE6] bg-[#FCFCFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0E1012]">
                  Downloadable Document Versions (PDF, DOCX, PPTX, XLSX)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Version label (e.g. Private Limited)"
                    className="rounded-lg border border-[#DCDCD4] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#11162B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2F3CC8]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.pptx,.xlsx,.csv,.md,.png,.jpg,.jpeg,.svg,.webp"
                      onChange={handleUploadVersion}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {activeVersions.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {activeVersions.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#0E1012]">
                        {v.versionLabel} · <span className="font-mono text-[#4E5258]">{v.format}</span>
                        {v.fileName ? ` · ${v.fileName}` : ' · Inline Markdown'}
                      </span>
                      <div className="flex items-center gap-2">
                        {v.hasFile && (
                          <a
                            href={`/api/admin/templates/${encodeURIComponent(form.id)}/files/${encodeURIComponent(v.id)}/preview`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#2F3CC8] hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Preview</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteVersion(v.id)}
                          className="text-red-600 hover:text-red-800"
                          aria-label={`Remove version ${v.versionLabel}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-lg border border-[#DCDCD4] px-4 py-2 text-xs font-semibold text-[#4E5258]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2F3CC8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2530A8]"
            >
              {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#4E5258]">Loading templates catalog...</p>
      ) : (
        <div className="space-y-2">
          {visibleList.map((tpl, idx) => (
            <div
              key={tpl.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCDCD4] bg-white px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0E1012]">{tpl.title}</span>
                  <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2F3CC8]">
                    {tpl.category}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      tpl.publishStatus === 'Published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : tpl.publishStatus === 'Archived'
                          ? 'bg-gray-100 text-gray-600'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {tpl.publishStatus}
                  </span>
                  {tpl.isPopular && (
                    <span className="rounded-full bg-[#11162B] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      MOST POPULAR
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#4E5258]">
                  /{tpl.slug} · {tpl.downloadCount} downloads · {(tpl.versions || []).length} versions
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {catFilter === 'All' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${tpl.title} up`}
                      className="rounded-lg border border-[#DCDCD4] p-1.5 text-[#4E5258] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === visibleList.length - 1}
                      aria-label={`Move ${tpl.title} down`}
                      className="rounded-lg border border-[#DCDCD4] p-1.5 text-[#4E5258] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handlePopularToggle(tpl)}
                  title="Toggle Most Popular"
                  className={`rounded-lg border p-1.5 ${
                    tpl.isPopular
                      ? 'border-[#2F3CC8] bg-[#EEF2FF] text-[#2F3CC8]'
                      : 'border-[#DCDCD4] text-[#4E5258]'
                  }`}
                >
                  <Star className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleStatusToggle(
                      tpl,
                      tpl.publishStatus === 'Published' ? 'Draft' : 'Published'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 text-xs font-semibold text-[#0E1012] hover:border-[#2F3CC8]"
                >
                  {tpl.publishStatus === 'Published' ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Unpublish</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openEdit(tpl)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 text-xs font-semibold text-[#0E1012] hover:border-[#2F3CC8]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(tpl)}
                  aria-label={`Delete ${tpl.title}`}
                  className="rounded-lg border border-[#DCDCD4] p-1.5 text-red-600 hover:border-red-300 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
