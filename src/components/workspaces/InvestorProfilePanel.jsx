import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { ErrorNote, Field, LoadingNote, PanelHeader, SuccessNote } from './WorkspaceBits';

function listToText(list) {
  return Array.isArray(list) ? list.join(', ') : '';
}

function textToList(text) {
  return String(text || '').split(',').map((s) => s.trim()).filter(Boolean);
}

export default function InvestorProfilePanel({ onUpdated }) {
  const [form, setForm] = useState({
    fullName: '', organization: '', investorType: '', location: '', website: '',
    investmentRange: '', investmentPreferences: '', portfolioInfo: '',
    investmentExperience: '', bio: '', linkedin: '', contactPreferences: '',
    preferredIndustries: '', investmentStages: '', preferredLocations: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [me, ws] = await Promise.all([api.me(), api.getInvestorWorkspace()]);
      const p = ws?.profile || {};
      setForm({
        fullName: me?.user?.full_name || '',
        organization: p.organization || '',
        investorType: p.investor_type || '',
        location: p.location || '',
        website: p.website || '',
        investmentRange: p.investment_range || '',
        investmentPreferences: p.investment_preferences || '',
        portfolioInfo: p.portfolio_info || '',
        investmentExperience: p.investment_experience || '',
        bio: p.bio || '',
        linkedin: p.linkedin || '',
        contactPreferences: p.contact_preferences || '',
        preferredIndustries: listToText(p.preferredIndustries),
        investmentStages: listToText(p.investmentStages),
        preferredLocations: listToText(p.preferred_locations_json ? JSON.parse(p.preferred_locations_json) : []),
      });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load investor profile.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateInvestorProfile({
        fullName: form.fullName,
        organization: form.organization,
        investorType: form.investorType,
        location: form.location,
        website: form.website,
        investmentRange: form.investmentRange,
        investmentPreferences: form.investmentPreferences,
        portfolioInfo: form.portfolioInfo,
        investmentExperience: form.investmentExperience,
        bio: form.bio,
        linkedin: form.linkedin,
        contactPreferences: form.contactPreferences,
        preferredIndustries: textToList(form.preferredIndustries),
        investmentStages: textToList(form.investmentStages),
        preferredLocations: textToList(form.preferredLocations),
      });
      setSuccess('Investor profile saved.');
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Could not save investor profile.');
    } finally { setSaving(false); }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader eyebrow="Investor Identity" title="My Profile" description="Manage your firm, investment thesis, sector and stage focus, ticket size, and contact preferences." />
      <ErrorNote message={error} onRetry={load} />
      <SuccessNote message={success} />
      {loading ? <LoadingNote label="Loading investor profile…" /> : (
        <form onSubmit={submit} className="sw-card space-y-4 p-4 sm:p-6">
          <div className="sw-field-row">
            <Field label="Full name"><input className="sw-input" required value={form.fullName} onChange={set('fullName')} /></Field>
            <Field label="Company / fund name"><input className="sw-input" value={form.organization} onChange={set('organization')} /></Field>
            <Field label="Investor type"><input className="sw-input" value={form.investorType} onChange={set('investorType')} placeholder="Angel / VC / Family Office" /></Field>
            <Field label="Location"><input className="sw-input" value={form.location} onChange={set('location')} /></Field>
            <Field label="Website"><input className="sw-input" type="url" value={form.website} onChange={set('website')} /></Field>
            <Field label="Ticket size"><input className="sw-input" value={form.investmentRange} onChange={set('investmentRange')} placeholder="₹50L – ₹2Cr" /></Field>
          </div>
          <Field label="Investment thesis"><textarea className="sw-textarea" value={form.investmentPreferences} onChange={set('investmentPreferences')} /></Field>
          <Field label="Bio"><textarea className="sw-textarea" value={form.bio} onChange={set('bio')} /></Field>
          <div className="sw-field-row">
            <Field label="Sectors (comma separated)"><input className="sw-input" value={form.preferredIndustries} onChange={set('preferredIndustries')} /></Field>
            <Field label="Startup stages (comma separated)"><input className="sw-input" value={form.investmentStages} onChange={set('investmentStages')} /></Field>
            <Field label="Preferred locations (comma separated)"><input className="sw-input" value={form.preferredLocations} onChange={set('preferredLocations')} /></Field>
            <Field label="Contact preferences"><input className="sw-input" value={form.contactPreferences} onChange={set('contactPreferences')} placeholder="In-app messaging, email introductions…" /></Field>
            <Field label="LinkedIn"><input className="sw-input" type="url" value={form.linkedin} onChange={set('linkedin')} /></Field>
          </div>
          <Field label="Portfolio / experience"><textarea className="sw-textarea" value={form.portfolioInfo} onChange={set('portfolioInfo')} /></Field>
          <div className="flex justify-end gap-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <button type="button" className="sw-btn" onClick={load}>Reset</button>
            <button type="submit" className="sw-btn sw-btn-accent" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
