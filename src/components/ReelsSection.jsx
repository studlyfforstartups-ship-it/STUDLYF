import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ExternalLink, Film, Instagram, X } from 'lucide-react';
import { api, resolveApiUrl } from '../services/api';

gsap.registerPlugin(ScrollTrigger);

function videoSourceFor(story) {
  if (!story || story.mediaType === 'instagram') return null;
  return story.videoUrl || story.externalUrl || null;
}

function isInstagramStory(story) {
  return story?.mediaType === 'instagram';
}

function wrapAngleDeg(deg) {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  return d;
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function ReelsSection() {
  const scrollTrackRef = useRef(null);
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const panelRefs = useRef([]);
  const videoRefs = useRef({});

  const scrollAngleRef = useRef(0);
  const dragAngleRef = useRef(0);
  const activeIdxRef = useRef(-1);
  const hoveredIdxRef = useRef(null);
  const interactionPausedRef = useRef(false);
  const sectionVisibleRef = useRef(false);
  const dragStartRef = useRef(null);
  const didDragRef = useRef(false);
  const lastTriggerRef = useRef(null);

  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePanelIndex, setActivePanelIndex] = useState(-1);
  const [playingStoryId, setPlayingStoryId] = useState(null);
  const playingStoryIdRef = useRef(null);
  playingStoryIdRef.current = playingStoryId;
  const userPausedStoryIdRef = useRef(null);
  const [failedVideos, setFailedVideos] = useState({});
  const [modalStory, setModalStory] = useState(null);
  const [modalVideoFailed, setModalVideoFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getFounderStories()
      .then((res) => {
        if (!cancelled) {
          setStories(
            Array.isArray(res?.stories)
              ? res.stories.map((story) => ({
                  ...story,
                  videoUrl: story.videoUrl ? resolveApiUrl(story.videoUrl) : null,
                  thumbnailUrl: story.thumbnailUrl ? resolveApiUrl(story.thumbnailUrl) : null,
                }))
              : []
          );
        }
      })
      .catch(() => {
        if (!cancelled) setStories([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const total = stories.length;
  const stepDeg = total > 0 ? 360 / total : 0;
  const maxScrollDeg = total > 1 ? (total - 1) * stepDeg : 0;

  const pausePlayback = useCallback(() => {
    interactionPausedRef.current = true;
    Object.values(videoRefs.current).forEach((video) => video?.pause());
  }, []);

  // Apply 3D cylindrical transforms directly to DOM nodes (zero React re-renders per frame)
  const renderCylinder = useCallback(() => {
    const stageWidth = stageRef.current?.clientWidth || 960;
    const radius = Math.max(210, Math.min(410, Math.round(stageWidth * 0.42)));
    const combinedDeg = scrollAngleRef.current + dragAngleRef.current;

    let frontIdx = -1;
    let frontFactorMax = -1;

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
      el.inert = frontFactor < 0.35;

      if (frontFactor > frontFactorMax) {
        frontFactorMax = frontFactor;
        frontIdx = i;
      }
    }

    if (frontIdx !== activeIdxRef.current) {
      activeIdxRef.current = frontIdx;
      setActivePanelIndex(frontIdx);
      // A different story starts from a clean playback state.
      userPausedStoryIdRef.current = null;
      interactionPausedRef.current = false;
      const activeStory = stories[frontIdx];
      const shouldAutoplay =
        videoSourceFor(activeStory) &&
        sectionVisibleRef.current &&
        !modalStory &&
        !prefersReducedMotion();
      setPlayingStoryId(shouldAutoplay ? activeStory.id : null);
    }
  }, [modalStory, stories, stepDeg, total]);

  // Only the active story may play. Everything else is paused and rewound.
  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([id, video]) => {
      if (!video) return;
      if (id === playingStoryId && !interactionPausedRef.current && !modalStory) {
        video.muted = true;
        video.play().catch(() => {});
      } else {
        video.pause();
        if (id !== playingStoryId) {
          try {
            video.currentTime = 0;
          } catch {
            // Metadata may not be loaded yet.
          }
        }
      }
    });
  }, [modalStory, playingStoryId, stories]);

  // Only run the gallery when its scroll track is actually in view.
  useEffect(() => {
    const trackEl = scrollTrackRef.current;
    if (!trackEl || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        sectionVisibleRef.current = entry.isIntersecting && entry.intersectionRatio >= 0.05;
        if (!sectionVisibleRef.current) {
          setPlayingStoryId(null);
          Object.values(videoRefs.current).forEach((video) => video?.pause());
        } else {
          const activeStory = stories[activeIdxRef.current];
          const shouldAutoplay =
            videoSourceFor(activeStory) &&
            !modalStory &&
            userPausedStoryIdRef.current !== activeStory?.id &&
            !prefersReducedMotion();
          if (shouldAutoplay) {
            interactionPausedRef.current = false;
            setPlayingStoryId(activeStory.id);
          }
        }
      },
      { threshold: [0, 0.05, 0.5] }
    );
    observer.observe(trackEl);
    return () => observer.disconnect();
  }, [modalStory, stories]);

  // GSAP ScrollTrigger scrubbed 3D cylinder rotation driven by native sticky track
  useEffect(() => {
    const trackEl = scrollTrackRef.current;
    if (!trackEl || total <= 1) {
      renderCylinder();
      return undefined;
    }

    renderCylinder();
    if (prefersReducedMotion()) return undefined;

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

  // Escape closes the player and restores trigger focus
  useEffect(() => {
    if (!modalStory) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setModalStory(null);
        lastTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalStory]);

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

  const openStory = (story, idx, btnEl) => {
    if (didDragRef.current) return;
    const currentTotal = scrollAngleRef.current + dragAngleRef.current;
    const rel = wrapAngleDeg(idx * stepDeg - currentTotal);
    if (Math.abs(rel) > stepDeg * 0.45) {
      const targetDrag = idx * stepDeg - scrollAngleRef.current;
      const anim = { v: dragAngleRef.current };
      gsap.to(anim, {
        v: targetDrag,
        duration: prefersReducedMotion() ? 0 : 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          dragAngleRef.current = anim.v;
          renderCylinder();
        },
      });
      return;
    }
    lastTriggerRef.current = btnEl;
    setModalVideoFailed(false);
    setPlayingStoryId(null);
    setModalStory(story);
  };

  const handleVideoEnded = (idx) => {
    if (interactionPausedRef.current || !sectionVisibleRef.current || total <= 1) return;
    const targetDrag = ((idx + 1) % total) * stepDeg - scrollAngleRef.current;
    if (prefersReducedMotion()) {
      dragAngleRef.current = targetDrag;
      renderCylinder();
      return;
    }
    const anim = { v: dragAngleRef.current };
    gsap.to(anim, {
      v: targetDrag,
      duration: 0.6,
      ease: 'power2.inOut',
      onUpdate: () => {
        dragAngleRef.current = anim.v;
        renderCylinder();
      },
    });
  };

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

          {loading ? (
            <p className="mt-10 text-center font-sans text-[14px] text-[#777777]">
              Loading founder stories…
            </p>
          ) : total === 0 ? (
            <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] px-8 py-12 text-center">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F7F7F3] text-[#F16B45]">
                <Film className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-serif text-[24px] leading-[1.2] text-[#171717]">
                Founder Stories
              </h3>
              <p className="mt-2 font-serif text-[17px] leading-[1.45] text-[#171717]">
                Real founders. Real journeys.
              </p>
              <p className="mt-3 font-sans text-[14px] leading-[1.65] text-[#777777]">
                Stories from the people building India&apos;s next generation of startups.
              </p>
              <p className="mt-5 border-t border-[#EAEAEA] pt-5 font-sans text-[13px] font-semibold text-[#F16B45]">
                Stories will appear here as they are published.
              </p>
            </div>
          ) : (
            <>
              {/* Continuous 3D Cylindrical Rotating Gallery Stage (no arrows or dots) */}
              <div
                ref={stageRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() => {
                  // Hover is only a visual cue; it must never stop playback.
                  hoveredIdxRef.current = null;
                  renderCylinder();
                }}
                aria-label="3D Rotating Founder Stories Gallery"
                className="relative mx-auto mt-10 flex h-[430px] w-full max-w-5xl cursor-grab touch-pan-y items-center justify-center select-none sm:h-[470px]"
                style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
              >
                {stories.map((story, idx) => {
                  const isActivePanel = idx === activePanelIndex;
                  const isNearActive =
                    total <= 2 ||
                    Math.min(
                      Math.abs(idx - activePanelIndex),
                      total - Math.abs(idx - activePanelIndex)
                    ) <= 1;
                  const videoSrc = videoSourceFor(story);
                  const instagram = isInstagramStory(story);
                  const showInlineVideo = isActivePanel && videoSrc && !failedVideos[story.id];
                  const videoMissing = Boolean(failedVideos[story.id]);
                  return (
                    <div
                      key={story.id}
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
                      {showInlineVideo ? (
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#141518] shadow-[0_22px_50px_-16px_rgba(23,23,23,0.18)]"
                        >
                          <video
                            ref={(el) => {
                              videoRefs.current[story.id] = el;
                            }}
                            src={videoSrc}
                            poster={story.thumbnailUrl || undefined}
                            controls
                            autoPlay
                            muted
                            playsInline
                            preload="metadata"
                            aria-label={`Video for ${story.title}${story.founderName ? ` by ${story.founderName}` : ''}`}
                            onError={() => setFailedVideos((prev) => ({ ...prev, [story.id]: true }))}
                            onEnded={() => handleVideoEnded(idx)}
                            onPause={() => {
                              // Native controls: remember an explicit user pause.
                              if (playingStoryIdRef.current === story.id) {
                                userPausedStoryIdRef.current = story.id;
                                interactionPausedRef.current = true;
                              }
                            }}
                            onPlay={() => {
                              // A side/background video must never play.
                              if (playingStoryIdRef.current !== story.id) {
                                videoRefs.current[story.id]?.pause();
                                return;
                              }
                              userPausedStoryIdRef.current = null;
                              interactionPausedRef.current = false;
                            }}
                            className="h-full w-full object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              pausePlayback();
                              userPausedStoryIdRef.current = story.id;
                              setPlayingStoryId(null);
                            }}
                            aria-label={`Close ${story.title} player`}
                            className="absolute top-2.5 right-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-[#141518]/85 text-white transition-colors hover:border-[#F16B45] hover:text-[#F16B45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F16B45]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] p-5 shadow-[0_22px_50px_-16px_rgba(23,23,23,0.14)]">
                          {videoSrc && !videoMissing ? (
                            <video
                              ref={(el) => {
                                videoRefs.current[story.id] = el;
                              }}
                              src={videoSrc}
                              poster={story.thumbnailUrl || undefined}
                              muted
                              playsInline
                              preload={isNearActive ? 'metadata' : 'none'}
                              aria-hidden="true"
                              onError={() => setFailedVideos((prev) => ({ ...prev, [story.id]: true }))}
                              onPlay={() => videoRefs.current[story.id]?.pause()}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                            />
                          ) : story.thumbnailUrl ? (
                            <img
                              src={story.thumbnailUrl}
                              alt=""
                              loading="lazy"
                              draggable={false}
                              className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${instagram ? 'opacity-25' : 'opacity-15'}`}
                            />
                          ) : null}

                          <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
                            <span className="rounded-full border border-[#EAEAEA] bg-[#F7F7F3] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#171717] uppercase">
                              {story.startupName || story.category}
                            </span>
                            <div className="flex gap-1">
                              {(story.tags || []).slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full bg-[#FFF5F0] px-2 py-0.5 text-[10px] font-semibold text-[#F16B45]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="relative z-10 flex flex-col items-center text-center">
                            {instagram ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E1306C]/30 bg-[#FDF2F5] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.1em] text-[#B82B59] uppercase">
                                <Instagram className="h-3 w-3" /> Instagram Reel
                              </span>
                            ) : videoSrc ? (
                              <span className="inline-flex items-center rounded-full border border-[#F16B45]/30 bg-[#FFF5F0] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-[#F16B45] uppercase">
                                {story.mediaType === 'external' ? 'External video' : 'Video story'}
                              </span>
                            ) : (
                              <span className="inline-flex h-13 w-13 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F7F7F3] text-[#F16B45]">
                                <Film className="h-5 w-5" />
                              </span>
                            )}
                            {story.founderName && (
                              <p className="mt-3 text-xs font-semibold text-[#777777]">{story.founderName}</p>
                            )}
                            <h3 className="mt-1 font-serif text-lg leading-snug text-[#171717]">
                              {story.title}
                            </h3>
                          </div>

                          <div className="relative z-10">
                            {story.description && (
                              <p className="line-clamp-2 text-[12px] leading-relaxed text-[#777777]">
                                {story.description}
                              </p>
                            )}
                            {instagram && story.externalUrl ? (
                              <div className="mt-3 space-y-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => openStory(story, idx, e.currentTarget)}
                                  className="inline-flex w-full items-center justify-center rounded-lg border border-[#EAEAEA] bg-[#F7F7F3] py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#F16B45] hover:bg-[#F16B45] hover:text-white focus-visible:outline-2 focus-visible:outline-[#F16B45]"
                                >
                                  Watch Reel
                                </button>
                                <a
                                  href={story.externalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex w-full items-center justify-center gap-1 py-1 text-[11px] font-semibold text-[#B82B59] hover:underline"
                                >
                                  View on Instagram <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            ) : videoSrc ? (
                              <button
                                type="button"
                                onClick={(e) => openStory(story, idx, e.currentTarget)}
                                className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-[#EAEAEA] bg-[#F7F7F3] py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#F16B45] hover:bg-[#F16B45] hover:text-white focus-visible:outline-2 focus-visible:outline-[#F16B45]"
                              >
                                View Story
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Full-screen player for an explicitly selected story */}
              {modalStory && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={modalStory.title}
                  onClick={() => setModalStory(null)}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/75 p-4 backdrop-blur-xs"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="relative flex aspect-[9/16] max-h-[86svh] w-full max-w-[370px] flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#141518] shadow-2xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setModalStory(null);
                        lastTriggerRef.current?.focus();
                      }}
                      aria-label="Close founder story player"
                      className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#141518]/85 text-white shadow-md hover:border-[#F16B45] hover:text-[#F16B45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F16B45]"
                    >
                      <X className="h-4.5 w-4.5" />
                    </button>

                    {isInstagramStory(modalStory) ? (
                      <div className="flex h-full w-full flex-col bg-[#F7F7F3] text-[#171717]">
                        <div className="flex items-center gap-2 border-b border-[#EAEAEA] px-4 py-3 pr-14">
                          <Instagram className="h-4 w-4 text-[#B82B59]" />
                          <span className="text-[11px] font-semibold tracking-wider uppercase">Instagram Reel</span>
                        </div>
                        {modalStory.instagramEmbedUrl ? (
                          <iframe
                            title={`Instagram embed for ${modalStory.title}`}
                            src={modalStory.instagramEmbedUrl}
                            className="w-full flex-1 border-0 bg-white"
                            loading="lazy"
                            allowFullScreen
                          />
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                            <Instagram className="h-6 w-6 text-[#B82B59]" />
                            <p className="mt-3 text-xs text-[#777777]">
                              Embedded playback is unavailable for this post. Open it directly on Instagram.
                            </p>
                          </div>
                        )}
                        <div className="space-y-2 border-t border-[#EAEAEA] bg-white px-4 py-3">
                          <h3 className="font-serif text-lg leading-snug">{modalStory.title}</h3>
                          {modalStory.description && (
                            <p className="line-clamp-2 text-[11.5px] leading-relaxed text-[#777777]">
                              {modalStory.description}
                            </p>
                          )}
                          {modalStory.externalUrl && (
                            <a
                              href={modalStory.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-[#F7F7F3] py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#B82B59] hover:text-[#B82B59]"
                            >
                              View on Instagram <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    ) : !modalVideoFailed && videoSourceFor(modalStory) ? (
                      <video
                        src={videoSourceFor(modalStory)}
                        poster={modalStory.thumbnailUrl || undefined}
                        controls
                        autoPlay
                        playsInline
                        aria-label={`Video for ${modalStory.title}`}
                        onError={() => setModalVideoFailed(true)}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#F7F7F3] px-6 text-center text-[#171717]">
                        <Film className="h-6 w-6 text-[#F16B45]" />
                        <span className="mt-4 rounded-full border border-[#EAEAEA] bg-white px-3 py-1 text-[10.5px] font-semibold tracking-wider text-[#F16B45] uppercase">
                          {[modalStory.startupName, modalStory.founderName].filter(Boolean).join(' · ')}
                        </span>
                        <h3 className="mt-3 font-serif text-2xl">{modalStory.title}</h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#777777]">
                          {modalStory.description}
                        </p>
                        {modalStory.externalUrl && (
                          <a
                            href={modalStory.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-4 inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-semibold"
                          >
                            Open external video <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
