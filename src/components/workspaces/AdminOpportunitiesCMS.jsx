import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../services/api';
import {
  EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill,
  formatDate, safeExternalUrl,
} from './WorkspaceBits';

const CATEGORIES = ['Grant', 'Government Scheme', 'Accelerator', 'Incubator', 'Competition', 'Startup Credits'];
const BLANK = {
  title: '', provider: '', category: 'Grant', description: '', supportSummary: '',
  offer: '', amount: '', eligibility: '', deadline: '', expiryDate: '',
  location: 'India', sector: 'All Sectors', stage: 'All Stages',
  sectorsText: '', stagesText: '', officialUrl: '', source: '', logoUrl: '',
  publishStatus: 'Draft', isFeatured: false, status: 'Open',
};

function toForm(o) {
  if (!o) return { ...BLANK };
  return {
    title: o.title || '', provider: o.provider || '', category: o.category || 'Grant',
    description: o.description || '', supportSummary: o.supportSummary || '',
    offer: o.offer || '', amount: o.amount || '', eligibility: o.eligibility || '',
    deadline: o.deadline || '', expiryDate: o.expiryDate || '',
    location: o.location || 'India', sector: o.sector || 'All Sectors', stage: o.stage || 'All Stages',
    sectorsText: (o.sectors || []).join(', '), stagesText: (o.stages || []).join(', '),
    officialUrl: o.officialUrl || '', source: o.source || '', logoUrl: o.logoUrl || '',
    publishStatus: o.publishStatus || 'Published', isFeatured: Boolean(o.isFeatured), status: o.status || 'Open',
  };
}

function toPayload(f) {
  return {
    title: f.title, provider: f.provider, category: f.category,
    description: f.description, supportSummary: f.supportSummary,
    offer: f.offer, amount: f.amount, eligibility: f.eligibility,
    deadline: f.deadline, expiryDate: f.expiryDate, location: f.location,
    sector: f.sector, stage: f.stage,
    sectors: f.sectorsText.split(',').map((s) => s.trim()).filter(Boolean),
    stages: f.stagesText.split(',').map((s) => s.trim()).filter(Boolean),
    officialUrl: f.officialUrl, source: f.source, logoUrl: f.logoUrl,
    publishStatus: f.publishStatus, isFeatured: f.isFeatured, status: f.status,
  };
}

export default function AdminOpportunitiesCMS({ onNotify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...BLANK });
  const [showForm, setShowForm] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOpportunities();
      setItems(res?.opportunities || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load opportunities.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => items.filter((o) => {
    if (categoryFilter !== 'All' && o.category !== categoryFilter) return false;
    if (statusFilter !== 'All' && o.publishStatus !== statusFilter) return false;
    if (q && !`${o.title} ${o.provider} ${o.description}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [items, categoryFilter, statusFilter, q]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...BLANK });
    setShowForm(true);
  };

  const openEdit = (o) => {
    setEditing(o);
    setForm(toForm(o));
    setShowForm(true);
  };

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const uploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const doc = await api.uploadDocument(file, 'opportunity_logo');
      setForm((prev) => ({ ...prev, logoUrl: api.getDocumentUrl(doc.id) }));
      setSuccess('Logo uploaded. Save to apply.');
    } catch (err) { setError(err.message || 'Logo upload failed.'); } finally { e.target.value = ''; }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = toPayload(form);
      if (editing) await api.updateAdminOpportunity(editing.id, payload);
      else await api.createAdminOpportunity(payload);
      setShowForm(false);
      setSuccess(editing ? 'Opportunity updated.' : 'Opportunity created.');
      await load();
      onNotify?.();
    } catch (err) {
      setError(err.message || 'Could not save opportunity.');
    } finally { setBusy(false); }
  };

  const quickUpdate = async (item, patch, message) => {
    setBusy(true);
    try {
      await api.updateAdminOpportunity(item.id, patch);
      setSuccess(message);
      await load();
      onNotify?.();
    } catch (err) { setError(err.message || 'Update failed.'); } finally { setBusy(false); }
  };

  const archive = async (item) => {
    if (!window.confirm(`Archive "${item.title}"? It will no longer appear publicly.`)) return;
    setBusy(true);
    try {
      await api.deleteAdminOpportunity(item.id);
      setSuccess('Opportunity archived.');
      await load();
      onNotify?.();
    } catch (err) { setError(err.message || 'Could not archive.'); } finally { setBusy(false); }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="CMS · Opportunities"
        title="Opportunities"
        description="Create, edit, feature, publish, unpublish, and archive grants, government schemes, accelerators, incubators, competitions, and startup credits."
        actions={<button type="button" className="sw-btn sw-btn-accent" onClick={openCreate}><Plus size={14} /> New opportunity</button>}
      />
      <ErrorNote message={error} onRetry={load} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}

      <div className="sw-card mb-4 space-y-3 p-3.5 sm:p-4">
        <div className="sw-field-row items-end">
          <Field label="Search">
            <input className="sw-input" placeholder="Title or provider…" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
          <Field label="Category">
            <select className="sw-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="All">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Publish status">
            <select className="sw-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              {['All', 'Published', 'Draft', 'Archived'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        </div>
      </div>

      {loading ? <LoadingNote label="Loading CMS records…" /> : filtered.length === 0 ? (
        <EmptyNote title="No matching records" description="Create an opportunity or adjust your filters." action={<button type="button" className="sw-btn sw-btn-accent" onClick={openCreate}><Plus size={14} /> New opportunity</button>} />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((o) => {
            const official = safeExternalUrl(o.officialUrl);
            return (
              <div key={o.id} className="sw-card flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="sw-badge sw-badge-accent">{o.category}</span>
                    <StatusPill status={o.publishStatus} />
                    {o.isFeatured && <span className="sw-badge sw-badge-warn">Featured</span>}
                  </div>
                  <h3 className="mt-1.5 text-[14px] font-semibold sw-wrap">{o.title}</h3>
                  <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {o.provider} · {o.sector} · {o.stage} · Deadline {o.deadline || '—'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                    <span>Updated {formatDate(o.updatedAt)}</span>
                    {official && <a href={official} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline" style={{ color: 'var(--accent-text)' }}>Official link <ExternalLink size={11} /></a>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => openEdit(o)}><Pencil size={13} /> Edit</button>
                  <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => quickUpdate(o, { publishStatus: o.publishStatus === 'Published' ? 'Draft' : 'Published', isFeatured: o.isFeatured }, o.publishStatus === 'Published' ? 'Unpublished (moved to Draft).' : 'Published publicly.')}>
                    {o.publishStatus === 'Published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" className={`sw-btn sw-btn-sm ${o.isFeatured ? 'sw-btn-accent' : ''}`} disabled={busy} onClick={() => quickUpdate(o, { isFeatured: !o.isFeatured }, o.isFeatured ? 'Removed featured flag.' : 'Marked featured.')}>
                    <Star size={13} fill={o.isFeatured ? 'currentColor' : 'none'} />
                  </button>
                  <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => archive(o)}><Trash2 size={13} /> Archive</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="sw-modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">{editing ? 'Edit opportunity' : 'New opportunity'}</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setShowForm(false)}><X size={15} /></button>
            </div>
            <form onSubmit={save} className="sw-modal-body space-y-3.5">
              <div className="sw-field-row">
                <Field label="Title *"><input className="sw-input" required value={form.title} onChange={set('title')} /></Field>
                <Field label="Provider / organisation"><input className="sw-input" value={form.provider} onChange={set('provider')} /></Field>
              </div>
              <div className="sw-field-row">
                <Field label="Category">
                  <select className="sw-select" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                </Field>
                <Field label="Publish status">
                  <select className="sw-select" value={form.publishStatus} onChange={set('publishStatus')}>
                    <option value="Draft">Draft (private)</option>
                    <option value="Published">Published (public)</option>
                    <option value="Archived">Archived</option>
                  </select>
                </Field>
              </div>
              <Field label="Description *"><textarea className="sw-textarea" required value={form.description} onChange={set('description')} /></Field>
              <Field label="Short summary"><input className="sw-input" value={form.supportSummary} onChange={set('supportSummary')} /></Field>
              <div className="sw-field-row">
                <Field label="Amount / offer"><input className="sw-input" placeholder="e.g. Up to ₹50L" value={form.amount} onChange={set('amount')} /></Field>
                <Field label="Offer text"><input className="sw-input" placeholder="e.g. Cloud credits worth $5k" value={form.offer} onChange={set('offer')} /></Field>
              </div>
              <Field label="Eligibility"><textarea className="sw-textarea" value={form.eligibility} onChange={set('eligibility')} /></Field>
              <div className="sw-field-row">
                <Field label="Deadline"><input className="sw-input" placeholder="YYYY-MM-DD or Rolling" value={form.deadline} onChange={set('deadline')} /></Field>
                <Field label="Expiry date"><input className="sw-input" placeholder="YYYY-MM-DD" value={form.expiryDate} onChange={set('expiryDate')} /></Field>
                <Field label="Location"><input className="sw-input" value={form.location} onChange={set('location')} /></Field>
                <Field label="Source"><input className="sw-input" value={form.source} onChange={set('source')} /></Field>
              </div>
              <div className="sw-field-row">
                <Field label="Primary sector"><input className="sw-input" value={form.sector} onChange={set('sector')} /></Field>
                <Field label="Primary stage"><input className="sw-input" value={form.stage} onChange={set('stage')} /></Field>
                <Field label="Sectors (comma separated)"><input className="sw-input" value={form.sectorsText} onChange={set('sectorsText')} /></Field>
                <Field label="Stages (comma separated)"><input className="sw-input" value={form.stagesText} onChange={set('stagesText')} /></Field>
              </div>
              <div className="sw-field-row">
                <Field label="Official / application URL"><input className="sw-input" type="url" value={form.officialUrl} onChange={set('officialUrl')} placeholder="https://…" /></Field>
                <Field label="Logo URL">
                  <div className="flex flex-wrap gap-2">
                    <input className="sw-input min-w-0 flex-1" type="url" value={form.logoUrl.startsWith('data:') ? '' : form.logoUrl} onChange={set('logoUrl')} />
                    <label className="sw-btn sw-btn-sm cursor-pointer"><Upload size={13} /> Upload
                      <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={uploadLogo} />
                    </label>
                  </div>
                </Field>
              </div>
              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} /> Featured</label>
                <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={form.status === 'Closed'} onChange={(e) => setForm((p) => ({ ...p, status: e.target.checked ? 'Closed' : 'Open' }))} /> Mark application window closed</label>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                <button type="button" className="sw-btn" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create opportunity'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
