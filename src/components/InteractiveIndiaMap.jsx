import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import indiaMap from '@svg-maps/india';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  computePopularityScore,
  FUNDING_STAGES,
  HUB_CORRIDORS,
  projectIndiaCoords,
  STARTUP_CATEGORIES,
  STATE_HUB_METADATA,
} from '../data/ecosystemData';
import { useStartupDiscoverySequence } from '../hooks/useStartupDiscoverySequence';
import { StartupLogo } from './StartupLogo';
import { StartupCard } from './StartupCard';

const VIEWBOX_X = -18;
const VIEWBOX_Y = -14;
const VIEWBOX_W = 648;
const VIEWBOX_H = 724;

function getPathBBox(d) {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) || [];
  let cx = 0,
    cy = 0,
    cmd = 'M',
    i = 0;
  const upd = (x, y) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      cx = +tokens[i++];
      cy = +tokens[i++];
      upd(cx, cy);
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'm' || cmd === 'l') {
      cx += +tokens[i++];
      cy += +tokens[i++];
      upd(cx, cy);
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'H') {
      cx = +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'h') {
      cx += +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'V') {
      cy = +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'v') {
      cy += +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'C') {
      upd(+tokens[i++], +tokens[i++]);
      upd(+tokens[i++], +tokens[i++]);
      cx = +tokens[i++];
      cy = +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'c') {
      upd(cx + +tokens[i++], cy + +tokens[i++]);
      upd(cx + +tokens[i++], cy + +tokens[i++]);
      cx += +tokens[i++];
      cy += +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 'S' || cmd === 'Q') {
      upd(+tokens[i++], +tokens[i++]);
      cx = +tokens[i++];
      cy = +tokens[i++];
      upd(cx, cy);
    } else if (cmd === 's' || cmd === 'q') {
      upd(cx + +tokens[i++], cy + +tokens[i++]);
      cx += +tokens[i++];
      cy += +tokens[i++];
      upd(cx, cy);
    } else {
      i++;
    }
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function buildCorridorPath(a, b, idx) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const bend = (idx % 2 === 0 ? 1 : -1) * 0.14;
  return `M ${a.x} ${a.y} Q ${(mx - dy * bend).toFixed(1)} ${(my + dx * bend).toFixed(1)} ${b.x} ${b.y}`;
}

// Precompute static geographical paths & bounding boxes once at module load
const STATIC_STATE_LOCATIONS = indiaMap.locations.map((loc) => ({
  ...loc,
  bbox: getPathBBox(loc.path),
}));

const STATE_BY_ID = Object.fromEntries(STATIC_STATE_LOCATIONS.map((loc) => [loc.id, loc]));

const HUB_COORDS = Object.fromEntries(
  Object.entries(STATE_HUB_METADATA).map(([id, meta]) => [
    id,
    projectIndiaCoords(meta.lat, meta.lon),
  ])
);

function resolveStartupMapPoint(startup) {
  const stateId = startup?.stateId;
  if (!stateId) return null;
  const hubMeta = STATE_HUB_METADATA[stateId];
  const hubPt = HUB_COORDS[stateId];
  if (hubMeta && hubPt) {
    return { x: hubPt.x, y: hubPt.y, accent: hubMeta.accent || '#3B49DF' };
  }
  const stateLoc = STATE_BY_ID[stateId];
  if (stateLoc?.bbox) {
    return { x: stateLoc.bbox.cx, y: stateLoc.bbox.cy, accent: '#3B49DF' };
  }
  return null;
}

const CHAKRA_CENTER = { x: 222, y: 405, r: 44 };
const CHAKRA_SPOKES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i * Math.PI * 2) / 24;
  return {
    x1: CHAKRA_CENTER.x + Math.cos(angle) * 7,
    y1: CHAKRA_CENTER.y + Math.sin(angle) * 7,
    x2: CHAKRA_CENTER.x + Math.cos(angle) * (CHAKRA_CENTER.r - 3),
    y2: CHAKRA_CENTER.y + Math.sin(angle) * (CHAKRA_CENTER.r - 3),
  };
});

/**
 * Memoized static base layer of India map: never re-renders on hover state changes!
 */
const StaticIndiaBaseLayer = memo(function StaticIndiaBaseLayer({
  countsByState,
  onStateEnter,
  onStateLeave,
  onStateClick,
}) {
  return (
    <>
      {/* Extruded 3D depth silhouette (zero expensive SVG blur filter) */}
      <g transform="translate(3.5, 5.5)" opacity="0.48" pointerEvents="none" aria-hidden="true">
        {STATIC_STATE_LOCATIONS.map((loc) => (
          <path key={`depth-${loc.id}`} d={loc.path} fill="#DCDCD4" />
        ))}
      </g>

      {/* Subtle architectural Chakra watermark */}
      <g opacity="0.035" pointerEvents="none" aria-hidden="true">
        <circle
          cx={CHAKRA_CENTER.x}
          cy={CHAKRA_CENTER.y}
          r={CHAKRA_CENTER.r}
          fill="none"
          stroke="#0E1012"
          strokeWidth="1.2"
        />
        <circle cx={CHAKRA_CENTER.x} cy={CHAKRA_CENTER.y} r="5.5" fill="#0E1012" />
        {CHAKRA_SPOKES.map((s, i) => (
          <line
            key={`spoke-${i}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="#0E1012"
            strokeWidth="0.9"
          />
        ))}
      </g>

      {/* 36 stable state paths with O(1) delegated-friendly handlers */}
      <g>
        {STATIC_STATE_LOCATIONS.map((loc) => {
          const count = countsByState[loc.id] || 0;
          const hasData = count > 0;
          return (
            <path
              key={loc.id}
              id={`hero-state-${loc.id}`}
              data-state-id={loc.id}
              data-state-name={loc.name}
              d={loc.path}
              role="button"
              tabIndex={0}
              aria-label={`${loc.name}${hasData ? ` — ${count} startups` : ''}`}
              onMouseEnter={() => onStateEnter(loc.id)}
              onMouseLeave={() => onStateLeave(loc.id)}
              onClick={() => onStateClick(loc.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onStateClick(loc.id);
                }
              }}
              fill={hasData ? '#FFFFFF' : '#EAEAE4'}
              stroke={hasData ? 'rgba(14, 16, 18, 0.34)' : 'rgba(14, 16, 18, 0.18)'}
              strokeWidth={hasData ? 1.1 : 0.85}
              strokeLinejoin="round"
              className="cursor-pointer focus:outline-none"
            />
          );
        })}
      </g>
    </>
  );
});

/**
 * Memoized static corridors & state hub markers (zero re-render on hover!)
 */
const StaticHubsAndCorridors = memo(function StaticHubsAndCorridors({
  countsByState,
  shouldReduceMotion,
  hoveredState,
  onStateEnter,
  onStateLeave,
  onStateClick,
}) {
  const hubCoords = HUB_COORDS;

  const corridorPaths = useMemo(
    () =>
      HUB_CORRIDORS.map(([fromId, toId], idx) => {
        const a = hubCoords[fromId];
        const b = hubCoords[toId];
        if (!a || !b) return null;
        return {
          id: `${fromId}-${toId}`,
          fromId,
          toId,
          d: buildCorridorPath(a, b, idx),
          accent: idx % 2 === 0 ? '#3B49DF' : '#141518',
          delay: (idx * 0.4) % 3,
          duration: 3.6 + (idx % 3) * 0.7,
        };
      }).filter(Boolean),
    [hubCoords]
  );

  return (
    <>
      {/* Connecting ecosystem corridor arcs */}
      <g fill="none" pointerEvents="none" aria-hidden="true">
        {corridorPaths.map((arc, idx) =>
          shouldReduceMotion ? (
            <path
              key={`base-arc-${arc.id}`}
              d={arc.d}
              stroke="#2F3CC8"
              strokeOpacity="0.16"
              strokeWidth="1.05"
              strokeDasharray="3 3"
            />
          ) : (
            <motion.path
              key={`base-arc-${arc.id}`}
              d={arc.d}
              stroke="#2F3CC8"
              strokeWidth="1.05"
              strokeDasharray="3 3"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.18 }}
              transition={{
                duration: 0.65,
                delay: 0.45 + idx * 0.05,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          )
        )}

        {!shouldReduceMotion &&
          corridorPaths.map((arc) => (
            <motion.path
              key={`pulse-${arc.id}`}
              d={arc.d}
              stroke={arc.accent}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="24 180"
              initial={{ strokeDashoffset: 204, opacity: 0 }}
              animate={{
                strokeDashoffset: [204, 0],
                opacity: [0, 0.8, 0.8, 0],
              }}
              transition={{
                duration: arc.duration,
                delay: 1.0 + arc.delay,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          ))}
      </g>

      {/* Geographic hub markers & readable state labels with leader lines */}
      <g>
        {Object.values(STATE_HUB_METADATA)
          .filter((meta) => (countsByState[meta.id] || 0) > 0)
          .map((meta, pinIdx) => {
            const pt = hubCoords[meta.id];
            const isHovered = hoveredState === meta.id;
            const showLabel = meta.showLabel !== false && Boolean(meta.labelOffset);
            const hasLeader =
              showLabel && Math.hypot(meta.labelOffset.dx, meta.labelOffset.dy) > 16;
            const lx = showLabel ? pt.x + meta.labelOffset.dx * 0.72 : pt.x;
            const ly = showLabel ? pt.y + meta.labelOffset.dy * 0.72 : pt.y;
            return (
              <motion.g
                key={`hub-${meta.id}`}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0 }}
                animate={shouldReduceMotion ? undefined : { opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.38,
                  delay: shouldReduceMotion ? 0 : 0.25 + Math.min(pinIdx, 14) * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformOrigin: `${pt.x}px ${pt.y}px` }}
                onMouseEnter={() => onStateEnter(meta.id)}
                onMouseLeave={() => onStateLeave(meta.id)}
                onClick={() => onStateClick(meta.id)}
                className="cursor-pointer"
              >
                {showLabel && !shouldReduceMotion && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="10"
                    fill="#3B49DF"
                    opacity="0.16"
                    className="animate-ping pointer-events-none"
                    style={{ transformOrigin: `${pt.x}px ${pt.y}px`, animationDuration: '3.2s' }}
                  />
                )}
                {hasLeader && (
                  <line
                    x1={pt.x}
                    y1={pt.y}
                    x2={lx}
                    y2={ly}
                    stroke="#3B49DF"
                    strokeOpacity="0.45"
                    strokeWidth="1.1"
                    className="pointer-events-none"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={showLabel ? (isHovered ? 7.5 : 5.5) : isHovered ? 5.2 : 3.2}
                  fill="#FFFFFF"
                  stroke="#3B49DF"
                  strokeWidth={showLabel ? (isHovered ? 2.2 : 1.9) : isHovered ? 1.9 : 1.4}
                  className="transition-all duration-200"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={showLabel ? (isHovered ? 3 : 2.3) : isHovered ? 2.2 : 1.4}
                  fill="#3B49DF"
                />
                {showLabel && (
                  <text
                    x={pt.x + meta.labelOffset.dx}
                    y={pt.y + meta.labelOffset.dy}
                    textAnchor={meta.labelOffset.anchor}
                    className="pointer-events-none fill-[#0E1012]/90 font-sans text-[13.5px] font-semibold"
                    style={{
                      paintOrder: 'stroke',
                      stroke: '#FFFFFF',
                      strokeWidth: '3.8px',
                      strokeLinejoin: 'round',
                    }}
                  >
                    {meta.name}
                  </text>
                )}
              </motion.g>
            );
          })}
      </g>
    </>
  );
});

export function InteractiveIndiaMap({
  startups,
  savedIds,
  viewCounts,
  onToggleSave,
  onViewDetails,
  onOpenFounderJoin,
  autoPlay = true,
  isDetailOpen = false,
}) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const cachedSvgRectRef = useRef(null);
  const floatingCardRef = useRef(null);
  const hoverCloseTimer = useRef(null);
  const rafRef = useRef(null);
  const isPointerOverCard = useRef(false);
  const isPointerOverStateId = useRef(null);

  const [hoveredState, setHoveredState] = useState(null);
  const [selectedState, setSelectedState] = useState(null);
  const [isAutoCardHeld, setIsAutoCardHeld] = useState(false);
  const [cardTransform, setCardTransform] = useState({ x: 0, y: 0, visible: false });
  const [autoCardPos, setAutoCardPos] = useState({ x: 0, y: 0, ready: false });

  // Panel filter state
  const [panelSearch, setPanelSearch] = useState('');
  const [panelCategory, setPanelCategory] = useState('All');
  const [panelStage, setPanelStage] = useState('All Stages');
  const [panelSort, setPanelSort] = useState('popular');

  // Cache grouped startups & counts so hover never scans arrays
  const { startupsByState, countsByState } = useMemo(() => {
    const grouped = {};
    const counts = {};
    for (const s of startups) {
      if (!s.stateId) continue;
      if (!grouped[s.stateId]) grouped[s.stateId] = [];
      grouped[s.stateId].push(s);
    }
    for (const stId of Object.keys(grouped)) {
      grouped[stId].sort(
        (a, b) =>
          computePopularityScore(b, savedIds, viewCounts) -
          computePopularityScore(a, savedIds, viewCounts)
      );
      counts[stId] = grouped[stId].length;
    }
    return { startupsByState: grouped, countsByState: counts };
  }, [startups, savedIds, viewCounts]);

  const refreshSvgRect = useCallback(() => {
    if (svgRef.current) {
      cachedSvgRectRef.current = svgRef.current.getBoundingClientRect();
    }
  }, []);

  useEffect(() => {
    refreshSvgRect();
    const onResizeOrScroll = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(refreshSvgRect);
    };
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [refreshSvgRect]);

  const cancelCloseTimer = useCallback(() => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  }, []);

  const scheduleCloseIfOutside = useCallback(() => {
    cancelCloseTimer();
    hoverCloseTimer.current = setTimeout(() => {
      if (!isPointerOverCard.current && !isPointerOverStateId.current) {
        setHoveredState(null);
      }
    }, 130);
  }, [cancelCloseTimer]);

  const positionCardForState = useCallback(
    (stateId) => {
      if (!stateId || selectedState) return;
      const loc = STATE_BY_ID[stateId];
      if (!loc) return;

      if (!cachedSvgRectRef.current && svgRef.current) {
        cachedSvgRectRef.current = svgRef.current.getBoundingClientRect();
      }
      const svgRect = cachedSvgRectRef.current;
      if (!svgRect || svgRect.width === 0) return;

      const scaleX = svgRect.width / VIEWBOX_W;
      const scaleY = svgRect.height / VIEWBOX_H;

      const { bbox } = loc;
      const stateLeftPx = svgRect.left + (bbox.minX - VIEWBOX_X) * scaleX;
      const stateRightPx = svgRect.left + (bbox.maxX - VIEWBOX_X) * scaleX;
      const stateCenterYPx = svgRect.top + (bbox.cy - VIEWBOX_Y) * scaleY;

      const count = Math.min(3, countsByState[stateId] || 0);
      const hasStartups = count > 0;
      const cardW = hasStartups ? Math.min(336, window.innerWidth - 24) : 248;
      const cardH = hasStartups ? 148 + count * 78 : 88;
      const gap = 14;

      let x = stateRightPx + gap;
      if (x + cardW > window.innerWidth - 16) {
        x = stateLeftPx - cardW - gap;
      }
      x = Math.max(12, Math.min(x, window.innerWidth - cardW - 12));

      let y = stateCenterYPx - cardH * 0.45;
      y = Math.max(12, Math.min(y, window.innerHeight - cardH - 12));

      setCardTransform({ x: Math.round(x), y: Math.round(y), visible: true });
    },
    [countsByState, selectedState]
  );

  const handleStateEnter = useCallback(
    (stateId) => {
      if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
        return;
      }
      isPointerOverStateId.current = stateId;
      cancelCloseTimer();
      setHoveredState(stateId);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => positionCardForState(stateId));
    },
    [cancelCloseTimer, positionCardForState]
  );

  const handleStateLeave = useCallback(
    (stateId) => {
      if (isPointerOverStateId.current === stateId) {
        isPointerOverStateId.current = null;
      }
      scheduleCloseIfOutside();
    },
    [scheduleCloseIfOutside]
  );

  const handleStateClick = useCallback(
    (stateId) => {
      cancelCloseTimer();
      isPointerOverStateId.current = null;
      isPointerOverCard.current = false;
      setHoveredState(null);
      setSelectedState(stateId);
    },
    [cancelCloseTimer]
  );

  useEffect(() => {
    setPanelSearch('');
    setPanelCategory('All');
    setPanelStage('All Stages');
    setPanelSort('popular');
  }, [selectedState]);

  useEffect(() => {
    if (!selectedState) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedState]);

  // Refine vertical clamp once actual floating card height renders
  useEffect(() => {
    if (!hoveredState || !floatingCardRef.current || selectedState) return;
    const h = floatingCardRef.current.offsetHeight;
    if (h > 0 && cardTransform.y + h > window.innerHeight - 12) {
      setCardTransform((prev) => ({
        ...prev,
        y: Math.max(12, window.innerHeight - h - 12),
      }));
    }
  }, [hoveredState, cardTransform.y, selectedState]);

  const activeHoverLoc = hoveredState ? STATE_BY_ID[hoveredState] : null;
  const activeHoverStartups = hoveredState ? startupsByState[hoveredState] || [] : [];
  const topHoverStartups = activeHoverStartups.slice(0, 3);

  const selectedLoc = selectedState ? STATE_BY_ID[selectedState] : null;
  const selectedStartups = selectedState ? startupsByState[selectedState] || [] : [];

  const filteredPanelStartups = useMemo(() => {
    const q = panelSearch.trim().toLowerCase();
    const list = selectedStartups.filter((item) => {
      const matchCat = panelCategory === 'All' || item.category === panelCategory;
      const matchStage = panelStage === 'All Stages' || item.stage === panelStage;
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.industry.toLowerCase().includes(q) ||
        item.headquarters.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q);
      return matchCat && matchStage && matchQ;
    });

    const sorted = [...list];
    if (panelSort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (panelSort === 'stage') {
      const order = { 'Pre-Seed': 1, Seed: 2, 'Series A': 3, 'Growth / Public': 4 };
      sorted.sort((a, b) => (order[a.stage] || 9) - (order[b.stage] || 9));
    } else {
      sorted.sort(
        (a, b) =>
          computePopularityScore(b, savedIds, viewCounts) -
          computePopularityScore(a, savedIds, viewCounts)
      );
    }
    return sorted;
  }, [selectedStartups, panelSearch, panelCategory, panelStage, panelSort, savedIds, viewCounts]);

  const activeHighlightId = selectedState || hoveredState;
  const activeHighlightLoc = activeHighlightId ? STATE_BY_ID[activeHighlightId] : null;
  const activeHighlightAccent =
    (activeHighlightId && STATE_HUB_METADATA[activeHighlightId]?.accent) || '#281058';

  const isUserInteracting = Boolean(hoveredState || selectedState || isDetailOpen);

  const {
    activeStartup: autoStartup,
    activePoint: autoPoint,
    phase: autoPhase,
  } = useStartupDiscoverySequence({
    startups,
    resolvePoint: resolveStartupMapPoint,
    paused: isUserInteracting,
    holdCurrent: isAutoCardHeld,
    reducedMotion: Boolean(shouldReduceMotion),
    enabled: autoPlay,
  });

  const autoStateLoc = autoStartup?.stateId ? STATE_BY_ID[autoStartup.stateId] : null;

  const updateAutoCardPosition = useCallback(() => {
    if (!autoPoint || !containerRef.current || !svgRef.current) {
      setAutoCardPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const svgRect = svgRef.current.getBoundingClientRect();
    if (!containerRect.width || !svgRect.width) return;

    const svgOffsetX = svgRect.left - containerRect.left;
    const svgOffsetY = svgRect.top - containerRect.top;

    const markerX = svgOffsetX + ((autoPoint.x - VIEWBOX_X) / VIEWBOX_W) * svgRect.width;
    const markerY = svgOffsetY + ((autoPoint.y - VIEWBOX_Y) / VIEWBOX_H) * svgRect.height;

    const isLargeDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    const cardW = isLargeDesktop ? 276 : 256;
    const cardH = 128;
    const gap = 16;

    let x = markerX + gap;
    if (x + cardW > containerRect.width - 8) {
      x = markerX - cardW - gap;
    }
    x = Math.max(8, Math.min(x, Math.max(8, containerRect.width - cardW - 8)));

    let y = markerY - cardH * 0.48;
    y = Math.max(8, Math.min(y, Math.max(8, containerRect.height - cardH - 8)));

    setAutoCardPos({ x: Math.round(x), y: Math.round(y), ready: true });
  }, [autoPoint]);

  useEffect(() => {
    if (!autoStartup || !autoPoint || isUserInteracting) {
      setIsAutoCardHeld(false);
      return undefined;
    }
    const raf = requestAnimationFrame(updateAutoCardPosition);
    window.addEventListener('resize', updateAutoCardPosition, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateAutoCardPosition);
    };
  }, [autoStartup, autoPoint, isUserInteracting, updateAutoCardPosition]);

  const showAutoCard = Boolean(
    autoStartup && autoPoint && !isUserInteracting && (autoPhase === 'card' || autoPhase === 'fade')
  );
  const autoFading = autoPhase === 'fade';

  return (
    <motion.div
      ref={containerRef}
      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
      animate={shouldReduceMotion ? undefined : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex h-full w-full flex-col items-center justify-center"
    >
      <svg
        ref={svgRef}
        viewBox={`${VIEWBOX_X} ${VIEWBOX_Y} ${VIEWBOX_W} ${VIEWBOX_H}`}
        role="img"
        aria-label="Interactive geographical map of India startup ecosystem"
        className="relative h-auto max-h-[52svh] w-full max-w-full overflow-hidden drop-shadow-[0_14px_28px_rgba(32,8,13,0.08)] select-none sm:max-h-[60svh] sm:overflow-visible lg:h-[78svh] lg:max-h-[82svh] lg:w-auto"
      >
        <defs>
          <linearGradient id="india-surfaceGrad" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#EEF0FC" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EEF0FC" />
          </linearGradient>
        </defs>

        {/* Memoized static base states (never re-renders on hover!) */}
        <StaticIndiaBaseLayer
          countsByState={countsByState}
          onStateEnter={handleStateEnter}
          onStateLeave={handleStateLeave}
          onStateClick={handleStateClick}
        />

        {/* Automated startup state tint & pulsing marker (yields to active user interaction) */}
        {autoStartup && autoPoint && !activeHighlightLoc && !isUserInteracting && (
          <g pointerEvents="none">
            {autoStateLoc && (
              <motion.path
                key={`auto-state-${autoStartup.id}`}
                d={autoStateLoc.path}
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: autoFading ? 0 : 1 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                fill="#EEF0FC"
                fillOpacity="0.85"
                stroke="#3B49DF"
                strokeWidth="1.2"
                strokeOpacity="0.7"
                strokeLinejoin="round"
              />
            )}

            {!shouldReduceMotion && !autoFading && (
              <motion.circle
                key={`auto-pulse-${autoStartup.id}`}
                cx={autoPoint.x}
                cy={autoPoint.y}
                r={6}
                fill="none"
                stroke="#3B49DF"
                strokeWidth="1.25"
                initial={{ scale: 0.9, opacity: 0.45 }}
                animate={{ scale: 2.9, opacity: 0 }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                style={{ transformOrigin: `${autoPoint.x}px ${autoPoint.y}px` }}
              />
            )}

            <motion.g
              key={`auto-pin-${autoStartup.id}`}
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.65 }}
              animate={
                shouldReduceMotion
                  ? { opacity: autoFading ? 0 : 1 }
                  : { opacity: autoFading ? 0 : 1, scale: autoFading ? 0.85 : 1 }
              }
              transition={{ duration: shouldReduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: `${autoPoint.x}px ${autoPoint.y}px` }}
            >
              <circle
                cx={autoPoint.x}
                cy={autoPoint.y}
                r="6.2"
                fill="#FFFFFF"
                stroke="#3B49DF"
                strokeWidth="1.9"
              />
              <circle cx={autoPoint.x} cy={autoPoint.y} r="2.6" fill="#3B49DF" />
            </motion.g>
          </g>
        )}

        {/* Lightweight GPU-friendly elevated highlight overlay (no SVG blur filter lag!) */}
        {activeHighlightLoc && (
          <g pointerEvents="none">
            <path
              d={activeHighlightLoc.path}
              transform="translate(1.5, 2)"
              fill={activeHighlightAccent}
              fillOpacity="0.14"
            />
            <path
              d={activeHighlightLoc.path}
              transform="translate(0, -2.5)"
              fill={activeHighlightAccent === '#D83290' || activeHighlightAccent === '#E87048' ? '#FCECF5' : '#F3ECFB'}
              stroke={activeHighlightAccent}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {!STATE_HUB_METADATA[activeHighlightLoc.id] && (
              <g transform="translate(0, -2.5)">
                <circle
                  cx={activeHighlightLoc.bbox.cx}
                  cy={activeHighlightLoc.bbox.cy}
                  r="7.5"
                  fill={activeHighlightAccent}
                  fillOpacity="0.2"
                />
                <circle
                  cx={activeHighlightLoc.bbox.cx}
                  cy={activeHighlightLoc.bbox.cy}
                  r="3.5"
                  fill="#FFFFFF"
                  stroke={activeHighlightAccent}
                  strokeWidth="1.7"
                />
              </g>
            )}
          </g>
        )}

        {/* Memoized static corridor lines & hub markers */}
        <StaticHubsAndCorridors
          countsByState={countsByState}
          shouldReduceMotion={shouldReduceMotion}
          hoveredState={hoveredState}
          onStateEnter={handleStateEnter}
          onStateLeave={handleStateLeave}
          onStateClick={handleStateClick}
        />
      </svg>

      {/* Automated discovery compact card: Desktop & Tablet (positioned near active marker) */}
      <AnimatePresence>
        {showAutoCard && autoCardPos.ready && (
          <motion.button
            key={`auto-card-desktop-${autoStartup.id}`}
            type="button"
            onClick={() => {
              setIsAutoCardHeld(false);
              onViewDetails?.(autoStartup);
            }}
            onMouseEnter={() => setIsAutoCardHeld(true)}
            onMouseLeave={() => setIsAutoCardHeld(false)}
            onFocus={() => setIsAutoCardHeld(true)}
            onBlur={() => setIsAutoCardHeld(false)}
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 6, scale: 0.96, filter: 'blur(4px)' }
            }
            animate={
              shouldReduceMotion
                ? { opacity: autoFading ? 0 : 1 }
                : autoFading
                  ? { opacity: 0, y: -4, scale: 0.98, filter: 'blur(3px)' }
                  : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -4, scale: 0.98, filter: 'blur(3px)' }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.42,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              left: `${autoCardPos.x}px`,
              top: `${autoCardPos.y}px`,
            }}
            aria-label={`Inspect ${autoStartup.name} in ${autoStartup.headquarters}, ${autoStartup.stateName}`}
            className="group absolute z-30 hidden w-[256px] cursor-pointer rounded-xl border border-[#EAEAEA] bg-white/95 p-3.5 text-left shadow-[0_14px_34px_-14px_rgba(22,20,15,0.2)] backdrop-blur-md transition-colors hover:border-[#3B49DF]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B49DF] sm:block lg:w-[276px] lg:p-4"
          >
            <div className="flex items-start gap-2.5">
              <StartupLogo startup={autoStartup} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate font-sans text-[13.5px] font-bold text-[#16140F] transition-colors group-hover:text-[#3B49DF]">
                    {autoStartup.name}
                  </p>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B49DF]" aria-hidden="true" />
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#737373]">
                  <span className="text-[#281058]">{autoStartup.industry}</span>
                  {autoStartup.stage && autoStartup.stage !== 'Not Disclosed' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="rounded border border-[#EAEAEA] bg-[#FAFAF8] px-1.5 py-0.25 text-[10px] font-semibold text-[#16140F]">
                        {autoStartup.stage}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[#737373]">
              <MapPin className="h-3 w-3 shrink-0 text-[#3B49DF]" />
              <span className="truncate">
                {autoStartup.headquarters}, {autoStartup.stateName}
              </span>
            </div>
            {autoStartup.shortDescription && (
              <p className="mt-1.5 line-clamp-1 text-[11.5px] leading-snug text-[#737373]">
                {autoStartup.shortDescription}
              </p>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Automated discovery compact card: Mobile (cleanly docked below map, zero overflow) */}
      <div className="mt-3 min-h-[96px] w-full max-w-[340px] sm:hidden">
        <AnimatePresence mode="wait">
          {showAutoCard && (
            <motion.button
              key={`auto-card-mobile-${autoStartup.id}`}
              type="button"
              onClick={() => onViewDetails?.(autoStartup)}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={
                shouldReduceMotion
                  ? { opacity: autoFading ? 0 : 1 }
                  : { opacity: autoFading ? 0 : 1, y: autoFading ? -4 : 0 }
              }
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
              aria-label={`Inspect ${autoStartup.name} in ${autoStartup.headquarters}, ${autoStartup.stateName}`}
              className="w-full rounded-xl border border-[#EAEAEA] bg-white p-3.5 text-left shadow-[0_12px_28px_-14px_rgba(22,20,15,0.18)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B49DF]"
            >
              <div className="flex items-start gap-2.5">
                <StartupLogo startup={autoStartup} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-sans text-[13.5px] font-bold text-[#16140F]">
                      {autoStartup.name}
                    </p>
                    {autoStartup.stage && autoStartup.stage !== 'Not Disclosed' && (
                      <span className="shrink-0 rounded border border-[#EAEAEA] bg-[#FAFAF8] px-1.5 py-0.5 text-[10px] font-semibold text-[#16140F]">
                        {autoStartup.stage}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#737373]">
                    <span className="text-[#281058]">{autoStartup.industry}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {autoStartup.headquarters}, {autoStartup.stateName}
                    </span>
                  </p>
                </div>
              </div>
              {autoStartup.shortDescription && (
                <p className="mt-1.5 line-clamp-1 text-[11.5px] text-[#4E5258]">
                  {autoStartup.shortDescription}
                </p>
              )}
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Lightweight GPU-composited floating hover card (no AnimatePresence mount lag) */}
      {hoveredState && activeHoverLoc && cardTransform.visible && !selectedState && (
        <div
          ref={floatingCardRef}
          onMouseEnter={() => {
            isPointerOverCard.current = true;
            cancelCloseTimer();
          }}
          onMouseLeave={() => {
            isPointerOverCard.current = false;
            scheduleCloseIfOutside();
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            transform: `translate3d(${cardTransform.x}px, ${cardTransform.y}px, 0)`,
            zIndex: 45,
            willChange: 'transform',
          }}
          className="hidden transition-transform duration-150 ease-out sm:block"
        >
          {topHoverStartups.length > 0 ? (
            <div className="w-[336px] rounded-[12px] border border-[#DCDCD4] bg-white p-4 shadow-[0_18px_40px_-12px_rgba(22,20,15,0.2)]">
              <div className="flex items-start justify-between gap-2 border-b border-[#DCDCD4] pb-2.5">
                <div>
                  <span className="text-[10.5px] font-semibold tracking-[0.12em] text-[#3B49DF] uppercase">
                    Headquarters State
                  </span>
                  <h3 className="font-serif text-[21px] leading-tight text-[#0E1012]">
                    {activeHoverLoc.name}
                  </h3>
                </div>
                <span className="rounded-full bg-[#F4F4F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#0E1012] tabular-nums">
                  {activeHoverStartups.length}{' '}
                  {activeHoverStartups.length === 1 ? 'Startup' : 'Startups'}
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {topHoverStartups.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] p-2.5 transition-colors hover:border-[#0E1012]/25"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StartupLogo startup={st} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[#0E1012]">
                            {st.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#4E5258]">
                            <span>{st.industry}</span>
                            <span aria-hidden="true">·</span>
                            <span>{st.headquarters}</span>
                            {st.stage && (
                              <span className="rounded border border-[#DCDCD4] bg-white px-1.5 py-0.25 text-[10px] font-semibold text-[#0E1012]">
                                {st.stage}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {st.website && (
                        <a
                          href={st.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Visit ${st.name} official website`}
                          className="shrink-0 rounded p-1 text-[#4E5258] transition-colors hover:text-[#2F3CC8]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-[11.5px] text-[#4E5258]">
                      {st.shortDescription}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleStateClick(hoveredState)}
                className="studylf-btn-primary mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold"
              >
                <span>View All Startups</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="w-[248px] rounded-[12px] border border-[#DCDCD4] bg-white p-3.5 shadow-[0_14px_34px_-12px_rgba(22,20,15,0.18)]">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#4E5258]" />
                <h3 className="font-serif text-[18px] leading-tight text-[#0E1012]">
                  {activeHoverLoc.name}
                </h3>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[#4E5258]">
                No startup listings available yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Click / Tap Expanded Drawer: Desktop Side Panel & Mobile Bottom Sheet */}
      <AnimatePresence>
        {selectedLoc && (
          <div
            className="fixed inset-0 z-50"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedLoc.name} startups`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setSelectedState(null)}
              className="fixed inset-0 bg-[#0E1012]/40 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 40, y: 20 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 40, y: 20 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] flex-col overflow-hidden rounded-t-2xl border border-[#DCDCD4] bg-[#F4F4F0] shadow-2xl lg:top-0 lg:right-0 lg:bottom-0 lg:left-auto lg:max-h-none lg:w-full lg:max-w-[560px] lg:rounded-t-none lg:rounded-l-2xl"
            >
              <div className="flex justify-center pt-2.5 lg:hidden" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-[#DCDCD4]" />
              </div>

              <div className="flex items-start justify-between gap-4 border-b border-[#DCDCD4] bg-white px-5 py-4 sm:px-6 sm:py-5">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedState(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F3CC8] hover:text-[#3B49DF] hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Return to Complete India Map</span>
                  </button>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <h3 className="font-serif text-[28px] leading-tight text-[#0E1012]">
                      {selectedLoc.name}
                    </h3>
                    <span className="rounded-full border border-[#DCDCD4] bg-[#F4F4F0] px-2.5 py-0.5 text-xs font-semibold text-[#0E1012] tabular-nums">
                      {selectedStartups.length}{' '}
                      {selectedStartups.length === 1 ? 'Startup' : 'Startups'}
                    </span>
                  </div>
                  {STATE_HUB_METADATA[selectedLoc.id]?.overview && (
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5258]">
                      {STATE_HUB_METADATA[selectedLoc.id].overview}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedState(null)}
                  aria-label="Close state panel"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] text-[#4E5258] transition-colors hover:border-[#0E1012] hover:text-[#0E1012]"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                {selectedStartups.length === 0 ? (
                  <div className="rounded-xl border border-[#DCDCD4] bg-white p-8 text-center">
                    <MapPin className="mx-auto h-7 w-7 text-[#4E5258]" />
                    <h4 className="mt-3 font-serif text-2xl text-[#0E1012]">
                      No Startup Listings Available Yet
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#4E5258]">
                      No startup listings are currently available for{' '}
                      <strong>{selectedLoc.name}</strong>.
                    </p>
                    <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedState(null);
                          onOpenFounderJoin?.();
                        }}
                        className="studylf-btn-primary rounded-lg px-4.5 py-2.5 text-sm font-semibold"
                      >
                        Register a Startup
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedState(null)}
                        className="rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] px-4.5 py-2.5 text-sm font-semibold text-[#0E1012] hover:border-[#0E1012]"
                      >
                        Return to India Map
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3 rounded-xl border border-[#DCDCD4] bg-white p-4">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#4E5258]" />
                        <input
                          type="text"
                          value={panelSearch}
                          onChange={(e) => setPanelSearch(e.target.value)}
                          placeholder={`Search startups in ${selectedLoc.name}...`}
                          aria-label={`Search startups in ${selectedLoc.name}`}
                          className="w-full rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] py-2 pr-8 pl-9 text-sm text-[#0E1012] placeholder:text-[#4E5258] focus:border-[#0E1012] focus:bg-white focus:outline-none"
                        />
                        {panelSearch && (
                          <button
                            type="button"
                            onClick={() => setPanelSearch('')}
                            aria-label="Clear search"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#4E5258] hover:text-[#0E1012]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <select
                          value={panelStage}
                          onChange={(e) => setPanelStage(e.target.value)}
                          aria-label="Filter by funding stage"
                          className="rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] px-3 py-2 text-[13px] font-medium text-[#0E1012] focus:border-[#0E1012] focus:outline-none"
                        >
                          {FUNDING_STAGES.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                        </select>

                        <div className="relative">
                          <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#4E5258]" />
                          <select
                            value={panelSort}
                            onChange={(e) => setPanelSort(e.target.value)}
                            aria-label="Sort startups"
                            className="w-full appearance-none rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] py-2 pr-8 pl-9 text-[13px] font-medium text-[#0E1012] focus:border-[#2F3CC8] focus:outline-none"
                          >
                            <option value="popular">Sort: Popularity</option>
                            <option value="stage">Sort: Stage</option>
                            <option value="name">Sort: Name A–Z</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 border-t border-[#DCDCD4] pt-3">
                        <button
                          type="button"
                          onClick={() => setPanelCategory('All')}
                          className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${panelCategory === 'All'
                            ? 'bg-[#2F3CC8] text-white'
                            : 'border border-[#DCDCD4] bg-[#F4F4F0] text-[#0E1012] hover:border-[#2F3CC8]/30'
                            }`}
                        >
                          All
                        </button>
                        {STARTUP_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setPanelCategory(cat)}
                            className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${panelCategory === cat
                              ? 'studylf-gradient-bg text-white'
                              : 'border border-[#DCDCD4] bg-[#F4F4F0] text-[#0E1012]/80 hover:border-[#2F3CC8]/30'
                              }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-[#4E5258]">
                      <span>
                        Showing{' '}
                        <strong className="text-[#0E1012]">{filteredPanelStartups.length}</strong> of{' '}
                        {selectedStartups.length} startups
                      </span>
                      <span>Headquartered in {selectedLoc.name}</span>
                    </div>

                    {filteredPanelStartups.length === 0 ? (
                      <div className="mt-4 rounded-xl border border-[#DCDCD4] bg-white p-6 text-center text-sm text-[#4E5258]">
                        No startups match those filters in {selectedLoc.name}.
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3.5">
                        {filteredPanelStartups.map((startup) => (
                          <StartupCard
                            key={startup.id}
                            startup={startup}
                            isSaved={savedIds.includes(startup.id)}
                            onToggleSave={onToggleSave}
                            onViewDetails={onViewDetails}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
