import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { OnboardingLayout } from './OnboardingLayout';
import { api, getStoredToken } from '../../services/api';
import { setLocalSession } from '../../services/localAuth';
import { getOnboardingValue, setOnboardingValue } from '../../lib/onboardingFlow';

function readSavedProfile() {
  try {
    return JSON.parse(getOnboardingValue('profile', '{}')) || {};
  } catch {
    return {};
  }
}

export function OnboardingProfile({ userSession, onAuthSuccess }) {
  const navigate = useNavigate();
  const saved = React.useMemo(readSavedProfile, []);
  const [fullName, setFullName] = useState(saved.fullName || userSession?.full_name || '');
  const [focus, setFocus] = useState(saved.focus || '');
  const [location, setLocation] = useState(saved.location || '');

  const handleContinue = async () => {
    const profile = { fullName: fullName.trim(), focus: focus.trim(), location: location.trim() };
    setOnboardingValue('profile', JSON.stringify(profile));
    if (getStoredToken() && (profile.fullName || profile.focus || profile.location)) {
      try {
        const res = await api.updateProfile(profile);
        if (res?.user) {
          setLocalSession(res.user, true);
          onAuthSuccess?.(res.token || getStoredToken(), res.user, true);
        }
      } catch {
        if (profile.fullName) {
          const user = { ...(userSession || {}), full_name: profile.fullName };
          setLocalSession(user, true);
          onAuthSuccess?.(getStoredToken(), user, true);
        }
      }
    } else if (profile.fullName) {
      const user = { ...(userSession || {}), full_name: profile.fullName };
      setLocalSession(user, true);
      onAuthSuccess?.(getStoredToken(), user, true);
    }
    navigate('/onboarding/complete');
  };

  return (
    <OnboardingLayout>
      <button type="button" className="au-back" onClick={() => navigate(-1)}>
        <ChevronLeft size={15} aria-hidden />
        Back
      </button>

      <div className="au-onb-head">
        <h1 className="au-onb-title">Tell us a little more.</h1>
        <p className="au-onb-sub">
          This helps us tailor what you see. You can add more detail in your workspace later.
        </p>
      </div>

      <div className="au-form" style={{ maxWidth: 520, margin: '32px auto 0', gap: 22 }}>
        <div>
          <label className="au-label" htmlFor="onb-name">Your name</label>
          <input
            id="onb-name"
            className="au-input"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Your full name"
            autoComplete="name"
          />
        </div>
        <div>
          <label className="au-label" htmlFor="onb-focus">What are you working on?</label>
          <textarea
            id="onb-focus"
            className="au-input"
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            placeholder="A sentence or two about what you're building or looking for"
            style={{
              height: 'auto',
              minHeight: 108,
              paddingTop: 14,
              paddingBottom: 14,
              lineHeight: 1.6,
              resize: 'vertical',
            }}
          />
        </div>
        <div>
          <label className="au-label" htmlFor="onb-location">Where are you based?</label>
          <input
            id="onb-location"
            className="au-input"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="City, state"
          />
        </div>
      </div>

      <div className="au-onb-actions">
        <button type="button" onClick={handleContinue} className="au-btn au-btn-primary" style={{ maxWidth: 320 }}>
          Continue
          <ArrowRight size={17} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => navigate('/onboarding/complete')}
          className="au-onb-skip au-link"
          style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          Skip for now
        </button>
      </div>
    </OnboardingLayout>
  );
}
