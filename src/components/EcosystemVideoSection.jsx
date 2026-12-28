import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { TIME_OF_DAY_OPTIONS } from './ecosystem-viz/palettes';
import { TimeOfDaySelect } from './ecosystem-viz/TimeOfDaySelect';
import { EcosystemVizCanvas } from './ecosystem-viz/EcosystemVizCanvas';
import './EcosystemVideoSection.css';

/**
 * Ecosystem figures.
 * Replace with live database totals when verified platform aggregates apply.
 */
export const DEFAULT_ECOSYSTEM_HIGHLIGHTS = [
  {
    value: '10+',
    label: 'STARTUPS',
    caption: 'Startups taking shape\nacross India.',
  },
  {
    value: '450+',
    label: 'INVESTORS',
    caption: 'Investors backing\nambitious founders.',
  },
  {
    value: '1,000+',
    label: 'GOVT SCHEMES',
    caption: 'Govt schemes founders\ncan explore.',
  },
  {
    value: '100+',
    label: 'MENTORS',
    caption: 'Mentors who have\nbuilt before.',
  },
];

/**
 * When videoSrc is provided, the section renders the brand film instead of the
 * interactive visualization. Set DEFAULT_VIDEO_SRC to a path such as
 * '/media/studylf-ecosystem-intro.mp4' to restore the video experience.
 */
const DEFAULT_VIDEO_SRC = '';
const NIGHT_TRANSITION_MS = 1200;

export function EcosystemVideoSection({
  highlights = DEFAULT_ECOSYSTEM_HIGHLIGHTS,
  videoSrc = DEFAULT_VIDEO_SRC,
}) {
  const sectionRef = useRef(null);
  const videoRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const isInView = useInView(sectionRef, { once: true, amount: 0.14 });

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [timeOfDay, setTimeOfDay] = useState('sunrise');
  const [isTransitioningTheme, setIsTransitioningTheme] = useState(false);

  const hasVideoAsset = Boolean(videoSrc);
  const indicatorIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;
  const isNight = timeOfDay === 'night';

  useEffect(() => {
    if (!isTransitioningTheme || shouldReduceMotion) return undefined;
    const timer = setTimeout(() => setIsTransitioningTheme(false), NIGHT_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [isTransitioningTheme, timeOfDay, shouldReduceMotion]);

  const handleTimeOfDayChange = (nextTheme) => {
    if ((timeOfDay === 'night') !== (nextTheme === 'night')) {
      setIsTransitioningTheme(true);
    }
    setTimeOfDay(nextTheme);
  };

  const handleStatKeyDown = (e, idx) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIndex((idx + 1) % highlights.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIndex((idx - 1 + highlights.length) % highlights.length);
    }
  };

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
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.42,
                    delay: shouldReduceMotion ? 0 : idx * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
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
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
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
     STRIPE-MATCHED INTERACTIVE VISUALIZATION
  ───────────────────────────────────────────────────────────── */
  return (
    <section
      ref={sectionRef}
      id="who-we-are"
      data-nav-section="who-we-are"
      aria-label="STUDLYF Ecosystem Overview"
      className={[
        'stats-section',
        `stats-section--time-${timeOfDay}`,
        isNight && 'stats-section--dark',
        isTransitioningTheme && 'stats-section--transitioning',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Architectural side borders spanning full section height */}
      <span className="stats-section__border" aria-hidden="true" />

      {/* Centered content container */}
      <div className="stats-section__container">
        <div className="stats-section__row">
          <h2 className="stats-section__title">
            One network.
            <br />
            Many possibilities.
          </h2>

          {/* Mobile/Tablet (<940px) 2x2 interactive stat grid */}
          <div className="stats-section__stats-list">
            {highlights.map((item, idx) => {
              const isActive = activeIndex === idx;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveIndex(idx)}
                  className={[
                    'stats-list__stat',
                    isActive && 'stats-list__stat--active',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <p className="stats-list__stat-value">{item.value}</p>
                  <span className="stats-list__stat-description">
                    {item.caption.replace('\n', ' ')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop (>=940px) 4-column centered stat band with anchored top/bottom hairlines & indicators */}
          <div
            className="stats-menu-band"
            style={{
              '--active-stat-index': activeIndex,
              '--hover-indicator-index': indicatorIndex,
            }}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <div className="stats-section__active-indicator-track" aria-hidden="true">
              <span className="stats-section__active-indicator stats-section__active-indicator--top" />
              <span className="stats-section__active-indicator stats-section__active-indicator--bottom" />
            </div>

            <div className="stats-section__stats-menu">
              {highlights.map((item, idx) => {
                const isActive = activeIndex === idx;
                return (
                  <div
                    key={item.label}
                    className="stats-menu__stat-wrapper"
                    onClick={() => setActiveIndex(idx)}
                    onMouseEnter={() => setHoveredIndex(idx)}
                  >
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIndex(idx);
                      }}
                      onFocus={() => setHoveredIndex(idx)}
                      onBlur={() => setHoveredIndex(null)}
                      onKeyDown={(e) => handleStatKeyDown(e, idx)}
                      className={[
                        'stats-menu__stat',
                        isActive && 'stats-menu__stat--active',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <p className="stats-menu__stat-value">{item.value}</p>
                    </button>
                    <span className="stats-menu__stat-description">
                      {item.caption.split('\n').map((line, lineIdx) => (
                        <span key={lineIdx} className={lineIdx > 0 ? 'block' : undefined}>
                          {line}
                        </span>
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 1264:532 WebGL visualization stage + Time-of-Day picker */}
        <div className="stats-section__stats-spacer">
          <div className="stats-section__controls">
            <TimeOfDaySelect value={timeOfDay} onChange={handleTimeOfDayChange} />
          </div>

          <EcosystemVizCanvas
            activeIndex={activeIndex}
            timeOfDay={timeOfDay}
            isPlayingAmbientMotion={!shouldReduceMotion}
          />
        </div>
      </div>

      {/* Edge-to-edge cross-fading CSS sky gradient layers */}
      <div className="stats-section__background" aria-hidden="true">
        <div className="stats-animation-gradient">
          {TIME_OF_DAY_OPTIONS.map((opt) => (
            <div
              key={opt.value}
              className={[
                'stats-animation-gradient__gradient',
                `stats-animation-gradient__gradient--${opt.value}`,
                opt.value === timeOfDay && 'stats-animation-gradient__gradient--active',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
