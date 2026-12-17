import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, Mail } from 'lucide-react';
import { GoogleAuthButton, AuthOrDivider } from '../components/GoogleAuthButton';
import { BrandLogo } from '../components/BrandLogo';
import { api, isValidEmail, normalizeEmail } from '../services/api';
import { destinationFor } from '../components/AuthGate';

const EMPTY_OTP = ['', '', '', '', '', ''];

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
  const [notice, setNotice] = useState('');
  const [verified, setVerified] = useState(false);
  const [step, setStep] = useState('email');
  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const otpRefs = useRef([]);
  const nextPath = params.get('next');

  useEffect(() => {
    api.health().then((r) => setGoogleConfigured(Boolean(r?.google?.configured))).catch(() => {});
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  const finish = (data) => {
    onAuthSuccess(data.token, data.user, data.onboarding, remember);
    if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
      navigate(nextPath, { replace: true });
    } else {
      navigate(destinationFor({ user: data.user, onboarding: data.onboarding }), { replace: true });
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    setNotice('');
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

  const handleEmailContinue = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const normalized = normalizeEmail(email);
      const data = await api.requestOtp(normalized);
      setOtpEmail(normalized);
      setSecondsLeft(Math.max(0, Math.ceil((Date.parse(data.resendAvailableAt) - Date.now()) / 1000)) || 60);
      setOtp(EMPTY_OTP);
      setStep('otp');
    } catch (err) {
      setError(err?.message || 'Unable to send a verification code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const applyDigits = (start, raw) => {
    const digits = String(raw).replace(/\D/g, '').slice(0, 6 - start);
    if (!digits) return;
    const next = [...otp];
    for (let index = 0; index < digits.length; index += 1) next[start + index] = digits[index];
    setOtp(next);
    otpRefs.current[Math.min(start + digits.length, 5)]?.focus();
  };

  const handleDigitChange = (index, event) => {
    const value = event.target.value.replace(/\D/g, '');
    if (!value) {
      const next = [...otp];
      next[index] = '';
      setOtp(next);
      return;
    }
    applyDigits(index, value);
  };

  const handleDigitKeyDown = (index, event) => {
    if (event.key === 'Backspace' && index > 0) {
      event.preventDefault();
      const next = [...otp];
      if (next[index]) {
        next[index] = '';
      } else {
        next[index - 1] = '';
        otpRefs.current[index - 1]?.focus();
      }
      setOtp(next);
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Enter all 6 digits of your code.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.verifyOtp(otpEmail, code);
      setVerified(true);
      setNotice('Code verified. Taking you to your workspace...');
      onAuthSuccess(data.token, data.user, data.onboarding, remember);
      window.setTimeout(() => finish(data), 300);
    } catch (err) {
      setError(err?.message || 'That code could not be verified.');
      setOtp(EMPTY_OTP);
      otpRefs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const data = await api.requestOtp(otpEmail);
      setSecondsLeft(Math.max(0, Math.ceil((Date.parse(data.resendAvailableAt) - Date.now()) / 1000)) || 60);
      setOtp(EMPTY_OTP);
      setNotice('A new code is on its way.');
      otpRefs.current[0]?.focus();
    } catch (err) {
      setError(err?.message || 'Unable to resend the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = mode === 'signup'
        ? await api.register({ fullName: fullName.trim(), email: email.trim(), password })
        : await api.login({ email: email.trim(), password });
      finish(data);
    } catch (err) {
      setError(err?.message || 'Unable to continue. Please try again.');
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

        {step === 'email' ? (
          <>
            <span className="mt-7 block text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
              Welcome to STUDYLF
            </span>
            <h1 className="mt-1 font-serif text-3xl leading-tight text-[var(--text)]">
              Create your account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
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

            {!showPassword ? (
              <form onSubmit={handleEmailContinue} className="space-y-3.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold tracking-[0.06em] uppercase">
                    Email
                  </span>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    className="studylf-input h-11 w-full rounded-lg px-3.5 text-sm"
                  />
                </label>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                    {error}
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="accent-[#0E1012]"
                  />
                  Keep me signed in
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
                >
                  <Mail className="h-4 w-4" />
                  <span>{busy ? 'Please wait...' : 'Continue'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold uppercase">Full name</span>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Your name"
                      className="studylf-input h-11 w-full rounded-lg px-3.5 text-sm"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="studylf-input h-11 w-full rounded-lg px-3.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase">Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 6 characters"
                    className="studylf-input h-11 w-full rounded-lg px-3.5 text-sm"
                  />
                </label>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
                >
                  <span>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode(mode === 'signup' ? 'login' : 'signup');
                  }}
                  className="w-full text-center text-xs font-semibold text-[#2F3CC8] hover:underline"
                >
                  {mode === 'signup' ? 'Already have an account? Sign in' : 'New to STUDYLF? Create an account'}
                </button>
              </form>
            )}

            {!showPassword && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setShowPassword(true);
                }}
                className="mt-4 w-full text-center text-xs text-[var(--text-muted)] underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--text)]"
              >
                Sign in with a password instead
              </button>
            )}

            <p className="mt-5 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
              By continuing you agree to the STUDYLF platform terms and privacy policy.
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setVerified(false);
                setStep('email');
              }}
              className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Use a different email
            </button>

            <span className="mt-5 block text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
              One more step
            </span>
            <h1 className="mt-1 font-serif text-3xl leading-tight text-[var(--text)]">
              Check your email
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
              Enter the 6-digit code we sent to <span className="font-semibold text-[var(--text)]">{otpEmail}</span>.
            </p>

            <form onSubmit={handleVerify} className="mt-6 space-y-4">
              <div className="flex justify-between gap-1.5 sm:gap-2" onPaste={(event) => { event.preventDefault(); applyDigits(0, event.clipboardData.getData('text')); }}>
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => { otpRefs.current[index] = element; }}
                    aria-label={`Verification digit ${index + 1}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    value={digit}
                    disabled={verified}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => handleDigitChange(index, event)}
                    onKeyDown={(event) => handleDigitKeyDown(index, event)}
                    onPaste={(event) => { event.preventDefault(); applyDigits(index, event.clipboardData.getData('text')); }}
                    className="h-12 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-center font-mono text-xl text-[var(--text)] outline-none focus:border-[#3B49DF] disabled:opacity-70 sm:h-14"
                  />
                ))}
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                  {error}
                </div>
              )}
              {notice && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700" role="status">
                  {verified && <Check className="h-3.5 w-3.5" />}
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || verified}
                className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
              >
                <span>{busy ? 'Verifying...' : verified ? 'Verified' : 'Verify'}</span>
                {!verified && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                {secondsLeft > 0 ? `Resend available in ${secondsLeft}s` : 'Did not receive a code?'}
              </span>
              <button
                type="button"
                onClick={handleResend}
                disabled={busy || secondsLeft > 0}
                className="font-semibold text-[#2F3CC8] hover:underline disabled:cursor-not-allowed disabled:text-[var(--text-muted)] disabled:no-underline"
              >
                Resend code
              </button>
            </div>
            <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
              For your security, never share this code with anyone.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
