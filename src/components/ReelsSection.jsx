import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const AUTOPLAY_INTERVAL = 5500;
const EASE = [0.22, 1, 0.36, 1];

/** Category pill colours keyed by story.category */
const CATEGORY_TONE = {
  FOUNDERS:  { bg: '#3B49DF', text: '#FFFFFF' },
  TRACTION:  { bg: '#14463A', text: '#F4F4F0' },
  PRODUCT:   { bg: '#0E1012', text: '#F4F4F0' },
  FUNDING:   { bg: '#2530A8', text: '#FFFFFF' },
  COMMUNITY: { bg: '#4F46E5', text: '#FFFFFF' },
  JOURNEY:   { bg: '#374151', text: '#F4F4F0' },
};

function CategoryPill({ category }) {
  const tone = CATEGORY_TONE[category] || CATEGORY_TONE.FOUNDERS;
  return (
    <span
      className="inline-flex rounded-md px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.14em] uppercase"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {category}
    </span>
  );
}

/** Single story card — position: -1 (left), 0 (center), 1 (right) */
function StoryCard({ story, pos, onClick, reduced }) {
  const isCenter = pos === 0;

  const style = (() => {
    if (reduced) {
      return { opacity: isCenter ? 1 : 0, scale: isCenter ? 1 : 0.9, x: 0, zIndex: isCenter ? 2 : 1 };
    }
    if (pos === 0) return { x: 0, scale: 1,    rotate: 0,  opacity: 1,    zIndex: 3 };
    if (pos === -1) return { x: '-68%', scale: 0.82, rotate: -4, opacity: 0.65, zIndex: 2 };
    if (pos === 1)  return { x: '68%',  scale: 0.82, rotate:  4, opacity: 0.65, zIndex: 2 };
    return { x: pos < 0 ? '-110%' : '110%', scale: 0.68, rotate: pos < 0 ? -6 : 6, opacity: 0, zIndex: 1 };
  })();

  return (
    <motion.button
      type="button"
      aria-label={`${isCenter ? 'Currently viewing' : 'View story'}: ${story.title}`}
      onClick={() => !isCenter && onClick(pos < 0 ? -1 : 1)}
      animate={style}
      transition={{ duration: 0.5, ease: EASE }}
      className="absolute top-0 left-1/2 w-[min(100%,280px)] -translate-x-1/2 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:w-[290px] md:w-[300px]"
      style={{ transformOrigin: 'center bottom' }}
    >
      <article
        className={`overflow-hidden rounded-2xl border bg-white shadow-[0_12px_40px_-14px_rgba(14,16,18,0.26)] transition-shadow duration-300 ${isCenter ? 'border-[#DCDCD4]' : 'border-[#EBEBEB] pointer-events-none'}`}
        style={{ aspectRatio: '9/16' }}
      >
        {/* Thumbnail */}
        <div className="relative h-full w-full">
          {story.thumbnailUrl ? (
            <img
              src={story.thumbnailUrl}
              alt={`${story.founderName || 'Founder'} story thumbnail`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F4F4F1]">
              <Film className="h-10 w-10 text-[#DCDCD4]" />
              <span className="font-mono text-[10px] text-[#B6B9BF] uppercase">Video Reel</span>
            </div>
          )}

          {/* Play button overlay — only on center card */}
          {isCenter && (
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
              {/* Top meta */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  {story.founderHandle && (
                    <span className="rounded-full border border-white/30 bg-black/30 px-2 py-0.5 font-mono text-[9px] text-white backdrop-blur-sm">
                      {story.founderHandle.startsWith('@') ? story.founderHandle : `@${story.founderHandle}`}
                    </span>
                  )}
                </div>
                <CategoryPill category={story.category} />
              </div>

              {/* Center play button */}
              <div className="flex items-center justify-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-lg backdrop-blur-sm transition-transform duration-200 hover:scale-105">
                  <Play className="h-6 w-6 translate-x-0.5 text-[#0E1012]" fill="currentColor" />
                </span>
              </div>

              {/* Bottom caption */}
              <div className="rounded-xl bg-black/40 p-3 backdrop-blur-sm">
                <p className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-white">
                  {story.title}
                </p>
                {story.startupName && (
                  <p className="mt-0.5 font-mono text-[10px] text-white/75">{story.startupName}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </article>
    </motion.button>
  );
}

/** Lightbox video player */
function VideoPlayer({ story, onClose }) {
  const videoRef = useRef(null);
  useEffect(() => { videoRef.current?.play(); }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.94 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.94 }}
        transition={{ duration: 0.25, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90svh] w-full max-w-[min(390px,100%)] flex-col overflow-hidden rounded-2xl bg-[#0E1012] shadow-2xl"
        style={{ aspectRatio: '9/16' }}
      >
        {story.videoUrl ? (
          <video
            ref={videoRef}
            src={story.videoUrl}
            controls
            preload="auto"
            playsInline
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-white">
            <Film className="h-12 w-12 opacity-30" />
            <p className="text-sm text-white/60">Video not available.</p>
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close video"
          className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
          <p className="line-clamp-1 text-sm font-semibold text-white">{story.title}</p>
          {story.founderName && <p className="mt-0.5 text-xs text-white/70">{story.founderName}</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ReelsSection() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(null);  // story being played in lightbox
  const [autoRunning, setAutoRunning] = useState(true);
  const [hovered, setHovered] = useState(false);
  const sectionRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    let mounted = true;
    api.getFounderStories()
      .then((data) => { if (mounted) setStories(data.items || []); })
      .catch(() => { if (mounted) setStories([]); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const advance = useCallback((dir = 1) => {
    if (stories.length < 2) return;
    setActiveIndex((prev) => (prev + dir + stories.length) % stories.length);
  }, [stories.length]);

  // Autoplay
  useEffect(() => {
    if (!autoRunning || hovered || playing || stories.length < 2 || reduced) return undefined;
    const id = window.setInterval(() => advance(1), AUTOPLAY_INTERVAL);
    return () => window.clearInterval(id);
  }, [autoRunning, hovered, playing, stories.length, advance, reduced]);

  // Pause when section not visible
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setAutoRunning(entry.isIntersecting),
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Keyboard
  useEffect(() => {
    const onKey = (e) => {
      if (playing) {
        if (e.key === 'Escape') setPlaying(null);
        return;
      }
      if (e.key === 'ArrowLeft') advance(-1);
      if (e.key === 'ArrowRight') advance(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, playing]);

  // Touch swipe
  const touchStartX = useRef(null);
  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 40) advance(dx < 0 ? 1 : -1);
  };

  // If still loading or no published stories, show the premium empty state
  if (loading) {
    return (
      <div className="border-b border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
        <div className="studylf-container">
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
            <p className="text-sm text-[var(--text-muted)]">Loading founder stories…</p>
          </div>
        </div>
      </div>
    );
  }

  if (stories.length === 0) {
    return (
      <div
        data-nav-section="reels"
        className="border-b border-[var(--border)] bg-[var(--bg)] py-16 text-[var(--text)] sm:py-20"
      >
        <div className="studylf-container">
          <section
            aria-labelledby="reels-heading"
            className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center"
          >
            <span
              id="reels"
              className="studylf-section-anchor inline-block font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--accent)] uppercase"
            >
              Founder Stories
            </span>
            <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF0FC]">
              <Film className="h-5 w-5 text-[var(--accent)]" />
            </div>
            <h2 id="reels-heading" className="mt-4 font-serif text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">
              Stories Behind the Startups
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
              Founder reels and stories will appear here as they are published.
            </p>
            <Link
              to="/founders"
              className="studylf-btn-secondary mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold"
            >
              Explore Founders
            </Link>
          </section>
        </div>
      </div>
    );
  }

  const active = stories[activeIndex];

  return (
    <section
      ref={sectionRef}
      id="reels"
      data-nav-section="reels"
      aria-labelledby="reels-heading"
      className="studylf-section-dark overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="studylf-container">
        {/* Heading row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span
              className="studylf-section-anchor inline-block font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--accent-on-dark)] uppercase"
            >
              Founder Stories
            </span>
            <h2
              id="reels-heading"
              className="mt-2 font-editorial text-[clamp(2rem,4.5vw,3.75rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text-on-dark)]"
            >
              Stories Behind<br className="hidden sm:block" /> the Startups
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-[1.6] text-[var(--muted-on-dark)]">
              Ideas, founders, and innovations shaping India's startup ecosystem.
            </p>
          </div>
          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => { advance(-1); setAutoRunning(false); }}
              aria-label="Previous story"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[var(--text-on-dark)] transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/50"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => { advance(1); setAutoRunning(false); }}
              aria-label="Next story"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[var(--text-on-dark)] transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/50"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            {!reduced && stories.length > 1 && (
              <button
                type="button"
                onClick={() => setAutoRunning((v) => !v)}
                aria-label={autoRunning ? 'Pause autoplay' : 'Resume autoplay'}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[var(--text-on-dark)] transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/50"
              >
                {autoRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Carousel stage */}
        <div className="relative mx-auto mt-10 h-[480px] w-full max-w-[520px] sm:h-[520px] sm:max-w-[600px] md:h-[560px] md:max-w-[680px]">
          {stories.map((story, idx) => {
            const pos = ((idx - activeIndex + stories.length) % stories.length);
            const signedPos = pos === 0 ? 0 : pos <= Math.floor(stories.length / 2) ? pos : pos - stories.length;
            const visible = Math.abs(signedPos) <= 1;
            if (!visible && stories.length > 3) return null;
            return (
              <StoryCard
                key={story.id}
                story={story}
                pos={signedPos}
                reduced={Boolean(reduced)}
                onClick={(dir) => {
                  advance(dir);
                  setAutoRunning(false);
                }}
              />
            );
          })}

          {/* Center card "play" taps open the lightbox */}
          <button
            type="button"
            onClick={() => setPlaying(active)}
            aria-label={`Play story: ${active.title}`}
            className="absolute top-0 left-1/2 h-full w-[min(100%,280px)] -translate-x-1/2 cursor-pointer focus:outline-none sm:w-[290px] md:w-[300px]"
            style={{ zIndex: 10 }}
          />
        </div>

        {/* Active story detail */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="mx-auto mt-8 max-w-lg text-center"
          >
            <div className="flex items-center justify-center gap-2">
              {active.founderHandle && (
                <span className="font-mono text-[11px] text-[var(--muted-on-dark)]">
                  {active.founderHandle.startsWith('@') ? active.founderHandle : `@${active.founderHandle}`}
                </span>
              )}
              <CategoryPill category={active.category} />
            </div>
            <h3 className="mt-2 font-sans text-[18px] font-bold leading-snug tracking-[-0.015em] text-[var(--text-on-dark)] sm:text-[20px]">
              {active.title}
            </h3>
            {active.description && (
              <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-[var(--muted-on-dark)] line-clamp-2">
                {active.description}
              </p>
            )}
            <button
              type="button"
              onClick={() => setPlaying(active)}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2 font-sans text-[13px] font-semibold text-white transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/50"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              Watch Reel
            </button>
          </motion.div>
        </AnimatePresence>

        {/* Progress dots */}
        {stories.length > 1 && (
          <div className="mt-6 flex items-center justify-center gap-1.5" role="tablist" aria-label="Story navigation">
            {stories.map((s, idx) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Story ${idx + 1}: ${s.title}`}
                type="button"
                onClick={() => { setActiveIndex(idx); setAutoRunning(false); }}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-white/50 ${idx === activeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/50'}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Video lightbox */}
      <AnimatePresence>
        {playing && (
          <VideoPlayer story={playing} onClose={() => setPlaying(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}
