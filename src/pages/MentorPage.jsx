import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Handshake,
  Layers,
  Lightbulb,
  MapPin,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { MENTOR_EXPERTISE_CATEGORIES } from '../data/opportunitiesCatalog';
import { AnimatedCounter, SectionReveal } from '../components/PageWidgets';

const MENTOR_JOURNEY = [
  {
    id: 'discover',
    code: '01',
    label: 'DISCOVER',
    title: 'Explore real startup bottlenecks',
    detail: 'Browse specific founder challenges filtered by sector, stage, and functional area.',
    icon: Compass,
  },
  {
    id: 'match',
    code: '02',
    label: 'MATCH',
    title: 'Align on high-leverage advisory fit',
    detail: 'Select where you can add immediate operator value without cold outreach noise.',
    icon: Sparkles,
  },
  {
    id: 'guide',
    code: '03',
    label: 'GUIDE',
    title: 'Run focused 30-minute office hours',
    detail: 'Review pitch decks, GTM playbooks, or tech architecture in structured sessions.',
    icon: MessageSquare,
  },
  {
    id: 'impact',
    code: '04',
    label: 'IMPACT',
    title: 'Track milestones unlocked together',
    detail: 'Follow startups from prototype & grants through seed rounds and enterprise pilots.',
    icon: TrendingUp,
  },
];

const CONNECTION_FLOW_STEPS = [
  { id: 'problem', label: 'Startup Bottleneck Posted', note: 'Founder tags stage & specific blocker' },
  { id: 'match', label: 'Expertise Matched', note: 'Aligned with your domain & weekly bandwidth' },
  { id: 'accept', label: 'Mentor Intro Accepted', note: 'Shared context & pre-read deck unlocked' },
  { id: 'session', label: 'Office Hours Scheduled', note: 'Focused 30-min guidance call confirmed' },
];

const MENTOR_SLOTS = [
  { id: 'ms-1', day: 'Wed, 13 Dec', time: '06:00 PM IST', type: '1:1 Office Hours' },
  { id: 'ms-2', day: 'Fri, 15 Dec', time: '11:30 AM IST', type: 'GTM Teardown' },
  { id: 'ms-3', day: 'Sat, 16 Dec', time: '10:00 AM IST', type: 'Architecture Review' },
  { id: 'ms-4', day: 'Mon, 18 Dec', time: '04:30 PM IST', type: 'Fundraising Prep' },
];

export function MentorPage({
  startups = [],
  opportunities,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();

  // Interactive "Where can you help?" filter state
  const [selectedDomains, setSelectedDomains] = useState(['product-gtm', 'ai-architecture']);
  const [preferredStage, setPreferredStage] = useState('All');
  const [weeklyHours, setWeeklyHours] = useState('2 hrs / month');

  // Matching & connection flow state (real registered founder startups only)
  const [matchedProblemId, setMatchedProblemId] = useState('');
  const [flowStepIdx, setFlowStepIdx] = useState(1);

  // Interactive Mentor Profile Preview state (no fabricated profiles)
  const [mentorName, setMentorName] = useState('');
  const [mentorRole, setMentorRole] = useState('Mentor / Expert');
  const [mentorCity, setMentorCity] = useState('India');

  // Session scheduling preview state
  const [selectedSlotId, setSelectedSlotId] = useState(MENTOR_SLOTS[0].id);
  const [sessionTopic, setSessionTopic] = useState('Zero-to-one enterprise pilot pricing & GTM');
  const [sessionConfirmed, setSessionConfirmed] = useState('');

  const mentorNetworkCount = useMemo(() =>
    (opportunities?.mentors?.length || 0) + (opportunities?.experts?.length || 0)
  , [opportunities]);

  const toggleDomain = (domainId) => {
    setSelectedDomains((prev) => {
      if (prev.includes(domainId)) {
        return prev.length > 1 ? prev.filter((d) => d !== domainId) : prev;
      }
      return [...prev, domainId];
    });
  };

  const realFounderStartups = useMemo(() => (startups || [])
    .filter((s) => s.ownerUserId)
    .map((s) => ({
      id: s.id,
      startupName: s.name,
      city: s.headquarters || s.stateName || 'India',
      stage: s.fundingStage || s.stage || 'Early Stage',
      domain: (s.industry || '').toLowerCase().replace(/\s+/g, '-'),
      industry: s.industry || 'Startup',
      urgency: s.fundingStage || 'Open to Mentorship',
      problemTitle: s.problemStatement || s.shortDescription || s.description || 'Startup advisory request',
    })), [startups]);

  const matchedProblems = useMemo(() => realFounderStartups.filter((card) => {
    const stageMatch = preferredStage === 'All' || card.stage === preferredStage;
    return stageMatch;
  }), [realFounderStartups, preferredStage]);

  const activeProblem =
    matchedProblems.find((p) => p.id === matchedProblemId) ||
    matchedProblems[0] ||
    null;

  const handleSelectProblemToGuide = (problem) => {
    setMatchedProblemId(problem.id);
    setFlowStepIdx(2);
    setSessionTopic(problem.problemTitle);
    setSessionConfirmed('');
    document
      .getElementById('mentor-connection-flow')
      ?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  const handleConfirmSessionPreview = () => {
    if (userSession?.role === 'mentor' || userSession?.role === 'expert') {
      onOpenWorkspace?.();
      return;
    }
    const slot = MENTOR_SLOTS.find((s) => s.id === selectedSlotId) || MENTOR_SLOTS[0];
    setSessionConfirmed(
      `Office hours preview locked${activeProblem ? ` for ${activeProblem.startupName}` : ''} (${slot.day} at ${slot.time}). Login or apply as a Mentor to publish your live availability.`
    );
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28 }}
      className="bg-[var(--bg)] pb-16 text-[var(--text)]"
    >
      {/* 1. Mentor-Focused Hero */}
      <section className="relative overflow-hidden border-b border-dashed border-[var(--border)] bg-[var(--surface)] py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-10 h-80 w-80 rounded-full bg-[#3B49DF]/10 blur-3xl"
        />
        <div className="studylf-container relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="studylf-eyebrow">STUDYLF Mentor &amp; Expert Network</span>

            <div className="mt-4 flex flex-wrap items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
              {MENTOR_JOURNEY.map((step, i) => (
                <React.Fragment key={step.id}>
                  <span
                    className={`rounded-md px-2 py-0.5 ${
                      i === 0 ? 'bg-[#EEF0FC] font-semibold text-[#2F3CC8]' : ''
                    }`}
                  >
                    {step.label}
                  </span>
                  {i < MENTOR_JOURNEY.length - 1 && (
                    <span className="text-[var(--border)]">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>

            <h1 className="mt-5 font-serif text-[clamp(2.5rem,4.6vw,4rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
              Turn Hard-Won Operator Lessons Into{' '}
              <span className="font-editorial text-[#3B49DF]">Breakthroughs</span>.
            </h1>
            <p className="mt-4 max-w-xl text-[16px] leading-[1.68] text-[var(--text-muted)]">
              Match directly with high-intent Indian startups facing specific product, GTM,
              fundraising, or deep-tech challenges—on your own schedule.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('mentor-where-help')
                    ?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' })
                }
                className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <span>See Where You Can Help</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {userSession?.role === 'mentor' || userSession?.role === 'expert' ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
                >
                  <span>Open Mentor Workspace</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('mentor')}
                  className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
                >
                  <span>Join as Mentor / Expert</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Mentor-Startup Matching Visual */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-[0_24px_60px_-28px_rgba(14,16,18,0.16)] sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3B49DF]" />
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    Active Problem-to-Mentor Match
                  </span>
                </div>
                <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#2F3CC8]">
                  {matchedProblems.length} Registered Startups
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {matchedProblems.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-4 text-center text-[12px] text-[var(--text-muted)]">
                    No founders are available yet.
                  </p>
                )}
                {matchedProblems.slice(0, 3).map((prob) => {
                  const isActive = activeProblem?.id === prob.id;
                  return (
                    <button
                      key={prob.id}
                      type="button"
                      onClick={() => setMatchedProblemId(prob.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                        isActive
                          ? 'border-[#3B49DF] bg-[var(--surface)] shadow-xs'
                          : 'border-[var(--border)] bg-[var(--surface)]/65 hover:border-[#3B49DF]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text)]">
                          {prob.startupName} ·{' '}
                          <span className="font-medium text-[var(--text-muted)]">{prob.city}</span>
                        </span>
                        <span className="rounded-full bg-[#EEF0FC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2F3CC8]">
                          {prob.stage}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#2F3CC8]">
                        {prob.problemTitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Expertise Tracks', value: MENTOR_EXPERTISE_CATEGORIES.length },
                  { label: 'Registered Startups', value: realFounderStartups.length },
                  { label: 'Mentor Network', value: mentorNetworkCount },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center"
                  >
                    <div className="font-serif text-2xl text-[var(--text)]">
                      <AnimatedCounter value={stat.value} />
                    </div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Core Journey Strip: DISCOVER → MATCH → GUIDE → IMPACT */}
      <section className="border-b border-[var(--border)] bg-[var(--bg)] py-12">
        <div className="studylf-container">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {MENTOR_JOURNEY.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#2F3CC8] uppercase">
                      {step.code} · {step.label}
                    </span>
                    <Icon className="h-4 w-4 text-[#3B49DF]" />
                  </div>
                  <h2 className="mt-2.5 font-sans text-[15px] font-bold text-[var(--text)]">
                    {step.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {step.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Expertise Categories + Interactive "Where Can You Help?" Section */}
      <section
        id="mentor-where-help"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20"
      >
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Where Can You Help?</span>
            <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
                  Select Your Expertise &amp; Match With Live Founder Challenges
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
                  Toggle the domains where you do your best work. Matching startup problem cards
                  below update in real time.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={preferredStage}
                  onChange={(e) => setPreferredStage(e.target.value)}
                  aria-label="Filter problems by startup stage"
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold"
                >
                  <option value="All">All Startup Stages</option>
                  <option value="Pre-Seed">Pre-Seed</option>
                  <option value="Seed">Seed</option>
                  <option value="Series A">Series A</option>
                </select>
                <select
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(e.target.value)}
                  aria-label="Select mentoring bandwidth"
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold"
                >
                  <option value="1 hr / month">1 hr / month</option>
                  <option value="2 hrs / month">2 hrs / month</option>
                  <option value="1 hr / week">1 hr / week</option>
                </select>
              </div>
            </div>
          </SectionReveal>

          {/* Expertise Categories Grid */}
          <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {MENTOR_EXPERTISE_CATEGORIES.map((cat) => {
              const selected = selectedDomains.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleDomain(cat.id)}
                  aria-pressed={selected}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                    selected
                      ? 'border-[#3B49DF] bg-[#EEF0FC]/65 shadow-xs'
                      : 'border-[var(--border)] bg-[var(--bg)] hover:border-[#3B49DF]/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                          selected
                            ? 'bg-[#3B49DF] text-white'
                            : 'bg-[var(--surface)] text-[var(--text-muted)]'
                        }`}
                      >
                        {selected ? 'Selected' : 'Select Area'}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {cat.activeChallenges} requests
                      </span>
                    </div>
                    <h3 className="mt-3 text-[15.5px] font-bold text-[var(--text)]">
                      {cat.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {cat.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Startup Problem Cards */}
          <div className="mt-12">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[var(--text)]">
                Matched Startup Problem Cards ({matchedProblems.length})
              </h3>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                Bandwidth: {weeklyHours}
              </span>
            </div>

            {matchedProblems.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-8 text-center">
                <p className="font-semibold text-[var(--text)]">
                  No problem cards match that stage + domain combination
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPreferredStage('All');
                    setSelectedDomains(MENTOR_EXPERTISE_CATEGORIES.map((c) => c.id));
                  }}
                  className="mt-2 text-xs font-semibold text-[#3B49DF] hover:underline"
                >
                  Show all startup challenges
                </button>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {matchedProblems.map((prob) => {
                  const isCurrent = activeProblem?.id === prob.id;
                  return (
                    <motion.article
                      key={prob.id}
                      whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                      className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                        isCurrent
                          ? 'border-[#3B49DF] bg-[var(--surface)] shadow-md'
                          : 'border-[var(--border)] bg-[var(--bg)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8]">
                            {prob.industry} · {prob.stage}
                          </span>
                          <span className="font-mono text-[10.5px] font-semibold text-[var(--text-muted)]">
                            {prob.urgency}
                          </span>
                        </div>

                        <h4 className="mt-3 text-[15.5px] font-bold text-[var(--text)]">
                          {prob.problemTitle}
                        </h4>
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--text)]">
                            {prob.startupName}
                          </span>
                          <span>·</span>
                          <MapPin className="h-3 w-3 text-[#3B49DF]" />
                          <span>{prob.city}</span>
                        </p>

                        <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                          {prob.problemBrief}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                          <Clock className="h-3.5 w-3.5 text-[#3B49DF]" />
                          {prob.bandwidthNeeded}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectProblemToGuide(prob)}
                          className="rounded-lg bg-[#2F3CC8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2530A8]"
                        >
                          Match &amp; Guide
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Mentor Profile Preview + Connection Flow + Session Scheduling Preview (Obsidian Band) */}
      <section id="mentor-connection-flow" className="studylf-section-dark">
        <div className="studylf-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Left: Interactive Mentor Profile Preview */}
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
                <UserCheck className="h-3.5 w-3.5" /> Mentor Profile Preview
              </span>
              <h2 className="mt-2 font-serif text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.12] text-white">
                How Founders See Your Advisory Card
              </h2>
              <p className="mt-2 text-sm text-[var(--muted-on-dark)]">
                Customize the preview inputs below to see how your mentor profile presents across
                STUDYLF.
              </p>

              <div className="mt-5 rounded-2xl border border-white/15 bg-[#1C1E24] p-5">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#3B49DF] font-mono text-sm font-bold text-white">
                      {(mentorName || 'MT').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">{mentorName}</h3>
                      <p className="text-xs text-[#B6B9BF]">{mentorRole}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3B49DF]/25 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#818CF8]">
                    <ShieldCheck className="h-3 w-3" /> Verified
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {selectedDomains.map((domId) => {
                    const cat = MENTOR_EXPERTISE_CATEGORIES.find((c) => c.id === domId);
                    return (
                      <span
                        key={domId}
                        className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#F4F4F0]"
                      >
                        {cat?.title || domId}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5 text-xs">
                  <div>
                    <p className="font-mono text-[10px] text-[#B6B9BF] uppercase">Location</p>
                    <p className="mt-0.5 font-semibold text-white">{mentorCity}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] text-[#B6B9BF] uppercase">Availability</p>
                    <p className="mt-0.5 font-semibold text-[#818CF8]">{weeklyHours}</p>
                  </div>
                </div>

                {/* Live customization inputs */}
                <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  <input
                    type="text"
                    value={mentorName}
                    onChange={(e) => setMentorName(e.target.value)}
                    aria-label="Preview mentor name"
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141518] px-3 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={mentorRole}
                    onChange={(e) => setMentorRole(e.target.value)}
                    aria-label="Preview mentor title"
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141518] px-3 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={mentorCity}
                    onChange={(e) => setMentorCity(e.target.value)}
                    aria-label="Preview mentor location"
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141518] px-3 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Right: Mentor → Startup Connection Flow + Session Scheduling Preview */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
                <Calendar className="h-3.5 w-3.5" /> Connection Flow &amp; Session Scheduler
              </span>
              <h2 className="mt-2 font-serif text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.12] text-white">
                Mentor → Startup Connection &amp; Office Hours
              </h2>
              <p className="mt-2 text-sm text-[var(--muted-on-dark)]">
                Review the matched startup bottleneck and book a structured 30-minute guidance
                session.
              </p>

              <div className="mt-5 rounded-2xl border border-white/15 bg-[#1C1E24] p-6">
                {/* Connection Flow Stepper */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CONNECTION_FLOW_STEPS.map((st, idx) => {
                    const done = idx <= flowStepIdx;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setFlowStepIdx(idx)}
                        className={`rounded-xl border p-2.5 text-left transition-all ${
                          done
                            ? 'border-[#818CF8] bg-[#3B49DF]/20 text-white'
                            : 'border-white/10 bg-white/5 text-[#B6B9BF]'
                        }`}
                      >
                        <span className="font-mono text-[10px] font-bold text-[#818CF8]">
                          0{idx + 1}
                        </span>
                        <p className="mt-0.5 text-[11px] font-semibold leading-tight">{st.label}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Active Matched Startup Brief */}
                <div className="mt-4 rounded-xl border border-white/10 bg-[#141518] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[#818CF8] uppercase">
                      Matched Startup
                    </span>
                    <span className="text-xs text-[#B6B9BF]">
                      {activeProblem ? `${activeProblem.industry} · ${activeProblem.stage}` : 'No registered startups yet'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-white">{activeProblem?.startupName || 'No founders are available yet.'}</p>
                  {activeProblem && <p className="mt-0.5 text-xs text-[#B6B9BF]">{activeProblem.problemTitle}</p>}
                </div>

                {/* Office Hours Slot Selector */}
                <div className="mt-4">
                  <p className="font-mono text-[10.5px] font-semibold tracking-wider text-[#B6B9BF] uppercase">
                    Select Office Hours Slot
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {MENTOR_SLOTS.map((slot) => {
                      const active = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-[#818CF8] bg-[#3B49DF]/25 text-white'
                              : 'border-white/10 bg-white/5 text-[#B6B9BF] hover:border-white/25'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-white">{slot.day}</p>
                            <p className="text-[11px] text-[#B6B9BF]">
                              {slot.time} · {slot.type}
                            </p>
                          </div>
                          <Video className="h-4 w-4 text-[#818CF8]" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block font-mono text-[10.5px] font-semibold tracking-wider text-[#B6B9BF] uppercase">
                    Session Focus Agenda
                  </label>
                  <input
                    type="text"
                    value={sessionTopic}
                    onChange={(e) => setSessionTopic(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-[#141518] px-3 text-xs text-white"
                  />
                </div>

                {sessionConfirmed && (
                  <div className="mt-4 rounded-xl border border-[#818CF8]/40 bg-[#3B49DF]/20 px-4 py-3 text-xs text-white">
                    {sessionConfirmed}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <span className="text-xs text-[#B6B9BF]">
                    100% opt-in · Set your own monthly cadence
                  </span>
                  <button
                    type="button"
                    onClick={handleConfirmSessionPreview}
                    className="rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                  >
                    {userSession?.role === 'mentor' || userSession?.role === 'expert'
                      ? 'Confirm in Mentor Workspace'
                      : 'Confirm Session Preview'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Impact Section */}
      <section className="border-b border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Mentorship Impact</span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
              Why One Right Conversation Changes a Startup&apos;s Trajectory.
            </h2>
          </SectionReveal>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                icon: Award,
                tag: 'Non-Dilutive Readiness',
                title: 'Sharper Grant & Accelerator Applications',
                body: 'Mentors help early builders refine problem statements, prototype milestones, and budget narratives before applying to DST, BIRAC, and MeitY calls.',
              },
              {
                icon: Rocket,
                tag: 'GTM & Product Velocity',
                title: 'Faster Path to First 10 Enterprise Pilots',
                body: 'Operator feedback compresses months of trial-and-error on pricing tiers, design-partner outreach, and Tier-2/Tier-3 distribution.',
              },
              {
                icon: Handshake,
                tag: 'Capital Readiness',
                title: 'Investor-Grade Data Rooms & Cap Tables',
                body: 'Advisors prepare founding teams for angel and seed diligence with clean unit economics, iSAFE hygiene, and focused pitch decks.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF0FC] text-[#3B49DF]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-4 font-mono text-[10.5px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                    {card.tag}
                  </p>
                  <h3 className="mt-1.5 text-[17px] font-bold text-[var(--text)]">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {card.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Strong Final Mentor CTA */}
      <section className="bg-[var(--surface)] py-16">
        <div className="studylf-container">
          <div className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-dark)] px-6 py-12 text-center text-white sm:px-12 sm:py-16">
            <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#818CF8] uppercase">
              Guide India&apos;s Next Wave
            </span>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.08]">
              Share Your Operator Playbook With Founders Building for Bharat and the World.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted-on-dark)]">
              Create your mentor or domain expert profile on STUDYLF, set your focus areas, and
              start receiving high-fit startup requests.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {userSession?.role === 'mentor' || userSession?.role === 'expert' ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Open Mentor Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('mentor')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Join as Mentor / Expert</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <Link
                to="/opportunities"
                className="studylf-btn-dark-outline inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
              >
                <span>Explore Ecosystem Opportunities</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
