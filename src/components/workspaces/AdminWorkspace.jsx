import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { BrandLogo } from '../BrandLogo';
import { FounderStoriesManager } from './FounderStoriesManager';
import AdminDashboardPanel from './AdminDashboardPanel';
import AdminOpportunitiesCMS from './AdminOpportunitiesCMS';
import AdminApplicationsPanel from './AdminApplicationsPanel';
import AdminApprovalsPanel from './AdminApprovalsPanel';
import { EmptyNote, ErrorNote, LoadingNote, PanelHeader, StatusPill } from './WorkspaceBits';

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'opportunities', label: 'Opportunities CMS' },
  { id: 'applications', label: 'Applications' },
  { id: 'approvals', label: 'Approvals & Users' },
  { id: 'stories', label: 'Founder Stories' },
  { id: 'startups', label: 'Startup Verification' },
  { id: 'sources', label: 'Data Sources' },
  { id: 'email', label: 'Email Logs & Integrations' },
  { id: 'audit', label: 'Audit Logs' },
];

export function AdminWorkspace({ user, onCloseWorkspace, onSignOut, onDataUpdated }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err?.message || 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4500);
    onDataUpdated?.();
  };

  const navigateTab = (id) => setTab(id);

  return (
    <div className="min-h-screen sw-root" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <header className="sticky top-0 z-30 border-b bg-white px-3 py-3 sm:px-6" style={{ borderColor: 'var(--border)' }}>
        <div className="sw-shell flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <BrandLogo />
            <span className="rounded-full bg-[#2F3CC8] px-2.5 py-0.5 text-xs font-semibold text-white">
              Admin &amp; Verification Console
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onCloseWorkspace} className="sw-btn sw-btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" /> <span className="sw-hide-mobile">Public Platform</span>
            </button>
            <button type="button" onClick={onSignOut} className="sw-btn sw-btn-sm">
              <LogOut className="h-3.5 w-3.5" /> <span className="sw-hide-mobile">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="sw-shell py-5 sm:py-7">
        <div className="mb-5 flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`sw-btn sw-btn-sm ${tab === t.id ? 'sw-btn-primary' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#2F3CC8]/30 bg-[#EEF0FC] p-3 text-xs font-semibold text-[#2530A8]">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{feedback}</span>
          </div>
        )}
        <ErrorNote message={error} onRetry={load} />

        {tab === 'dashboard' && <AdminDashboardPanel onNavigate={navigateTab} />}
        {tab === 'opportunities' && <AdminOpportunitiesCMS onNotify={() => { notify('Opportunity catalogue updated.'); }} />}
        {tab === 'applications' && <AdminApplicationsPanel />}
        {tab === 'approvals' && <AdminApprovalsPanel />}
        {tab === 'stories' && <FounderStoriesManager onNotify={notify} />}

        {['startups', 'sources', 'email', 'audit'].includes(tab) && loading && <LoadingNote label="Loading admin overview…" />}

        {tab === 'startups' && !loading && (
          <div>
            <PanelHeader eyebrow="Verification" title="Startup Verification" description="Review reported and self-submitted startup profiles." />
            {(data?.startups || []).length === 0 ? <EmptyNote title="No startup profiles" /> : (
              <div className="space-y-3">
                {data.startups.map((st) => (
                  <div key={st.id} className="sw-card flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-semibold sw-wrap">{st.name}</p>
                        <StatusPill status={st.verificationStatus} />
                      </div>
                      <p className="mt-1 text-[12px] sw-wrap" style={{ color: 'var(--text-muted)' }}>
                        {st.industry} · {st.location} · Source: {st.sourceName}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={async () => { await api.verifyStartupAdmin(st.id, 'Verified', 'Verified by admin'); await load(); notify(`${st.name} verified.`); }}>
                        <ShieldCheck className="h-3.5 w-3.5" /> Verify
                      </button>
                      <button type="button" className="sw-btn sw-btn-sm" onClick={async () => { await api.verifyStartupAdmin(st.id, 'Rejected', 'Rejected by admin'); await load(); }}>Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'sources' && !loading && (
          <div className="sw-card p-4 sm:p-5">
            <h3 className="mb-3 font-serif text-xl">Registered Public Data Sources</h3>
            {(data?.dataSources || []).length === 0 ? <EmptyNote title="No registered data sources" /> : (
              <ul className="space-y-2.5">
                {data.dataSources.map((src) => (
                  <li key={src.id} className="rounded-lg p-3 text-[12.5px]" style={{ background: 'var(--bg)' }}>
                    <p className="sw-wrap"><strong>{src.source_name}</strong> ({src.provenance_type}) — <span className="sw-wrap">{src.source_url}</span></p>
                    <p className="mt-1 sw-wrap" style={{ color: 'var(--text-muted)' }}>Limitations: {src.limitations}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'email' && !loading && (
          <div className="space-y-4">
            <div className="sw-grid-3">
              {[
                ['Email Provider', data?.integrations?.email?.configured ? `Configured (${data.integrations.email.provider})` : 'Not Configured'],
                ['STUDYLF AI', data?.integrations?.ai?.configured ? `Configured (${data.integrations.ai.provider})` : 'Not Configured'],
                ['Google Calendar', data?.integrations?.calendar?.configured ? 'Configured' : 'Not Configured'],
              ].map(([label, value]) => (
                <div key={label} className="sw-card p-4">
                  <p className="sw-eyebrow">{label}</p>
                  <p className="mt-1.5 text-[13.5px] font-semibold sw-wrap">{value}</p>
                </div>
              ))}
            </div>
            <div className="sw-card p-4 sm:p-5">
              <h3 className="mb-3 font-serif text-xl">Email Delivery Logs</h3>
              {(data?.emailLogs || []).length === 0 ? <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>No email delivery logs yet.</p> : (
                <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {data.emailLogs.map((log) => (
                    <li key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold sw-wrap">{log.subject} → {log.recipient_email}</p>
                        <p className="mt-0.5 text-[11.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>
                          Status: <strong>{log.status}</strong> · Attempts: {log.attempt_count}{log.error_message ? ` · ${log.error_message}` : ''}
                        </p>
                      </div>
                      {log.status !== 'sent' && (
                        <button type="button" className="sw-btn sw-btn-sm" onClick={async () => { await api.retryEmailAdmin(log.id); await load(); }}>
                          <RefreshCw className="h-3 w-3" /> Retry
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'audit' && !loading && (
          <div className="sw-card p-4 sm:p-5">
            <h3 className="mb-3 font-serif text-xl">System Audit Logs</h3>
            {(data?.auditLogs || []).length === 0 ? <EmptyNote title="No audit events" /> : (
              <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {data.auditLogs.map((a) => (
                  <li key={a.id} className="py-2.5 text-[12px] sw-wrap" style={{ color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text)' }}>{a.action}</strong> ({a.actor_role}) · {a.target_type}:{a.target_id} · {a.created_at}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
