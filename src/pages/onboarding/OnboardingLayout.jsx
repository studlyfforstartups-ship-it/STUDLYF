import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
const STEPS = [
  { label: 'Create account', match: ['/onboarding'] },
  { label: 'Tell us about you', match: ['/onboarding/about', '/onboarding/role', '/onboarding/profile'] },
  { label: 'Your next step', match: ['/onboarding/complete'] },
];

function currentStepIndex(pathname) {
  const index = STEPS.findIndex((step) =>
    step.match.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  );
  return index === -1 ? 0 : index;
}

export function OnboardingLayout({ children }) {
  const location = useLocation();
  const current = currentStepIndex(location.pathname);
  // Account creation is complete before onboarding starts.
  const activeIndex = current === 0 ? 1 : current;

  return (
    <div className="au-onb">
      <header className="au-onb-header">
        <div className="au-onb-header-inner">
          <Link to="/" aria-label="Go to STUDLYF home" className="au-logo">
            <img src="/brand/studlyf-logo.png" alt="STUDLYF" />
          </Link>

          <nav aria-label="Onboarding progress" className="au-progress">
            <ol>
              {STEPS.map((step, index) => {
                const done = index < activeIndex;
                const active = index === activeIndex;
                return (
                  <li
                    key={step.label}
                    className={`au-progress-seg${done ? ' is-done' : ''}${active ? ' is-active' : ''}`}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span className={`au-progress-label${done ? ' is-done' : ''}${active ? ' is-active' : ''}`}>
                      {done && <Check size={13} aria-hidden />}
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>

          <span className="au-onb-stepcount">Step {activeIndex + 1} of 3</span>
        </div>
      </header>

      <main className="au-onb-main">
        <div className="au-onb-card">{children}</div>
      </main>
    </div>
  );
}
