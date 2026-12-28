import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { AuthButton, AuthError, AuthNotice, AuthShell } from './AuthShell';
import { OtpInput } from './OtpInput';
import { api, setStoredToken } from '../../services/api';
import { setLocalSession } from '../../services/localAuth';
import {
  clearOtpFlow,
  describeAuthError,
  destinationAfterAuth,
  EMPTY_OTP,
  readOtpFlow,
  resendSeconds,
  saveOtpFlow,
} from '../../lib/authFlow';

const COPY = {
  login: {
    eyebrow: 'One more step',
    title: 'Almost there.',
    body: 'Verify your email to continue to your STUDLYF account.',
    returnLabel: 'Back to log in',
    returnPath: '/login',
  },
  signup: {
    eyebrow: '02 / Verify your email',
    title: 'One step closer.',
    body: 'Verify your email to finish creating your STUDLYF account.',
    returnLabel: 'Back to sign up',
    returnPath: '/signup',
  },
};

function VerifyBrandPanel({ mode }) {
  const copy = COPY[mode];
  return (
    <div className="au-brand-content">
      <p className="au-eyebrow">{copy.eyebrow}</p>
      <h2 className="au-display">{copy.title}</h2>
      <p className="au-copy">{copy.body}</p>
      <div className="au-steps">
        <div className="au-step is-active">
          <span className="au-step-num">01</span>
          <div>
            <p className="au-step-title">Create your account</p>
            <p className="au-step-desc">Google or email.</p>
          </div>
        </div>
        <div className="au-step is-active">
          <span className="au-step-num">02</span>
          <div>
            <p className="au-step-title">Verify your email</p>
            <p className="au-step-desc">Enter the 6-digit code we sent you.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthVerifyPage({ mode, onAuthSuccess }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const copy = COPY[mode] || COPY.login;

  const savedFlow = useMemo(() => readOtpFlow(), []);
  const email = searchParams.get('email') || savedFlow?.email || '';
  const nextPath = searchParams.get('next') || savedFlow?.next || null;

  const [otp, setOtp] = useState(EMPTY_OTP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verified, setVerified] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    resendSeconds(savedFlow?.resendAvailableAt)
  );

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const finish = useCallback(
    (token, user, needsOnboarding) => {
      setStoredToken(token || '', true);
      setLocalSession(user, true);
      onAuthSuccess?.(token, user, true);
      clearOtpFlow();
      navigate(destinationAfterAuth(user, needsOnboarding, nextPath), { replace: true });
    },
    [navigate, nextPath, onAuthSuccess]
  );

  const handleVerify = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.verifyOtp(email, code);
      setVerified(true);
      setNotice('Code verified. Taking you to the next step…');
      setTimeout(() => finish(data.token, data.user, data.needsOnboarding), 400);
    } catch (err) {
      setError(describeAuthError(err));
      setOtp(EMPTY_OTP);
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const data = await api.requestOtp(email);
      saveOtpFlow({
        mode,
        email,
        resendAvailableAt: data?.resendAvailableAt,
        next: nextPath,
      });
      setSecondsLeft(resendSeconds(data?.resendAvailableAt));
      setOtp(EMPTY_OTP);
      setNotice('A new code has been sent to your email.');
    } catch (err) {
      if (err?.code === 'OTP_RESEND_COOLDOWN') {
        const at = err?.payload?.resendAvailableAt;
        setSecondsLeft(resendSeconds(at));
        setNotice('A code was just sent. Please wait before requesting another.');
      } else {
        setError(describeAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangeEmail = () => {
    clearOtpFlow();
    const query = nextPath ? `?next=${encodeURIComponent(nextPath)}` : '';
    navigate(`${copy.returnPath}${query}`);
  };

  if (!email) {
    return <Navigate to={copy.returnPath} replace />;
  }

  return (
    <AuthShell left={<VerifyBrandPanel mode={mode} />}>
      <button type="button" className="au-back" onClick={handleChangeEmail}>
        <ChevronLeft size={15} aria-hidden />
        Change email
      </button>

      <p className="au-kicker">Check your email</p>
      <h1 className="au-h1">Check your email</h1>
      <p className="au-sub">
        We sent a 6-digit verification code to <strong>{email}</strong>
      </p>

      <form onSubmit={handleVerify} className="au-form" noValidate>
        <OtpInput value={otp} onChange={setOtp} disabled={verified || busy} autoFocus />

        <AuthError message={error} />
        <AuthNotice message={notice} />

        <AuthButton busy={busy} disabled={verified}>
          {busy ? 'Verifying…' : verified ? 'Verified' : 'Verify'}
          {!verified && !busy && <ArrowRight size={17} aria-hidden />}
        </AuthButton>
      </form>

      <div className="au-otp-meta">
        <span>
          {secondsLeft > 0
            ? `Resend available in ${secondsLeft}s`
            : 'Didn’t receive the code?'}
        </span>
        <button
          type="button"
          onClick={handleResend}
          disabled={busy || secondsLeft > 0}
          className="au-link"
          style={{
            border: 0,
            background: 'transparent',
            padding: 0,
            cursor: busy || secondsLeft > 0 ? 'not-allowed' : 'pointer',
            opacity: busy || secondsLeft > 0 ? 0.5 : 1,
          }}
        >
          Resend code
        </button>
      </div>

      <p className="au-legal">
        The code expires after 10 minutes. Never share it with anyone.
      </p>
    </AuthShell>
  );
}
