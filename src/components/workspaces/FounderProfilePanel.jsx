import React, { useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { api } from '../../services/api';
import { Avatar, ErrorNote, Field, LoadingNote, PanelHeader, SuccessNote } from './WorkspaceBits';

const EMPTY = {
  fullName: '', phone: '', avatarUrl: '', bio: '', location: '', website: '',
  linkedin: '', twitter: '', github: '', instagram: '',
  startupSector: '', startupStage: '', startupName: '', startupDescription: '',
  startupIndustry: '', startupWebsite: '', startupStatus: 'Active',
};

export default function FounderProfilePanel({ onUpdated }) {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getFounderProfile();
      const u = res?.user || {};
      const p = res?.profile || {};
      const s = res?.startup || {};
      setForm({
        fullName: u.fullName || '', phone: u.phone || '', avatarUrl: u.avatarUrl || '',
        bio: p.bio || '', location: p.location || '', website: p.website || '',
        linkedin: p.linkedin || '', twitter: p.twitter || '', github: p.github || '',
        instagram: p.instagram || '', startupSector: p.startupSector || s.industry || '',
        startupStage: p.startupStage || s.fundingStage || '', startupName: s.name || '',
        startupDescription: s.description || '', startupIndustry: s.industry || '',
        startupWebsite: s.website || '', startupStatus: s.startupStatus || 'Active',
      });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your founder profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const doc = await api.uploadDocument(file, 'founder_photo');
      setForm((prev) => ({ ...prev, avatarUrl: api.getDocumentUrl(doc.id) }));
      setSuccess('Photo uploaded. Save your profile to apply it.');
      setError('');
    } catch (err) {
      setError(err.message || 'Photo upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Do not send the authenticated document URL as avatarUrl; upload handler stores
      // the raw document URL in form, so send it as-is (safe http/https).
      await api.updateFounderProfile(form);
      setSuccess('Profile saved.');
      setError('');
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Founder Identity"
        title="My Profile"
        description="Manage your founder details, social presence, and core startup information."
      />
      <ErrorNote message={error} onRetry={load} />
      <SuccessNote message={success} />
      {loading ? <LoadingNote label="Loading profile…" /> : (
        <form onSubmit={submit} className="sw-card space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={form.fullName} src={form.avatarUrl} size={64} />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{form.fullName || 'Your name'}</p>
              <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>Profile photo · PNG, JPG, WEBP (max 10 MB)</p>
            </div>
            <label className="sw-btn sw-btn-sm cursor-pointer">
              <Upload size={14} /> Upload photo
              <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp" onChange={handlePhoto} />
            </label>
          </div>

          <div className="sw-field-row">
            <Field label="Full name"><input className="sw-input" value={form.fullName} onChange={set('fullName')} required /></Field>
            <Field label="Phone"><input className="sw-input" value={form.phone} onChange={set('phone')} placeholder="+91 …" /></Field>
          </div>
          <Field label="Bio"><textarea className="sw-textarea" value={form.bio} onChange={set('bio')} placeholder="What are you building and why?" /></Field>
          <div className="sw-field-row">
            <Field label="Location"><input className="sw-input" value={form.location} onChange={set('location')} placeholder="Bengaluru, Karnataka" /></Field>
            <Field label="Website"><input className="sw-input" type="url" value={form.website} onChange={set('website')} placeholder="https://…" /></Field>
          </div>

          <div className="border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 font-serif text-xl">Social links</h3>
            <div className="sw-field-row">
              <Field label="LinkedIn"><input className="sw-input" type="url" value={form.linkedin} onChange={set('linkedin')} /></Field>
              <Field label="X / Twitter"><input className="sw-input" type="url" value={form.twitter} onChange={set('twitter')} /></Field>
              <Field label="GitHub"><input className="sw-input" type="url" value={form.github} onChange={set('github')} /></Field>
              <Field label="Instagram"><input className="sw-input" type="url" value={form.instagram} onChange={set('instagram')} /></Field>
            </div>
          </div>

          <div className="border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 font-serif text-xl">Startup details</h3>
            <div className="sw-field-row">
              <Field label="Startup name"><input className="sw-input" value={form.startupName} onChange={set('startupName')} /></Field>
              <Field label="Industry / sector"><input className="sw-input" value={form.startupIndustry} onChange={set('startupIndustry')} /></Field>
              <Field label="Startup stage"><input className="sw-input" value={form.startupStage} onChange={set('startupStage')} placeholder="Idea / Pre-Seed / Seed" /></Field>
              <Field label="Startup status">
                <select className="sw-select" value={form.startupStatus} onChange={set('startupStatus')}>
                  {['Active', 'Paused', 'Stealth', 'Closed'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Sector focus"><input className="sw-input" value={form.startupSector} onChange={set('startupSector')} /></Field>
              <Field label="Startup website"><input className="sw-input" type="url" value={form.startupWebsite} onChange={set('startupWebsite')} /></Field>
            </div>
            <Field label="Description" className="mt-3"><textarea className="sw-textarea" value={form.startupDescription} onChange={set('startupDescription')} /></Field>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <button type="button" className="sw-btn" onClick={load}>Reset</button>
            <button type="submit" className="sw-btn sw-btn-accent" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
