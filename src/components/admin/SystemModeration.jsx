import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateTime } from './ui';

const SUBTABS = [
  { id: 'startups', label: 'Startup Verification' },
  { id: 'investors', label: 'Investor Verification' },
  { id: 'sources', label: 'Data Sources' },
  { id: 'integrations', label: 'Integrations & Email' },
  { id: 'audit', label: 'System Audit' },
];

export function SystemModeration({ onNotify }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('startups');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.getAdminOverview());
    } catch (err) {
      setError(err?.message || 'Unable to load system records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const notify = onNotify || (() => {});

  return (
    <div className="space-y-4">
      <div className="cms-page-header">
        <div>
          <span className="cms-eyebrow">Platform Operations</span>
          <h2 className="cms-page-title">Verification &amp; System</h2>
          <p className="cms-page-subtitle">
            Existing startup/investor verification, provenance sources and system logs remain available here.
          </p>
        </div>
        <button type="button" className="cms-btn" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {error && <p role="alert" className="cms-alert">{error}</p>}

      <div className="cms-segmented">
        {SUBTABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="cms-card cms-empty">Loading…</div>
      ) : (
        <>
          {tab === 'startups' && (
            <div className="cms-card cms-list">
              {(data?.startups || []).length === 0 ? (
                <div className="cms-empty">No startup records.</div>
              ) : (data?.startups || []).map((st) => (
                <div key={st.id} className="cms-row">
                  <div className="cms-row-body">
                    <div className="cms-row-title">{st.name} <span className="cms-badge">{st.verificationStatus}</span></div>
                    <p className="cms-row-meta">{st.industry} · {st.location} · Source: {st.sourceName}</p>
                  </div>
                  <div className="cms-row-actions">
                    <button
                      type="button"
                      className="cms-btn cms-btn-sm"
                      onClick={async () => {
                        await api.verifyStartupAdmin(st.id, 'Verified', 'Verified by admin');
                        await load();
                        notify(`${st.name} verified.`);
                      }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Verify
                    </button>
                    <button
                      type="button"
                      className="cms-btn cms-btn-sm cms-btn-danger"
                      onClick={async () => {
                        await api.verifyStartupAdmin(st.id, 'Rejected', 'Rejected by admin');
                        await load();
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'investors' && (
            <div className="cms-card cms-list">
              {(data?.investors || []).length === 0 ? (
                <div className="cms-empty">No registered investor accounts.</div>
              ) : (data?.investors || []).map((inv) => (
                <div key={inv.id} className="cms-row">
                  <div className="cms-row-body">
                    <div className="cms-row-title">{inv.organization || inv.full_name} <span className="cms-badge">{inv.investor_type || 'Investor'}</span></div>
                    <p className="cms-row-meta">{inv.email}</p>
                  </div>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={async () => {
                      await api.verifyInvestorAdmin(inv.id, !inv.is_verified);
                      await load();
                    }}
                  >
                    {inv.is_verified ? 'Unverify' : 'Verify Investor'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'sources' && (
            <div className="cms-card cms-list">
              {(data?.dataSources || []).map((src) => (
                <div key={src.id} className="cms-row">
                  <div className="cms-row-body">
                    <div className="cms-row-title">{src.source_name} <span className="cms-badge">{src.provenance_type}</span></div>
                    <p className="cms-row-meta">{src.source_url}</p>
                    <p className="cms-row-submeta">Limitations: {src.limitations}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'integrations' && (
            <div className="space-y-4">
              <div className="cms-card p-5">
                <div className="grid gap-4 sm:grid-cols-3 text-[12.5px]">
                  {[
                    ['Email Provider', data?.integrations?.email?.configured ? `Configured (${data.integrations.email.provider})` : 'Not configured'],
                    ['STUDYLF AI', data?.integrations?.ai?.configured ? `Configured (${data.integrations.ai.provider})` : 'Not configured'],
                    ['Google Calendar', data?.integrations?.calendar?.configured ? 'Configured' : 'Not configured'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span className="cms-eyebrow">{label}</span>
                      <p className="mt-1 font-semibold">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="cms-card cms-table-wrap">
                <table className="cms-table">
                  <thead>
                    <tr><th>Subject</th><th>Recipient</th><th>Status</th><th>Attempts</th><th></th></tr>
                  </thead>
                  <tbody>
                    {(data?.emailLogs || []).map((log) => (
                      <tr key={log.id}>
                        <td className="font-semibold">{log.subject}</td>
                        <td>{log.recipient_email}</td>
                        <td><span className="cms-badge">{log.status}</span></td>
                        <td>{log.attempt_count}</td>
                        <td>
                          {log.status !== 'sent' && (
                            <button
                              type="button"
                              className="cms-btn cms-btn-sm"
                              onClick={async () => { await api.retryEmailAdmin(log.id); await load(); }}
                            >
                              <RefreshCw className="h-3 w-3" /> Retry
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="cms-card cms-table-wrap">
              <table className="cms-table">
                <thead><tr><th>Action</th><th>Actor role</th><th>Target</th><th>Timestamp</th></tr></thead>
                <tbody>
                  {(data?.auditLogs || []).map((a) => (
                    <tr key={a.id}>
                      <td className="font-mono text-[11px] font-semibold">{a.action}</td>
                      <td>{a.actor_role || 'System'}</td>
                      <td>{a.target_type}:{a.target_id.slice(0, 18)}</td>
                      <td className="text-[var(--text-muted)]">{formatDateTime(a.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
