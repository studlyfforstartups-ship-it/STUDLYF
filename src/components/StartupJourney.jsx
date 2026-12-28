import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Lightbulb,
  Layers,
  Rocket,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { STARTUP_JOURNEY_STAGES } from '../data/startupJourneyData';
import './StartupJourney.css';

const AUTO_ROTATE_MS = 3000;
const VISIBILITY_THRESHOLD = 0.15;

const STAGE_ICONS = {
  idea: Lightbulb,
  validation: Compass,
  team: Users,
  product: Layers,
  customers: Rocket,
  funding: Wallet,
  growth: TrendingUp,
};

export function StartupJourney({ onNavigateSection }) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const sectionRef = useRef(null);
  const tabRefs = useRef([]);
  const shouldScrollRef = useRef(false);

  // Always open on 01 IDEA. Previous-visit state must not leave a stale stage.
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isVisible, setIsVisible] = useState(false);
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [cycleToken, setCycleToken] = useState(0);

  const isPaused = isPointerDown || isFocusWithin;
  const totalStages = STARTUP_JOURNEY_STAGES.length;
  const activeStage = STARTUP_JOURNEY_STAGES[activeIndex] || STARTUP_JOURNEY_STAGES[0];
  const progressPercent = ((activeIndex + 1) / totalStages) * 100;
  const ActiveStageIcon = STAGE_ICONS[activeStage.id] || Sparkles;

  const selectStage = useCallback(
    (nextIndex) => {
      const clamped = Math.max(0, Math.min(totalStages - 1, nextIndex));
      if (clamped === activeIndex) return;
      shouldScrollRef.current = true;
      setDirection(clamped > activeIndex ? 1 : -1);
      setActiveIndex(clamped);
      setCycleToken((value) => value + 1);
    },
    [activeIndex, totalStages]
  );

  // Rotate only while the section is in view. A single observer owns visibility.
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting && entry.intersectionRatio >= VISIBILITY_THRESHOLD),
      { threshold: [0, VISIBILITY_THRESHOLD, 0.5] }
    );
    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, []);

  // One timeout at a time. It is recreated only when its stage, visibility,
  // pause state or cycle token changes — never on unrelated re-renders, and
  // never while the section is off-screen.
  useEffect(() => {
    if (!isVisible || isPaused || totalStages <= 1) return undefined;
    const timer = window.setTimeout(() => {
      setDirection(1);
      setActiveIndex((index) => (index + 1) % totalStages);
    }, AUTO_ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, cycleToken, isPaused, isVisible, totalStages]);

  useEffect(() => {
    if (!shouldScrollRef.current || !isVisible) return;
    shouldScrollRef.current = false;
    const activeTabEl = tabRefs.current[activeIndex];
    if (activeTabEl && typeof activeTabEl.scrollIntoView === 'function') {
      activeTabEl.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeIndex, isVisible, shouldReduceMotion]);

  const handleTimelineKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % totalStages;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + totalStages) % totalStages;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = totalStages - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      selectStage(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleDestination = useCallback(
    (to) => {
      if (!to) return;
      if (to.startsWith('#')) {
        const sectionId = to.slice(1);
        if (typeof onNavigateSection === 'function') {
          onNavigateSection(sectionId);
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }
      navigate(to);
    },
    [navigate, onNavigateSection]
  );

  const contentVariants = useMemo(
    () => ({
      enter: (dir) =>
        shouldReduceMotion
          ? { opacity: 1, x: 0 }
          : { opacity: 0, x: dir > 0 ? 22 : -22 },
      center: {
        opacity: 1,
        x: 0,
        transition: shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
      },
      exit: (dir) =>
        shouldReduceMotion
          ? { opacity: 1, x: 0 }
          : {
              opacity: 0,
              x: dir > 0 ? -18 : 18,
              transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
            },
    }),
    [shouldReduceMotion]
  );

  return (
    <section
      ref={sectionRef}
      id="startup-journey"
      aria-labelledby="startup-journey-heading"
      className="sj-section studylf-section-anchor"
      onPointerDownCapture={() => setIsPointerDown(true)}
      onPointerUpCapture={() => setIsPointerDown(false)}
      onPointerCancelCapture={() => setIsPointerDown(false)}
      onPointerLeave={() => setIsPointerDown(false)}
      onFocusCapture={(event) => {
        // Keyboard focus pauses the cycle; a mouse click does not leave it paused.
        if (event.target?.matches?.(':focus-visible')) setIsFocusWithin(true);
      }}
      onBlurCapture={(event) => {
        if (!sectionRef.current?.contains(event.relatedTarget)) setIsFocusWithin(false);
      }}
    >
      <div className="studylf-container">
        {/* Section Header + Progress Indicator */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="max-w-2xl">
            <span className="studylf-eyebrow">Interactive Startup Journey</span>
            <h2
              id="startup-journey-heading"
              className="mt-3 font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]"
            >
              From first spark to national scale.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#4E5258] sm:text-[17px]">
              Navigate all seven stages of building a startup on StudLyf—with curated workspaces,
              directories, and founder playbooks tailored to each milestone.
            </p>
          </div>

          <div className="w-full max-w-xs shrink-0 rounded-2xl border border-[#DCDCD4] bg-white px-4 py-3.5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="font-mono tracking-[0.12em] text-[#4E5258] uppercase">
                Stage Progress
              </span>
              <span className="font-mono font-semibold text-[#4F46E5]">
                {activeStage.number} / 0{totalStages}
              </span>
            </div>
            <div
              className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EAEAE4]"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={totalStages}
              aria-valuenow={activeIndex + 1}
              aria-label={`Startup journey progress: Stage ${activeStage.number} of 0${totalStages}`}
            >
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#3B49DF] via-[#4F46E5] to-[#7C3AED]"
                initial={false}
                animate={{ width: `${progressPercent}%` }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
                }
              />
            </div>
          </div>
        </motion.div>

        {/* Horizontal 7-Stage Timeline */}
        <div className="relative mt-8 sm:mt-10">
          {/* Desktop connecting progress track */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[26px] right-8 left-8 hidden h-[2px] bg-[#E2E2EC] lg:block"
          >
            <motion.div
              className="h-full bg-gradient-to-r from-[#3B49DF] to-[#7C3AED]"
              initial={false}
              animate={{
                width: `${(activeIndex / (totalStages - 1)) * 100}%`,
              }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
              }
            />
          </div>

          <div
            role="tablist"
            aria-label="Startup journey stages"
            className="sj-timeline-scroll relative flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 lg:grid lg:grid-cols-7 lg:gap-3 lg:overflow-visible lg:pb-0"
          >
            {STARTUP_JOURNEY_STAGES.map((stage, idx) => {
              const isActive = idx === activeIndex;
              const isCompleted = idx < activeIndex;
              const StageIcon = STAGE_ICONS[stage.id] || Sparkles;

              return (
                <button
                  key={stage.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`sj-tab-${stage.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`sj-panel-${stage.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectStage(idx)}
                  onKeyDown={(e) => handleTimelineKeyDown(e, idx)}
                  className={`sj-stage-node group relative flex min-h-[76px] min-w-[144px] shrink-0 snap-center flex-col justify-between rounded-2xl border px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] lg:min-w-0 ${
                    isActive
                      ? 'sj-stage-node--active'
                      : isCompleted
                        ? 'border-[#C7D2FE] bg-[#F6F7FF] hover:border-[#818CF8]'
                        : 'border-[#DCDCD4] bg-white/90 hover:border-[#A5B4FC] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-6 items-center rounded-full px-2 font-mono text-[11px] font-semibold tracking-wider ${
                        isActive
                          ? 'bg-[#4F46E5] text-white'
                          : isCompleted
                            ? 'bg-[#E0E7FF] text-[#3730A3]'
                            : 'bg-[#F1F1EC] text-[#4E5258]'
                      }`}
                    >
                      {stage.number}
                    </span>

                    <StageIcon
                      className={`h-4 w-4 transition-colors ${
                        isActive
                          ? 'text-[#4F46E5]'
                          : isCompleted
                            ? 'text-[#6366F1]'
                            : 'text-[#6B7280] group-hover:text-[#4F46E5]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-2.5">
                    <span
                      className={`block font-mono text-[11px] font-semibold tracking-[0.1em] uppercase ${
                        isActive ? 'text-[#11162B]' : 'text-[#374151]'
                      }`}
                    >
                      {stage.title}
                    </span>
                  </div>

                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'sj-active-indicator'}
                      aria-hidden="true"
                      className="absolute right-3.5 bottom-0 left-3.5 h-[3px] rounded-t-full bg-gradient-to-r from-[#3B49DF] to-[#7C3AED]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Large Stage Content Card */}
        <div className="mt-6 sm:mt-8">
          <div className="sj-card-shell overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-10">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeStage.id}
                id={`sj-panel-${activeStage.id}`}
                role="tabpanel"
                aria-labelledby={`sj-tab-${activeStage.id}`}
                custom={direction}
                variants={contentVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                {/* Stage Header Row */}
                <div className="flex flex-col gap-5 border-b border-[#ECECE6] pb-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4338CA] uppercase">
                        <ActiveStageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeStage.code}
                      </span>
                      <span className="font-mono text-xs text-[#545B62]">
                        {activeStage.tagline}
                      </span>
                    </div>

                    <h3 className="mt-3 font-serif text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.015em] text-[#11162B]">
                      {activeStage.title}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#4E5258] sm:text-base">
                      {activeStage.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDestination(activeStage.exploreCta.to)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#4F46E5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                    >
                      <span>{activeStage.exploreCta.label}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Two-Column Panels: Recommended Tools + Educational Resources */}
                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
                  {/* Recommended Tools Panel */}
                  <div className="lg:col-span-7">
                    <div className="mb-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5]">
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <h4 className="font-mono text-xs font-semibold tracking-[0.14em] text-[#11162B] uppercase">
                          Recommended Tools
                        </h4>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {activeStage.tools.length} tools
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-1">
                      {activeStage.tools.map((tool, toolIdx) => (
                        <motion.button
                          key={tool.id}
                          type="button"
                          onClick={() => handleDestination(tool.to)}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : {
                                  duration: 0.24,
                                  delay: toolIdx * 0.05,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                          }
                          className="sj-item-card group flex w-full items-start justify-between gap-4 rounded-2xl border border-[#E5E5DF] bg-[#FCFCFA] p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-semibold text-[#11162B] group-hover:text-[#4338CA]">
                                {tool.name}
                              </span>
                              <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#4338CA] uppercase">
                                {tool.badge}
                              </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-[#4E5258]">
                              {tool.description}
                            </p>
                          </div>

                          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5E5DF] bg-white text-[#4E5258] transition group-hover:border-[#4F46E5] group-hover:bg-[#4F46E5] group-hover:text-white">
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </span>
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  {/* Educational Resources Panel */}
                  <div className="lg:col-span-5">
                    <div className="mb-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <h4 className="font-mono text-xs font-semibold tracking-[0.14em] text-[#11162B] uppercase">
                          Educational Resources
                        </h4>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {activeStage.resources.length} guides
                      </span>
                    </div>

                    <div className="flex h-full flex-col gap-3">
                      {activeStage.resources.map((resource, resIdx) => (
                        <motion.button
                          key={resource.id}
                          type="button"
                          onClick={() => handleDestination(resource.to)}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : {
                                  duration: 0.24,
                                  delay: 0.08 + resIdx * 0.05,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                          }
                          className="sj-item-card group flex w-full items-center justify-between gap-4 rounded-2xl border border-[#E5E5DF] bg-gradient-to-br from-[#FAF9FF] to-[#FFFFFF] p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#6D28D9] uppercase">
                              {resource.type}
                            </span>
                            <p className="mt-1 text-[15px] font-semibold text-[#11162B] group-hover:text-[#4338CA]">
                              {resource.title}
                            </p>
                            <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5]">
                              Open resource
                              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </span>
                          </div>

                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3E8FF] text-[#6D28D9] transition group-hover:bg-[#6D28D9] group-hover:text-white">
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          </span>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Previous / Next Navigation Bar */}
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#ECECE6] pt-6">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => selectStage(activeIndex - 1)}
                    className="sj-nav-btn inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DCDCD4] bg-white px-4 py-2 text-sm font-medium text-[#11162B] hover:border-[#4F46E5] hover:text-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <div className="flex items-center gap-2" aria-hidden="true">
                    {STARTUP_JOURNEY_STAGES.map((stage, idx) => (
                      <button
                        key={stage.id}
                        type="button"
                        tabIndex={-1}
                        onClick={() => selectStage(idx)}
                        className={`h-2 rounded-full transition-all ${
                          idx === activeIndex
                            ? 'w-7 bg-[#4F46E5]'
                            : 'w-2 bg-[#D4D4DD] hover:bg-[#A5B4FC]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={activeIndex === totalStages - 1}
                    onClick={() => selectStage(activeIndex + 1)}
                    className="sj-nav-btn inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#4F46E5] px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:bg-[#C7C9D3] disabled:shadow-none"
                  >
                    <span>
                      {activeIndex === totalStages - 1
                        ? 'Final Stage'
                        : `Next: ${STARTUP_JOURNEY_STAGES[activeIndex + 1].title}`}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
