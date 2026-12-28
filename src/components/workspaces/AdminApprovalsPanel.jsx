import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill } from './WorkspaceBits';

export default function AdminApprovalsPanel() {
  const [overview, setOverview] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [subTab, setSubTab] = useState('mentors');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annRoles, setAnnRoles] = useState(['founder']);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, an] = await Promise.all([api.getAdminOverview(), api.getAdminAnnouncements()]);
      setOverview(ov);
      setAnnouncements(an?.announcements || []);
      setError('');
    } catch (err) { setError(err.message || 'Could not load approvals.'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const moderate = async (kind, id, payload) => {
    setBusy(true);
    try {
      if (kind === 'mentor') await api.moderateMentor(id, payload);
      else if (kind === 'expert') await api.moderateExpert(id, payload);
      else await api.moderateInvestor(id, payload);
      setSuccess('Profile updated and user notified.');
      await load();
    } catch (err) { setError(err.message || 'Could not update profile.'); } finally { setBusy(false); }
  };

  const postAnnouncement = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createAdminAnnouncement({ title: annTitle, body: annBody, targetRoles: annRoles });
      setAnnTitle(''); setAnnBody('');
      setSuccess('Announcement published and notifications delivered.');
      await load();
    } catch (err) { setError(err.message || 'Could not publish announcement.'); } finally { setBusy(false); }
  };

  const mentors = overview?.mentors || [];
  const experts = overview?.experts || [];
  const investors = overview?.investors || [];

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Moderation & Announcements"
        title="Approvals & Users"
        description="Review mentor/expert profiles, verify investors, and publish platform-wide announcements."
        actions={
          <>
            {[['mentors', `Mentors (${mentors.length})`], ['experts', `Experts (${experts.length})`], ['investors', `Investors (${investors.length})`], ['announcements', 'Announcements']].map(([key, label]) => (
              <button key={key} type="button" className={`sw-btn sw-btn-sm ${subTab === key ? 'sw-btn-primary' : ''}`} onClick={() => setSubTab(key)}>{label}</button>
            ))}
          </>
        }
      />
      <ErrorNote message={error} onRetry={load} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}
      {loading ? <LoadingNote label="Loading moderation queue…" /> : (
        <div className="space-y-2.5">
          {subTab === 'announcements' ? (
            <>
              <form onSubmit={postAnnouncement} className="sw-card space-y-3 p-4 sm:p-5">
                <h3 className="flex items-center gap-2 font-serif text-xl"><Megaphone size={18} /> New announcement</h3>
                <Field label="Title"><input className="sw-input" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} /></Field>
                <Field label="Body"><textarea className="sw-textarea" required value={annBody} onChange={(e) => setAnnBody(e.target.value)} /></Field>
                <Field label="Audience (leave none selected for all members)">
                  <div className="flex flex-wrap gap-3 pt-1">
                    {['founder', 'investor', 'mentor', 'expert', 'institution'].map((r) => (
                      <label key={r} className="flex items-center gap-1.5 text-[12.5px] capitalize">
                        <input type="checkbox" checked={annRoles.includes(r)} onChange={(e) => setAnnRoles((p) => e.target.checked ? [...p, r] : p.filter((x) => x !== r))} /> {r}
                      </label>
                    ))}
                  </div>
                </Field>
                <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>Publish & notify</button>
              </form>
              {announcements.length === 0 ? <EmptyNote title="No announcements yet" /> : announcements.map((a) => (
                <div key={a.id} className="sw-card flex flex-wrap items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold">{a.title}</p>
                    <p className="mt-1 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>{a.body}</p>
                  </div>
                  <button type="button" className="sw-btn sw-btn-sm" onClick={async () => { await api.deleteAdminAnnouncement(a.id); await load(); }}><Trash2 size={13} /></button>
                </div>
              ))}
            </>
          ) : subTab === 'investors' ? (
            investors.length === 0 ? <EmptyNote title="No investor profiles" /> : investors.map((i) => (
              <div key={i.id} className="sw-card flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold sw-wrap">{i.organization || i.full_name}</p>
                    <StatusPill status={i.is_verified ? 'Verified' : 'Pending'} />
                    {i.is_published === 0 && <StatusPill status="Unpublished" />}
                  </div>
                  <p className="mt-1 text-[12px] sw-wrap" style={{ color: 'var(--text-muted)' }}>{i.full_name} · {i.email} · {i.investor_type || 'Investor'}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" disabled={busy} onClick={() => moderate('investor', i.id, { isVerified: !i.is_verified })}>{i.is_verified ? 'Unverify' : 'Verify'}</button>
                  <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => moderate('investor', i.id, { isPublished: i.is_published === 0 })}>{i.is_published === 0 ? 'Publish' : 'Unpublish'}</button>
                </div>
              </div>
            ))
          ) : (
            (subTab === 'mentors' ? mentors : experts).length === 0 ? <EmptyNote title={`No ${subTab} profiles`} /> :
              (subTab === 'mentors' ? mentors : experts).map((m) => {
                const kind = subTab === 'mentors' ? 'mentor' : 'expert';
                return (
                  <div key={m.id} className="sw-card flex flex-wrap items-start gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-semibold sw-wrap">{m.name}</p>
                        <StatusPill status={m.approval_status || 'Pending'} />
                        {!m.is_published && <StatusPill status="Unpublished" />}
                      </div>
                      <p className="mt-1 text-[12px] sw-wrap" style={{ color: 'var(--text-muted)' }}>
                        {m.email} · {m.expertise} · {m.industry}{m.organization ? ` · ${m.organization}` : ''}
                      </p>
                      {m.description && <p className="mt-1 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>{m.description}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" disabled={busy} onClick={() => moderate(kind, m.id, { approvalStatus: 'Approved', isPublished: true })}>Approve & publish</button>
                      <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => moderate(kind, m.id, { approvalStatus: 'Rejected', isPublished: false })}>Reject</button>
                      <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => moderate(kind, m.id, { isPublished: !m.is_published })}>{m.is_published ? 'Unpublish' : 'Publish'}</button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}
    </div>
  );
}
