import React, { useCallback, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import {
  AuthButton,
  AuthDivider,
  AuthError,
  AuthField,
  AuthInput,
  AuthPasswordInput,
  AuthShell,
} from '../components/auth/AuthShell';
import { api, isValidEmail, normalizeEmail, setStoredToken } from '../services/api';
import { setLocalSession } from '../services/localAuth';
import { describeAuthError, destinationAfterAuth } from '../lib/authFlow';

const SIGNUP_STEPS = [
  { step: '01', title: 'Create your account', desc: 'Google or email.' },
  { step: '02', title: 'Tell us about yourself', desc: 'Help us understand what you’re looking for.' },
  { step: '03', title: 'Get your next steps', desc: 'Discover opportunities and connections relevant to you.' },
];

function SignupBrandPanel() {
  return (
    <div className="au-brand-content">
      <p className="au-eyebrow">01 / Create your account</p>
      <h2 className="au-display">
        Built for India&apos;s founders.<br />Let&apos;s get you started.
      </h2>
      <p className="au-copy">
        Create your STUDLYF account and discover the opportunities, people and
        resources that can help you move forward.
      </p>

      <div className="au-steps">
        {SIGNUP_STEPS.map((item, index) => (
          <div key={item.step} className={`au-step${index === 0 ? ' is-active' : ''}`}>
            <span className="au-step-num">{item.step}</span>
            <div>
              <p className="au-step-title">
                {item.title}
                {index === 0 && <span className="au-step-badge">You are here</span>}
              </p>
              <p className="au-step-desc">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function displayNameFromEmail(email) {
  const local = email.split('@')[0].replace(/[._+-]+/g, ' ').trim();
  return local || 'STUDLYF Member';
}

export function SignupPage({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = useCallback(
    (token, user, needsOnboarding) => {
      setStoredToken(token || '', true);
      setLocalSession(user, true);
      onAuthSuccess?.(token, user, true);
      navigate(destinationAfterAuth(user, needsOnboarding, nextPath), { replace: true });
    },
    [navigate, nextPath, onAuthSuccess]
  );

  const handleGoogle = async (credential) => {
    setError('');
    setBusy(true);
    try {
      const data = await api.googleLogin(credential);
      finish(data.token, data.user, data.needsOnboarding);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please create a password with at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const normalized = normalizeEmail(email);
      const data = await api.register({
        email: normalized,
        password,
        fullName: displayNameFromEmail(normalized),
      });
      finish(data.token, data.user, !data.user?.role);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<SignupBrandPanel />}>
      <p className="au-kicker">Get started</p>
      <h1 className="au-h1">Create your STUDLYF account</h1>
      <p className="au-sub">Start with your basic account details.</p>

      <div style={{ marginTop: 32 }}>
        <GoogleAuthButton
          label="Continue with Google"
          disabled={busy}
          onCredential={handleGoogle}
          onError={setError}
        />
      </div>

      <AuthDivider />

      <form onSubmit={handleSubmit} className="au-form" noValidate>
        <div>
          <AuthField label="Email" id="signup-email">
            <AuthInput
              id="signup-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </AuthField>
        </div>

        <div>
          <AuthField label="Password" id="signup-password">
            <AuthPasswordInput
              id="signup-password"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Create a password"
            />
          </AuthField>
        </div>

        <AuthError message={error} />

        <AuthButton busy={busy}>
          {busy ? 'Please wait…' : 'Continue'}
          {!busy && <ArrowRight size={17} aria-hidden />}
        </AuthButton>
      </form>

      <p className="au-footer-link">
        Already have an account?{' '}
        <Link to="/login" className="au-link">
          Log in
        </Link>
      </p>
      <p className="au-legal">
        By continuing, you agree to the STUDLYF Terms of Service and Privacy Policy.
      </p>
    </AuthShell>
  );
}
