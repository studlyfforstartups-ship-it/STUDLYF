import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Compass,
  ExternalLink,
  Filter,
  Handshake,
  Layers,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  AUDIENCE_CONTENT,
  AUDIENCE_TABS,
  GOLDEN_STARTUP_FUND_PILLARS,
} from '../data/ecosystemAudienceData';
import { getPublishedOpportunities, normalizeOpportunity } from '../data/opportunitiesCatalog';
import './EcosystemAudienceSection.css';

const TAB_ICONS = {
  investors: Briefcase,
  founders: Building2,
  mentors: Users,
};

const HIGHLIGHT_ICONS = {
  'startup-discovery': Compass,
  'sector-filters': Filter,
  'funding-stages': Layers,
  'pitch-discovery': TrendingUp,
  benchmarks: BarChart3,
  'founder-connections': Handshake,
  'mentor-profiles': UserCheck,
  'expertise-categories': Layers,
  'mentorship-requests': Sparkles,
  'advisory-opportunities': Award,
  'programmes-events': Users,
};

export function EcosystemAudienceSection({
  requestedTab,
  onJoinMentor,
  opportunities = {},
}) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  // Real, admin-published programmes only. No hardcoded catalogue.
  const fundingProgrammes = useMemo(
    () =>
      getPublishedOpportunities(opportunities)
        .map(normalizeOpportunity)
        .filter((o) => ['grant', 'government_scheme', 'scheme', 'accelerator', 'incubator', 'program', 'competition', 'fellowship'].includes(String(o.type || '').toLowerCase()))
        .slice(0, 4)
        .map((o) => ({
          id: o.id,
          name: o.title || 'Untitled programme',
          provider: o.organization || 'Organization not specified',
          support: o.fundingSupport || 'Details on official portal',
          eligibility: o.eligibility || 'See official programme guidelines.',
          status: o.deadline || 'Published',
          officialWebsite: o.officialWebsite || '',
        })),
    [opportunities]
  );

  const [activeTab, setActiveTab] = useState('founders');
  const [direction, setDirection] = useState(1);
  const tabRefs = useRef([]);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Only react when the requested tab actually changes, so manual clicks are not overwritten.
  useEffect(() => {
    if (requestedTab && AUDIENCE_TABS.some((t) => t.id === requestedTab)) {
      const currentIdx = AUDIENCE_TABS.findIndex((t) => t.id === activeTabRef.current);
      const nextIdx = AUDIENCE_TABS.findIndex((t) => t.id === requestedTab);
      if (nextIdx !== -1 && nextIdx !== currentIdx) {
        setDirection(nextIdx > currentIdx ? 1 : -1);
        setActiveTab(requestedTab);
      }
    }
  }, [requestedTab]);

  const selectTab = useCallback(
    (nextId) => {
      if (nextId === activeTab) return;
      const currentIdx = AUDIENCE_TABS.findIndex((t) => t.id === activeTab);
      const nextIdx = AUDIENCE_TABS.findIndex((t) => t.id === nextId);
      setDirection(nextIdx >= currentIdx ? 1 : -1);
      setActiveTab(nextId);
    },
    [activeTab]
  );

  const handleKeyDown = (event, index) => {
    const total = AUDIENCE_TABS.length;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % total;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + total) % total;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = total - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      selectTab(AUDIENCE_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleAction = useCallback(
    (actionItem) => {
      if (actionItem.action === 'join-mentor') {
        if (typeof onJoinMentor === 'function') {
          onJoinMentor();
        } else {
          navigate('/mentors');
        }
        return;
      }
      if (actionItem.to) {
        navigate(actionItem.to);
      }
    },
    [navigate, onJoinMentor]
  );

  const content = AUDIENCE_CONTENT[activeTab] || AUDIENCE_CONTENT.founders;

  const panelVariants = useMemo(
    () => ({
      enter: (dir) =>
        shouldReduceMotion
          ? { opacity: 1, x: 0 }
          : { opacity: 0, x: dir > 0 ? 20 : -20 },
      center: {
        opacity: 1,
        x: 0,
        transition: shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
      },
      exit: (dir) =>
        shouldReduceMotion
          ? { opacity: 1, x: 0 }
          : {
              opacity: 0,
              x: dir > 0 ? -16 : 16,
              transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
            },
    }),
    [shouldReduceMotion]
  );

  return (
    <section
      id="investors"
      data-nav-section="investors"
      aria-labelledby="ecosystem-audience-heading"
      className="eas-section studylf-section-anchor"
    >
      {/* Preserve secondary anchor for existing #founders navigation */}
      <span id="founders" data-nav-section="founders" className="studylf-section-anchor block h-0 w-0" />

      <div className="studylf-container">
        {/* A. Small section label + B. Main heading & description */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="studylf-eyebrow">Funding &amp; Ecosystem Hub</span>
          <h2
            id="ecosystem-audience-heading"
            className="mt-3 font-serif text-[clamp(2rem,4vw,3.15rem)] leading-[1.1] tracking-[-0.02em] text-[#11162B]"
          >
            Built for every side of India&apos;s startup ecosystem.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#4E5258] sm:text-[17px]">
            Switch between Investors, Founders, and Mentors to explore verified funding programmes,
            startup discovery, and mentorship pathways in one unified workspace.
          </p>

          {/* C. Three prominent audience selection buttons */}
          <div
            role="tablist"
            aria-label="Choose your STUDLYF ecosystem role"
            className="mt-7 inline-flex w-full max-w-xl flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#DCDCD4] bg-[#F4F4F0] p-1.5 sm:flex-nowrap"
          >
            {AUDIENCE_TABS.map((tab, idx) => {
              const isActive = activeTab === tab.id;
              const Icon = TAB_ICONS[tab.id] || Sparkles;

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`eas-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`eas-panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`eas-tab-btn relative flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.1em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${
                    isActive
                      ? 'text-white'
                      : 'text-[#374151] hover:text-[#11162B]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'eas-active-pill'}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#3B49DF] via-[#4F46E5] to-[#6D28D9] shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* D. Dynamic Content Panel */}
        <div className="mt-8 sm:mt-10">
          <div className="eas-panel-shell overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-10">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeTab}
                id={`eas-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`eas-tab-${activeTab}`}
                custom={direction}
                variants={panelVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                {/* Tab Header */}
                <div className="flex flex-col gap-4 border-b border-[#ECECE6] pb-6 lg:flex-row lg:items-end lg:justify-between">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center rounded-full bg-[#EEF2FF] px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4338CA] uppercase">
                      {content.eyebrow}
                    </span>
                    <h3 className="mt-3 font-serif text-[clamp(1.75rem,3vw,2.45rem)] leading-[1.12] tracking-[-0.015em] text-[#11162B]">
                      {content.heading}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#4E5258] sm:text-base">
                      {content.description}
                    </p>
                  </div>
                </div>

                {/* E. Relevant Information Cards */}
                {activeTab === 'founders' ? (
                  <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
                    {/* Verified Funding Programmes */}
                    <div className="lg:col-span-7">
                      <div className="mb-3.5 flex items-center justify-between">
                        <h4 className="font-mono text-xs font-semibold tracking-[0.14em] text-[#11162B] uppercase">
                          Available Funding Programmes
                        </h4>
                        <span className="font-mono text-[11px] text-[#6B7280]">
                          Official Sources
                        </span>
                      </div>

                      {fundingProgrammes.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#DCDCD4] bg-[#FCFCFA] px-5 py-8 text-center">
                          <p className="text-sm font-semibold text-[#11162B]">No programmes published yet</p>
                          <p className="mt-1 text-xs text-[#6B7280]">
                            New grants and programmes will appear here as soon as STUDYLF publishes them.
                          </p>
                          <button type="button" onClick={() => navigate('/opportunities')} className="mt-3 text-xs font-semibold text-[#3B49DF] hover:underline">
                            Explore opportunities →
                          </button>
                        </div>
                      ) : (
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {fundingProgrammes.map((prog, idx) => (
                          <motion.div
                            key={prog.id}
                            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                            transition={
                              shouldReduceMotion
                                ? { duration: 0 }
                                : { duration: 0.24, delay: idx * 0.04 }
                            }
                            className="eas-card flex flex-col justify-between rounded-2xl border border-[#E5E5DF] bg-[#FCFCFA] p-4"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#4338CA] uppercase">
                                  {prog.status}
                                </span>
                              </div>
                              <h5 className="mt-2.5 text-[15px] font-semibold leading-snug text-[#11162B]">
                                {prog.name}
                              </h5>
                              <p className="mt-1 font-mono text-[11px] text-[#545B62]">
                                {prog.provider}
                              </p>
                              <p className="mt-2 text-xs font-medium text-[#3B49DF]">
                                {prog.support}
                              </p>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5258]">
                                {prog.eligibility}
                              </p>
                            </div>

                            {prog.officialWebsite && (
                              <a
                                href={prog.officialWebsite}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#11162B] hover:text-[#4F46E5]"
                              >
                                <span>Official Portal</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </motion.div>
                        ))}
                      </div>
                      )}
                    </div>

                    {/* Golden Startup Fund – Proposed Programme & Resource Framework */}
                    <div className="lg:col-span-5">
                      <motion.div
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                        transition={
                          shouldReduceMotion ? { duration: 0 } : { duration: 0.26, delay: 0.08 }
                        }
                        className="flex h-full flex-col justify-between rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F8F6FF] via-[#FFFFFF] to-[#EEF2FF] p-5 sm:p-6"
                      >
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-[#5B21B6] uppercase">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            STUDLYF Programme &amp; Resource Framework
                          </span>

                          <h4 className="mt-3 font-serif text-2xl leading-tight text-[#11162B]">
                            Golden Startup Fund
                          </h4>
                          <p className="mt-2 text-sm leading-relaxed text-[#4E5258]">
                            A programme and resource framework to help early founders navigate
                            capital readiness, grants, and investor discovery—not a direct funding provider.
                          </p>

                          <ul className="mt-4 space-y-2.5">
                            {GOLDEN_STARTUP_FUND_PILLARS.map((item) => (
                              <li
                                key={item}
                                className="flex items-start gap-2.5 text-sm text-[#11162B]"
                              >
                                <span
                                  aria-hidden="true"
                                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6D28D9]"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-5 border-t border-[#E4E0F5] pt-4">
                          <button
                            type="button"
                            onClick={() => navigate('/about')}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B21B6] hover:text-[#4F46E5]"
                          >
                            <span>Learn about the proposed framework</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </motion.div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {content.highlights.map((item, idx) => {
                      const Icon = HIGHLIGHT_ICONS[item.id] || Sparkles;
                      return (
                        <motion.div
                          key={item.id}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.24, delay: idx * 0.04 }
                          }
                          className="eas-card rounded-2xl border border-[#E5E5DF] bg-[#FCFCFA] p-5"
                        >
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <h4 className="mt-3.5 text-[15px] font-semibold text-[#11162B]">
                            {item.title}
                          </h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#4E5258]">
                            {item.description}
                          </p>
                        </motion.div>
                      );
                    })}
                  </div>
                )}

                {/* F. Context-Specific Action Buttons */}
                <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#ECECE6] pt-6">
                  {content.actions.map((action) => {
                    const isPrimary = action.variant === 'primary';
                    const isGhost = action.variant === 'ghost';

                    return (
                      <button
                        key={action.label}
                        type="button"
                        onClick={() => handleAction(action)}
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${
                          isPrimary
                            ? 'bg-[#11162B] text-white shadow-sm hover:bg-[#4F46E5]'
                            : isGhost
                              ? 'border border-transparent bg-[#F5F3FF] text-[#5B21B6] hover:bg-[#EDE9FE]'
                              : 'border border-[#DCDCD4] bg-white text-[#11162B] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                        }`}
                      >
                        <span>{action.label}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
