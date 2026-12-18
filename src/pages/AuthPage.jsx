import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, Eye, EyeOff, Mail } from 'lucide-react';
import { GoogleAuthButton, AuthOrDivider } from '../components/GoogleAuthButton';
import { BrandLogo } from '../components/BrandLogo';
import { api, isValidEmail, normalizeEmail, setStoredToken } from '../services/api';
import { setLocalSession } from '../services/localAuth';

// ─── constants ────────────────────────────────────────────────────────────────
const EMPTY_OTP = ['', '', '', '', '', ''];

// Where to send the user after a successful auth
function destinationAfterAuth(user, needsOnboarding) {
  if (needsOnboarding || !user?.role) return '/onboarding';
  if (user.role === 'admin') return '/workspace/admin';
  if (user.role === 'investor') return '/workspace/investor';
  if (user.role === 'institution') return '/workspace/institution';
  if (user.role === 'founder') return '/workspace/founder';
  if (user.role === 'mentor' || user.role === 'expert') return '/workspace/founder';
  return '/';
}

// ─── brand panel ──────────────────────────────────────────────────────────────
function BrandPanel() {
  return (
    <div className="hidden lg:flex lg:flex-col lg:justify-between bg-[#0E1012] px-12 py-14 text-[#F4F4F0]">
      <Link to="/" aria-label="STUDLYF home">
        {/* Invert the logo for the dark panel */}
        <span className="inline-flex items-center gap-2">
          <img
            src="/brand/studlyf-logo.png"
            alt="STUDLYF"
            className="h-6 w-auto select-none brightness-0 invert"
          />
        </span>
      </Link>

      <div>
        <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
          India Startup Ecosystem
        </p>
        <h2 className="mt-3 font-serif text-[2.6rem] leading-[1.1] tracking-tight">
          Build.&nbsp;Connect.<br />Grow.
        </h2>
        <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-[#B6B9BF]">
          STUDLYF connects founders, investors and mentors across India's
          startup ecosystem — one account for everything.
        </p>

        <div className="mt-10 space-y-4">
          {[
            { label: 'Founders', desc: 'Raise capital, find mentors, build in public.' },
            { label: 'Investors', desc: 'Discover vetted startups across every state.' },
            { label: 'Mentors', desc: 'Share expertise, grow the ecosystem.' },
          ].map(({ label, desc }) => (
            <div key={label} className="flex items-start gap-3">
              <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-[#818CF8]/40 bg-[#818CF8]/10 flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-[#818CF8]" />
              </span>
              <div>
                <span className="text-sm font-semibold text-[#F4F4F0]">{label} </span>
                <span className="text-sm text-[#B6B9BF]">{desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[#4E5258]">
        © {new Date().getFullYear()} STUDLYF · studlyf.in
      </p>
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────
export function AuthPage({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');

  // step: 'email' | 'otp' | 'password'
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verified, setVerified] = useState(false);

  // OTP digits state
  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const otpRefs = useRef([]);

  // Countdown timer
  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // Auto-focus first OTP box when step changes to 'otp'
  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  // ── after successful auth ──────────────────────────────────────────────────
  const finish = useCallback(
    (token, user, needsOnboarding, rememberSession = true) => {
      setStoredToken(token || '', rememberSession);
      setLocalSession(user, rememberSession);
      onAuthSuccess?.(token, user, rememberSession);
      const dest =
        nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
          ? nextPath
          : destinationAfterAuth(user, needsOnboarding);
      navigate(dest, { replace: true });
    },
    [navigate, nextPath, onAuthSuccess]
  );

  // ── Google sign-in ─────────────────────────────────────────────────────────
  const handleGoogle = async (credential) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const data = await api.googleLogin(credential);
      finish(data.token, data.user, data.needsOnboarding, remember);
    } catch (err) {
      setError(err?.message || 'Google sign-in could not be completed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // ── email continue → request OTP ──────────────────────────────────────────
  const handleEmailContinue = async (e) => {
    e.preventDefault();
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
      setSecondsLeft(
        data.resendAvailableAt
          ? Math.max(0, Math.ceil((Date.parse(data.resendAvailableAt) - Date.now()) / 1000))
          : 60
      );
      setOtp(EMPTY_OTP);
      setStep('otp');
    } catch (err) {
      // If OTP email isn't configured, fall back to password auth
      if (err?.payload?.code === 'EMAIL_NOT_CONFIGURED' || err?.code === 'EMAIL_NOT_CONFIGURED') {
        setError('');
        setStep('password');
      } else {
        setError(err?.message || 'Unable to send a verification code. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  // ── OTP digit helpers ──────────────────────────────────────────────────────
  const applyDigits = (start, raw) => {
    const digits = String(raw).replace(/\D/g, '').slice(0, 6 - start);
    if (!digits) return;
    const next = [...otp];
    for (let i = 0; i < digits.length; i++) next[start + i] = digits[i];
    setOtp(next);
    otpRefs.current[Math.min(start + digits.length, 5)]?.focus();
  };

  const handleDigitChange = (index, e) => {
    const value = e.target.value.replace(/\D/g, '');
    if (!value) {
      const next = [...otp];
      next[index] = '';
      setOtp(next);
      return;
    }
    applyDigits(index, value);
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && index > 0) {
      e.preventDefault();
      const next = [...otp];
      if (next[index]) {
        next[index] = '';
      } else {
        next[index - 1] = '';
        otpRefs.current[index - 1]?.focus();
      }
      setOtp(next);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  // ── verify OTP ─────────────────────────────────────────────────────────────
  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.verifyOtp(otpEmail, code);
      setVerified(true);
      setNotice('Code verified. Taking you to your workspace…');
      setTimeout(() => finish(data.token, data.user, data.needsOnboarding, remember), 300);
    } catch (err) {
      setError(err?.message || 'That code could not be verified. Please try again.');
      setOtp(EMPTY_OTP);
      otpRefs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  // ── resend OTP ─────────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (secondsLeft > 0 || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const data = await api.requestOtp(otpEmail);
      setSecondsLeft(
        data.resendAvailableAt
          ? Math.max(0, Math.ceil((Date.parse(data.resendAvailableAt) - Date.now()) / 1000))
          : 60
      );
      setOtp(EMPTY_OTP);
      setNotice('A new code is on its way.');
      otpRefs.current[0]?.focus();
    } catch (err) {
      setError(err?.message || 'Unable to resend the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // ── password sign-in (fallback when OTP email not configured) ─────────────
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api.login({ email: email.trim(), password });
      finish(data.token, data.user, false, remember);
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_1fr] xl:grid-cols-[480px_1fr]">
      {/* Left brand panel */}
      <BrandPanel />

      {/* Right auth panel */}
      <div className="flex flex-col items-center justify-center bg-[var(--bg)] px-6 py-14 sm:px-10">
        {/* Mobile logo — only visible when brand panel is hidden */}
        <div className="mb-8 lg:hidden">
          <Link to="/" aria-label="STUDLYF home">
            <BrandLogo />
          </Link>
        </div>

        <div className="w-full max-w-sm">
          {/* ── STEP: OTP entry ── */}
          {step === 'otp' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setVerified(false);
                  setStep('email');
                }}
                className="mb-6 inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Use a different email
              </button>

              <span className="block font-mono text-[11px] font-medium tracking-[0.14em] text-[#3B49DF] uppercase">
                One more step
              </span>
              <h1 className="mt-1.5 font-serif text-[2rem] leading-tight text-[var(--text)]">
                Check your email
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                We sent a 6-digit code to{' '}
                <span className="font-semibold text-[var(--text)]">{otpEmail}</span>.
              </p>

              <form onSubmit={handleVerify} className="mt-7 space-y-4" noValidate>
                {/* OTP grid */}
                <div
                  className="flex justify-between gap-2"
                  onPaste={(e) => {
                    e.preventDefault();
                    applyDigits(0, e.clipboardData.getData('text'));
                  }}
                >
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      aria-label={`Verification digit ${i + 1}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete={i === 0 ? 'one-time-code' : 'off'}
                      maxLength={1}
                      value={digit}
                      disabled={verified}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleDigitChange(i, e)}
                      onKeyDown={(e) => handleDigitKeyDown(i, e)}
                      onPaste={(e) => {
                        e.preventDefault();
                        applyDigits(i, e.clipboardData.getData('text'));
                      }}
                      className={`h-13 w-full min-w-0 rounded-lg border bg-[var(--surface)] text-center font-mono text-xl text-[var(--text)] outline-none transition-colors focus:border-[#3B49DF] focus:ring-2 focus:ring-[#3B49DF]/20 disabled:opacity-60 ${
                        digit ? 'border-[#3B49DF]' : 'border-[var(--border)]'
                      }`}
                    />
                  ))}
                </div>

                {/* Error */}
                {error && (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                {/* Notice */}
                {notice && (
                  <div
                    className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
                    role="status"
                  >
                    {verified && <Check className="h-3.5 w-3.5 shrink-0" />}
                    {notice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || verified}
                  className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
                >
                  <span>{busy ? 'Verifying…' : verified ? 'Verified ✓' : 'Verify code'}</span>
                  {!verified && !busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              {/* Resend */}
              <div className="mt-5 flex items-center justify-between gap-3 text-xs">
                <span className="text-[var(--text-muted)]">
                  {secondsLeft > 0
                    ? `Resend available in ${secondsLeft}s`
                    : "Didn't receive the code?"}
                </span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={busy || secondsLeft > 0}
                  className="font-semibold text-[#2F3CC8] hover:underline disabled:cursor-not-allowed disabled:text-[var(--text-muted)] disabled:no-underline transition-colors"
                >
                  Resend code
                </button>
              </div>

              <p className="mt-5 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                For your security, never share this code with anyone.
              </p>
            </>
          )}

          {/* ── STEP: Password fallback ── */}
          {step === 'password' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('email');
                }}
                className="mb-6 inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>

              <span className="block font-mono text-[11px] font-medium tracking-[0.14em] text-[#3B49DF] uppercase">
                Sign in
              </span>
              <h1 className="mt-1.5 font-serif text-[2rem] leading-tight text-[var(--text)]">
                Welcome back
              </h1>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                Signing in as{' '}
                <span className="font-semibold text-[var(--text)]">{email}</span>
              </p>

              <form onSubmit={handlePasswordSubmit} className="mt-7 space-y-4" noValidate>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
                    Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 pr-10 text-sm text-[var(--text)] outline-none transition-colors focus:border-[#3B49DF] focus:ring-2 focus:ring-[#3B49DF]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  </div>
                </label>

                {error && (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-[#0E1012]"
                  />
                  Keep me signed in
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="studylf-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold disabled:opacity-60"
                >
                  <span>{busy ? 'Signing in…' : 'Sign in'}</span>
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            </>
          )}

          {/* ── STEP: Email entry (default) ── */}
          {step === 'email' && (
            <>
              <span className="block font-mono text-[11px] font-medium tracking-[0.14em] text-[#3B49DF] uppercase">
                Welcome to STUDLYF
              </span>
              <h1 className="mt-1.5 font-serif text-[2rem] leading-tight text-[var(--text)]">
                Sign in or create<br className="hidden sm:block" /> your account
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                One account for founders, investors and mentors across India's startup ecosystem.
              </p>

              {/* Google */}
              <div className="mt-7">
                <GoogleAuthButton
                  label="Continue with Google"
                  disabled={busy}
                  onCredential={handleGoogle}
                  onError={setError}
                />
              </div>

              <AuthOrDivider />

              {/* Email form */}
              <form onSubmit={handleEmailContinue} className="space-y-3.5" noValidate>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
                    Email address
                  </span>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)] outline-none transition-colors focus:border-[#3B49DF] focus:ring-2 focus:ring-[#3B49DF]/20"
                  />
                </label>

                {error && (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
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
                  <span>{busy ? 'Please wait…' : 'Continue with email'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <p className="mt-6 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                By continuing you agree to the STUDLYF{' '}
                <Link to="/" className="underline underline-offset-2 hover:text-[var(--text)] transition-colors">
                  terms
                </Link>{' '}
                and{' '}
                <Link to="/" className="underline underline-offset-2 hover:text-[var(--text)] transition-colors">
                  privacy policy
                </Link>
                .
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
