import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthGate, useAuth, destinationFor } from '../components/AuthGate';
import { api } from '../services/api';

const FOUNDER_LOOKING_FOR = [
  'Funding',
  'Grants',
  'Investors',
  'Mentors',
  'Co-founders',
  'Government schemes',
  'Accelerators',
  'Other opportunities',
];
const STARTUP_STAGES = ['Idea', 'Pre-seed', 'Seed', 'Early Stage', 'Growth'];
const INVESTOR_TYPES = ['Angel Investor', 'Venture Capital', 'Corporate Investor', 'Family Office', 'Fund', 'Other'];
const INVESTOR_STAGES = ['Pre-seed', 'Seed', 'Series A', 'Series B+', 'Growth'];
const EXPERTISE_AREAS = [
  'Product',
  'Technology',
  'Marketing',
  'Sales',
  'Finance',
  'Legal',
  'Operations',
  'Fundraising',
  'Branding',
  'HR',
  'Business Strategy',
];

const COMMON = {
  fullName: '',
  profileImage: '',
  bio: '',
  city: '',
  state: '',
  linkedin: '',
  website: '',
};

function MultiSelect({ label, options, value, onChange }) {
  return (
    <div>
      <span className="mb-2 block text-xs font-semibold uppercase">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = (value || []).includes(option);
          return (
            <button
              key={option}
              type="button"
              onClick={() =>
                onChange(active ? value.filter((v) => v !== option) : [...(value || []), option])
              }
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#2F3CC8]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder = '', type = 'text', required = false }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold uppercase">
        {label} {required ? '*' : ''}
      </label>
      <input
        type={type}
        required={required}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
      />
    </div>
  );
}

function OnboardingForm({ role, onSessionRefresh }) {
  const navigate = useNavigate();
  const auth = useAuth();
  const [form, setForm] = useState({ ...COMMON });
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api
      .getProfile()
      .then((data) => {
        const p = data.profile || {};
        setForm({
          fullName: data.user?.full_name || COMMON.fullName,
          profileImage: p.profileImage || data.user?.avatar_url || '',
          bio: p.bio || p.description || '',
          city: p.city || '',
          state: p.state || '',
          linkedin: p.linkedin || '',
          website: p.website || '',
          lookingFor: p.lookingFor || [],
          startupName: p.startup?.name || '',
          startupDescription: p.startup?.description || '',
          industry: p.startup?.industry || '',
          stage: p.startup?.stage || '',
          startupCity: p.startup?.headquarters || '',
          startupState: p.startup?.stateName || '',
          organization: p.organization || '',
          investorType: p.investor_type || '',
          sectors: p.preferredIndustries || [],
          stages: p.investmentStages || [],
          interests: p.investmentInterests || [],
          geographicPreference: p.geographic_preference || '',
          expertise: p.expertise || '',
          experienceYears: p.experience_years || '',
          currentDesignation: p.current_designation || '',
          previousExperience: p.previous_experience || '',
          skills: p.skills || [],
          helpFounders: p.helpFounders || [],
        });
      })
      .catch(() => {});
  }, []);

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const payloadForRole = () => {
    const base = {
      fullName: form.fullName,
      profileImage: form.profileImage,
      bio: form.bio,
      city: form.city,
      state: form.state,
      linkedin: form.linkedin,
      website: form.website,
    };
    if (role === 'founder') {
      return {
        ...base,
        lookingFor: form.lookingFor,
        startupName: form.startupName,
        startupDescription: form.startupDescription,
        industry: form.industry,
        stage: form.stage,
        startupCity: form.startupCity,
        startupState: form.startupState,
      };
    }
    if (role === 'investor') {
      return {
        ...base,
        organization: form.organization,
        investorType: form.investorType,
        sectors: form.sectors,
        stages: form.stages,
        interests: form.interests,
        geographicPreference: form.geographicPreference,
      };
    }
    return {
      ...base,
      industry: form.industry,
      expertise: form.expertise,
      experienceYears: form.experienceYears,
      currentDesignation: form.currentDesignation,
      previousExperience: form.previousExperience,
      skills: form.skills,
      helpFounders: form.helpFounders,
    };
  };

  const save = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const data = await api.saveOnboardingProfile(role, payloadForRole());
      onSessionRefresh?.(data.user, data.onboarding);
      if (data.onboarding.completed) {
        navigate(destinationFor({ user: data.user, onboarding: data.onboarding }), { replace: true });
      } else {
        setNotice('Progress saved. Add the required fields to finish setting up your profile.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to save your profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-12 text-[var(--text)]">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-9">
        <span className="text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
          Step 2 of 2 · {role}
        </span>
        <h1 className="mt-2 font-serif text-3xl capitalize">
          {role === 'mentor' ? 'Mentor / Expert' : role} profile
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Start with the essentials. Everything marked optional can be completed later from My
          Profile — you will not be blocked from your dashboard.
        </p>

        {error && <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {notice && <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}

        <div className="mt-7 space-y-8">
          <section className="space-y-4">
            <h2 className="font-serif text-xl">Basic profile</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required value={form.fullName} onChange={set('fullName')} />
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase">Profile photo</label>
                <label className="inline-flex h-11 cursor-pointer items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[#2F3CC8]">
                  {photoBusy ? 'Uploading...' : 'Upload photo (PNG/JPEG/WebP)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setPhotoBusy(true);
                      setError('');
                      try {
                        await api.uploadProfilePhoto(file);
                        const refreshed = await api.getProfile();
                        setForm((prev) => ({
                          ...prev,
                          profileImage: refreshed.user?.avatar_url || prev.profileImage,
                        }));
                        onSessionRefresh?.(refreshed.user, refreshed.onboarding);
                        setNotice('Profile photo saved.');
                      } catch (err) {
                        setError(err?.message || 'Unable to upload profile photo.');
                      } finally {
                        setPhotoBusy(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase">Short bio / About</label>
                <textarea
                  rows={3}
                  required
                  value={form.bio || ''}
                  onChange={(e) => set('bio')(e.target.value)}
                  placeholder="A short introduction"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
                />
              </div>
              <Field label="City" required value={form.city} onChange={set('city')} />
              <Field label="State" required value={form.state} onChange={set('state')} />
              <Field label="LinkedIn" value={form.linkedin} onChange={set('linkedin')} placeholder="https://linkedin.com/in/..." />
              <Field label="Website" value={form.website} onChange={set('website')} placeholder="https://..." />
            </div>
          </section>

          {role === 'founder' && (
            <section className="space-y-4 border-t border-[var(--border)] pt-7">
              <h2 className="font-serif text-xl">Your startup</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Startup name" required value={form.startupName} onChange={set('startupName')} />
                <Field label="Industry / sector" required value={form.industry} onChange={set('industry')} />
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase">Startup description *</label>
                  <textarea
                    rows={3}
                    required
                    value={form.startupDescription || ''}
                    onChange={(e) => set('startupDescription')(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <Field label="Startup city" value={form.startupCity} onChange={set('startupCity')} />
                <Field label="Startup state" value={form.startupState} onChange={set('startupState')} />
                <div>
                  <span className="mb-2 block text-xs font-semibold uppercase">Startup stage</span>
                  <select
                    value={form.stage || ''}
                    onChange={(e) => set('stage')(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
                  >
                    <option value="">Select stage</option>
                    {STARTUP_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <MultiSelect label="What are you looking for?" options={FOUNDER_LOOKING_FOR} value={form.lookingFor} onChange={set('lookingFor')} />
            </section>
          )}

          {role === 'investor' && (
            <section className="space-y-4 border-t border-[var(--border)] pt-7">
              <h2 className="font-serif text-xl">Investment information</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Organization / Fund" required value={form.organization} onChange={set('organization')} />
                <div>
                  <span className="mb-2 block text-xs font-semibold uppercase">Investor type</span>
                  <select
                    required
                    value={form.investorType || ''}
                    onChange={(e) => set('investorType')(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
                  >
                    <option value="">Select type</option>
                    {INVESTOR_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase">Investment interests</label>
                  <textarea
                    rows={2}
                    value={form.interestsText || (form.interests || []).join(', ')}
                    onChange={(e) => {
                      set('interestsText')(e.target.value);
                      set('interests')(e.target.value.split(',').map((v) => v.trim()).filter(Boolean));
                    }}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Field label="Geographic preference" value={form.geographicPreference} onChange={set('geographicPreference')} placeholder="e.g. India, South Asia" />
                </div>
              </div>
              <MultiSelect label="Preferred sectors" options={['AI', 'FinTech', 'SaaS', 'DeepTech', 'HealthTech', 'CleanTech', 'E-commerce', 'EdTech']} value={form.sectors} onChange={set('sectors')} />
              <MultiSelect label="Investment stages" options={INVESTOR_STAGES} value={form.stages} onChange={set('stages')} />
            </section>
          )}

          {role === 'mentor' && (
            <section className="space-y-4 border-t border-[var(--border)] pt-7">
              <h2 className="font-serif text-xl">Professional details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Areas of expertise" required value={form.expertise} onChange={set('expertise')} placeholder="e.g. Product, Fundraising" />
                <Field label="Years of experience" required value={form.experienceYears} onChange={set('experienceYears')} placeholder="e.g. 12 years" />
                <Field label="Industry" required value={form.industry || ''} onChange={set('industry')} placeholder="e.g. SaaS" />
                <Field label="Current designation" value={form.currentDesignation} onChange={set('currentDesignation')} />
                <div className="sm:col-span-2">
                  <Field label="Previous experience" value={form.previousExperience} onChange={set('previousExperience')} />
                </div>
              </div>
              <MultiSelect label="Skills" options={EXPERTISE_AREAS} value={form.skills} onChange={set('skills')} />
              <MultiSelect label="What can you help founders with?" options={EXPERTISE_AREAS} value={form.helpFounders} onChange={set('helpFounders')} />
            </section>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6">
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="studylf-btn-primary inline-flex rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save and continue'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => navigate(`/dashboard/${auth?.user?.role || role}`, { replace: true })}
            className="rounded-lg border border-[var(--border)] px-5 py-2.5 text-sm font-semibold text-[var(--text-muted)]"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage({ role, onSessionRefresh }) {
  return (
    <AuthGate requireOnboarding={false}>
      <OnboardingForm role={role} onSessionRefresh={onSessionRefresh} />
    </AuthGate>
  );
}
