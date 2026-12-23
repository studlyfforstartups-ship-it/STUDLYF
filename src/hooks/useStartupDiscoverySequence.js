import { useEffect, useMemo, useRef, useState } from 'react';

const PHASE_TIMINGS_MS = {
  markerHold: 550,
  cardHold: 4300,
  fadeHold: 600,
  gapHold: 450,
};

const REDUCED_MOTION_INTERVAL_MS = 6000;
const RESUME_IDLE_DELAY_MS = 2200;

/**
 * Builds a deterministic, geographically interleaved sequence of eligible startups
 * that have valid coordinate mappings in the existing India map data.
 */
function buildInterleavedSequence(startups, resolvePoint) {
  if (!Array.isArray(startups) || startups.length === 0) return [];

  const byState = new Map();
  for (const startup of startups) {
    if (!startup?.id || !startup?.name) continue;
    const pt = resolvePoint(startup);
    if (!pt) continue;

    const key = startup.stateId || 'unknown';
    if (!byState.has(key)) byState.set(key, []);
    byState.get(key).push({ startup, point: pt });
  }

  const stateBuckets = Array.from(byState.entries())
    .map(([stateId, items]) => {
      const sorted = items.slice().sort((a, b) => {
        const scoreDiff = (b.startup.popularityScore || 0) - (a.startup.popularityScore || 0);
        if (scoreDiff !== 0) return scoreDiff;
        return a.startup.name.localeCompare(b.startup.name);
      });
      return {
        stateId,
        topScore: sorted[0]?.startup.popularityScore || 0,
        items: sorted,
      };
    })
    .sort((a, b) => {
      const scoreDiff = b.topScore - a.topScore;
      if (scoreDiff !== 0) return scoreDiff;
      return a.stateId.localeCompare(b.stateId);
    });

  const interleaved = [];
  const maxDepth = Math.max(0, ...stateBuckets.map((b) => b.items.length));
  for (let depth = 0; depth < maxDepth; depth += 1) {
    for (const bucket of stateBuckets) {
      if (bucket.items[depth]) {
        interleaved.push(bucket.items[depth]);
      }
    }
  }

  return interleaved;
}

/**
 * Drives a calm, deterministic startup discovery sequence across India:
 * marker appear -> info card hold -> fade out -> brief pause -> next startup.
 * Automatically pauses during user interaction and resumes after an idle delay.
 */
export function useStartupDiscoverySequence({
  startups,
  resolvePoint,
  paused = false,
  holdCurrent = false,
  reducedMotion = false,
  enabled = true,
}) {
  const sequence = useMemo(
    () => buildInterleavedSequence(startups, resolvePoint),
    [startups, resolvePoint]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [cycleTick, setCycleTick] = useState(0);
  const [phase, setPhase] = useState(reducedMotion ? 'card' : 'marker');
  const hadPauseRef = useRef(false);
  const timersRef = useRef([]);

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  // Clamp index cleanly if dataset shrinks
  useEffect(() => {
    if (sequence.length > 0 && activeIndex >= sequence.length) {
      setActiveIndex(0);
    }
  }, [sequence.length, activeIndex]);

  useEffect(() => {
    clearAllTimers();

    if (!enabled || sequence.length === 0) {
      setPhase('gap');
      return undefined;
    }

    if (paused) {
      hadPauseRef.current = true;
      setPhase('gap');
      return undefined;
    }

    // When the user hovers or focuses the active discovery card itself, keep it steady
    if (holdCurrent) {
      hadPauseRef.current = true;
      setPhase('card');
      return undefined;
    }

    const schedule = (fn, delay) => {
      const id = window.setTimeout(fn, delay);
      timersRef.current.push(id);
      return id;
    };

    const advanceNext = () => {
      setActiveIndex((prev) => (prev + 1) % sequence.length);
      setCycleTick((t) => t + 1);
    };

    const startCycle = () => {
      if (reducedMotion) {
        setPhase('card');
        return;
      }

      setPhase('marker');

      const tCard = PHASE_TIMINGS_MS.markerHold;
      const tFade = tCard + PHASE_TIMINGS_MS.cardHold;
      const tGap = tFade + PHASE_TIMINGS_MS.fadeHold;
      const tNext = tGap + PHASE_TIMINGS_MS.gapHold;

      schedule(() => setPhase('card'), tCard);
      schedule(() => setPhase('fade'), tFade);
      schedule(() => setPhase('gap'), tGap);
      schedule(advanceNext, tNext);
    };

    if (hadPauseRef.current) {
      setPhase('gap');
      // Wait for user interaction to settle before resuming automated discovery
      schedule(() => {
        hadPauseRef.current = false;
        advanceNext();
      }, RESUME_IDLE_DELAY_MS);
    } else {
      startCycle();
    }

    return clearAllTimers;
  }, [activeIndex, cycleTick, enabled, holdCurrent, paused, reducedMotion, sequence.length]);

  const currentItem =
    enabled && !paused && sequence.length > 0 && phase !== 'gap'
      ? sequence[activeIndex % sequence.length]
      : null;

  return {
    activeStartup: currentItem?.startup || null,
    activePoint: currentItem?.point || null,
    phase: paused ? 'idle' : phase,
    totalEligible: sequence.length,
  };
}
