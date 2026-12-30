import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import {
  Award,
  Briefcase,
  Building2,
  Compass,
  ExternalLink,
  FileText,
  Landmark,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import {
  BOTTOM_OUTCOMES,
  LEFT_MATRIX_SLOTS,
  MIDDLE_SPINE_NODES,
  RIGHT_OUTCOME_FACES,
  ROUTING_LAYER_NODES,
  TOP_STAGE_SLOTS,
} from '../../data/ecosystemInfrastructureData';

const ICON_MAP = {
  award: Award,
  landmark: Landmark,
  briefcase: Briefcase,
  compass: Compass,
  users: Users,
  shield: Shield,
  building: Building2,
  rocket: Rocket,
  file: FileText,
  layers: Layers,
  target: Target,
  sparkles: Sparkles,
};

/* Strictly 3 active stage pills per steady phase so slots remain clean and legible */
const PHASE_PRESETS = [
  {
    stages: [true, false, true, false, true],
    matrixVisible: [true, true, false, true, true, false],
    flipped: [0, 0, 1, 0, 1, 0],
    outcomeIdx: 0,
    shownOutcomes: [true, true, true, true],
  },
  {
    stages: [false, true, false, true, true],
    matrixVisible: [true, false, true, true, false, true],
    flipped: [1, 0, 1, 1, 0, 1],
    outcomeIdx: 1,
    shownOutcomes: [true, true, true, false],
  },
  {
    stages: [true, true, false, true, false],
    matrixVisible: [false, true, true, true, true, false],
    flipped: [1, 1, 0, 1, 1, 0],
    outcomeIdx: 2,
    shownOutcomes: [true, true, true, true],
  },
  {
    stages: [true, false, true, true, false],
    matrixVisible: [true, true, true, false, true, true],
    flipped: [0, 1, 0, 0, 1, 1],
    outcomeIdx: 3,
    shownOutcomes: [true, true, false, true],
  },
];

function RenderGlyph({ name, className = 'h-4 w-4' }) {
  const Icon = ICON_MAP[name] || Award;
  return <Icon className={className} aria-hidden="true" />;
}

export function EcosystemTopologyDiagram() {
  const containerRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const [inView, setInView] = useState(false);
  const [cycleIdx, setCycleIdx] = useState(0);
  const [waveActive, setWaveActive] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) {
      setWaveActive(true);
      return undefined;
    }
    if (!inView) return undefined;

    setWaveActive(false);
    const armTimer = setTimeout(() => setWaveActive(true), 120);
    const loopTimer = setInterval(() => {
      setWaveActive(false);
      setTimeout(() => {
        setCycleIdx((prev) => (prev + 1) % PHASE_PRESETS.length);
        setWaveActive(true);
      }, 240);
    }, 4800);

    return () => {
      clearTimeout(armTimer);
      clearInterval(loopTimer);
    };
  }, [inView, shouldReduceMotion]);

  const preset = shouldReduceMotion ? PHASE_PRESETS[0] : PHASE_PRESETS[cycleIdx];
  const rightFace = RIGHT_OUTCOME_FACES[preset.outcomeIdx];
  const nextRightFace = RIGHT_OUTCOME_FACES[(preset.outcomeIdx + 1) % RIGHT_OUTCOME_FACES.length];
  const rightTurns = shouldReduceMotion ? 0 : cycleIdx * 180;

  return (
    <div ref={containerRef} className="sl-topology-wrap mt-12 md:mt-16">
      <div className="sl-topology-dotgrid" aria-hidden="true" />

      <figure
        aria-label="STUDLYF ecosystem topology showing startup stages connecting through eligibility and verified discovery into grants, schemes, investors, and mentors"
        className="sl-topology-figure"
      >
        {/* ================= DESKTOP & TABLET HORIZONTAL TOPOLOGY (exact 863 x 386 desktop) ================= */}
        <div className="sl-topo-desktop">
          {/* Left column: 152x105 matrix aligned vertically at exact middle axis (y = 173px) */}
          <div className="flex items-center justify-center pb-[40px]">
            <div className="grid w-[152px] grid-cols-3 gap-2 rounded-[6px] bg-[#122054] p-2">
              {LEFT_MATRIX_SLOTS.map((slot, idx) => {
                const isSlotVisible = shouldReduceMotion || preset.matrixVisible[idx];
                const isFlipped = !shouldReduceMotion && preset.flipped[idx] === 1;
                const activeFace = isFlipped ? slot.back : slot.front;
                return (
                  <Link
                    key={slot.id}
                    to={activeFace.to}
                    title={activeFace.label}
                    aria-label={`Explore ${activeFace.label}`}
                    className="sl-flip-cell block h-[40px] w-[40px] focus-visible:outline-2 focus-visible:outline-[#818CF8]"
                  >
                    <span
                      className={`sl-flip-card block ${!isSlotVisible ? 'is-hidden-slot' : ''}`}
                      style={{
                        transform: isSlotVisible ? `rotateX(${isFlipped ? 180 : 0}deg)` : undefined,
                      }}
                    >
                      <span
                        className="sl-flip-face"
                        style={{ backgroundColor: slot.front.tint, color: slot.front.fg }}
                      >
                        <RenderGlyph name={slot.front.icon} className="h-[18px] w-[18px]" />
                      </span>
                      <span
                        className="sl-flip-face sl-flip-face--back"
                        style={{ backgroundColor: slot.back.tint, color: slot.back.fg }}
                      >
                        <RenderGlyph name={slot.back.icon} className="h-[18px] w-[18px]" />
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Center vertical topology spine (559px wide on desktop) */}
          <div className="relative flex flex-col items-center">
            {/* Top layer: 559x48 tray (single compact row on desktop, intrinsic flex widths matching Stripe slots) */}
            <div className="sl-stage-tray z-10 justify-between">
              {TOP_STAGE_SLOTS.map((stage, idx) => {
                const mounted = shouldReduceMotion || preset.stages[idx];
                return (
                  <div
                    key={stage.id}
                    className={`sl-stage-slot shrink-0 ${mounted ? 'is-mounted' : ''}`}
                  >
                    <span
                      className={`sl-stage-pill ${mounted ? 'is-visible' : ''}`}
                      style={{ transitionDelay: shouldReduceMotion ? '0ms' : `${idx * 75}ms` }}
                    >
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Connector + Routing Layer matching Stripe system-connections-svg (313 x 215 centered behind Hub) */}
            <div className="relative w-full">
              <svg
                aria-hidden="true"
                viewBox="0 0 313 125"
                className="pointer-events-none mx-auto block h-[85px] w-full max-w-[313px]"
                preserveAspectRatio="none"
              >
                <path
                  d="M 1 0 V 97 Q 1 105 9 105 H 148 Q 156 105 156 113 V 125"
                  fill="none"
                  stroke="#5D64FE"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <path
                  d="M 312 0 V 97 Q 312 105 304 105 H 164 Q 156 105 156 113 V 125"
                  fill="none"
                  stroke="#5D64FE"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              </svg>

              {/* Intermediate nodes aligned directly along left & right vertical branches (x = 1 & 312 of 313px) */}
              <div
                className="pointer-events-none absolute top-[43px] left-1/2 z-10 flex w-full max-w-[440px] -translate-x-1/2 -translate-y-1/2 justify-between px-2"
              >
                {ROUTING_LAYER_NODES.map((node) => (
                  <Link
                    key={node.id}
                    to={node.to}
                    className="pointer-events-auto inline-flex h-[32px] items-center rounded-[4px] bg-[#533AFD] px-4 text-[13.5px] font-normal whitespace-nowrap text-[#F2F7FE] transition-colors hover:bg-[#5D64FE]"
                  >
                    {node.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Middle horizontal row: Resource Hub <-> STUDLYF (80x80) <-> Data & Grants */}
            <div className="relative z-10 flex h-[80px] w-full items-center justify-center">
              {/* Precise horizontal line terminating cleanly at left matrix (0) and right 40x40 tile */}
              <svg
                aria-hidden="true"
                viewBox="0 0 700 4"
                preserveAspectRatio="none"
                className="sl-spine-line pointer-events-none absolute top-1/2 left-0 h-[4px] -translate-y-1/2"
              >
                <line
                  x1="0"
                  y1="2"
                  x2="700"
                  y2="2"
                  stroke="#5D64FE"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              </svg>

              <div className="relative z-10 flex w-full items-center justify-between px-6">
                <Link
                  to={MIDDLE_SPINE_NODES.left.to}
                  className="sl-topo-hide-tablet items-center gap-1.5 rounded-[4px] bg-[#533AFD] px-4 py-1.5 text-[13.5px] font-normal whitespace-nowrap text-white transition-colors hover:bg-[#5D64FE]"
                >
                  <span>{MIDDLE_SPINE_NODES.left.label}</span>
                  <ExternalLink className="h-3 w-3 text-[#F2F7FE]" />
                </Link>

                {/* Central 80x80 STUDLYF Core (Stripe gradient, clean edges, zero neon blur) */}
                <Link
                  to="/opportunities"
                  aria-label="Central STUDLYF Platform — Explore Ecosystem"
                  className="mx-auto flex h-[80px] w-[80px] shrink-0 items-center justify-center rounded-[6px] transition-transform duration-200 hover:scale-[1.03]"
                  style={{
                    background:
                      'linear-gradient(288.31deg, #0D1738 -6.87%, #4032C8 105.95%)',
                  }}
                >
                  <span className="font-sans text-[13px] font-bold tracking-[0.06em] text-[#FEFEFF]">
                    STUDLYF
                  </span>
                </Link>

                <Link
                  to={MIDDLE_SPINE_NODES.right.to}
                  className="sl-pipeline-node-wrap z-10"
                >
                  <span className="sl-pipeline-node">
                    {MIDDLE_SPINE_NODES.right.label}
                  </span>
                </Link>
              </div>
            </div>

            {/* Bottom vertical trunk -> Ecosystem Matching -> Compact 190.4px 4x(40x40) Square Nodes */}
            <div className="relative flex w-full flex-col items-center">
              <div className="relative h-[131px] w-[191px]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 191 131"
                  className="pointer-events-none h-full w-full"
                >
                  <line
                    x1="95.5"
                    y1="0"
                    x2="95.5"
                    y2="78"
                    stroke="#5D64FE"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />

                  {/* Dim static baselines (#152460) matching Stripe */}
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 87.5 101 H 29 Q 21 101 21 109 V 131"
                    fill="none"
                    stroke="#152460"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 87.5 101 H 78 Q 70.5 101 70.5 109 V 131"
                    fill="none"
                    stroke="#152460"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 103.5 101 H 112.5 Q 120.5 101 120.5 109 V 131"
                    fill="none"
                    stroke="#152460"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 103.5 101 H 162 Q 170 101 170 109 V 131"
                    fill="none"
                    stroke="#152460"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />

                  {/* Active staggered draw-in paths (#5D64FE) */}
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 87.5 101 H 29 Q 21 101 21 109 V 131"
                    fill="none"
                    stroke="#5D64FE"
                    strokeWidth="1.2"
                    className={`sl-psp-path ${waveActive ? 'is-active' : ''}`}
                    style={{ transitionDelay: shouldReduceMotion ? '0s' : '0.45s' }}
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 87.5 101 H 78 Q 70.5 101 70.5 109 V 131"
                    fill="none"
                    stroke="#5D64FE"
                    strokeWidth="1.2"
                    className={`sl-psp-path sl-psp-path--inner ${waveActive ? 'is-active' : ''}`}
                    style={{ transitionDelay: shouldReduceMotion ? '0s' : '0.95s' }}
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 103.5 101 H 112.5 Q 120.5 101 120.5 109 V 131"
                    fill="none"
                    stroke="#5D64FE"
                    strokeWidth="1.2"
                    className={`sl-psp-path sl-psp-path--inner ${waveActive ? 'is-active' : ''}`}
                    style={{ transitionDelay: shouldReduceMotion ? '0s' : '1.4s' }}
                  />
                  <path
                    d="M 95.5 78 V 93 Q 95.5 101 103.5 101 H 162 Q 170 101 170 109 V 131"
                    fill="none"
                    stroke="#5D64FE"
                    strokeWidth="1.2"
                    className={`sl-psp-path ${waveActive ? 'is-active' : ''}`}
                    style={{ transitionDelay: shouldReduceMotion ? '0s' : '0.45s' }}
                  />
                </svg>

                <Link
                  to="/opportunities"
                  className="absolute top-[46px] left-1/2 z-10 -translate-x-1/2 inline-flex h-[32px] items-center rounded-[4px] bg-[#533AFD] px-4 text-[13.5px] font-normal whitespace-nowrap text-[#F2F7FE] transition-colors hover:bg-[#5D64FE]"
                >
                  Orchestration
                </Link>
              </div>

              {/* Exact Stripe 190.4px cluster of 4 x 40x40 square nodes */}
              <div className="grid w-[190.4px] grid-cols-4 gap-2">
                {BOTTOM_OUTCOMES.map((out, idx) => {
                  const shown = shouldReduceMotion || (waveActive && preset.shownOutcomes[idx]);
                  return (
                    <div
                      key={out.id}
                      className="flex h-[41.6px] w-[41.6px] items-center justify-center rounded-[4px] border border-dashed border-[#152460]"
                    >
                      <Link
                        to={out.to}
                        title={out.label}
                        aria-label={`Explore ${out.label}`}
                        className={`sl-outcome-tile flex h-[40px] w-[40px] flex-col items-center justify-center rounded-[4px] bg-[#2C2484] text-[#F2F7FE] hover:bg-[#3A30A8] ${
                          shown ? 'is-visible' : ''
                        }`}
                        style={{
                          transitionDelay: shouldReduceMotion
                            ? '0ms'
                            : `${1400 + (idx === 2 ? 450 : idx * 90)}ms`,
                        }}
                      >
                        <span className="font-mono text-[8.5px] font-semibold tracking-tight leading-none text-[#C7D2FE]">
                          {out.short}
                        </span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Exact single 40x40 square tile aligned cleanly at y = 173px */}
          <div className="relative z-10 flex items-center justify-center pb-[40px]">
            <div className="sl-flip-cell h-[40px] w-[40px]">
              <div
                className="sl-flip-card"
                style={{ transform: `rotateX(${rightTurns}deg)` }}
              >
                <div
                  className="sl-flip-face"
                  title={rightFace.label}
                  style={{ backgroundColor: rightFace.tint, color: rightFace.fg }}
                >
                  <RenderGlyph name={rightFace.icon} className="h-[18px] w-[18px]" />
                </div>
                <div
                  className="sl-flip-face sl-flip-face--back"
                  title={nextRightFace.label}
                  style={{ backgroundColor: nextRightFace.tint, color: nextRightFace.fg }}
                >
                  <RenderGlyph name={nextRightFace.icon} className="h-[18px] w-[18px]" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= MOBILE VERTICAL TOPOLOGY (< 600px, zero clipping down to 320px) ================= */}
        <div className="sl-topo-mobile mx-auto w-full max-w-[400px]">
          <div className="rounded-[6px] bg-[#122054] p-2">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {TOP_STAGE_SLOTS.map((stage, idx) => {
                const mounted = shouldReduceMotion || preset.stages[idx];
                return (
                  <div
                    key={stage.id}
                    className={`sl-stage-slot px-0.5 ${mounted ? 'is-mounted' : ''}`}
                    style={{ minWidth: '84px' }}
                  >
                    <span
                      className={`sl-stage-pill w-full text-[11.5px] ${
                        mounted ? 'is-visible' : ''
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-center">
            <svg aria-hidden="true" viewBox="0 0 220 26" className="h-[26px] w-[220px]">
              <path
                d="M 55 0 V 26 M 165 0 V 26"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.1"
                strokeDasharray="2 2"
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {ROUTING_LAYER_NODES.map((node) => (
              <Link
                key={node.id}
                to={node.to}
                className="flex h-[32px] items-center justify-center rounded-[4px] bg-[#533AFD] px-2 text-center text-[11.5px] font-normal text-[#F2F7FE]"
              >
                {node.label}
              </Link>
            ))}
          </div>

          <div className="flex justify-center">
            <svg aria-hidden="true" viewBox="0 0 220 28" className="h-[28px] w-[220px]">
              <path
                d="M 55 0 V 14 Q 55 20 62 20 H 110 M 165 0 V 14 Q 165 20 158 20 H 110 M 110 20 V 28"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.1"
                strokeDasharray="2 2"
              />
            </svg>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <div className="grid grid-cols-3 gap-1 rounded-[6px] bg-[#122054] p-1.5">
              {LEFT_MATRIX_SLOTS.map((slot, idx) => {
                const isSlotVisible = shouldReduceMotion || preset.matrixVisible[idx];
                const isFlipped = !shouldReduceMotion && preset.flipped[idx] === 1;
                const activeFace = isFlipped ? slot.back : slot.front;
                return (
                  <Link
                    key={slot.id}
                    to={activeFace.to}
                    aria-label={activeFace.label}
                    className="sl-flip-cell block aspect-square w-full"
                  >
                    <span
                      className={`sl-flip-card block ${!isSlotVisible ? 'is-hidden-slot' : ''}`}
                      style={{
                        transform: isSlotVisible ? `rotateX(${isFlipped ? 180 : 0}deg)` : undefined,
                      }}
                    >
                      <span
                        className="sl-flip-face"
                        style={{ backgroundColor: slot.front.tint, color: slot.front.fg }}
                      >
                        <RenderGlyph name={slot.front.icon} className="h-3.5 w-3.5" />
                      </span>
                      <span
                        className="sl-flip-face sl-flip-face--back"
                        style={{ backgroundColor: slot.back.tint, color: slot.back.fg }}
                      >
                        <RenderGlyph name={slot.back.icon} className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>

            <Link
              to="/opportunities"
              className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[6px]"
              style={{
                background: 'linear-gradient(288.31deg, #0D1738 -6.87%, #4032C8 105.95%)',
              }}
            >
              <span className="font-sans text-[11px] font-bold tracking-[0.06em] text-white">
                STUDLYF
              </span>
            </Link>

            <div className="flex flex-col items-center gap-1.5">
              <Link
                to={MIDDLE_SPINE_NODES.right.to}
                className="flex h-[28px] w-full items-center justify-center rounded-[4px] bg-[#533AFD] px-1.5 text-center text-[10px] font-normal text-white"
              >
                {MIDDLE_SPINE_NODES.right.label}
              </Link>
              <div className="sl-flip-cell h-[32px] w-[32px]">
                <div
                  className="sl-flip-card"
                  style={{ transform: `rotateX(${rightTurns}deg)` }}
                >
                  <div
                    className="sl-flip-face"
                    style={{ backgroundColor: rightFace.tint, color: rightFace.fg }}
                  >
                    <RenderGlyph name={rightFace.icon} className="h-3.5 w-3.5" />
                  </div>
                  <div
                    className="sl-flip-face sl-flip-face--back"
                    style={{ backgroundColor: nextRightFace.tint, color: nextRightFace.fg }}
                  >
                    <RenderGlyph name={nextRightFace.icon} className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex justify-center">
            <svg aria-hidden="true" viewBox="0 0 191 90" className="h-[90px] w-[191px]">
              <line
                x1="95.5"
                y1="0"
                x2="95.5"
                y2="48"
                stroke="#5D64FE"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <path
                d="M 95.5 48 V 62 Q 95.5 70 87.5 70 H 29 Q 21 70 21 78 V 90"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.2"
                className={`sl-psp-path ${waveActive ? 'is-active' : ''}`}
              />
              <path
                d="M 95.5 48 V 62 Q 95.5 70 87.5 70 H 78 Q 70.5 70 70.5 78 V 90"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.2"
                className={`sl-psp-path sl-psp-path--inner ${waveActive ? 'is-active' : ''}`}
              />
              <path
                d="M 95.5 48 V 62 Q 95.5 70 103.5 70 H 112.5 Q 120.5 70 120.5 78 V 90"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.2"
                className={`sl-psp-path sl-psp-path--inner ${waveActive ? 'is-active' : ''}`}
              />
              <path
                d="M 95.5 48 V 62 Q 95.5 70 103.5 70 H 162 Q 170 70 170 78 V 90"
                fill="none"
                stroke="#5D64FE"
                strokeWidth="1.2"
                className={`sl-psp-path ${waveActive ? 'is-active' : ''}`}
              />
            </svg>
            <Link
              to="/opportunities"
              className="absolute top-[18px] left-1/2 -translate-x-1/2 inline-flex h-[30px] items-center rounded-[4px] bg-[#533AFD] px-3 text-[11.5px] font-normal text-[#F2F7FE]"
            >
              Orchestration
            </Link>
          </div>

          <div className="mx-auto grid w-[190.4px] grid-cols-4 gap-2">
            {BOTTOM_OUTCOMES.map((out, idx) => {
              const shown = shouldReduceMotion || (waveActive && preset.shownOutcomes[idx]);
              return (
                <div
                  key={out.id}
                  className="flex h-[41.6px] w-[41.6px] items-center justify-center rounded-[4px] border border-dashed border-[#152460]"
                >
                  <Link
                    to={out.to}
                    title={out.label}
                    aria-label={`Explore ${out.label}`}
                    className={`sl-outcome-tile flex h-[40px] w-[40px] items-center justify-center rounded-[4px] bg-[#2C2484] font-mono text-[8.5px] font-semibold text-[#C7D2FE] ${
                      shown ? 'is-visible' : ''
                    }`}
                  >
                    {out.short}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </figure>
    </div>
  );
}
