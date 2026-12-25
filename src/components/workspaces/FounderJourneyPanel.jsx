import React, { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { api } from '../../services/api';
import { ErrorNote, LoadingNote, PanelHeader, StatusPill } from './WorkspaceBits';

const STAGES = [
  {
    key: '01', title: 'IDEA', subtitle: 'Validate the problem and the solution',
    steps: [
      { key: 'problem', label: 'Document the core problem statement', tab: 'profile', computed: true },
      { key: 'solution', label: 'Define your solution / unique value proposition', tab: 'profile', computed: true },
      { key: 'profile', label: 'Complete your founder bio and identity', tab: 'founder-profile', computed: true },
    ],
  },
  {
    key: '02', title: 'REGISTER', subtitle: 'Formalise the venture and team',
    steps: [
      { key: 'startup', label: 'Create your startup profile', tab: 'profile', computed: true },
      { key: 'details', label: 'Add description, industry, and headquarters', tab: 'profile', computed: true },
      { key: 'team', label: 'Add your founding team members', tab: 'profile', computed: true },
    ],
  },
  {
    key: '03', title: 'FUND', subtitle: 'Prepare capital and investor outreach',
    steps: [
      { key: 'deck', label: 'Upload your pitch deck', tab: 'documents', computed: true },
      { key: 'requirements', label: 'Specify funding requirement and stage', tab: 'profile', computed: true },
      { key: 'applications', label: 'Apply to an investor', tab: 'applications', computed: true },
    ],
  },
  {
    key: '04', title: 'BUILD', subtitle: 'Strengthen product and traction',
    steps: [
      { key: 'website', label: 'Add your live website', tab: 'profile', computed: true },
      { key: 'product', label: 'Describe your product and roadmap', tab: 'profile', computed: true },
      { key: 'traction', label: 'Record traction and early customers', tab: 'profile', computed: true },
    ],
  },
  {
    key: '05', title: 'GROW', subtitle: 'Discover support and expert guidance',
    steps: [
      { key: 'opportunities', label: 'Bookmark relevant opportunities', tab: 'opportunities', computed: true },
      { key: 'grant-application', label: 'Submit an opportunity application', tab: 'opportunity-discovery', computed: true },
      { key: 'mentor', label: 'Request a mentor or expert session', tab: 'mentors', computed: true },
    ],
  },
  {
    key: '06', title: 'SCALE', subtitle: 'Convert conversations into momentum',
    steps: [
      { key: 'meetings', label: 'Hold a scheduled meeting', tab: 'meetings', computed: true },
      { key: 'offers', label: 'Receive and review an investment proposal', tab: 'offers', computed: true },
    ],
  },
  {
    key: '07', title: 'GROWTH', subtitle: 'Build long-term credibility',
    steps: [
      { key: 'verified', label: 'Get your startup profile admin-verified', tab: 'profile', computed: true },
      { key: 'story', label: 'Share your founder story with the ecosystem', manual: true },
    ],
  },
];

export default function FounderJourneyPanel({ onNavigateTab }) {
  const [journey, setJourney] = useState({ computed: {}, manual: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getFounderJourney();
      setJourney(res || { computed: {}, manual: {} });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your journey.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleManual = async (stageKey, stepKey, current) => {
    setBusyKey(`${stageKey}:${stepKey}`);
    try {
      await api.updateFounderJourney(stageKey, stepKey, !current);
      await load();
    } catch (err) {
      setError(err.message || 'Could not save progress.');
    } finally {
      setBusyKey('');
    }
  };

  const isDone = (stageKey, step) => {
    const id = `${stageKey}:${step.key}`;
    return step.manual ? Boolean(journey.manual?.[id]) : Boolean(journey.computed?.[id] || journey.manual?.[id]);
  };

  const doneCount = STAGES.reduce(
    (sum, s) => sum + s.steps.filter((step) => isDone(s.key, step)).length, 0
  );
  const totalSteps = STAGES.reduce((sum, s) => sum + s.steps.length, 0);

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Founder Journey"
        title="Build your startup, step by step"
        description="Progress is calculated from real account, startup, application, meeting, and opportunity records. Manual milestones are saved to your profile."
        right={<StatusPill status={`${doneCount} of ${totalSteps} actions complete`} />}
      />
      <ErrorNote message={error} onRetry={load} />
      {loading ? <LoadingNote label="Loading your journey…" /> : (
        <div className="space-y-3">
          {STAGES.map((stage) => {
            const stageDone = stage.steps.filter((s) => isDone(stage.key, s)).length;
            return (
              <section key={stage.key} className="sw-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] font-semibold" style={{ color: 'var(--accent-text)' }}>{stage.key}</span>
                    <div>
                      <h3 className="font-serif text-lg leading-tight">{stage.title}</h3>
                      <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{stage.subtitle}</p>
                    </div>
                  </div>
                  <span className="sw-badge">{stageDone}/{stage.steps.length} complete</span>
                </div>
                <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {stage.steps.map((step) => {
                    const done = isDone(stage.key, step);
                    return (
                      <li key={step.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                          style={{
                            borderColor: done ? 'var(--accent)' : 'var(--border)',
                            background: done ? 'var(--accent)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {done && <Check size={12} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={`text-[13px] ${done ? 'line-through opacity-70' : 'font-medium'}`}>{step.label}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {step.manual ? 'Save this milestone manually' : 'Verified automatically from your workspace records'}
                          </p>
                        </div>
                        {step.manual ? (
                          <button
                            type="button"
                            className="sw-btn sw-btn-sm"
                            disabled={busyKey === `${stage.key}:${step.key}`}
                            onClick={() => toggleManual(stage.key, step.key, done)}
                          >
                            {done ? 'Undo' : 'Mark complete'}
                          </button>
                        ) : !done && onNavigateTab && step.tab ? (
                          <button type="button" className="sw-btn sw-btn-sm" onClick={() => onNavigateTab(step.tab)}>
                            Go to section <ExternalLink size={12} />
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
