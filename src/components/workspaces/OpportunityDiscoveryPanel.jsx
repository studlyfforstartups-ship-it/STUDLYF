import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, ExternalLink, FileText, Filter, Search, X } from 'lucide-react';
import { api } from '../../services/api';
import {
  EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill,
  formatDate, safeExternalUrl,
} from './WorkspaceBits';

const CATEGORIES = ['All', 'Grant', 'Government Scheme', 'Accelerator', 'Incubator', 'Competition', 'Startup Credits'];
const STAGES = ['All Stages', 'Idea', 'Pre-Seed', 'Seed', 'Early Stage', 'Growth'];
const APPLICATION_STATUSES = ['All', 'Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn'];

export default function OpportunityDiscoveryPanel({ onNotify }) {
  const [data, setData] = useState({ opportunities: [], savedIds: [], applications: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [sector, setSector] = useState('All Sectors');
  const [stage, setStage] = useState('All Stages');
  const [sort, setSort] = useState('deadline');
  const [savedOnly, setSavedOnly] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [view, setView] = useState('discover');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [appStatement, setAppStatement] = useState('');
  const [appNotes, setAppNotes] = useState('');
  const [appDocId, setAppDocId] = useState('');
  const [appStatus, setAppStatus] = useState('Submitted');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getFounderOpportunities({ q, category, sector, stage, sort });
      setData(res || { opportunities: [], savedIds: [], applications: [] });
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Could not load opportunities.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [q, category, sector, stage, sort]);

  useEffect(() => { const t = setTimeout(() => load(), 250); return () => clearTimeout(t); }, [load]);

  const sectors = useMemo(() => {
    const set = new Set(['All Sectors']);
    for (const o of data.opportunities || []) if (o.sector) set.add(o.sector);
    return Array.from(set);
  }, [data.opportunities]);

  const visibleOpportunities = useMemo(() => (
    (data.opportunities || []).filter((o) => !savedOnly || (data.savedIds || []).includes(o.id))
  ), [data.opportunities, data.savedIds, savedOnly]);

  const visibleApplications = useMemo(() => (
    (data.applications || []).filter((a) => statusFilter === 'All' || a.status === statusFilter)
  ), [data.applications, statusFilter]);

  const toggleSave = async (opp) => {
    const saved = (data.savedIds || []).includes(opp.id);
    try {
      if (saved) await api.unsaveOpportunity(opp.id);
      else await api.saveOpportunity(opp.id);
      setData((prev) => ({
        ...prev,
        savedIds: saved ? prev.savedIds.filter((id) => id !== opp.id) : [...prev.savedIds, opp.id],
      }));
      setSuccess(saved ? 'Removed from saved opportunities.' : 'Opportunity saved.');
      onNotify?.();
    } catch (err) { setError(err.message || 'Could not update bookmark.'); }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await api.applyToOpportunity(selected.id, {
        status: appStatus,
        statement: appStatement,
        notes: appNotes,
        documentId: appDocId,
      });
      setSelected(null);
      setAppStatement(''); setAppNotes(''); setAppDocId(''); setAppStatus('Submitted');
      setSuccess('Application recorded and added to your tracker.');
      await load(true);
      onNotify?.();
    } catch (err) {
      setError(err.message || 'Could not submit application.');
    } finally { setBusy(false); }
  };

  const uploadAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const doc = await api.uploadDocument(file, 'opportunity_application');
      setAppDocId(doc.id);
      setSuccess(`Attached ${doc.original_name || file.name}`);
    } catch (err) { setError(err.message || 'Upload failed.'); } finally { e.target.value = ''; }
  };

  const withdrawApplication = async (id) => {
    try {
      await api.updateOpportunityApplication(id, { status: 'Withdrawn', notes: 'Withdrawn by founder' });
      setSuccess('Application withdrawn.');
      await load(true);
    } catch (err) { setError(err.message || 'Could not withdraw application.'); }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Discovery & Tracking"
        title="Opportunity Discovery"
        description="Published grants, government schemes, accelerators, incubators, competitions, and startup credits. Only admin-published opportunities appear here."
        actions={
          <>
            <button type="button" className={`sw-btn sw-btn-sm ${view === 'discover' ? 'sw-btn-primary' : ''}`} onClick={() => setView('discover')}>
              Browse ({(data.opportunities || []).length})
            </button>
            <button type="button" className={`sw-btn sw-btn-sm ${view === 'applications' ? 'sw-btn-primary' : ''}`} onClick={() => setView('applications')}>
              My Applications ({(data.applications || []).length})
            </button>
            <button type="button" className={`sw-btn sw-btn-sm ${showSaved ? 'sw-btn-accent' : ''}`} onClick={() => setShowSaved((v) => !v)}>
              <Bookmark size={14} /> Saved ({(data.savedIds || []).length})
            </button>
          </>
        }
      />
      <ErrorNote message={error} onRetry={() => load()} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}
      {loading ? <LoadingNote label="Loading opportunities…" /> : view === 'applications' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter size={14} style={{ color: 'var(--text-muted)' }} />
            {APPLICATION_STATUSES.map((s) => (
              <button key={s} type="button" className={`sw-btn sw-btn-sm ${statusFilter === s ? 'sw-btn-accent' : ''}`} onClick={() => setStatusFilter(s)}>{s}</button>
            ))}
          </div>
          {visibleApplications.length === 0 ? (
            <EmptyNote title="No applications yet" description="Save and apply to an opportunity to track its status, next action, and history here." />
          ) : visibleApplications.map((a) => (
            <div key={a.id} className="sw-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-semibold sw-wrap">{a.opportunity_title}</h3>
                    <StatusPill status={a.status} />
                  </div>
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {a.opportunity_provider} · {a.opportunity_category} · Submitted {formatDate(a.created_at)}
                  </p>
                  {a.next_action && <p className="mt-1.5 text-[12.5px] font-medium">Next action: {a.next_action}</p>}
                  {a.notes && <p className="mt-1 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>Notes: {a.notes}</p>}
                  {a.statement && <p className="mt-1.5 text-[12.5px] sw-wrap">Statement: {a.statement}</p>}
                </div>
                {['Draft', 'Submitted'].includes(a.status) && (
                  <button type="button" className="sw-btn sw-btn-sm" onClick={() => withdrawApplication(a.id)}>Withdraw</button>
                )}
              </div>
              {a.history?.length > 0 && (
                <details className="mt-3 border-t pt-2.5" style={{ borderColor: 'var(--border)' }}>
                  <summary className="cursor-pointer text-[12px] font-medium" style={{ color: 'var(--accent-text)' }}>Status history ({a.history.length})</summary>
                  <ul className="mt-2 space-y-1.5">
                    {a.history.map((h) => (
                      <li key={h.id} className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                        {formatDate(h.created_at)} — <strong>{h.to_status}</strong>{h.note ? `: ${h.note}` : ''}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="sw-card space-y-3 p-3.5 sm:p-4">
            <div className="sw-field-row items-end">
              <Field label="Search">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                  <input className="sw-input pl-9" placeholder="Title, provider, eligibility…" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              </Field>
              <Field label="Category">
                <select className="sw-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Sector">
                <select className="sw-select" value={sector} onChange={(e) => setSector(e.target.value)}>
                  {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Stage">
                <select className="sw-select" value={stage} onChange={(e) => setStage(e.target.value)}>
                  {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Sort">
                <select className="sw-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="deadline">Deadline (soonest)</option>
                  <option value="newest">Newest</option>
                  <option value="title">Title (A–Z)</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 text-[12.5px] pb-2">
                <input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} /> Saved only
              </label>
            </div>
          </div>

          {visibleOpportunities.length === 0 ? (
            <EmptyNote title="No matching opportunities" description="Adjust filters or check back once new opportunities are published." />
          ) : (
            <div className="sw-grid-3">
              {visibleOpportunities.map((o) => {
                const isSaved = (data.savedIds || []).includes(o.id);
                const alreadyApplied = (data.applications || []).some((a) => a.grant_id === o.id && !['Withdrawn', 'Rejected'].includes(a.status));
                const official = safeExternalUrl(o.officialUrl);
                return (
                  <article key={o.id} className="sw-card flex flex-col p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="sw-badge sw-badge-accent">{o.category}</span>
                        {o.isFeatured && <span className="sw-badge sw-badge-warn">Featured</span>}
                      </div>
                      <button type="button" className="sw-btn sw-btn-sm" onClick={() => toggleSave(o)} aria-label={isSaved ? 'Remove bookmark' : 'Save opportunity'}>
                        <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} /> {isSaved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                    <h3 className="mt-3 font-serif text-lg leading-snug sw-wrap">{o.title}</h3>
                    <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>{o.provider} · {o.sector} · {o.stage}</p>
                    <p className="mt-2 line-clamp-3 flex-1 text-[12.5px] leading-relaxed sw-wrap" style={{ color: 'var(--text-muted)' }}>{o.description}</p>
                    <div className="mt-3 space-y-1 border-t pt-3 text-[12px]" style={{ borderColor: 'var(--border)' }}>
                      {o.amount && <p><strong>Support:</strong> {o.amount}</p>}
                      {o.deadline && <p><strong>Deadline:</strong> {o.deadline}</p>}
                      {o.location && <p><strong>Location:</strong> {o.location}</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="sw-btn sw-btn-sm" onClick={() => { setSelected(o); setAppStatement(''); setAppNotes(''); setAppDocId(''); }}>View details</button>
                      <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" disabled={alreadyApplied} onClick={() => { setSelected(o); setAppStatement(''); setAppNotes(''); setAppDocId(''); }}>
                        {alreadyApplied ? 'Applied' : 'Apply / Save draft'}
                      </button>
                      {official && <a className="sw-btn sw-btn-sm" href={official} target="_blank" rel="noreferrer">Official link <ExternalLink size={12} /></a>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selected && (
        <div className="sw-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap gap-1.5"><span className="sw-badge sw-badge-accent">{selected.category}</span><StatusPill status={selected.publishStatus} /></div>
                <h3 className="font-serif text-xl leading-snug">{selected.title}</h3>
                <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{selected.provider}</p>
              </div>
              <button type="button" className="sw-btn sw-btn-sm shrink-0" onClick={() => setSelected(null)}><X size={15} /></button>
            </div>
            <div className="sw-modal-body space-y-4">
              <div className="sw-grid-2 text-[12.5px]">
                <p><strong>Amount / Offer:</strong> {selected.amount || '—'}</p>
                <p><strong>Deadline:</strong> {selected.deadline || selected.expiryDate || '—'}</p>
                <p><strong>Sector:</strong> {selected.sector}</p>
                <p><strong>Stage:</strong> {selected.stage}</p>
                <p><strong>Location:</strong> {selected.location}</p>
                <p><strong>Source:</strong> {selected.source}</p>
              </div>
              <div>
                <h4 className="sw-eyebrow mb-1">Description</h4>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed sw-wrap">{selected.description}</p>
              </div>
              <div>
                <h4 className="sw-eyebrow mb-1">Eligibility</h4>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed sw-wrap">{selected.eligibility || 'Refer to the official application link.'}</p>
              </div>
              {selected.requiredDocuments && (
                <div>
                  <h4 className="sw-eyebrow mb-1">Required documents</h4>
                  <p className="text-[13px] sw-wrap">{selected.requiredDocuments}</p>
                </div>
              )}
              {safeExternalUrl(selected.officialUrl) && (
                <a className="sw-btn sw-btn-sm" href={safeExternalUrl(selected.officialUrl)} target="_blank" rel="noreferrer">
                  Open official application link <ExternalLink size={12} />
                </a>
              )}

              <form onSubmit={handleApply} className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <h4 className="font-serif text-lg">Track an application</h4>
                <Field label="Save as">
                  <select className="sw-select" value={appStatus} onChange={(e) => setAppStatus(e.target.value)}>
                    <option value="Draft">Draft (do not submit yet)</option>
                    <option value="Submitted">Submitted</option>
                  </select>
                </Field>
                <Field label={appStatus === 'Draft' ? 'Draft notes' : 'Why is your startup a fit?'}>
                  <textarea className="sw-textarea" required={appStatus !== 'Draft'} value={appStatement} onChange={(e) => setAppStatement(e.target.value)} />
                </Field>
                <Field label="Internal notes (optional)">
                  <input className="sw-input" value={appNotes} onChange={(e) => setAppNotes(e.target.value)} placeholder="Follow-up reminders…" />
                </Field>
                <Field label="Supporting document (optional)">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sw-btn sw-btn-sm cursor-pointer"><FileText size={13} /> Upload PDF/DOC
                      <input type="file" className="hidden" accept=".pdf,.doc,.docx,.png,.jpg" onChange={uploadAttachment} />
                    </label>
                    {appDocId && <span className="sw-badge sw-badge-success">Document attached</span>}
                  </div>
                </Field>
                <div className="flex justify-end gap-2">
                  <button type="button" className="sw-btn" onClick={() => setSelected(null)}>Close</button>
                  <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>{busy ? 'Saving…' : appStatus === 'Draft' ? 'Save draft' : 'Submit application'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
