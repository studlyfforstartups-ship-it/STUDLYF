import React, { useEffect, useState } from 'react';
import { CheckCircle2, Pencil, X } from 'lucide-react';
import { AuthGate, useAuth } from '../components/AuthGate';
import { api } from '../services/api';

function roleLabel(role) {
  if (role === 'mentor' || role === 'expert') return 'Mentor / Expert';
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Member';
}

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
              onClick={() => onChange(active ? value.filter((v) => v !== option) : [...(value || []), option])}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                active
                  ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#2F3CC8]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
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

function MyProfile() {
  const auth = useAuth();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = () =>
    api
      .getProfile()
      .then((res) => {
        setData(res);
        setForm({
          fullName: res.user?.full_name || '',
          phone: res.user?.phone || '',
          profileImage: res.user?.avatar_url || '',
          bio: res.profile?.bio || res.profile?.description || '',
          city: res.profile?.city || '',
          state: res.profile?.state || '',
          linkedin: res.profile?.linkedin || '',
          website: res.profile?.website || '',
          lookingFor: res.profile?.lookingFor || [],
          startupName: res.profile?.startup?.name || '',
          startupDescription: res.profile?.startup?.description || '',
          industry: res.profile?.startup?.industry || res.profile?.industry || '',
          stage: res.profile?.startup?.stage || res.profile?.investor_type || '',
          organization: res.profile?.organization || '',
          expertise: res.profile?.expertise || '',
          experienceYears: res.profile?.experience_years || '',
        });
      })
      .catch(() => setMessage('Unable to load your profile right now.'));

  useEffect(() => {
    load();
  }, []);

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const role = data?.user?.role || auth?.user?.role;

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const profile = {
        bio: form.bio,
        city: form.city,
        state: form.state,
        linkedin: form.linkedin,
        website: form.website,
        lookingFor: form.lookingFor,
        startupName: form.startupName,
        startupDescription: form.startupDescription,
        industry: form.industry,
        stage: form.stage,
        organization: form.organization,
        expertise: form.expertise,
        experienceYears: form.experienceYears,
      };
      const res = await api.updateProfile({
        fullName: form.fullName,
        phone: form.phone,
        profileImage: form.profileImage,
        profile,
      });
      setData(res);
      setEditing(false);
      setMessage('Profile updated.');
    } catch (err) {
      setMessage(err?.message || 'Unable to update your profile.');
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return <div className="min-h-screen p-10 text-sm text-[var(--text-muted)]">Loading profile...</div>;
  }

  const completion = data.onboarding?.profileCompletion ?? data.completion?.percent ?? 0;
  const p = data.profile || {};

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-12 text-[var(--text)]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start gap-5">
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF0FC] text-2xl font-bold text-[#2F3CC8]">
                {data.user.avatar_url ? (
                  <img src={data.user.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  (data.user.full_name || 'S').charAt(0).toUpperCase()
                )}
              </div>
              <label className="cursor-pointer text-xs font-semibold text-[#2F3CC8]">
                Change photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setMessage('');
                    try {
                      await api.uploadProfilePhoto(file);
                      await load();
                      setMessage('Profile photo updated.');
                    } catch (err) {
                      setMessage(err?.message || 'Unable to upload profile photo.');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {data.user.avatar_url && (
                <button
                  type="button"
                  onClick={async () => {
                    setMessage('');
                    try {
                      await api.deleteProfilePhoto();
                      await load();
                      setMessage('Profile photo removed.');
                    } catch (err) {
                      setMessage(err?.message || 'Unable to remove profile photo.');
                    }
                  }}
                  className="text-xs font-semibold text-[var(--text-muted)] hover:text-red-600"
                >
                  Remove photo
                </button>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-serif text-3xl">{data.user.full_name}</h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {roleLabel(role)} · {[p.city, p.state].filter(Boolean).join(', ') || 'Location not set'} ·{' '}
                {data.user.email}
              </p>
              <div className="mt-4 max-w-md">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Profile {completion}% complete</span>
                  {data.onboarding?.completed && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Onboarded
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--border)]">
                  <div className="h-full rounded-full bg-[#2F3CC8]" style={{ width: `${completion}%` }} />
                </div>
                {data.completion?.optional?.missing?.length > 0 && (
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    Optional: {data.completion.optional.missing.join(', ')}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold"
            >
              {editing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
              {editing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>

          {message && <p className="mt-5 text-sm text-[#2F3CC8]">{message}</p>}
        </div>

        {editing ? (
          <div className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <h2 className="font-serif text-xl">Edit your profile</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Full name', 'fullName'],
                ['Phone', 'phone'],
                ['City', 'city'],
                ['State', 'state'],
                ['LinkedIn', 'linkedin'],
                ['Website', 'website'],
              ].map(([label, key]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-semibold uppercase">{label}</label>
                  <input
                    value={form[key] || ''}
                    onChange={(e) => set(key)(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase">About</label>
                <textarea
                  rows={3}
                  value={form.bio || ''}
                  onChange={(e) => set('bio')(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
                />
              </div>
              {role === 'founder' && (
                <>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Startup name</label><input value={form.startupName || ''} onChange={(e) => set('startupName')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Industry</label><input value={form.industry || ''} onChange={(e) => set('industry')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                  <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold uppercase">Startup description</label><textarea rows={3} value={form.startupDescription || ''} onChange={(e) => set('startupDescription')(e.target.value)} className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm" /></div>
                </>
              )}
              {role === 'investor' && (
                <>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Organization / Fund</label><input value={form.organization || ''} onChange={(e) => set('organization')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Investor type</label><input value={form.stage || ''} onChange={(e) => set('stage')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                </>
              )}
              {role === 'mentor' && (
                <>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Expertise</label><input value={form.expertise || ''} onChange={(e) => set('expertise')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                  <div><label className="mb-1 block text-xs font-semibold uppercase">Experience</label><input value={form.experienceYears || ''} onChange={(e) => set('experienceYears')(e.target.value)} className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm" /></div>
                </>
              )}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="studylf-btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        ) : (
          <div className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <section>
              <h2 className="text-xs font-semibold tracking-wider uppercase">About</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{p.bio || p.description || 'Not added yet.'}</p>
            </section>
            {role === 'founder' && (
              <section className="border-t border-[var(--border)] pt-5">
                <h2 className="text-xs font-semibold tracking-wider uppercase">Startup</h2>
                <p className="mt-2 font-semibold">{p.startup?.name || 'Not added yet.'}</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{p.startup?.description}</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {[p.startup?.industry, p.startup?.stage].filter(Boolean).join(' · ')}
                </p>
              </section>
            )}
            {role === 'investor' && (
              <section className="border-t border-[var(--border)] pt-5">
                <h2 className="text-xs font-semibold tracking-wider uppercase">Investment focus</h2>
                <p className="mt-2 font-semibold">{p.organization || 'Not added yet.'}</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {(p.preferredIndustries || []).join(', ')} · {(p.investmentStages || []).join(', ')}
                </p>
              </section>
            )}
            {role === 'mentor' && (
              <section className="border-t border-[var(--border)] pt-5">
                <h2 className="text-xs font-semibold tracking-wider uppercase">Expertise</h2>
                <p className="mt-2 font-semibold">{p.expertise || 'Not added yet.'}</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{p.experience_years}</p>
              </section>
            )}
            <section className="border-t border-[var(--border)] pt-5">
              <h2 className="text-xs font-semibold tracking-wider uppercase">What I&apos;m looking for</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {(p.lookingFor || []).length ? (
                  p.lookingFor.map((item) => (
                    <span key={item} className="rounded-full bg-[#EEF0FC] px-3 py-1 text-xs font-semibold text-[#2F3CC8]">{item}</span>
                  ))
                ) : (
                  <span className="text-sm text-[var(--text-muted)]">Not added yet.</span>
                )}
              </div>
            </section>
            <section className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-5 text-sm">
              {p.linkedin && <a href={p.linkedin} target="_blank" rel="noreferrer" className="text-[#2F3CC8] hover:underline">LinkedIn</a>}
              {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="text-[#2F3CC8] hover:underline">Website</a>}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export function MyProfilePage(props) {
  return (
    <AuthGate>
      <MyProfile {...props} />
    </AuthGate>
  );
}
