import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Briefcase,
  Compass,
  FileLock2,
  Globe,
  Handshake,
  Layers,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { StudlyfLogo } from '../components/StudlyfLogo';
import { ProofBadge } from '../components/ProofBadge';
import { SectionReveal } from '../components/PageWidgets';

const PROBLEM_SOLUTIONS = [
  {
    problem: 'Fragmented Capital & Grant Discovery',
    problemDetail:
      'Founders spend weeks chasing scattered spreadsheets for government grants, angel syndicates, and accelerator cohorts.',
    solution: 'Unified, Stage-Aware Opportunity Index',
    solutionDetail:
      'STUDYLF brings Grants, Investors, Accelerators, and Programs into one structured discovery workspace.',
  },
  {
    problem: 'Metro-Centric Warm-Intro Gatekeeping',
    problemDetail:
      'High-conviction builders in Pune, Jaipur, Kochi, Ahmedabad, or Coimbatore rarely get equal access to institutional capital.',
    solution: 'Pan-India Regional Hub Parity',
    solutionDetail:
      'Every startup is evaluated on problem clarity, product differentiation, and traction—regardless of pin code.',
  },
  {
    problem: 'Opaque Diligence & Unverified Claims',
    problemDetail:
      'Investors waste partner hours sifting through unstructured decks while founders worry about sensitive metrics leaking.',
    solution: 'Evidence Provenance & Permissioned Access',
    solutionDetail:
      'Explicit proof tiers distinguish self-declared metrics from verified records, while private data rooms remain founder-locked.',
  },
];

const JOURNEY_PHASES = [
  {
    step: '01',
    title: 'Idea & Profile Structuring',
    description:
      'Founders translate raw ideas into clear problem statements, target customer definitions, and business models.',
  },
  {
    step: '02',
    title: 'Non-Dilutive Grants & Programs',
    description:
      'Early teams unlock government schemes (NIDHI-PRAYAS, BIRAC, MeitY), incubator seats, and cloud credits.',
  },
  {
    step: '03',
    title: 'Mentor & Domain Expert Guidance',
    description:
      'Operators in GTM, AI architecture, legal compliance, and fundraising help startups sharpen execution.',
  },
  {
    step: '04',
    title: 'Aligned Investor Connections',
    description:
      'Angels, syndicates, and VCs discover thesis-fit ventures, inspect decks, and schedule direct diligence calls.',
  },
];

const COMMUNITY_PILLARS = [
  {
    title: 'For Founders',
    href: '/founders',
    icon: Rocket,
    summary: 'Build an investor-grade profile, discover grants & accelerators, and pitch directly.',
  },
  {
    title: 'For Investors',
    href: '/investors',
    icon: Briefcase,
    summary: 'Screen pan-India startups by thesis, compare ventures side-by-side, and schedule intros.',
  },
  {
    title: 'For Mentors',
    href: '/mentors',
    icon: Users,
    summary: 'Match with real startup challenges and guide founders in focused office hours.',
  },
  {
    title: 'Opportunities',
    href: '/opportunities',
    icon: Compass,
    summary: 'Search active Grants, Investors, Accelerators, and Programs in one product interface.',
  },
];

export function AboutPage({ userSession, onOpenAuth, onOpenWorkspace }) {
  const shouldReduceMotion = useReducedMotion();
  const [activePhase, setActivePhase] = useState(0);

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28 }}
      className="bg-[var(--bg)] pb-16 text-[var(--text)]"
    >
      {/* 1. STUDLYF Mission Hero */}
      <section className="border-b border-dashed border-[var(--border)] bg-[var(--bg)] py-16 sm:py-22">
        <div className="studylf-container grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <span className="studylf-eyebrow">About STUDYLF</span>
            <h1 className="mt-4 font-serif text-[clamp(2.6rem,4.8vw,4.25rem)] leading-[1.03] tracking-[-0.02em] text-[var(--text)]">
              Building India&apos;s Open{' '}
              <span className="font-editorial text-[#3B49DF]">Startup</span> Infrastructure.
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-[1.7] text-[var(--text-muted)]">
              STUDYLF&apos;s mission is to ensure ambitious Indian founders—whether in Bengaluru or
              Tier-2 and Tier-3 innovation hubs—can discover capital, non-dilutive grants,
              accelerators, and operator mentorship on merit and clarity alone.
            </p>
            <div className="mt-7">
              <StudlyfLogo size="lg" surface="light" showTag />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-[#14463A] uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Trust &amp; Evidence Architecture</span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#7A5C24]">
                  <FileLock2 className="h-3.5 w-3.5" /> Founder-Controlled
                </span>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
                Every startup metric and funding program on STUDYLF carries an explicit proof
                level and source record. Private pitch decks and financials remain locked unless
                explicitly authorized by the founder.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ProofBadge proofTier="Self-declared" />
                <ProofBadge proofTier="Document checked" />
                <ProofBadge proofTier="Source connected" />
                <ProofBadge proofTier="Auditor certified" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. What Problem STUDYLF Solves */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20">
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Why We Exist</span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
              What Problem STUDYLF Solves
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Great founders across India lose months navigating opaque introductions and scattered
              program portals. STUDYLF replaces friction with structured discovery.
            </p>
          </SectionReveal>

          <div className="mt-8 space-y-4">
            {PROBLEM_SOLUTIONS.map((item, idx) => (
              <div
                key={item.problem}
                className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-5">
                  <span className="font-mono text-[10.5px] font-semibold text-[var(--text-muted)] uppercase">
                    Challenge 0{idx + 1}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-[var(--text)]">{item.problem}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.problemDetail}
                  </p>
                </div>

                <div className="hidden justify-center lg:col-span-2 lg:flex">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[#3B49DF]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>

                <div className="rounded-xl border border-[#3B49DF]/25 bg-[var(--surface)] p-4 lg:col-span-5">
                  <span className="font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                    STUDYLF Architecture
                  </span>
                  <h4 className="mt-1 text-base font-bold text-[var(--text)]">{item.solution}</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.solutionDetail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Founder / Startup Journey */}
      <section className="border-b border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">The Startup Arc</span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
              The Founder Journey Inside STUDYLF
            </h2>
          </SectionReveal>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_PHASES.map((phase, idx) => {
              const active = activePhase === idx;
              return (
                <button
                  key={phase.step}
                  type="button"
                  onClick={() => setActivePhase(idx)}
                  className={`flex flex-col justify-between rounded-2xl border p-6 text-left transition-all ${
                    active
                      ? 'border-[var(--bg-dark)] bg-[var(--bg-dark)] text-[var(--text-on-dark)] shadow-md'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[#3B49DF]/40'
                  }`}
                >
                  <div>
                    <span
                      className={`font-mono text-xs font-bold ${
                        active ? 'text-[#818CF8]' : 'text-[#2F3CC8]'
                      }`}
                    >
                      STEP {phase.step}
                    </span>
                    <h3 className="mt-2 text-lg font-bold">{phase.title}</h3>
                    <p
                      className={`mt-2 text-xs leading-relaxed ${
                        active ? 'text-[var(--muted-on-dark)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {phase.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Vision (Dark Obsidian Editorial Band) */}
      <section className="studylf-section-dark">
        <div className="studylf-container grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
              <Globe className="h-3.5 w-3.5" /> Long-Term Vision
            </span>
            <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] text-white">
              An India Where Geography Never Limits Ambition.
            </h2>
            <p className="mt-4 text-[15.5px] leading-[1.7] text-[var(--muted-on-dark)]">
              India&apos;s next decade of category-defining companies will emerge from university
              labs, regional industrial corridors, and builder communities across every state—not
              only three metro neighborhoods.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            {[
              {
                icon: MapPin,
                title: 'Every State Represented',
                desc: 'Elevating hubs from Bengaluru and Mumbai to Hyderabad, Ahmedabad, Chennai, Pune, Jaipur, and Kochi.',
              },
              {
                icon: Layers,
                title: 'Composable Ecosystem',
                desc: 'One unified identity for founders to access grants, angels, VCs, accelerators, and functional mentors.',
              },
              {
                icon: Award,
                title: 'Signal Over Noise',
                desc: 'Structured startup profiles and proof tiers replace unverified pitch hype.',
              },
              {
                icon: Handshake,
                title: 'Purposeful Connections',
                desc: 'Turning discovery into scheduled diligence calls, mentorship sessions, and cohort admits.',
              },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.title}
                  className="rounded-2xl border border-white/15 bg-[#1C1E24] p-5"
                >
                  <Icon className="h-5 w-5 text-[#818CF8]" />
                  <h3 className="mt-3 text-sm font-bold text-white">{v.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-on-dark)]">
                    {v.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Ecosystem / Community */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20">
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Ecosystem &amp; Community</span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
              Built Together With Builders, Capital &amp; Operators
            </h2>
          </SectionReveal>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COMMUNITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.href}
                  className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 transition-all hover:-translate-y-1 hover:border-[#3B49DF] hover:shadow-md"
                >
                  <div>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[#3B49DF] transition-colors group-hover:bg-[#3B49DF] group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[var(--text)]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {item.summary}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2F3CC8]">
                    <span>Explore</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Strong Closing CTA */}
      <section className="bg-[var(--bg)] py-16">
        <div className="studylf-container">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center shadow-xs sm:px-12 sm:py-14">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-[#2F3CC8] uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Join the Ecosystem
            </span>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-[clamp(2rem,3.4vw,2.8rem)] leading-[1.1] text-[var(--text)]">
              Building India&apos;s Future Starts With One Connection.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Whether you are launching a startup, deploying early-stage capital, or mentoring
              builders—STUDYLF brings the ecosystem within reach.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {userSession ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
                >
                  <span>Open My Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth?.('founder')}
                    className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
                  >
                    <span>Join as Founder</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth?.('investor')}
                    className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
                  >
                    <span>Join as Investor</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
