import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, Users } from 'lucide-react';
import { AuthGate, useAuth } from '../components/AuthGate';
import { api } from '../services/api';

const ROLES = [
  {
    id: 'founder',
    icon: Building2,
    title: 'Founder',
    description:
      'Building a startup and looking for opportunities, funding, mentors and connections.',
  },
  {
    id: 'investor',
    icon: Briefcase,
    title: 'Investor',
    description: 'Looking for promising startups and investment opportunities.',
  },
  {
    id: 'mentor',
    icon: Users,
    title: 'Mentor / Expert',
    description: 'Sharing expertise, experience and guidance with founders.',
  },
];

function RoleSelection({ onSessionRefresh }) {
  const navigate = useNavigate();
  const auth = useAuth();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const select = async (role) => {
    setBusy(role);
    setError('');
    try {
      const data = await api.selectRole(role);
      onSessionRefresh?.(data.user, data.onboarding);
      navigate(`/onboarding/${role}`, { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to save your role. Please try again.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-14 text-[var(--text)]">
      <div className="mx-auto max-w-4xl text-center">
        <span className="text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
          Step 1 of 2
        </span>
        <h1 className="mt-2 font-serif text-[clamp(2rem,4vw,3rem)] leading-tight">
          Tell us about yourself
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--text-muted)] sm:text-base">
          Signed in as {auth?.user?.email || 'your account'}. Choose how you want to use STUDYLF.
          You can update this later in settings.
        </p>

        {error && (
          <div className="mx-auto mt-5 max-w-lg rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <button
                key={role.id}
                type="button"
                disabled={Boolean(busy)}
                onClick={() => select(role.id)}
                className="group flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#3B49DF]/50 hover:shadow-md disabled:opacity-60"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF0FC] text-[#2F3CC8]">
                  <Icon className="h-6 w-6" />
                </span>
                <h2 className="mt-5 font-serif text-xl">{role.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--text-muted)]">
                  {role.description}
                </p>
                <span className="mt-5 text-sm font-semibold text-[#2F3CC8] group-hover:underline">
                  {busy === role.id ? 'Saving...' : `Continue as ${role.title}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function RoleSelectionPage(props) {
  return (
    <AuthGate requireOnboarding={false}>
      <RoleSelection {...props} />
    </AuthGate>
  );
}
