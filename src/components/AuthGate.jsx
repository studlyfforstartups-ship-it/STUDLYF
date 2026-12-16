import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, setStoredToken } from '../services/api';
import { clearLocalSession } from '../services/localAuth';

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export function destinationFor(auth) {
  if (!auth?.user) return '/auth';
  const step = auth.onboarding?.nextStep;
  if (step === 'role') return '/onboarding/role';
  if (step && step !== 'done') {
    // Administrative roles do not use the founder/investor onboarding wizard.
    if (['admin', 'super_admin', 'content_manager', 'moderator'].includes(auth.user.role)) {
      return '/adminportal';
    }
    return `/onboarding/${step}`;
  }
  if (['admin', 'super_admin', 'content_manager', 'moderator'].includes(auth.user.role)) {
    return '/adminportal';
  }
  if (auth.user.role === 'institution') return '/workspace/institution';
  return `/dashboard/${auth.user.role}`;
}

/**
 * Client-side route guard. The backend remains the source of truth: every
 * protected API still calls requireAuth/requireRole and re-reads the user from DB.
 */
export function AuthGate({ children, roles, requireOnboarding = false }) {
  const location = useLocation();
  const [state, setState] = useState({ loading: true, auth: null });

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((data) => {
        if (!active) return;
        setState({ loading: false, auth: { user: data.user, onboarding: data.onboarding } });
      })
      .catch(() => {
        if (!active) return;
        setStoredToken('');
        clearLocalSession();
        setState({ loading: false, auth: null });
      });
    return () => {
      active = false;
    };
  }, []);

  if (state.loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-sm text-[var(--text-muted)]">
        Verifying your session...
      </div>
    );
  }

  if (!state.auth) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/auth?next=${next}`} replace />;
  }

  const { user, onboarding } = state.auth;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={destinationFor(state.auth)} replace />;
  }
  if (requireOnboarding && !onboarding.completed && onboarding.nextStep !== 'done') {
    return <Navigate to={`/onboarding/${onboarding.nextStep}`} replace />;
  }

  return <AuthContext.Provider value={state.auth}>{children}</AuthContext.Provider>;
}
