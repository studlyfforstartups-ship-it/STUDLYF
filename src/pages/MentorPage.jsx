import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Compass,
  Handshake,
  MapPin,
  MessageSquare,
  Rocket,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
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

export function MentorPage({
  opportunities,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();

  // Real mentor/expert profiles come from the public API only.
  const mentors = useMemo(() => {
    const raw = Array.isArray(opportunities?.mentors) ? opportunities.mentors : [];
    return raw.map((m) => ({
      id: m.id,
      name: m.name || 'Mentor',
      organization: m.organization || '',
      expertise: m.expertise || m.industry || 'Startup guidance',
      experience: m.experience_years || '',
      location: m.location || '',
      category: 'Startup mentor',
    }));
  }, [opportunities]);

  const experts = useMemo(() => {
    const raw = Array.isArray(opportunities?.experts) ? opportunities.experts : [];
    return raw.map((ex) => ({
      id: ex.id,
      name: ex.name || 'Expert',
      organization: ex.organization || '',
      expertise: ex.expertise || ex.industry || ex.category || 'Advisory',
      experience: ex.experience_years || '',
      location: ex.location || '',
      category: ex.category || 'Functional expert',
    }));
  }, [opportunities]);

  const directory = useMemo(() => [...mentors, ...experts], [mentors, experts]);

  const isMentor = userSession?.role === 'mentor' || userSession?.role === 'expert';
  const handleJoin = () => {
    if (isMentor) onOpenWorkspace?.();
    else onOpenAuth?.('mentor');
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
              <span className="italic text-[#3B49DF]">Breakthroughs</span>.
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
                    .getElementById('mentor-network')
                    ?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' })
                }
                className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <span>Explore the Network</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleJoin}
                className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <span>{isMentor ? 'Open Mentor Workspace' : 'Join as Mentor / Expert'}</span>
              </button>
            </div>
          </div>

          {/* Live network snapshot derived from real API records */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-[0_24px_60px_-28px_rgba(14,16,18,0.16)] sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3B49DF]" />
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    Mentor &amp; Expert Network
                  </span>
                </div>
                <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#2F3CC8]">
                  {directory.length} Members
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {directory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center">
                    <p className="text-sm font-semibold text-[var(--text)]">No mentors yet</p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Mentors and experts will appear here once they join the ecosystem.
                    </p>
                  </div>
                ) : (
                  directory.slice(0, 3).map((person) => (
                    <div
                      key={person.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text)]">
                          {person.name}
                          <span className="font-medium text-[var(--text-muted)]">
                            {' '}
                            {person.organization ? `· ${person.organization}` : ''}
                          </span>
                        </span>
                        <span className="rounded-full bg-[#EEF0FC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2F3CC8]">
                          {person.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#2F3CC8]">{person.expertise}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Mentors', value: mentors.length },
                  { label: 'Experts', value: experts.length },
                  { label: 'Network', value: directory.length },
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

      {/* 3. Real Mentor & Expert Directory */}
      <section
        id="mentor-network"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20"
      >
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Network Directory</span>
            <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
                  Mentors &amp; Functional Experts
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
                  Operators and specialists available to help founders move faster. Profiles appear
                  here as mentors and experts join STUDYLF.
                </p>
              </div>
              <Link to="/opportunities" className="text-xs font-semibold text-[#2F3CC8] hover:underline">
                Explore Ecosystem Opportunities →
              </Link>
            </div>
          </SectionReveal>

          {directory.length === 0 ? (
            <div className="mt-7 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF0FC]">
                <Users className="h-5 w-5 text-[#3B49DF]" />
              </div>
              <p className="mt-4 font-semibold text-[var(--text)]">No mentors or experts yet</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Discover mentors and experts who match your startup once they join the network.
              </p>
              <button
                type="button"
                onClick={handleJoin}
                className="studylf-btn-primary mt-5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                {isMentor ? 'Open Mentor Workspace' : 'Join as Mentor / Expert'}
              </button>
            </div>
          ) : (
            <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {directory.map((person) => (
                <motion.article
                  key={person.id}
                  whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]">
                        {person.category}
                      </span>
                      {person.experience && (
                        <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                          {person.experience}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                      {person.name}
                    </h3>
                    <p className="text-xs font-medium text-[#3B49DF]">
                      {person.organization || person.category}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text)]">Expertise:</span>{' '}
                      {person.expertise}
                    </p>
                    {person.location && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        <MapPin className="h-3 w-3 text-[#3B49DF]" />
                        {person.location}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleJoin}
                    className="mt-4 w-full rounded-lg border border-[#2F3CC8] bg-white px-3 py-2 text-xs font-semibold text-[#2F3CC8] transition-colors hover:bg-[#EEF0FC]"
                  >
                    {isMentor ? 'Open Workspace' : 'Join to Connect'}
                  </button>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Impact Section */}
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
                body: 'Mentors help early builders refine problem statements, prototype milestones, and budget narratives before applying to public innovation calls.',
              },
              {
                icon: Rocket,
                tag: 'GTM & Product Velocity',
                title: 'Faster Path to First Enterprise Pilots',
                body: 'Operator feedback compresses months of trial-and-error on pricing tiers, design-partner outreach, and tier-2/tier-3 distribution.',
              },
              {
                icon: Handshake,
                tag: 'Capital Readiness',
                title: 'Investor-Grade Data Rooms & Cap Tables',
                body: 'Advisors prepare founding teams for angel and seed diligence with clean unit economics, cap-table hygiene, and focused pitch decks.',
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

      {/* 5. Strong Final Mentor CTA */}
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
              <button
                type="button"
                onClick={handleJoin}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
              >
                <span>{isMentor ? 'Open Mentor Workspace' : 'Join as Mentor / Expert'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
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
