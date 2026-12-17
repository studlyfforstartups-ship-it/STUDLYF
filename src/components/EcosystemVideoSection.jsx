import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';

/**
 * Ecosystem figures are rendered ONLY from GET /api/public/stats, which counts
 * real database records. There are no hardcoded or fallback numbers: when the
 * API is unavailable the strip is hidden, and when the database is empty an
 * intentional empty state is shown.
 */
function buildHighlights(stats) {
  const s = stats?.stats || {};
  return [
    { key: 'startups', value: Number(s.startups) || 0, label: 'STARTUPS' },
    { key: 'investors', value: Number(s.investors) || 0, label: 'INVESTORS' },
    { key: 'opportunities', value: Number(s.opportunities) || 0, formatLocale: true, label: 'OPPORTUNITIES' },
    { key: 'mentors', value: Number(s.mentors) || 0, label: 'MENTORS' },
  ];
}

function AnimatedStatValue({ value, formatLocale = false, active, reduceMotion }) {
  const [displayValue, setDisplayValue] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(value);
      return undefined;
    }
    if (!active) return undefined;

    const controls = animate(0, value, {
      duration: 1.05,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, active, reduceMotion]);

  return (
    <span className="tabular-nums">
      {formatLocale ? displayValue.toLocaleString('en-US') : String(displayValue)}
    </span>
  );
}

export function EcosystemVideoSection({ stats = null }) {
  const sectionRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const isInView = useInView(sectionRef, { once: true, amount: 0.22 });
  const highlights = useMemo(() => buildHighlights(stats), [stats]);
  const hasTotals = Boolean(stats) && highlights.some((item) => item.value > 0);

  return (
    <section
      ref={sectionRef}
      id="who-we-are"
      data-nav-section="who-we-are"
      aria-label="STUDLYF Ecosystem Proof and Video"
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

          {stats && (
            hasTotals ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 py-7 sm:py-9 md:grid-cols-4 md:gap-y-0 lg:py-10">
                {highlights.map((item, idx) => (
                  <motion.div
                    key={item.key}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.42,
                      delay: shouldReduceMotion ? 0 : idx * 0.07,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex flex-col items-center text-center md:items-start md:pl-4 md:text-left lg:pl-6"
                  >
                    <p className="studylf-stat text-[var(--text)]">
                      <AnimatedStatValue
                        value={item.value}
                        formatLocale={Boolean(item.formatLocale)}
                        active={isInView}
                        reduceMotion={Boolean(shouldReduceMotion)}
                      />
                    </p>
                    <p className="mt-2 font-mono text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase sm:text-[12px]">
                      {item.label}
                    </p>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="py-9 text-center text-sm text-[var(--text-muted)] lg:py-10">
                Ecosystem totals will appear here as verified records are published.
              </div>
            )
          )}

          <div className="md:flex md:items-start">
            <div aria-hidden="true" className="hidden h-[1px] flex-1 bg-[var(--border)] md:mr-4 md:block" />
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={isInView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: shouldReduceMotion ? 0 : 0.5, delay: shouldReduceMotion ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-video w-full overflow-hidden rounded-xl border-[1.5px] border-[#C9C7BF] bg-[#FAFAFA] sm:rounded-2xl md:w-[76%] lg:w-[76%]"
            >
              <div
                className="flex h-full w-full flex-col items-center justify-center px-6 text-center"
                style={{
                  background:
                    'radial-gradient(circle at 22% 24%, rgba(232, 112, 72, 0.06), transparent 52%), radial-gradient(circle at 80% 78%, rgba(40, 16, 88, 0.04), transparent 56%), #FAFAFA',
                }}
              >
                <span className="font-sans text-[11px] font-semibold tracking-[0.26em] text-[#E87048] uppercase sm:text-xs">
                  STUDLYF
                </span>
                <h2 className="mt-3 font-serif text-[28px] leading-[1.15] tracking-[-0.02em] text-[#16140F] sm:text-[38px] lg:text-[46px]">
                  Who we are.
                  <br />
                  What we do.
                </h2>
                <p className="mt-4 max-w-md text-sm text-[#4E5258]">
                  A connected network for Indian founders, investors and mentors.
                </p>
              </div>
            </motion.div>
            <div aria-hidden="true" className="hidden h-[1.5px] flex-1 bg-[#D5D3CB] md:ml-4 md:block" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
