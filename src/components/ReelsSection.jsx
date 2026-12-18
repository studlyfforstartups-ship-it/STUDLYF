import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ExternalLink, Film, Play, X } from 'lucide-react';
import { REELS_DATA } from '../data/reelsData';

gsap.registerPlugin(ScrollTrigger);

function getInstagramEmbedUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const u = new URL(rawUrl);
    if (!u.hostname.includes('instagram.com')) return '';
    const match = u.pathname.match(/\/(reel|p)\/([A-Za-z0-9_-]+)/);
    if (!match) return '';
    return `https://www.instagram.com/${match[1]}/${match[2]}/embed/`;
  } catch {
    return '';
  }
}

function wrapAngleDeg(deg) {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  return d;
}

export function ReelsSection() {
  const scrollTrackRef = useRef(null);
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const panelRefs = useRef([]);
  const scrollAngleRef = useRef(0);
  const dragAngleRef = useRef(0);
  const hoveredIdxRef = useRef(null);
  const dragStartRef = useRef(null);
  const didDragRef = useRef(false);
  const lastTriggerRef = useRef(null);

  const [modalReel, setModalReel] = useState(null);
  const [playingReelId, setPlayingReelId] = useState(null);
  const playingReelIdRef = useRef(null);
  playingReelIdRef.current = playingReelId;
  const [failedPosters, setFailedPosters] = useState({});
  const [videoFailed, setVideoFailed] = useState(false);

  const reels = REELS_DATA;
  const total = reels.length;
  const stepDeg = 360 / total;
  const maxScrollDeg = (total - 1) * stepDeg;

  // Apply 3D cylindrical transforms directly to DOM nodes (zero React re-renders per frame)
  const renderCylinder = useCallback(() => {
    const stageWidth = stageRef.current?.clientWidth || 960;
    const radius = Math.max(210, Math.min(410, Math.round(stageWidth * 0.42)));
    const combinedDeg = scrollAngleRef.current + dragAngleRef.current;

    for (let i = 0; i < total; i += 1) {
      const el = panelRefs.current[i];
      if (!el) continue;

      const baseDeg = i * stepDeg;
      const relDeg = wrapAngleDeg(baseDeg - combinedDeg);
      const relRad = (relDeg * Math.PI) / 180;

      const frontFactor = Math.max(0, Math.cos(relRad));
      const tx = Math.sin(relRad) * radius;
      const tz = Math.cos(relRad) * radius - radius;
      const rotY = relDeg * 0.78;
      const isHovered = hoveredIdxRef.current === i;
      const scale = 0.72 + frontFactor * 0.34 + (isHovered ? 0.04 : 0);
      const opacity = Math.max(0.16, Math.pow(frontFactor, 0.72));
      const blurPx = frontFactor > 0.92 ? 0 : Math.min(3.2, (1 - frontFactor) * 3.2);
      const zIdx = Math.round(100 + frontFactor * 100) + (isHovered ? 5 : 0);

      el.style.transform = `translate3d(${tx.toFixed(1)}px, 0px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      el.style.zIndex = String(zIdx);
      el.style.pointerEvents = frontFactor > 0.35 ? 'auto' : 'none';

      if (playingReelIdRef.current === reels[i]?.id && frontFactor < 0.78) {
        setPlayingReelId(null);
      }
    }
  }, [reels, stepDeg, total]);

  // GSAP ScrollTrigger scrubbed 3D cylinder rotation driven by native sticky track (no DOM reparenting)
  useEffect(() => {
    const trackEl = scrollTrackRef.current;
    if (!trackEl || total <= 1) return undefined;

    renderCylinder();

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      const proxy = { angle: 0 };
      gsap.to(proxy, {
        angle: maxScrollDeg,
        ease: 'none',
        scrollTrigger: {
          trigger: trackEl,
          pin: false,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollAngleRef.current = self.progress * maxScrollDeg;
            renderCylinder();
          },
        },
      });
    }, scrollTrackRef);

    const onResize = () => renderCylinder();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      ctx.revert();
    };
  }, [maxScrollDeg, renderCylinder, total]);

  // Smooth mouse-wheel nudge over the 3D cylinder (releases page scroll cleanly at ends)
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || total <= 1) return undefined;

    const onWheel = (e) => {
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 6) return;

      const currentTotal = scrollAngleRef.current + dragAngleRef.current;
      const atStart = currentTotal <= 1 && delta < 0;
      const atEnd = currentTotal >= maxScrollDeg - 1 && delta > 0;
      if (atStart || atEnd) return;

      // Allow smooth pinned page scroll OR adjust local rotation subtly when wheeling horizontally
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        dragAngleRef.current = Math.max(
          -scrollAngleRef.current,
          Math.min(maxScrollDeg - scrollAngleRef.current, dragAngleRef.current + e.deltaX * 0.25)
        );
        renderCylinder();
      }
    };

    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, [maxScrollDeg, renderCylinder, total]);

  // Escape closes lazy-loaded Reel modal and restores trigger focus
  useEffect(() => {
    if (!modalReel) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setModalReel(null);
        lastTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalReel]);

  const handlePointerDown = (e) => {
    didDragRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startDragAngle: dragAngleRef.current,
    };
  };

  const handlePointerMove = (e) => {
    const st = dragStartRef.current;
    if (!st) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
      didDragRef.current = true;
      dragAngleRef.current = st.startDragAngle - dx * 0.35;
      renderCylinder();
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 0);
  };

  const openModal = (reel, idx, btnEl) => {
    if (didDragRef.current) return;
    const currentTotal = scrollAngleRef.current + dragAngleRef.current;
    const rel = wrapAngleDeg(idx * stepDeg - currentTotal);
    if (Math.abs(rel) > stepDeg * 0.45) {
      // Smoothly rotate clicked side panel to foreground center
      const targetDrag = idx * stepDeg - scrollAngleRef.current;
      const anim = { v: dragAngleRef.current };
      gsap.to(anim, {
        v: targetDrag,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          dragAngleRef.current = anim.v;
          renderCylinder();
        },
      });
      return;
    }
    lastTriggerRef.current = btnEl;
    setVideoFailed(false);
    setPlayingReelId(reel.id);
  };

  const modalEmbedUrl = modalReel ? getInstagramEmbedUrl(modalReel.instagramUrl) : '';

  return (
    <div ref={scrollTrackRef} className="relative min-h-[230svh] bg-[var(--bg)]">
      <section
        ref={sectionRef}
        data-nav-section="reels"
        aria-labelledby="reels-heading"
        className="sticky top-0 flex min-h-[100svh] flex-col justify-center overflow-hidden border-b border-[var(--border)] bg-[var(--bg)] py-14 text-[var(--text)] sm:py-20"
      >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered Header */}
        <div className="mx-auto max-w-2xl text-center">
          <span
            id="reels"
            className="studylf-section-anchor inline-block text-xs font-semibold tracking-[0.16em] text-[#F16B45] uppercase"
          >
            Founder Stories
          </span>
          <h2
            id="reels-heading"
            className="mt-2 font-serif text-[32px] leading-[1.12] text-[#171717] sm:text-[42px]"
          >
            Stories Behind the Startups
          </h2>
          <p className="mt-3 font-sans text-[15px] leading-[1.62] text-[#777777]">
            Discover ideas, founders, innovations, and opportunities shaping India&apos;s startup
            ecosystem.
          </p>
        </div>

        {/* Continuous 3D Cylindrical Rotating Gallery Stage (no arrows or dots) */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="3D Rotating Startup Stories Gallery"
          className="relative mx-auto mt-10 flex h-[430px] w-full max-w-5xl cursor-grab touch-pan-y items-center justify-center select-none sm:h-[470px]"
          style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
        >
          {reels.map((reel, idx) => {
            const posterMissing = Boolean(failedPosters[reel.id]);
            const isPlayingInline = playingReelId === reel.id;
            const inlineEmbedUrl = isPlayingInline ? getInstagramEmbedUrl(reel.instagramUrl) : '';
            return (
              <div
                key={reel.id}
                ref={(el) => {
                  panelRefs.current[idx] = el;
                }}
                onMouseEnter={() => {
                  hoveredIdxRef.current = idx;
                  renderCylinder();
                }}
                onMouseLeave={() => {
                  if (hoveredIdxRef.current === idx) hoveredIdxRef.current = null;
                  renderCylinder();
                }}
                className="absolute aspect-[9/14] w-[245px] transition-[filter] duration-150 will-change-transform sm:w-[285px]"
              >
                {isPlayingInline ? (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] shadow-[0_22px_50px_-16px_rgba(23,23,23,0.18)]"
                  >
                    <button
                      type="button"
                      onClick={() => setPlayingReelId(null)}
                      aria-label={`Close ${reel.title} player`}
                      className="absolute top-2.5 right-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-white/95 text-[#171717] shadow-sm transition-colors hover:border-[#F16B45] hover:text-[#F16B45]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    {inlineEmbedUrl ? (
                      <iframe
                        src={inlineEmbedUrl}
                        title={reel.title}
                        className="h-full w-full flex-1 border-0 bg-white"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
                        <p className="font-serif text-lg text-[#171717]">{reel.title}</p>
                        <p className="mt-2 text-xs text-[#777777]">{reel.description}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-[#EAEAEA] bg-[#F7F7F3] px-3 py-2">
                      <span className="truncate text-[11px] font-semibold text-[#171717]">
                        {reel.founderName}
                      </span>
                      {reel.instagramUrl && (
                        <a
                          href={reel.instagramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#F16B45] hover:underline"
                        >
                          <span>Instagram</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] p-5 shadow-[0_22px_50px_-16px_rgba(23,23,23,0.14)]">
                    {reel.poster && !posterMissing && (
                      <img
                        src={reel.poster}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        draggable={false}
                        onError={() =>
                          setFailedPosters((prev) => ({ ...prev, [reel.id]: true }))
                        }
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
                      />
                    )}

                    {/* Top Labels: Startup Name & Industry Tags */}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
                      <span className="rounded-full border border-[#EAEAEA] bg-[#F7F7F3] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#171717] uppercase">
                        {reel.startupName}
                      </span>
                      <div className="flex gap-1">
                        {(reel.tags || []).slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#FFF5F0] px-2 py-0.5 text-[10px] font-semibold text-[#F16B45]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Center Orange Play Trigger, Founder & Title */}
                    <div className="relative z-10 flex flex-col items-center text-center">
                      <button
                        type="button"
                        onClick={(e) => openModal(reel, idx, e.currentTarget)}
                        aria-label={`Play Reel: ${reel.title}`}
                        className="inline-flex h-13 w-13 items-center justify-center rounded-full bg-[#F16B45] text-white shadow-md transition-transform hover:scale-105 hover:bg-[#E05832] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F16B45]"
                      >
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </button>
                      <p className="mt-3 text-xs font-semibold text-[#777777]">{reel.founderName}</p>
                      <h3 className="mt-1 font-serif text-lg leading-snug text-[#171717]">
                        {reel.title}
                      </h3>
                    </div>

                    {/* Bottom Story Description & View Reel Button */}
                    <div className="relative z-10">
                      <p className="line-clamp-2 text-[12px] leading-relaxed text-[#777777]">
                        {reel.description}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => openModal(reel, idx, e.currentTarget)}
                        className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-[#EAEAEA] bg-[#F7F7F3] py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#F16B45] hover:bg-[#F16B45] hover:text-white"
                      >
                        View Reel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lazy-Loaded 9:16 Reel / Official Instagram Embed Modal */}
      {modalReel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalReel.title}
          onClick={() => setModalReel(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex aspect-[9/16] max-h-[86svh] w-full max-w-[370px] flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                setModalReel(null);
                lastTriggerRef.current?.focus();
              }}
              aria-label="Close reel player"
              className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#EAEAEA] bg-white text-[#171717] shadow-md hover:border-[#F16B45] hover:text-[#F16B45]"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            {modalEmbedUrl ? (
              <iframe
                src={modalEmbedUrl}
                title={modalReel.title}
                className="h-full w-full border-0 bg-white"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : !videoFailed && modalReel.video ? (
              <video
                src={modalReel.video}
                controls
                autoPlay
                playsInline
                onError={() => setVideoFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#F7F7F3] px-6 text-center text-[#171717]">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F16B45]">
                  <Film className="h-6 w-6 text-white" />
                </div>
                <span className="mt-4 rounded-full border border-[#EAEAEA] bg-white px-3 py-1 text-[10.5px] font-semibold tracking-wider text-[#F16B45] uppercase">
                  {modalReel.startupName} · {modalReel.founderName}
                </span>
                <h3 className="mt-3 font-serif text-2xl">{modalReel.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#777777]">
                  {modalReel.description}
                </p>
                <p className="mt-4 text-[11px] text-[#777777]">
                  Add an official Instagram Reel URL or local file in{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 text-[#171717]">src/data/reelsData.js</code>.
                </p>
                {modalReel.instagramUrl && (
                  <a
                    href={modalReel.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F16B45] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <span>Open on Instagram</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
