import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { OnboardingLayout } from './OnboardingLayout';
import { api, getStoredToken, setStoredToken } from '../../services/api';
import { setLocalSession } from '../../services/localAuth';
import { setOnboardingValue } from '../../lib/onboardingFlow';
import { describeAuthError } from '../../lib/authFlow';

const OPTIONS = [
  { id: 'founder', title: 'Founder', desc: 'Just me, early stage', role: 'founder' },
  { id: 'startup-team', title: 'Startup team', desc: 'We’re building together', role: 'founder' },
  { id: 'student-founder', title: 'Student founder', desc: 'Building while I study', role: 'founder' },
  { id: 'student', title: 'Student', desc: 'Learning and exploring', role: 'founder' },
  { id: 'professional', title: 'Working professional', desc: 'Growing my career', role: 'founder' },
  { id: 'something-else', title: 'Something else', desc: 'Tell us in your own words', role: 'founder' },
];

function RoleCard({ option, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`au-choice${selected ? ' is-selected' : ''}`}
    >
      <div className="au-choice-body">
        <p className="au-choice-title">{option.title}</p>
        <p className="au-choice-desc">{option.desc}</p>
      </div>
      <span className="au-choice-radio" aria-hidden />
    </button>
  );
}

export function OnboardingAbout({ userSession, onAuthSuccess }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleNext = async () => {
    if (selected === null || busy) return;
    const option = OPTIONS[selected];
    if (!getStoredToken()) {
      setError('Your session has expired. Please log in again to continue.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api.setRole(option.role);
      const user = data?.user || { ...userSession, role: option.role };
      setStoredToken(data?.token || getStoredToken(), true);
      setLocalSession(user, true);
      onAuthSuccess?.(data?.token || getStoredToken(), user, true);
      setOnboardingValue('role', option.role);
      setOnboardingValue('persona', option.id);
      navigate('/onboarding/profile');
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingLayout>
      <button type="button" className="au-back" onClick={() => navigate('/onboarding')}>
        <ChevronLeft size={15} aria-hidden />
        Back
      </button>

      <div className="au-onb-head">
        <h1 className="au-onb-title">I am a...</h1>
        <p className="au-onb-sub">
          So we can show you the right opportunities and next step.
        </p>
      </div>

      <div className="au-onb-grid au-onb-grid--2">
        {OPTIONS.map((option, index) => (
          <RoleCard
            key={option.id}
            option={option}
            selected={selected === index}
            onSelect={() => setSelected(index)}
          />
        ))}
      </div>

      {error && <div className="au-alert au-alert-error" role="alert" style={{ marginTop: 22 }}>{error}</div>}

      <div className="au-onb-actions">
        <button
          type="button"
          onClick={handleNext}
          disabled={selected === null || busy}
          className="au-btn au-btn-primary"
          style={{ maxWidth: 320 }}
        >
          {busy ? 'Saving…' : 'Continue'}
          {!busy && <ArrowRight size={17} aria-hidden />}
        </button>
        <p className="au-onb-note">
          You can change this any time from your workspace.
        </p>
      </div>
    </OnboardingLayout>
  );
}
