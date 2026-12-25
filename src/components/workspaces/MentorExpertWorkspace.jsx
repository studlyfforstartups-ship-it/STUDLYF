import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut } from 'lucide-react';
import { api } from '../../services/api';
import { BrandLogo } from '../BrandLogo';
import {
  EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill,
  formatDateTime, safeExternalUrl,
} from './WorkspaceBits';
import MessagingPanel from './MessagingPanel';
import NotificationsPanel, { NotificationBell } from './NotificationsPanel';
import SchedulingPanel from './SchedulingPanel';

const TABS = [
  ['requests', 'Requests'],
  ['profile', 'Profile & Expertise'],
  ['meetings', 'Availability & Meetings'],
  ['messages', 'Messages'],
  ['notifications', 'Notifications'],
];

export function MentorExpertWorkspace({ user, onCloseWorkspace, onSignOut }) {
  const [tab, setTab] = useState('requests');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [meetingLinks, setMeetingLinks] = useState({});
  const [profileForm, setProfileForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getNetworkWorkspace();
      setData(res);
      const p = res?.profile || {};
      setProfileForm({
        expertise: p.expertise || '', industry: p.industry || '', organization: p.organization || '',
        description: p.description || '', availability: p.availability || '', linkedin: p.linkedin || '',
        experienceYears: p.experience_years || '', category: p.category || '',
      });
    } catch (err) {
      setError(err?.message || 'Unable to load your workspace. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.getNotifications().then((r) => setUnreadCount(r?.unreadCount || 0)).catch(() => {});
  }, []);

  const requests = data?.requests || [];
  const profile = data?.profile || {};

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateNetworkProfile(profileForm);
      setFeedback('Profile and expertise saved.');
      await load();
    } catch (err) { setError(err.message || 'Could not save profile.'); } finally { setSavingProfile(false); }
  };

  const respond = async (id, status, meetingLink = '') => {
    try {
      await api.respondNetworkRequest(id, { status, meetingLink });
      setFeedback(status === 'Declined' ? 'Request declined.' : 'Request scheduled and founder notified.');
      await load();
    } catch (err) { setError(err.message || 'Could not update request.'); }
  };

  return (
    <div className="min-h-screen sw-root" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <header className="sticky top-0 z-30 border-b bg-white px-3 py-3 sm:px-6" style={{ borderColor: 'var(--border)' }}>
        <div className="sw-shell flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <BrandLogo />
            <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-xs font-semibold text-[#2F3CC8] capitalize">
              {user.role} Workspace
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NotificationBell onOpen={() => setTab('notifications')} unreadCount={unreadCount} />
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
          {TABS.map(([key, label]) => (
            <button key={key} type="button" className={`sw-btn sw-btn-sm ${tab === key ? 'sw-btn-primary' : ''}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#2F3CC8]/30 bg-[#EEF0FC] p-3 text-xs font-semibold text-[#2530A8]">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{feedback}</span>
          </div>
        )}
        <ErrorNote message={error} onRetry={load} />

        {tab === 'requests' && (
          <div className="sw-root">
            <PanelHeader
              eyebrow="Advisory & Sessions"
              title="Incoming Requests"
              description="Founder requests for your mentorship or expertise. Accept, schedule with a meeting link, or decline."
              right={profile.approval_status ? <StatusPill status={profile.approval_status} /> : null}
            />
            {loading ? <LoadingNote label="Loading workspace…" /> : requests.length === 0 ? (
              <EmptyNote title="No incoming session requests yet" description="Founder requests will appear here as soon as they are submitted." />
            ) : (
              <div className="space-y-3">
                {requests.map((r) => (
                  <div key={r.id} className="sw-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[14.5px] font-semibold sw-wrap">{r.topic}</h3>
                          <StatusPill status={r.status} />
                        </div>
                        <p className="mt-1 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>
                          From {r.requester_name} ({r.requester_email}) · Preferred: {r.preferred_time || 'Flexible'} · {formatDateTime(r.created_at)}
                        </p>
                        {r.requirements && <p className="mt-2 text-[12.5px] sw-wrap">{r.requirements}</p>}
                        {r.response_note && <p className="mt-1 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>Response: {r.response_note}</p>}
                        {r.meeting_link && safeExternalUrl(r.meeting_link) && (
                          <a href={safeExternalUrl(r.meeting_link)} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[12px] underline" style={{ color: 'var(--accent-text)' }}>Open meeting link</a>
                        )}
                      </div>
                    </div>
                    {['Requested', 'Accepted'].includes(r.status) && (
                      <div className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                        <Field label="Meeting link (optional)" className="min-w-[200px] flex-1">
                          <input
                            type="url"
                            className="sw-input"
                            value={meetingLinks[r.id] ?? (r.meeting_link || '')}
                            onChange={(e) => setMeetingLinks((p) => ({ ...p, [r.id]: e.target.value }))}
                            placeholder="https://meet.google.com/…"
                          />
                        </Field>
                        <button type="button" className="sw-btn sw-btn-accent" onClick={() => respond(r.id, 'Scheduled', meetingLinks[r.id] || r.meeting_link || '')}>Accept &amp; Schedule</button>
                        <button type="button" className="sw-btn" onClick={() => respond(r.id, 'Declined')}>Decline</button>
                      </div>
                    )}
                    {r.status === 'Scheduled' && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                        <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => respond(r.id, 'Completed', r.meeting_link || '')}>Mark completed</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div>
            <PanelHeader eyebrow="Expertise" title="Profile & Expertise" description="Keep your areas of expertise, industries, and availability current." />
            <form onSubmit={saveProfile} className="sw-card space-y-3.5 p-4 sm:p-6">
              <div className="sw-field-row">
                <Field label="Expertise"><input className="sw-input" value={profileForm.expertise || ''} onChange={(e) => setProfileForm((p) => ({ ...p, expertise: e.target.value }))} /></Field>
                <Field label="Industry"><input className="sw-input" value={profileForm.industry || ''} onChange={(e) => setProfileForm((p) => ({ ...p, industry: e.target.value }))} /></Field>
                <Field label="Organisation"><input className="sw-input" value={profileForm.organization || ''} onChange={(e) => setProfileForm((p) => ({ ...p, organization: e.target.value }))} /></Field>
                <Field label="Experience (years)"><input className="sw-input" value={profileForm.experienceYears || ''} onChange={(e) => setProfileForm((p) => ({ ...p, experienceYears: e.target.value }))} /></Field>
                {user.role === 'expert' && (
                  <Field label="Category"><input className="sw-input" value={profileForm.category || ''} onChange={(e) => setProfileForm((p) => ({ ...p, category: e.target.value }))} /></Field>
                )}
                <Field label="LinkedIn"><input className="sw-input" type="url" value={profileForm.linkedin || ''} onChange={(e) => setProfileForm((p) => ({ ...p, linkedin: e.target.value }))} /></Field>
              </div>
              <Field label="Description"><textarea className="sw-textarea" value={profileForm.description || ''} onChange={(e) => setProfileForm((p) => ({ ...p, description: e.target.value }))} /></Field>
              <Field label="Availability summary" hint="For structured bookable slots, open the Availability & Meetings tab.">
                <input className="sw-input" value={profileForm.availability || ''} onChange={(e) => setProfileForm((p) => ({ ...p, availability: e.target.value }))} placeholder="e.g. Tue & Thu, 10:00–12:00 IST" />
              </Field>
              <div className="flex justify-end"><button type="submit" className="sw-btn sw-btn-accent" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</button></div>
            </form>
          </div>
        )}

        {tab === 'meetings' && <SchedulingPanel user={user} />}
        {tab === 'messages' && <MessagingPanel user={user} />}
        {tab === 'notifications' && <NotificationsPanel onCountChange={setUnreadCount} />}
      </main>
    </div>
  );
}
