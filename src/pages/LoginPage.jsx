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
import { api, isValidEmail, setStoredToken } from '../services/api';
import { setLocalSession } from '../services/localAuth';
import { describeAuthError, destinationAfterAuth } from '../lib/authFlow';

const LOGIN_STEPS = [
  { step: '01', title: 'Sign in', desc: 'Continue with Google or email.' },
  { step: '02', title: 'Continue your journey', desc: 'Access your profile and workspace.' },
  { step: '03', title: 'Discover what comes next', desc: 'Find opportunities, people and resources.' },
];

function LoginBrandPanel() {
  return (
    <div className="au-brand-content">
      <p className="au-eyebrow">Welcome back</p>
      <h2 className="au-display">
        Your startup journey<br />starts here.
      </h2>
      <p className="au-copy">
        Sign in to discover opportunities, connect with the ecosystem and continue
        building with STUDLYF.
      </p>

      <div className="au-steps">
        {LOGIN_STEPS.map((item, index) => (
          <div key={item.step} className={`au-step${index === 0 ? ' is-active' : ''}`}>
            <span className="au-step-num">{item.step}</span>
            <div>
              <p className="au-step-title">{item.title}</p>
              <p className="au-step-desc">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoginPage({ onAuthSuccess }) {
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
      navigate(destinationAfterAuth(user, Boolean(needsOnboarding), nextPath), { replace: true });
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
    const identifier = email.trim();
    const isEmail = isValidEmail(identifier);
    const isUsername = /^[A-Za-z0-9_.-]{3,64}$/.test(identifier);
    if (!isEmail && !isUsername) {
      setError('Please enter a valid email address or username.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.login({ email: identifier.toLowerCase(), password });
      finish(data.token, data.user, data.needsOnboarding);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<LoginBrandPanel />}>
      <p className="au-kicker">Secure sign in</p>
      <h1 className="au-h1">Welcome back to STUDLYF</h1>
      <p className="au-sub">Log in to continue to your account.</p>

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
          <AuthField label="Email or username" id="login-email">
            <AuthInput
              id="login-email"
              type="text"
              name="email"
              autoComplete="username"
              inputMode="text"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com or username"
            />
          </AuthField>
        </div>

        <div>
          <AuthField label="Password" id="login-password">
            <AuthPasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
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
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="au-link">
          Create an account
        </Link>
      </p>
      <p className="au-legal">
        By continuing, you agree to the STUDLYF Terms of Service and Privacy Policy.
      </p>
    </AuthShell>
  );
}
