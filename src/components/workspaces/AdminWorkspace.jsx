import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { BrandLogo } from '../BrandLogo';
import { FounderStoriesManager } from './FounderStoriesManager';
import { TemplatesManager } from './TemplatesManager';

export function AdminWorkspace({ user, onCloseWorkspace, onSignOut }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('startups');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4500);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0E1012]">
      <header className="sticky top-0 z-30 border-b border-[#DCDCD4] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="rounded-full bg-[#2F3CC8] px-2.5 py-0.5 text-xs font-semibold text-white">
              Admin &amp; Verification Console
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCloseWorkspace}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Platform</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#4E5258]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {feedback && (
          <div className="flex items-center gap-2 rounded-xl border border-[#2F3CC8]/30 bg-[#2F3CC8]/10 p-3 text-xs font-semibold text-[#2530A8]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'startups', label: 'Startup Verification' },
            { id: 'investors', label: 'Investor Verification' },
            { id: 'stories', label: 'Founder Stories' },
            { id: 'templates', label: 'Templates CMS' },
            { id: 'sources', label: 'Data Sources & Grants' },
            { id: 'email', label: 'Email Logs & Integrations' },
            { id: 'audit', label: 'Audit Logs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                tab === t.id ? 'bg-[#2F3CC8] text-white' : 'border border-[#DCDCD4] bg-white hover:border-[#2F3CC8]/35'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-[#4E5258]">Loading admin overview...</p>
        ) : (
          <>
            {tab === 'startups' && (
              <div className="space-y-3">
                {(data?.startups || []).map((st) => (
                  <div
                    key={st.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCDCD4] bg-white p-4"
                  >
                    <div>
                      <p className="font-bold text-[#0E1012]">
                        {st.name} ({st.verificationStatus})
                      </p>
                      <p className="text-xs text-[#4E5258]">
                        {st.industry} · {st.location} · Source: {st.sourceName}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.verifyStartupAdmin(st.id, 'Verified', 'Verified by admin');
                          await load();
                          notify(`${st.name} verified.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2F3CC8] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.verifyStartupAdmin(st.id, 'Rejected', 'Rejected by admin');
                          await load();
                        }}
                        className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold text-[#4E5258]"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'investors' && (
              <div className="space-y-3">
                {(data?.investors || []).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl border border-[#DCDCD4] bg-white p-4"
                  >
                    <div>
                      <p className="font-bold">
                        {inv.organization || inv.full_name} ({inv.investor_type})
                      </p>
                      <p className="text-xs text-[#4E5258]">{inv.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.verifyInvestorAdmin(inv.id, !inv.is_verified);
                        await load();
                      }}
                      className="rounded-lg bg-[#0E1012] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {inv.is_verified ? 'Unverify' : 'Verify Investor'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {tab === 'stories' && <FounderStoriesManager onNotify={notify} />}

            {tab === 'templates' && <TemplatesManager onNotify={notify} />}

            {tab === 'sources' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                  <h3 className="font-serif text-xl">Registered Public Data Sources</h3>
                  <ul className="mt-3 space-y-2 text-xs">
                    {(data?.dataSources || []).map((src) => (
                      <li key={src.id} className="rounded bg-[#F4F4F0] p-3">
                        <strong>{src.source_name}</strong> ({src.provenance_type}) — {src.source_url}
                        <p className="text-[#4E5258]">Limitations: {src.limitations}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {tab === 'email' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#DCDCD4] bg-white p-5 sm:grid-cols-3 text-xs">
                  <div>
                    <p className="font-semibold uppercase text-[#4E5258]">Email Provider</p>
                    <p className="mt-1 font-bold">
                      {data?.integrations?.email?.configured
                        ? `Configured (${data.integrations.email.provider})`
                        : 'Not Configured'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold uppercase text-[#4E5258]">STUDLYF AI</p>
                    <p className="mt-1 font-bold">
                      {data?.integrations?.ai?.configured
                        ? `Configured (${data.integrations.ai.provider})`
                        : 'Not Configured'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold uppercase text-[#4E5258]">Google Calendar</p>
                    <p className="mt-1 font-bold">
                      {data?.integrations?.calendar?.configured ? 'Configured' : 'Not Configured'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                  <h3 className="font-serif text-xl">Email Delivery Logs</h3>
                  {(data?.emailLogs || []).length === 0 ? (
                    <p className="mt-2 text-sm text-[#4E5258]">No email delivery logs yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[#DCDCD4] text-xs">
                      {data.emailLogs.map((log) => (
                        <li key={log.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-semibold">
                              {log.subject} → {log.recipient_email}
                            </p>
                            <p className="text-[#4E5258]">
                              Status: <strong>{log.status}</strong> · Attempts: {log.attempt_count}{' '}
                              {log.error_message ? `· ${log.error_message}` : ''}
                            </p>
                          </div>
                          {log.status !== 'sent' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.retryEmailAdmin(log.id);
                                await load();
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#DCDCD4] px-2.5 py-1 font-semibold"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>Retry</span>
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {tab === 'audit' && (
              <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
                <h3 className="font-serif text-xl">System Audit Logs</h3>
                <ul className="mt-3 divide-y divide-[#DCDCD4] text-xs">
                  {(data?.auditLogs || []).map((a) => (
                    <li key={a.id} className="py-2">
                      <strong>{a.action}</strong> ({a.actor_role}) · {a.target_type}:{a.target_id} ·{' '}
                      {a.created_at}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
