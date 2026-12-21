import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut } from 'lucide-react';
import { api } from '../../services/api';
import { BrandLogo } from '../BrandLogo';

export function MentorExpertWorkspace({ user, onCloseWorkspace, onSignOut }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [meetingLinks, setMeetingLinks] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getNetworkWorkspace();
      setData(res);
    } catch (err) {
      setError(err?.message || 'Unable to load your workspace. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requests = data?.requests || [];

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0E1012]">
      <header className="sticky top-0 z-30 border-b border-[#DCDCD4] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-xs font-semibold text-[#2F3CC8] capitalize">
              {user.role} Workspace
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

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        {feedback && (
          <div className="flex items-center gap-2 rounded-xl border border-[#2F3CC8]/30 bg-[#2F3CC8]/10 p-3 text-xs font-semibold text-[#2530A8]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[#4E5258]">Loading workspace...</p>
        ) : (
          <div className="rounded-xl border border-[#DCDCD4] bg-white p-6">
            <h1 className="font-serif text-2xl text-[#0E1012]">
              Incoming Mentorship &amp; Consultation Requests
            </h1>
            {requests.length === 0 ? (
              <p className="mt-2 text-sm text-[#4E5258]">No incoming session requests yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {requests.map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0E1012]">{r.topic}</p>
                        <p className="text-xs text-[#4E5258]">
                          From {r.requester_name} ({r.requester_email}) · Preferred:{' '}
                          {r.preferred_time || 'Flexible'} · Status: <strong>{r.status}</strong>
                        </p>
                        {r.requirements && (
                          <p className="mt-1 text-xs text-[#0E1012]">{r.requirements}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="url"
                          value={meetingLinks[r.id] ?? (r.meeting_link || '')}
                          onChange={(e) =>
                            setMeetingLinks((p) => ({ ...p, [r.id]: e.target.value }))
                          }
                          placeholder="Meeting link"
                          className="rounded border border-[#DCDCD4] bg-white px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await api.respondNetworkRequest(r.id, {
                              status: 'Scheduled',
                              meetingLink: meetingLinks[r.id] || '',
                            });
                            await load();
                            setFeedback('Request scheduled and founder notified.');
                          }}
                          className="rounded-lg bg-[#2F3CC8] px-3 py-1 text-xs font-semibold text-white"
                        >
                          Accept &amp; Schedule
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.respondNetworkRequest(r.id, { status: 'Declined' });
                            await load();
                          }}
                          className="rounded-lg border border-[#DCDCD4] px-3 py-1 text-xs font-semibold text-[#4E5258]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
