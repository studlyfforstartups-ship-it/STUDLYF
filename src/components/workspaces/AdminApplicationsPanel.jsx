import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill, formatDate } from './WorkspaceBits';

const STATUSES = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn'];

export default function AdminApplicationsPanel() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [target, setTarget] = useState(null);
  const [status, setStatus] = useState('Under Review');
  const [note, setNote] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOpportunityApplications();
      setApplications(res?.applications || []);
      setError('');
    } catch (err) { setError(err.message || 'Could not load applications.'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = (a) => {
    setTarget(a); setStatus(a.status); setNote(''); setNextAction(a.next_action || '');
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.setAdminOpportunityApplicationStatus(target.id, { status, note, nextAction });
      setTarget(null);
      setSuccess('Status updated and founder notified.');
      await load();
    } catch (err) { setError(err.message || 'Could not update status.'); } finally { setBusy(false); }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Applications"
        title="Opportunity Applications"
        description="Review founder submissions and persist status, notes, next actions, and full status history."
      />
      <ErrorNote message={error} onRetry={load} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}
      {loading ? <LoadingNote label="Loading applications…" /> : applications.length === 0 ? (
        <EmptyNote title="No opportunity applications yet" description="Founder submissions will appear here for review." />
      ) : (
        <div className="space-y-2.5">
          {applications.map((a) => (
            <div key={a.id} className="sw-card flex flex-wrap items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[14px] font-semibold sw-wrap">{a.opportunity_title}</h3>
                  <StatusPill status={a.status} />
                </div>
                <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  {a.founder_name} ({a.founder_email}) · {a.opportunity_category} · {formatDate(a.created_at)}
                </p>
                {a.statement && <p className="mt-1.5 text-[12.5px] sw-wrap">“{a.statement}”</p>}
                {a.next_action && <p className="mt-1 text-[12px]" style={{ color: 'var(--accent-text)' }}>Next action: {a.next_action}</p>}
                {a.history?.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[11.5px]" style={{ color: 'var(--text-muted)' }}>Status history ({a.history.length})</summary>
                    <ul className="mt-1.5 space-y-1">
                      {a.history.map((h) => <li key={h.id} className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>{formatDate(h.created_at)} — {h.to_status}{h.note ? `: ${h.note}` : ''}</li>)}
                    </ul>
                  </details>
                )}
              </div>
              <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={() => open(a)}>Update status</button>
            </div>
          ))}
        </div>
      )}

      {target && (
        <div className="sw-modal-backdrop" onClick={() => setTarget(null)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">Update application status</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setTarget(null)}>Close</button>
            </div>
            <form onSubmit={save} className="sw-modal-body space-y-3">
              <p className="text-[13px]">{target.opportunity_title} · {target.founder_name}</p>
              <Field label="Status">
                <select className="sw-select" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              </Field>
              <Field label="Note to founder"><textarea className="sw-textarea" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <Field label="Next action"><input className="sw-input" value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="e.g. Upload DPIIT certificate" /></Field>
              <div className="flex justify-end gap-2"><button type="button" className="sw-btn" onClick={() => setTarget(null)}>Cancel</button><button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>Save & notify</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
