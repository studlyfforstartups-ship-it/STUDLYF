import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import {
  Avatar, EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader,
  StatusPill, formatDateTime, safeExternalUrl,
} from './WorkspaceBits';

function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default function SchedulingPanel({ user }) {
  const isFounder = user?.role === 'founder';
  const canSetAvailability = ['investor', 'mentor', 'expert'].includes(user?.role);
  const [meetings, setMeetings] = useState({ meetings: [], upcoming: [], past: [] });
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('upcoming');

  // Availability form
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newNote, setNewNote] = useState('');

  // Founder request form
  const [targets, setTargets] = useState([]);
  const [targetUserId, setTargetUserId] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotId, setSlotId] = useState('');
  const [proposedAt, setProposedAt] = useState('');
  const [purpose, setPurpose] = useState('');
  const [meetingLink, setMeetingLink] = useState('');

  // Action modals / inline inputs
  const [actionMeeting, setActionMeeting] = useState(null);
  const [actionType, setActionType] = useState('');
  const [actionTime, setActionTime] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [actionLink, setActionLink] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [mRes, aRes] = await Promise.all([
        api.getMeetings(),
        canSetAvailability ? api.getAvailability() : Promise.resolve({ slots: [] }),
      ]);
      setMeetings(mRes || { meetings: [], upcoming: [], past: [] });
      setSlots(aRes?.slots || []);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Could not load meetings.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [canSetAvailability]);

  useEffect(() => { load(); }, [load]);

  const loadTargets = useCallback(async () => {
    try {
      const opp = await api.getOpportunities();
      const list = [];
      for (const inv of opp?.investors || []) {
        if (inv.id) list.push({ id: inv.id, name: inv.organization || inv.name, role: 'investor' });
      }
      for (const m of opp?.mentors || []) {
        if (m.user_id) list.push({ id: m.user_id, name: m.name, role: 'mentor' });
      }
      for (const e of opp?.experts || []) {
        if (e.user_id) list.push({ id: e.user_id, name: e.name, role: 'expert' });
      }
      setTargets(list);
      if (list.length && !targetUserId) setTargetUserId(list[0].id);
    } catch {
      // Non-blocking: availability form still allows manual proposals.
    }
  }, [targetUserId]);

  useEffect(() => { if (isFounder) loadTargets(); }, [isFounder, loadTargets]);

  useEffect(() => {
    if (!isFounder || !targetUserId) { setAvailableSlots([]); return; }
    let active = true;
    api.getMemberAvailability(targetUserId)
      .then((res) => { if (active) setAvailableSlots(res?.slots || []); })
      .catch(() => { if (active) setAvailableSlots([]); });
    return () => { active = false; };
  }, [isFounder, targetUserId]);

  const addSlot = async (e) => {
    e.preventDefault();
    const startAt = fromLocalInput(newStart);
    const endAt = fromLocalInput(newEnd);
    if (!startAt || !endAt) return setError('Select both start and end times.');
    setBusy(true);
    try {
      await api.createAvailability([{ startAt, endAt, note: newNote }]);
      setNewStart(''); setNewEnd(''); setNewNote('');
      setSuccess('Availability slot published.');
      await load(true);
    } catch (err) {
      setError(err.message || 'Could not add availability.');
    } finally { setBusy(false); }
  };

  const removeSlot = async (id) => {
    try {
      await api.deleteAvailability(id);
      await load(true);
    } catch (err) { setError(err.message || 'Could not remove slot.'); }
  };

  const requestMeeting = async (e) => {
    e.preventDefault();
    if (!targetUserId || !purpose.trim()) return setError('Choose a participant and enter a meeting purpose.');
    setBusy(true);
    try {
      await api.requestMeeting({
        targetUserId,
        slotId: slotId || undefined,
        scheduledAt: !slotId ? fromLocalInput(proposedAt) : undefined,
        purpose: purpose.trim(),
        meetingLink: meetingLink.trim(),
      });
      setPurpose(''); setSlotId(''); setProposedAt(''); setMeetingLink('');
      setSuccess('Meeting request sent. The other party must confirm it.');
      await load(true);
    } catch (err) {
      setError(err.message || 'Could not request meeting.');
    } finally { setBusy(false); }
  };

  const openAction = (meeting, type) => {
    setActionMeeting(meeting);
    setActionType(type);
    setActionTime(toLocalInput(meeting.proposed_scheduled_at || meeting.scheduled_at));
    setActionNote(meeting.reschedule_note || '');
    setActionLink(meeting.meeting_link || '');
  };

  const submitAction = async (e) => {
    e.preventDefault();
    if (!actionMeeting) return;
    setBusy(true);
    try {
      if (actionType === 'respond') {
        await api.respondMeeting(actionMeeting.id, {
          status: 'Confirmed',
          meetingLink: actionLink.trim(),
        });
      } else if (actionType === 'decline' || actionType === 'cancel' || actionType === 'complete') {
        const map = { decline: 'Declined', cancel: 'Cancelled', complete: 'Completed' };
        await api.respondMeeting(actionMeeting.id, { status: map[actionType], rescheduleNote: actionNote });
      } else if (actionType === 'request-reschedule') {
        await api.respondMeeting(actionMeeting.id, {
          status: 'Reschedule Requested',
          scheduledAt: fromLocalInput(actionTime),
          rescheduleNote: actionNote,
        });
      } else if (actionType === 'confirm-reschedule') {
        await api.rescheduleMeeting(actionMeeting.id, {
          scheduledAt: fromLocalInput(actionTime),
          rescheduleNote: actionNote,
        });
      }
      setSuccess('Meeting updated.');
      setActionMeeting(null);
      await load(true);
    } catch (err) {
      setError(err.message || 'Could not update meeting.');
    } finally { setBusy(false); }
  };

  const saveNotes = async (meeting, notes) => {
    try {
      await api.saveMeetingNotes(meeting.id, notes);
      await load(true);
    } catch (err) { setError(err.message || 'Could not save session notes.'); }
  };

  const visible = (tab === 'upcoming' ? meetings.upcoming : meetings.past) || [];

  const partnerFor = useMemo(() => (m) => m.otherUser?.fullName || m.investor_name || 'Participant', []);

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Calendar & Sessions"
        title="Meetings"
        description="Availability, meeting requests, confirmations, rescheduling, and session notes — persisted to the STUDYLF database. Times display in your device timezone and are stored in UTC."
      />
      <ErrorNote message={error} onRetry={() => load()} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}
      {loading ? <LoadingNote label="Loading meetings…" /> : (
        <div className="space-y-5">
          {canSetAvailability && (
            <section className="sw-card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-xl">My availability</h3>
                <span className="sw-eyebrow">{slots.length} slot{slots.length === 1 ? '' : 's'}</span>
              </div>
              <form onSubmit={addSlot} className="sw-field-row mb-4 items-end">
                <Field label="Start (your local time)">
                  <input type="datetime-local" className="sw-input" value={newStart} onChange={(e) => setNewStart(e.target.value)} required />
                </Field>
                <Field label="End (your local time)">
                  <input type="datetime-local" className="sw-input" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} required />
                </Field>
                <Field label="Note (optional)">
                  <input className="sw-input" placeholder="e.g. Intro call" value={newNote} onChange={(e) => setNewNote(e.target.value)} />
                </Field>
                <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}><Plus size={14} /> Add slot</button>
              </form>
              {slots.length === 0 ? (
                <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>No availability defined yet. Add slots so founders can book time with you.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <span key={s.id} className="sw-badge">
                      <Clock size={12} /> {formatDateTime(s.start_at)} – {formatDateTime(s.end_at, { dateStyle: undefined, timeStyle: 'short' })}
                      {s.note ? ` · ${s.note}` : ''}
                      {!s.is_booked && (
                        <button type="button" className="ml-1 underline" onClick={() => removeSlot(s.id)} aria-label="Remove slot"><Trash2 size={12} /></button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {isFounder && (
            <section className="sw-card p-4 sm:p-5">
              <h3 className="mb-3 font-serif text-xl">Request a meeting</h3>
              <form onSubmit={requestMeeting} className="space-y-3">
                <div className="sw-field-row">
                  <Field label="Investor / Mentor / Expert">
                    <select className="sw-select" value={targetUserId} onChange={(e) => { setTargetUserId(e.target.value); setSlotId(''); }}>
                      {targets.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.role})</option>)}
                    </select>
                  </Field>
                  <Field label="Purpose">
                    <input className="sw-input" placeholder="e.g. Seed pitch / GTM advisory" value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
                  </Field>
                </div>
                <div className="sw-field-row">
                  <Field label="Pick an available slot (recommended)" hint={availableSlots.length ? `${availableSlots.length} open slot(s)` : 'No published slots — propose a time instead.'}>
                    <select className="sw-select" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
                      <option value="">Propose a custom time</option>
                      {availableSlots.map((s) => <option key={s.id} value={s.id}>{formatDateTime(s.start_at)}</option>)}
                    </select>
                  </Field>
                  {!slotId && (
                    <Field label="Proposed date & time (your local time)">
                      <input type="datetime-local" className="sw-input" value={proposedAt} onChange={(e) => setProposedAt(e.target.value)} required />
                    </Field>
                  )}
                </div>
                <Field label="Meeting link (optional)">
                  <input className="sw-input" type="url" placeholder="https://meet.google.com/…" value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} />
                </Field>
                <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}><CalendarDays size={14} /> Send meeting request</button>
              </form>
            </section>
          )}

          <section className="sw-card overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'var(--border)' }}>
              <button type="button" className={`sw-btn sw-btn-sm ${tab === 'upcoming' ? 'sw-btn-primary' : ''}`} onClick={() => setTab('upcoming')}>
                Upcoming ({meetings.upcoming?.length || 0})
              </button>
              <button type="button" className={`sw-btn sw-btn-sm ${tab === 'past' ? 'sw-btn-primary' : ''}`} onClick={() => setTab('past')}>
                Past & Closed ({meetings.past?.length || 0})
              </button>
            </div>
            {visible.length === 0 ? (
              <div className="p-4"><EmptyNote title={tab === 'upcoming' ? 'No upcoming meetings' : 'No past meetings'} description="Meeting requests and confirmed sessions will appear here." /></div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {visible.map((m) => {
                  const isMine = m.founder_user_id === user?.id;
                  const isTarget = m.target_user_id === user?.id || m.investor_user_id === user?.id;
                  const link = safeExternalUrl(m.meeting_link);
                  return (
                    <div key={m.id} className="flex flex-wrap items-start gap-3 p-4">
                      <Avatar name={partnerFor(m)} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14px] font-semibold sw-wrap">{m.title}</p>
                          <StatusPill status={m.status} />
                        </div>
                        <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                          With {partnerFor(m)} · {formatDateTime(m.scheduled_at)} ({m.timezone || 'UTC'}) · {m.duration_minutes || 30} min
                        </p>
                        {m.proposed_scheduled_at && m.status === 'Reschedule Requested' && (
                          <p className="mt-1 text-[12px]" style={{ color: '#7a5410' }}>Proposed new time: {formatDateTime(m.proposed_scheduled_at)}</p>
                        )}
                        {m.reschedule_note && <p className="mt-1 text-[12px] sw-wrap" style={{ color: 'var(--text-muted)' }}>Note: {m.reschedule_note}</p>}
                        {link && <a href={link} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[12px] font-medium underline" style={{ color: 'var(--accent-text)' }}>Join meeting link</a>}
                        {(m.notes || (tab === 'past' && (isMine || isTarget))) && (
                          <div className="mt-2">
                            <textarea
                              className="sw-textarea"
                              rows={2}
                              placeholder="Session notes…"
                              defaultValue={m.notes || ''}
                              onBlur={(e) => { if (e.target.value !== (m.notes || '')) saveNotes(m, e.target.value); }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {m.status === 'Requested' && (isTarget || isMine) && (
                          <>
                            <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={() => openAction(m, 'respond')}>Confirm</button>
                            <button type="button" className="sw-btn sw-btn-sm" onClick={() => openAction(m, 'decline')}>Decline</button>
                          </>
                        )}
                        {['Confirmed', 'Accepted', 'Scheduled'].includes(m.status) && (
                          <button type="button" className="sw-btn sw-btn-sm" onClick={() => openAction(m, 'cancel')}>Cancel</button>
                        )}
                        {['Confirmed', 'Accepted', 'Scheduled', 'Reschedule Requested'].includes(m.status) && (
                          <button type="button" className="sw-btn sw-btn-sm" onClick={() => openAction(m, 'request-reschedule')}>Reschedule</button>
                        )}
                        {m.status === 'Reschedule Requested' && !isMine && (
                          <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={() => openAction(m, 'confirm-reschedule')}>Confirm new time</button>
                        )}
                        {!m.isPast && ['Confirmed', 'Accepted', 'Scheduled'].includes(m.status) && isTarget && (
                          <button type="button" className="sw-btn sw-btn-sm" onClick={() => openAction(m, 'complete')}>Mark completed</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {actionMeeting && (
        <div className="sw-modal-backdrop" onClick={() => setActionMeeting(null)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">{actionType.replace('-', ' ')}</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setActionMeeting(null)}>Close</button>
            </div>
            <form className="sw-modal-body space-y-3" onSubmit={submitAction}>
              <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>{actionMeeting.title} · {formatDateTime(actionMeeting.scheduled_at)}</p>
              {(actionType === 'respond') && (
                <Field label="Meeting link (optional)">
                  <input className="sw-input" type="url" value={actionLink} onChange={(e) => setActionLink(e.target.value)} placeholder="https://meet.google.com/…" />
                </Field>
              )}
              {(actionType === 'request-reschedule' || actionType === 'confirm-reschedule') && (
                <Field label="New date & time (your local time)">
                  <input type="datetime-local" className="sw-input" value={actionTime} onChange={(e) => setActionTime(e.target.value)} required />
                </Field>
              )}
              <Field label={actionType === 'complete' ? 'Session notes' : 'Note (optional)'}>
                <textarea className="sw-textarea" value={actionNote} onChange={(e) => setActionNote(e.target.value)} />
              </Field>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className="sw-btn" onClick={() => setActionMeeting(null)}>Cancel</button>
                <button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>Save & update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
