import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import indiaMap from '@svg-maps/india';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { projectIndiaCoords } from '../data/ecosystemData';
import { api } from '../services/api';
import { StartupLogo } from './StartupLogo';

/**
 * STUDLYF India map.
 *
 * Geography comes from @svg-maps/india (static geometry, no API key).
 * Every marker comes from GET /api/public/map-markers, which returns only
 * PUBLISHED, admin-managed records. No records are fabricated here.
 */

const MAP_W = 612;
const MAP_H = 696;
const MIN_SCALE = 1;
const MAX_SCALE = 4;

const TYPE_STYLES = {
  startup: { color: '#3B49DF', soft: '#EEF0FC', label: 'Startup' },
  opportunity: { color: '#2F3CC8', soft: '#EEF0FC', label: 'Opportunity' },
  investor: { color: '#2530A8', soft: '#EEF0FC', label: 'Investor' },
  mentor: { color: '#3F4A5A', soft: '#F1F2F4', label: 'Mentor' },
  other: { color: '#4E5258', soft: '#F4F4F0', label: 'Location' },
};

function typeStyle(type) {
  return TYPE_STYLES[type] || TYPE_STYLES.other;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clampView(view) {
  return {
    scale: view.scale,
    tx: clamp(view.tx, MAP_W * (1 - view.scale), 0),
    ty: clamp(view.ty, MAP_H * (1 - view.scale), 0),
  };
}

function zoomAround(view, factor, localX, localY) {
  const scale = clamp(view.scale * factor, MIN_SCALE, MAX_SCALE);
  const ratio = scale / view.scale;
  return clampView({
    scale,
    tx: localX - (localX - view.tx) * ratio,
    ty: localY - (localY - view.ty) * ratio,
  });
}

/** Precomputed state geometry — reused by the base layer and focus zoom. */
const STATE_SHAPES = indiaMap.locations.map((loc) => ({ ...loc }));
const STATE_BY_ID = Object.fromEntries(STATE_SHAPES.map((loc) => [loc.id, loc]));

function stateBBox(path) {
  const numbers = path.match(/-?\d+(?:\.\d+)?/g) || [];
  const xs = [];
  const ys = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    xs.push(Number(numbers[i]));
    ys.push(Number(numbers[i + 1]));
  }
  if (!xs.length) return { cx: MAP_W / 2, cy: MAP_H / 2, w: 40, h: 40 };
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    w: Math.max(8, maxX - minX),
    h: Math.max(8, maxY - minY),
  };
}

const STATE_BBOXES = Object.fromEntries(
  STATE_SHAPES.map((loc) => [loc.id, stateBBox(loc.path)])
);

/**
 * Static geography only. Memoised so hover/marker state changes never
 * re-render 36 SVG paths.
 */
const IndiaBaseLayer = memo(function IndiaBaseLayer({
  countsByState,
  hoveredState,
  focusedState,
  onStateEnter,
  onStateLeave,
  onStateClick,
}) {
  return (
    <g>
      {STATE_SHAPES.map((loc) => {
        const count = countsByState[loc.id] || 0;
        const isActive = hoveredState === loc.id || focusedState === loc.id;
        return (
          <path
            key={loc.id}
            id={`map-state-${loc.id}`}
            d={loc.path}
            role="button"
            tabIndex={0}
            aria-label={`${loc.name}${count ? ` — ${count} mapped location${count === 1 ? '' : 's'}` : ''}`}
            onMouseEnter={() => onStateEnter(loc.id)}
            onMouseLeave={() => onStateLeave(loc.id)}
            onFocus={() => onStateEnter(loc.id)}
            onBlur={() => onStateLeave(loc.id)}
            onClick={(event) => onStateClick(loc.id, event)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onStateClick(loc.id, event);
              }
            }}
            fill={isActive ? '#EEF0FC' : '#F7F7F3'}
            stroke={isActive ? '#3B49DF' : '#DCDCD4'}
            strokeWidth={isActive ? 1.4 : 0.85}
            strokeLinejoin="round"
            className="cursor-pointer outline-none focus-visible:stroke-[#3B49DF]"
          />
        );
      })}
    </g>
  );
});

function toMapPoint(marker) {
  const lat = Number(marker.latitude);
  const lon = Number(marker.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  // India bounds. Out-of-range coordinates are ignored rather than plotted falsely.
  if (lat < 7 || lat > 36 || lon < 69 || lon > 97) return null;
  return projectIndiaCoords(lat, lon);
}

export function InteractiveIndiaMap({ onOpenFounderJoin }) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const mapGroupRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);

  const [markers, setMarkers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 });
  const [animateView, setAnimateView] = useState(true);
  const [hoveredState, setHoveredState] = useState(null);
  const [focusedState, setFocusedState] = useState(null);
  const [hoveredMarker, setHoveredMarker] = useState(null);
  const [popover, setPopover] = useState(null);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setErrorMessage('');
    api
      .getPublicMapMarkers()
      .then((data) => {
        if (!active) return;
        setMarkers(Array.isArray(data?.items) ? data.items : []);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err?.message || 'Unable to load map locations.');
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const mappedMarkers = useMemo(
    () =>
      markers
        .map((marker) => ({ ...marker, point: toMapPoint(marker) }))
        .filter((marker) => marker.point),
    [markers]
  );

  const countsByState = useMemo(() => {
    const counts = {};
    for (const marker of mappedMarkers) {
      const key = marker.stateId || marker.state;
      if (!key) continue;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [mappedMarkers]);

  const closePopover = useCallback(() => setPopover(null), []);

  useEffect(() => {
    if (!popover) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closePopover();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popover, closePopover]);

  useEffect(() => {
    const onResize = () => {
      closePopover();
      setView(clampView);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [closePopover]);

  // Native wheel listener: passive:false lets us prevent page scroll while zooming.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (event) => {
      const group = mapGroupRef.current;
      const ctm = group?.getScreenCTM();
      if (!ctm || !ctm.a) return;
      event.preventDefault();
      const localX = (event.clientX - ctm.e) / ctm.a;
      const localY = (event.clientY - ctm.f) / ctm.d;
      setAnimateView(false);
      setView((current) => zoomAround(current, event.deltaY < 0 ? 1.16 : 1 / 1.16, localX, localY));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = useCallback((event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const ctm = mapGroupRef.current?.getScreenCTM();
    dragRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      originTx: view.tx,
      originTy: view.ty,
      unitsPerPx: ctm && ctm.a ? 1 / ctm.a : MAP_W / (svgRef.current?.getBoundingClientRect().width || MAP_W),
    };
  }, [view.tx, view.ty]);

  const handlePointerMove = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag?.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    setAnimateView(false);
    setView(clampView({
      scale: view.scale,
      tx: drag.originTx + dx * drag.unitsPerPx,
      ty: drag.originTy + dy * drag.unitsPerPx,
    }));
  }, [view.scale]);

  const handlePointerUp = useCallback(() => {
    const drag = dragRef.current;
    if (drag?.moved) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  }, []);

  const zoomFromControls = useCallback((factor) => {
    setAnimateView(true);
    setView((current) => zoomAround(current, factor, MAP_W / 2, MAP_H / 2));
  }, []);

  const resetView = useCallback(() => {
    setAnimateView(true);
    setView({ scale: 1, tx: 0, ty: 0 });
    setFocusedState(null);
    setHoveredState(null);
    closePopover();
  }, [closePopover]);

  const handleStateEnter = useCallback((stateId) => {
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) return;
    setHoveredState(stateId);
  }, []);

  const handleStateLeave = useCallback((stateId) => {
    setHoveredState((current) => (current === stateId ? null : current));
  }, []);

  const handleStateClick = useCallback((stateId) => {
    if (suppressClickRef.current) return;
    const bbox = STATE_BBOXES[stateId];
    closePopover();
    if (!bbox) return;
    setAnimateView(true);
    setFocusedState(stateId);
    const scale = clamp(
      Math.min((MAP_W * 0.72) / bbox.w, (MAP_H * 0.72) / bbox.h),
      1.25,
      2.6
    );
    setView(clampView({
      scale,
      tx: MAP_W / 2 - bbox.cx * scale,
      ty: MAP_H / 2 - bbox.cy * scale,
    }));
  }, [closePopover]);

  const openMarkerPopover = useCallback((marker, event) => {
    if (suppressClickRef.current) return;
    const markerRect = event.currentTarget.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    const docked = window.innerWidth < 640;
    setPopover({
      marker,
      docked,
      x: markerRect.left - containerRect.left + markerRect.width / 2,
      y: markerRect.top - containerRect.top,
      containerW: containerRect.width,
      containerH: containerRect.height,
    });
  }, []);

  const hoveredCount = hoveredState ? countsByState[hoveredState] || 0 : 0;
  const activeType = popover ? typeStyle(popover.marker.type) : null;

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center"
      aria-busy={status === 'loading'}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        role="img"
        aria-label="Map of India showing published STUDYLF locations"
        className="h-auto max-h-[62svh] w-full max-w-[620px] touch-none select-none lg:max-h-[84svh] lg:max-w-none lg:w-auto"
        style={{ cursor: dragRef.current?.moved ? 'grabbing' : 'grab' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <g
          ref={mapGroupRef}
          style={{
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
            transformOrigin: '0 0',
            transition: animateView && !shouldReduceMotion
              ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
          }}
        >
          <IndiaBaseLayer
            countsByState={countsByState}
            hoveredState={hoveredState}
            focusedState={focusedState}
            onStateEnter={handleStateEnter}
            onStateLeave={handleStateLeave}
            onStateClick={handleStateClick}
          />

          {mappedMarkers.map((marker) => {
            const style = typeStyle(marker.type);
            const isHovered = hoveredMarker === marker.id;
            const isSelected = popover?.marker.id === marker.id;
            return (
              <g
                key={marker.id}
                data-map-marker={marker.id}
                role="button"
                tabIndex={0}
                aria-label={`${marker.name}, ${[marker.city, marker.state].filter(Boolean).join(', ')}`}
                className="cursor-pointer outline-none"
                onMouseEnter={() => setHoveredMarker(marker.id)}
                onMouseLeave={() => setHoveredMarker(null)}
                onFocus={() => setHoveredMarker(marker.id)}
                onBlur={() => setHoveredMarker(null)}
                onClick={(event) => openMarkerPopover(marker, event)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openMarkerPopover(marker, event);
                  }
                }}
              >
                <circle
                  cx={marker.point.x}
                  cy={marker.point.y}
                  r={isHovered || isSelected ? 12 : 9}
                  fill={style.soft}
                  opacity={isHovered || isSelected ? 0.95 : 0.7}
                  className="pointer-events-none transition-all duration-200"
                />
                <circle
                  cx={marker.point.x}
                  cy={marker.point.y}
                  r={isHovered || isSelected ? 6.5 : 5}
                  fill="#FFFFFF"
                  stroke={style.color}
                  strokeWidth={isHovered || isSelected ? 2.4 : 1.8}
                  className="pointer-events-none transition-all duration-200"
                />
                <circle
                  cx={marker.point.x}
                  cy={marker.point.y}
                  r={isHovered || isSelected ? 2.6 : 2}
                  fill={style.color}
                  className="pointer-events-none transition-all duration-200"
                />
              </g>
            );
          })}
        </g>
      </svg>

      {/* Count / state legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full border border-[var(--border)] bg-white/95 px-3 py-1.5 font-mono text-[10.5px] font-medium tracking-[0.1em] text-[var(--text-muted)] uppercase shadow-sm sm:bottom-4 sm:left-4">
        {status === 'loading'
          ? 'Loading locations…'
          : status === 'error'
            ? 'Locations unavailable'
            : hoveredState
              ? `${STATE_BY_ID[hoveredState]?.name || hoveredState} · ${hoveredCount}`
              : `${mappedMarkers.length} mapped ${mappedMarkers.length === 1 ? 'location' : 'locations'}`}
      </div>

      {/* Zoom controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5 sm:top-4 sm:right-4">
        <button
          type="button"
          onClick={() => zoomFromControls(1.35)}
          aria-label="Zoom in"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--text)] shadow-sm transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomFromControls(1 / 1.35)}
          aria-label="Zoom out"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--text)] shadow-sm transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label="Reset map view"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--text)] shadow-sm transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Loading / error / empty overlays */}
      <AnimatePresence>
        {status === 'loading' && (
          <motion.div
            key="map-loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-4 top-4 z-20 mx-auto w-fit rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-xs text-[var(--text-muted)] shadow-sm"
          >
            Loading published locations…
          </motion.div>
        )}
        {status === 'error' && (
          <motion.div
            key="map-error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-4 top-4 z-20 mx-auto flex w-fit items-center gap-3 rounded-lg border border-[#E7C9C9] bg-[#FFF8F8] px-3 py-2 text-xs text-[#8C3A3A] shadow-sm"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="font-semibold underline"
            >
              Retry
            </button>
          </motion.div>
        )}
        {status === 'ready' && mappedMarkers.length === 0 && (
          <motion.div
            key="map-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-4 bottom-14 z-20 mx-auto max-w-sm rounded-xl border border-[var(--border)] bg-white/95 px-5 py-4 text-center shadow-sm sm:bottom-16"
          >
            <MapPin className="mx-auto h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
            <p className="mt-2 font-serif text-lg text-[var(--text)]">No locations published yet</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Locations added in the admin portal will appear here automatically.
            </p>
            {onOpenFounderJoin && (
              <button
                type="button"
                onClick={onOpenFounderJoin}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                List a startup <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Marker preview popover */}
      <AnimatePresence>
        {popover && (
          <motion.div
            key={popover.marker.id}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label={`${popover.marker.name} preview`}
            className={
              popover.docked
                ? 'absolute inset-x-3 bottom-3 z-30 rounded-xl border border-[var(--border)] bg-white p-4 shadow-lg'
                : 'absolute z-30 w-[288px] rounded-xl border border-[var(--border)] bg-white p-4 shadow-lg'
            }
            style={
              popover.docked
                ? undefined
                : {
                    left: clamp(
                      popover.x + 16,
                      12,
                      Math.max(12, popover.containerW - 300)
                    ),
                    top: clamp(
                      popover.y - 36,
                      12,
                      Math.max(12, popover.containerH - 230)
                    ),
                  }
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <StartupLogo
                  startup={{ name: popover.marker.name, logo: '' }}
                  size="sm"
                />
                <div className="min-w-0">
                  <span
                    className="font-mono text-[10px] font-semibold tracking-[0.14em] uppercase"
                    style={{ color: activeType?.color }}
                  >
                    {activeType?.label}
                  </span>
                  <h3 className="truncate font-serif text-lg leading-tight text-[var(--text)]">
                    {popover.marker.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closePopover}
                aria-label="Close location preview"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: activeType?.color }} aria-hidden="true" />
              <span className="truncate">
                {[popover.marker.city, popover.marker.state].filter(Boolean).join(', ') || 'Location on map'}
              </span>
            </div>

            {popover.marker.category && (
              <span
                className="mt-3 inline-flex rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase"
                style={{ backgroundColor: activeType?.soft, color: activeType?.color }}
              >
                {popover.marker.category}
              </span>
            )}

            {popover.marker.description && (
              <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[var(--text-muted)]">
                {popover.marker.description}
              </p>
            )}

            {popover.marker.link && (
              <a
                href={popover.marker.link}
                target={popover.marker.link.startsWith('/') ? undefined : '_blank'}
                rel={popover.marker.link.startsWith('/') ? undefined : 'noopener noreferrer'}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                View details
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
