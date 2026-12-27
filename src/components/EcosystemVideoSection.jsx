import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

/**
 * Ecosystem figures.
 * Replace with live database totals when verified platform aggregates apply.
 */
export const DEFAULT_ECOSYSTEM_HIGHLIGHTS = [
  {
    value:   '10+',
    label:   'STARTUPS',
    caption: 'Ideas taking shape\nacross India.',
  },
  {
    value:   '450+',
    label:   'INVESTORS',
    caption: 'Capital and connections\nfor ambitious founders.',
  },
  {
    value:   '1,000+',
    label:   'GOVT SCHEMES',
    caption: 'Opportunities founders\ncan explore.',
  },
  {
    value:   '100+',
    label:   'MENTORS',
    caption: 'Experience from people\nwho have built before.',
  },
];

/**
 * Ecosystem flow nodes shown below the statistics.
 */
const FLOW_NODES = ['DISCOVER', 'CONNECT', 'EXPLORE', 'BUILD'];

/**
 * When videoSrc is provided, the section renders the brand film instead of the
 * editorial composition. Set DEFAULT_VIDEO_SRC to a path such as
 * '/media/studylf-ecosystem-intro.mp4' to restore the video experience.
 */
const DEFAULT_VIDEO_SRC = '';

export function EcosystemVideoSection({
  highlights = DEFAULT_ECOSYSTEM_HIGHLIGHTS,
  videoSrc    = DEFAULT_VIDEO_SRC,
}) {
  const sectionRef  = useRef(null);
  const videoRef    = useRef(null);
  const lineRef     = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const isInView    = useInView(sectionRef, { once: true, amount: 0.18 });

  const hasVideoAsset = Boolean(videoSrc);

  /* ─────────────────────────────────────────────────────────────
     VIDEO BRANCH — untouched, re-enabled simply by setting videoSrc
  ───────────────────────────────────────────────────────────── */
  if (hasVideoAsset) {
    return (
      <section
        ref={sectionRef}
        id="who-we-are"
        data-nav-section="who-we-are"
        aria-label="STUDLYF Ecosystem"
        className="studylf-section overflow-x-clip bg-[var(--bg)]"
      >
        <div className="studylf-container">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 pt-7 pb-10 sm:rounded-3xl sm:px-10 sm:pt-10 sm:pb-14 lg:px-14 lg:pt-12 lg:pb-16"
          >
            <div aria-hidden="true" className="h-[1px] w-full bg-[var(--border)]" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 py-7 sm:py-9 md:grid-cols-4 md:gap-y-0 lg:py-10">
              {highlights.map((item, idx) => (
                <motion.div
                  key={item.label}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.42, delay: shouldReduceMotion ? 0 : idx * 0.07, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center text-center md:items-start md:pl-4 md:text-left lg:pl-6"
                >
                  <p className="studylf-stat text-[var(--text)]">{item.value}</p>
                  <p className="mt-2 font-mono text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase sm:text-[12px]">
                    {item.label}
                  </p>
                </motion.div>
              ))}
            </div>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border-[1.5px] border-[#C9C7BF] bg-[#FAFAFA] sm:rounded-2xl">
              <video
                ref={videoRef}
                src={videoSrc}
                autoPlay loop muted playsInline preload="metadata"
                disablePictureInPicture
                controlsList="nodownload nofullscreen noremoteplayback"
                className="h-full w-full object-cover"
              />
            </div>
          </motion.div>
        </div>
      </section>
    );
  }

  /* ─────────────────────────────────────────────────────────────
     EDITORIAL BRANCH — no video frame, no placeholder rectangle
  ───────────────────────────────────────────────────────────── */
  return (
    <section
      ref={sectionRef}
      id="who-we-are"
      data-nav-section="who-we-are"
      aria-label="STUDLYF Ecosystem Overview"
      className="studylf-section overflow-x-clip bg-[var(--bg)]"
    >
      <div className="studylf-container">

        {/* ── OUTER FRAME ─────────────────────────────────────── */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] sm:rounded-3xl"
        >

          {/* ── A. HEADER ─────────────────────────────────────── */}
          <div className="border-b border-[var(--border)] px-5 py-8 text-center sm:px-10 sm:py-10 lg:px-14 lg:py-12">

            {/* Eyebrow */}
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: shouldReduceMotion ? 0 : 0.38, delay: shouldReduceMotion ? 0 : 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="font-mono text-[10.5px] font-medium tracking-[0.22em] text-[var(--text-muted)] uppercase sm:text-[11px]"
            >
              STUDLYF ECOSYSTEM
            </motion.p>

            {/* Main headline — two lines */}
            <motion.h2
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: shouldReduceMotion ? 0 : 0.44, delay: shouldReduceMotion ? 0 : 0.10, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 font-serif text-[1.75rem] leading-[1.12] tracking-[-0.02em] text-[var(--text)] sm:text-[2.25rem] lg:text-[2.75rem]"
            >
              One network.{' '}
              <span className="italic text-[var(--accent)]">Many possibilities.</span>
            </motion.h2>

            {/* Supporting sentence */}
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: shouldReduceMotion ? 0 : 0.38, delay: shouldReduceMotion ? 0 : 0.17, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto mt-4 max-w-[46ch] font-sans text-[14px] leading-[1.65] text-[var(--text-muted)] sm:text-[15px]"
            >
              A connected network for India's founders, investors, mentors and
              government&nbsp;opportunities.
            </motion.p>

          </div>

          {/* ── B. STATISTICS ─────────────────────────────────── */}
          <div
            className="grid grid-cols-2 md:grid-cols-4"
            role="list"
            aria-label="Ecosystem figures"
          >
            {highlights.map((item, idx) => {
              const isLast = idx === highlights.length - 1;
              return (
                <motion.div
                  key={item.label}
                  role="listitem"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.44,
                    delay:    shouldReduceMotion ? 0 : 0.22 + idx * 0.08,
                    ease:     [0.22, 1, 0.36, 1],
                  }}
                  /* Right border between cells; bottom border on first row (mobile) */
                  className={[
                    'group relative flex flex-col px-4 py-7 sm:px-8 sm:py-10 lg:px-10 lg:py-12',
                    /* Vertical dividers: between left/right cells on mobile 2-col, and between first 3 cells on md+ 4-col */
                    idx % 2 === 0
                      ? 'border-r border-[var(--border)]'
                      : !isLast && 'md:border-r md:border-[var(--border)]',
                    /* On mobile 2-col: add bottom border to top row */
                    idx < 2 && 'border-b border-[var(--border)] md:border-b-0',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {/* Cobalt accent bar — reveals on hover */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 h-[2px] w-0 rounded-full bg-[var(--accent)] transition-all duration-300 ease-out group-hover:w-full"
                  />

                  {/* Value */}
                  <p className="studylf-stat text-[var(--text)]">
                    {item.value}
                  </p>

                  {/* Label */}
                  <p className="mt-2 font-mono text-[10.5px] font-medium tracking-[0.18em] text-[var(--text-muted)] uppercase sm:text-[11px]">
                    {item.label}
                  </p>

                  {/* Caption — always visible, slightly more prominent on hover */}
                  <p className="mt-3 font-sans text-[13px] leading-[1.6] text-[var(--text-muted)] opacity-70 transition-opacity duration-250 group-hover:opacity-100 sm:text-[13.5px]">
                    {item.caption.split('\n').map((line, i) => (
                      <span key={i} className={i > 0 ? 'block' : undefined}>
                        {line}
                      </span>
                    ))}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* ── C. FLOW LINE ──────────────────────────────────── */}
          <div
            className="border-t border-[var(--border)] px-5 py-7 sm:px-10 sm:py-8 lg:px-14 lg:py-9"
            aria-label="Ecosystem flow"
          >
            {/* Progressive reveal line */}
            <div className="relative mb-6 h-[1px] w-full overflow-hidden bg-[var(--border)]">
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={isInView || shouldReduceMotion ? { scaleX: 1 } : undefined}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.7,
                  delay:    shouldReduceMotion ? 0 : 0.55,
                  ease:     [0.22, 1, 0.36, 1],
                }}
                style={{ transformOrigin: 'left center' }}
                className="absolute inset-0 bg-[var(--accent)]"
              />
            </div>

            {/* Flow nodes */}
            <div className="flex flex-wrap items-center justify-between gap-y-3 gap-x-2 sm:flex-nowrap">
              {FLOW_NODES.map((node, idx) => (
                <React.Fragment key={node}>
                  <motion.span
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={isInView || shouldReduceMotion ? { opacity: 1 } : undefined}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.3,
                      delay:    shouldReduceMotion ? 0 : 0.6 + idx * 0.07,
                    }}
                    className="font-mono text-[10.5px] font-semibold tracking-[0.22em] text-[var(--text-muted)] uppercase transition-colors duration-200 hover:text-[var(--accent)] sm:text-[11px]"
                  >
                    {node}
                  </motion.span>

                  {idx < FLOW_NODES.length - 1 && (
                    <motion.span
                      aria-hidden="true"
                      initial={shouldReduceMotion ? false : { opacity: 0 }}
                      animate={isInView || shouldReduceMotion ? { opacity: 1 } : undefined}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.3,
                        delay:    shouldReduceMotion ? 0 : 0.63 + idx * 0.07,
                      }}
                      className="hidden flex-1 sm:block"
                    >
                      {/* Dotted connector between nodes */}
                      <svg
                        viewBox="0 0 60 4"
                        preserveAspectRatio="none"
                        className="h-[3px] w-full"
                        aria-hidden="true"
                      >
                        <line
                          x1="0" y1="2" x2="60" y2="2"
                          stroke="var(--border)"
                          strokeWidth="1"
                          strokeDasharray="3 4"
                        />
                      </svg>
                    </motion.span>
                  )}
                </React.Fragment>
              ))}
            </div>

          </div>
          {/* ── END OUTER FRAME ───────────────────────────────── */}
        </motion.div>

      </div>
    </section>
  );
}
