import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { GoogleAuthButton, AuthOrDivider } from '../components/GoogleAuthButton';
import { BrandLogo } from '../components/BrandLogo';
import { api } from '../services/api';
import { destinationFor } from '../components/AuthGate';

export function AuthPage({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const nextPath = params.get('next');

  useEffect(() => {
    api.health().then((r) => setGoogleConfigured(Boolean(r?.google?.configured))).catch(() => {});
  }, []);

  const finish = (data) => {
    onAuthSuccess(data.token, data.user, data.onboarding, remember);
    if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
      navigate(nextPath, { replace: true });
    } else {
      navigate(destinationFor({ user: data.user, onboarding: data.onboarding }), { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data =
        mode === 'signup'
          ? await api.register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
            })
          : await api.login({ email: email.trim(), password });
      finish(data);
    } catch (err) {
      setError(err?.message || 'Unable to continue. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    setBusy(true);
    try {
      const data = await api.googleLogin(credential);
      finish(data);
    } catch (err) {
      setError(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 py-12 text-[var(--text)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-sm sm:p-9">
        <Link to="/" className="inline-flex" aria-label="STUDLYF home">
          <BrandLogo />
        </Link>

        <span className="mt-7 block text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
          Welcome to STUDYLF
        </span>
        <h1 className="mt-1 font-serif text-3xl text-[var(--text)]">
          {mode === 'signup' ? 'Create your account' : 'Sign in to your workspace'}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          One account for founders, investors and mentors across India&apos;s startup ecosystem.
        </p>

        <div className="mt-6">
          <GoogleAuthButton
            label="Continue with Google"
            disabled={busy}
            onCredential={handleGoogle}
            onError={setError}
          />
          {!googleConfigured && (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID and
              VITE_GOOGLE_CLIENT_ID to enable it.
            </p>
          )}
        </div>

        <AuthOrDivider />

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase" htmlFor="auth-name">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase" htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm"
            />
          </div>

          {mode === 'login' && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-[#0E1012]"
              />
              Remember me
            </label>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            <span>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
          {mode === 'signup' ? 'Already have an account?' : 'New to STUDYLF?'}{' '}
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode(mode === 'signup' ? 'login' : 'signup');
            }}
            className="font-semibold text-[#2F3CC8] hover:underline"
          >
            {mode === 'signup' ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
          By continuing you agree to the STUDYLF platform terms and privacy policy.
        </p>
      </div>
    </div>
  );
}
