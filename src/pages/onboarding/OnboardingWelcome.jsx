import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { OnboardingLayout } from './OnboardingLayout';
import { getOnboardingValue, setOnboardingValue } from '../../lib/onboardingFlow';
import { destinationAfterAuth } from '../../lib/authFlow';

const INTENT_OPTIONS = [
  {
    id: 'building',
    title: 'I’m building a startup',
    desc: 'Find funding, grants, mentors and people who can help.',
    next: '/onboarding/about',
  },
  {
    id: 'helping',
    title: 'I help startups',
    desc: 'Share your expertise and support founders.',
    next: '/onboarding/role',
  },
  {
    id: 'opportunities',
    title: 'I’m looking for opportunities',
    desc: 'Discover grants, accelerators, programs and resources.',
    next: '/onboarding/about',
  },
  {
    id: 'exploring',
    title: 'I’m exploring the ecosystem',
    desc: 'Discover what’s happening across India’s startup ecosystem.',
    next: '/onboarding/about',
  },
];

function IntentCard({ option, selected, onSelect }) {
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
      <ArrowRight className="au-choice-arrow" size={19} aria-hidden />
    </button>
  );
}

export function OnboardingWelcome({ userSession }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(() => getOnboardingValue('intent'));

  const handleSelect = (option) => {
    setSelected(option.id);
    setOnboardingValue('intent', option.id);
  };

  const handleNext = () => {
    const option = INTENT_OPTIONS.find((item) => item.id === selected);
    if (option) navigate(option.next);
  };

  const skipPath = userSession?.role ? destinationAfterAuth(userSession, false, null) : '/';

  return (
    <OnboardingLayout>
      <div className="au-onb-head">
        <h1 className="au-onb-title">
          Welcome to <span className="au-onb-title-accent">STUDLYF!</span>
        </h1>
        <p className="au-onb-sub">We&apos;re glad you&apos;re here. What brings you in?</p>
      </div>

      <div className="au-onb-grid au-onb-grid--2">
        {INTENT_OPTIONS.map((option) => (
          <IntentCard
            key={option.id}
            option={option}
            selected={selected === option.id}
            onSelect={() => handleSelect(option)}
          />
        ))}
      </div>

      <div className="au-onb-actions">
        <button
          type="button"
          onClick={handleNext}
          disabled={!selected}
          className="au-btn au-btn-primary"
          style={{ maxWidth: 320, opacity: selected ? 1 : 0.45, cursor: selected ? 'pointer' : 'not-allowed' }}
        >
          Continue
          <ArrowRight size={17} aria-hidden />
        </button>
        <a href={skipPath} className="au-onb-skip au-link">
          Skip for now
        </a>
      </div>
    </OnboardingLayout>
  );
}
