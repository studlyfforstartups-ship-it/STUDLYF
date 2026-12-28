import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { OnboardingLayout } from './OnboardingLayout';
import { getOnboardingValue } from '../../lib/onboardingFlow';
import { destinationAfterAuth } from '../../lib/authFlow';

export function OnboardingComplete({ userSession, onOpenWorkspace }) {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(4);

  const role = userSession?.role || getOnboardingValue('role', 'founder');
  const destination = destinationAfterAuth({ role }, false, null);

  useEffect(() => {
    if (countdown <= 0) {
      if (onOpenWorkspace) onOpenWorkspace();
      else navigate(destination, { replace: true });
      return undefined;
    }
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, destination, navigate, onOpenWorkspace]);

  const goToWorkspace = () => {
    if (onOpenWorkspace) onOpenWorkspace();
    else navigate(destination, { replace: true });
  };

  const displayName = userSession?.full_name?.split(' ')[0] || 'friend';

  return (
    <OnboardingLayout>
      <div className="au-onb-success">
        <span className="au-success-icon">
          <Check size={32} aria-hidden />
        </span>

        <div>
          <p className="au-kicker">You’re all set</p>
          <h1 className="au-onb-title" style={{ marginTop: 12 }}>
            Welcome to STUDLYF, {displayName}!
          </h1>
          <p className="au-onb-sub">
            Your account is ready. We&apos;re taking you to your workspace now.
          </p>
        </div>

        <div className="au-pills">
          <span className="au-pill"><Check size={13} aria-hidden /> Account verified</span>
          <span className="au-pill"><Check size={13} aria-hidden /> Role selected</span>
          <span className="au-pill"><Check size={13} aria-hidden /> Workspace ready</span>
        </div>

        <div className="au-success-actions">
          <button type="button" className="au-btn au-btn-primary" onClick={goToWorkspace}>
            Go to my workspace
            <ArrowRight size={17} aria-hidden />
          </button>
          <p className="au-onb-note">Redirecting automatically in {countdown}s…</p>
        </div>
      </div>
    </OnboardingLayout>
  );
}
