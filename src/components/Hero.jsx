import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { InteractiveIndiaMap } from './InteractiveIndiaMap';
import { StudlyfLogo } from './StudlyfLogo';

const HEADLINE_WORDS = ['Building', 'a', 'Startup', 'is'];
const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

/**
 * Architectural Split-Screen Hero (Althor + Mind Wave + Aurelia synthesis):
 * - Stone alabaster canvas (#F4F4F0) with subtle dashed architectural framing
 * - Left (~55%): Interactive India Map centerpiece with single cobalt accent (#3B49DF)
 * - Right (~45%): Instrument Serif display headline + Inter Tight body + mono eyebrow
 */
export const Hero = React.forwardRef(function Hero(
  {
    startups,
    savedIds,
    viewCounts,
    onToggleSave,
    onViewDetails,
    onOpenFounderJoin,
    isDetailOpen = false,
    userSession,
    onOpenAuth,
    onOpenWorkspace,
  },
  ref
) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="top"
      ref={ref}
      aria-label="India Startup Network & Interactive Map"
      className="relative flex min-h-[100svh] w-full flex-col justify-center overflow-hidden border-b border-dashed border-[var(--border)] bg-[var(--bg)] px-[clamp(24px,5vw,80px)] pt-20 pb-24 lg:py-8"
    >
      {/* Subtle architectural outer frame lines (desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-[clamp(24px,5vw,80px)] left-[clamp(24px,5vw,80px)] mx-auto hidden max-w-[1600px] border-x border-dashed border-[var(--border)]/80 lg:block"
      />

      {/* Top Bar: Left STUDLYF Brand Mark, Right Pill Actions */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={shouldReduceMotion ? undefined : { opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.02, ease: EASE_OUT_EXPO }}
        className="absolute top-6 right-[clamp(24px,5vw,80px)] left-[clamp(24px,5vw,80px)] z-30 mx-auto flex max-w-[1600px] items-center justify-between sm:top-7 lg:px-6"
      >
        <Link
          to="/"
          onClick={() => window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })}
          aria-label="STUDLYF"
          className="inline-flex items-center transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <StudlyfLogo size="lg" surface="light" />
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {userSession ? (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="studylf-btn-primary px-4 py-1.5 font-sans text-[12px] font-medium tracking-[0.04em] sm:text-[13px]"
            >
              Open Workspace
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth?.('login')}
                className="studylf-btn-secondary px-3.5 py-1.5 font-sans text-[12px] font-medium tracking-[0.04em] sm:px-4 sm:text-[13px]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.('founder')}
                className="studylf-btn-primary px-3.5 py-1.5 font-sans text-[12px] font-medium tracking-[0.04em] sm:px-4 sm:text-[13px]"
              >
                Join STUDLYF
              </button>
            </>
          )}
        </div>
      </motion.div>

      {/* Main Split Container */}
      <div className="relative mx-auto grid w-full max-w-[1600px] grid-cols-1 items-center gap-8 lg:grid-cols-[54fr_46fr] lg:gap-12 lg:px-6">
        {/* LEFT (~54% desktop, stacked below text on mobile): India Map Artwork */}
        <div className="order-2 flex w-full items-center justify-center lg:order-1 lg:min-h-[82svh]">
          <div className="relative flex w-full items-center justify-center lg:h-[84svh] lg:max-h-[86svh]">
            {/* Subtle architectural orbital rings behind the map */}
            <svg
              aria-hidden="true"
              viewBox="0 0 500 500"
              className="pointer-events-none absolute h-[88%] w-[88%] text-[var(--border)] opacity-70"
            >
              <circle cx="250" cy="250" r="180" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 5" />
              <circle cx="250" cy="250" r="235" fill="none" stroke="currentColor" strokeWidth="0.7" />
            </svg>

            <InteractiveIndiaMap
              startups={startups}
              savedIds={savedIds}
              viewCounts={viewCounts}
              onToggleSave={onToggleSave}
              onViewDetails={onViewDetails}
              onOpenFounderJoin={onOpenFounderJoin}
              autoPlay
              isDetailOpen={isDetailOpen}
            />
          </div>
        </div>

        {/* RIGHT (~46% desktop, stacked above map on mobile): Unboxed Editorial Typography */}
        <div className="order-1 w-full lg:order-2">
          <motion.span
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 font-mono text-[11px] font-medium tracking-[0.18em] text-[var(--text)] uppercase"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            INDIA STARTUP NETWORK
          </motion.span>

          <h1 className="mt-5 font-serif text-[clamp(3rem,5.8vw,5.75rem)] leading-[0.98] tracking-[-0.025em] text-[var(--text)]">
            {HEADLINE_WORDS.map((word, idx) => (
              <React.Fragment key={`${word}-${idx}`}>
                <span className="inline-block overflow-hidden align-bottom pb-[0.06em]">
                  <motion.span
                    initial={shouldReduceMotion ? false : { y: '110%', opacity: 0 }}
                    animate={shouldReduceMotion ? undefined : { y: '0%', opacity: 1 }}
                    transition={{
                      duration: 0.5,
                      delay: shouldReduceMotion ? 0 : 0.28 + idx * 0.065,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="inline-block"
                  >
                    {word}
                  </motion.span>
                </span>{' '}
              </React.Fragment>
            ))}
            <span className="inline-block overflow-hidden align-bottom pb-[0.06em]">
              <motion.span
                initial={shouldReduceMotion ? false : { y: '110%', opacity: 0 }}
                animate={shouldReduceMotion ? undefined : { y: '0%', opacity: 1 }}
                transition={{
                  duration: 0.5,
                  delay: shouldReduceMotion ? 0 : 0.54,
                  ease: EASE_OUT_EXPO,
                }}
                className="inline-block italic text-[var(--accent)]"
              >
                hard.
              </motion.span>
            </span>
          </h1>

          {/* Supporting Headline with Cobalt Bar */}
          <div className="relative mt-6 flex items-stretch pl-4 sm:mt-7 sm:pl-5">
            <motion.span
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { scaleY: 0 }}
              animate={shouldReduceMotion ? undefined : { scaleY: 1 }}
              transition={{ duration: 0.38, delay: 0.72, ease: EASE_OUT_EXPO }}
              style={{ transformOrigin: 'top' }}
              className="absolute top-0 bottom-0 left-0 w-[2.5px] rounded-full bg-[var(--accent)]"
            />
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, x: 14 }}
              animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
              transition={{ duration: 0.45, delay: 0.86, ease: EASE_OUT_EXPO }}
              className="font-serif text-[clamp(1.5rem,2.1vw,2rem)] leading-[1.25] text-[var(--text)]"
            >
              Finding the right opportunities shouldn&apos;t be.
            </motion.p>
          </div>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 1.06, ease: EASE_OUT_EXPO }}
            className="mt-4 max-w-lg font-sans text-[16px] leading-[1.68] text-[var(--text-muted)] sm:text-[17px]"
          >
            STUDLYF connects Indian founders, angel and institutional investors, and official grant
            programmes through evidence-backed profiles and permission-controlled fundraising workflows.
          </motion.p>
        </div>
      </div>
    </section>
  );
});
