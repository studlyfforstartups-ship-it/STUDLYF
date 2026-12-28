import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Eraser,
  Instagram,
  Linkedin,
  Mail,
  PaintBucket,
  Pencil,
  RotateCcw,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { StudlyfLogo } from './StudlyfLogo';

const TOOLS = [
  { id: 'pencil', label: 'Pencil', icon: Pencil },
  { id: 'spray', label: 'Spray', icon: Sparkles },
  { id: 'fill', label: 'Fill', icon: PaintBucket },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
];

const BRUSH_SIZES = [
  { id: 'sm', label: 'Small', size: 3, dotPx: 6 },
  { id: 'md', label: 'Medium', size: 7, dotPx: 11 },
  { id: 'lg', label: 'Large', size: 14, dotPx: 17 },
  { id: 'xl', label: 'Extra Large', size: 24, dotPx: 24 },
];

const COLOR_SWATCHES = [
  '#F4F4F0', // STUDLYF Stone White
  '#3B49DF', // STUDLYF Cobalt
  '#818CF8', // Soft Indigo
  '#E87048', // Warm Coral
  '#F59E0B', // Amber Gold
  '#FACC15', // Electric Yellow
  '#22C55E', // Mint Emerald
  '#14463A', // STUDLYF Forest
  '#06B6D4', // Cyan
  '#EC4899', // Magenta Rose
  '#EF4444', // Crimson
  '#A855F7', // Violet
  '#94A3B8', // Cool Slate
  '#141518', // Obsidian Charcoal
];

const STUDLYF_AI_PROMPT = [
  'I’m exploring STUDLYF, an India startup network for founders, investors and mentors.',
  'Help me understand how STUDLYF can help a startup discover relevant grants, investors, accelerators, government schemes and mentors.',
  'Explain the best way a founder can use STUDLYF from idea stage to funding and growth.',
  'Keep the answer practical and focused on Indian startups.',
].join('\n');

// Provider-specific URL behaviour: ChatGPT/Claude/Perplexity accept a
// prefilled query parameter; Gemini does not, so its link opens a new chat
// and copies the STUDLYF prompt for immediate paste.
const withPrompt = (base) => `${base}${encodeURIComponent(STUDLYF_AI_PROMPT)}`;

const ASK_AI_PROVIDERS = [
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    href: withPrompt('https://chatgpt.com/?q='),
    ariaLabel: 'Open ChatGPT in a new tab with a STUDLYF prompt ready',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    href: 'https://gemini.google.com/app',
    copiesPrompt: true,
    ariaLabel: 'Copy the STUDLYF prompt and open Google Gemini in a new tab',
  },
  {
    id: 'claude',
    label: 'Claude',
    href: withPrompt('https://claude.ai/new?q='),
    ariaLabel: 'Open Claude in a new tab with a STUDLYF prompt ready',
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    href: withPrompt('https://www.perplexity.ai/search?q='),
    ariaLabel: 'Open Perplexity in a new tab with a STUDLYF prompt ready',
  },
];

function handleAskAiClick(ai) {
  if (!ai.copiesPrompt) return;
  try {
    navigator.clipboard?.writeText(STUDLYF_AI_PROMPT).catch(() => {});
  } catch {
    // Clipboard access can be blocked; the link still opens Gemini safely.
  }
}

const FLOATING_NAV_TABS = [
  {
    id: 'founders',
    code: '01',
    label: 'FOR FOUNDERS',
    route: '/founders',
    restRotate: -4,
    hoverRotate: -1,
    bg: '#3B49DF',
    border: 'rgba(129, 140, 248, 0.55)',
    text: '#FFFFFF',
  },
  {
    id: 'investors',
    code: '02',
    label: 'FOR INVESTORS',
    route: '/investors',
    restRotate: 3.5,
    hoverRotate: 0.5,
    bg: '#14463A',
    border: 'rgba(110, 231, 183, 0.35)',
    text: '#F4F4F0',
  },
  {
    id: 'mentors',
    code: '03',
    label: 'FOR MENTORS',
    route: '/mentors',
    restRotate: -3,
    hoverRotate: 0,
    bg: '#1E212B',
    border: 'rgba(244, 244, 240, 0.28)',
    text: '#F4F4F0',
  },
  {
    id: 'opportunities',
    code: '04',
    label: 'OPPORTUNITIES',
    route: '/opportunities',
    restRotate: 4,
    hoverRotate: 1,
    bg: '#F4F4F0',
    border: 'rgba(244, 244, 240, 0.9)',
    text: '#0E1012',
  },
  {
    id: 'about',
    code: '05',
    label: 'ABOUT US',
    route: '/about',
    restRotate: -2.5,
    hoverRotate: 0,
    bg: '#2530A8',
    border: 'rgba(129, 140, 248, 0.48)',
    text: '#FFFFFF',
  },
];

const FOOTER_LINK_COLUMNS = [
  {
    title: 'FIND FUNDING',
    links: [
      { label: 'Grants', href: '/opportunities?category=Grants' },
      { label: 'Government schemes', href: '/opportunities?category=Grants' },
      { label: 'Investors', href: '/investors' },
      { label: 'Accelerators', href: '/opportunities?category=Accelerators' },
      { label: 'Programs', href: '/opportunities?category=Programs' },
      { label: 'India startup map', href: '/#top' },
    ],
  },
  {
    title: 'SAVE AND GET READY',
    links: [
      { label: 'Templates', href: '/templates' },
      { label: 'Pitch & data room', href: '/templates?category=Fundraising' },
      { label: 'Product & discovery', href: '/templates?category=Product+%26+Discovery' },
      { label: 'Team & legal', href: '/templates?category=Team+%26+Legal' },
      { label: 'Growth playbooks', href: '/templates?category=Growth' },
      { label: 'Field notes & guides', href: '/#news' },
    ],
  },
  {
    title: 'GET HELP',
    links: [
      { label: 'Find a mentor', href: '/mentors' },
      { label: 'Legal & finance experts', href: '/mentors' },
      { label: 'Opportunities directory', href: '/opportunities' },
      { label: 'Startup journey', href: '/#startup-journey' },
      { label: 'Ecosystem hub', href: '/#ecosystem' },
      { label: 'Founder reels', href: '/#reels' },
    ],
  },
  {
    title: 'FOR PARTNERS',
    links: [
      { label: 'For founders', href: '/founders' },
      { label: 'For investors', href: '/investors' },
      { label: 'For mentors & experts', href: '/mentors' },
      { label: 'Create account', href: '/signup' },
      { label: 'Log in', href: '/login' },
      { label: 'About STUDLYF', href: '/about' },
    ],
  },
];

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, 255];
}

function floodFillCanvas(ctx, startX, startY, fillHex) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const [fr, fg, fb, fa] = hexToRgba(fillHex);

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  // Skip if target pixel already matches fill color
  if (
    Math.abs(sr - fr) <= 6 &&
    Math.abs(sg - fg) <= 6 &&
    Math.abs(sb - fb) <= 6 &&
    Math.abs(sa - fa) <= 6
  ) {
    return;
  }

  const tolerance = 34;
  const visited = new Uint8Array(width * height);

  const matchesStart = (pixelIndex) => {
    const i = pixelIndex * 4;
    if (sa < 20) {
      return data[i + 3] < 40;
    }
    return (
      Math.abs(data[i] - sr) <= tolerance &&
      Math.abs(data[i + 1] - sg) <= tolerance &&
      Math.abs(data[i + 2] - sb) <= tolerance &&
      Math.abs(data[i + 3] - sa) <= tolerance
    );
  };

  const setPixel = (pixelIndex) => {
    const i = pixelIndex * 4;
    data[i] = fr;
    data[i + 1] = fg;
    data[i + 2] = fb;
    data[i + 3] = fa;
  };

  const stack = [sy * width + sx];
  while (stack.length > 0) {
    const pos = stack.pop();
    if (visited[pos] || !matchesStart(pos)) continue;

    const y = Math.floor(pos / width);
    let x = pos % width;

    // Walk left to span start
    while (x > 0 && !visited[y * width + (x - 1)] && matchesStart(y * width + (x - 1))) {
      x -= 1;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (x < width) {
      const idx = y * width + x;
      if (visited[idx] || !matchesStart(idx)) break;

      visited[idx] = 1;
      setPixel(idx);

      if (y > 0) {
        const up = idx - width;
        const upMatch = !visited[up] && matchesStart(up);
        if (!spanAbove && upMatch) {
          stack.push(up);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const down = idx + width;
        const downMatch = !visited[down] && matchesStart(down);
        if (!spanBelow && downMatch) {
          stack.push(down);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }

      x += 1;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

export function Footer({ onOpenInfo, onNavigateSection, onActiveChange }) {
  const shouldReduceMotion = useReducedMotion();
  const boardRef = useRef(null);
  const canvasAreaRef = useRef(null);
  const canvasRef = useRef(null);
  const dprRef = useRef(1);
  const drawingRef = useRef(false);
  const lastPtRef = useRef(null);
  const midPtRef = useRef(null);

  const [activeTool, setActiveTool] = useState('pencil');
  const [activeColor, setActiveColor] = useState('#3B49DF');
  const [activeBrushId, setActiveBrushId] = useState('md');
  const [hasDrawn, setHasDrawn] = useState(false);

  // Subtle custom canvas cursor feedback
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100, inside: false, overUI: false });

  // Notify parent when footer canvas enters/exits primary viewport focus
  useEffect(() => {
    const el = boardRef.current;
    if (!el || !onActiveChange) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const active =
          entry.isIntersecting &&
          (entry.intersectionRatio >= 0.28 ||
            entry.boundingClientRect.top <= window.innerHeight * 0.45);
        onActiveChange(active);
      },
      { threshold: [0, 0.15, 0.28, 0.45, 0.65] }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      onActiveChange(false);
    };
  }, [onActiveChange]);

  const activeBrush =
    BRUSH_SIZES.find((b) => b.id === activeBrushId) || BRUSH_SIZES[1];

  // Resize canvas cleanly while preserving existing user artwork
  useEffect(() => {
    const container = canvasAreaRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      dprRef.current = dpr;
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);

      if (canvas.width === targetW && canvas.height === targetH) return;

      // Snapshot existing strokes before resizing
      let snapshot = null;
      if (canvas.width > 0 && canvas.height > 0) {
        snapshot = document.createElement('canvas');
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        const sctx = snapshot.getContext('2d');
        sctx?.drawImage(canvas, 0, 0);
      }

      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (snapshot) {
          ctx.drawImage(
            snapshot,
            0,
            0,
            snapshot.width,
            snapshot.height,
            0,
            0,
            rect.width,
            rect.height
          );
        }
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  const getLocalPoint = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const drawSprayAt = useCallback(
    (ctx, x, y, radius, color) => {
      const density = Math.max(18, Math.round(radius * 2.6));
      const spread = radius * 1.9;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = color;
      for (let i = 0; i < density; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * spread;
        const px = x + Math.cos(angle) * dist;
        const py = y + Math.sin(angle) * dist;
        const dotSize = Math.random() * 1.8 + 0.7;
        ctx.globalAlpha = Math.random() * 0.65 + 0.25;
        ctx.fillRect(px, py, dotSize, dotSize);
      }
      ctx.restore();
    },
    []
  );

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture?.(e.pointerId);
    const pt = getLocalPoint(e);
    setHasDrawn(true);

    if (activeTool === 'fill') {
      const dpr = dprRef.current;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      floodFillCanvas(ctx, pt.x * dpr, pt.y * dpr, activeColor);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }

    drawingRef.current = true;
    lastPtRef.current = pt;
    midPtRef.current = pt;

    if (activeTool === 'spray') {
      drawSprayAt(ctx, pt.x, pt.y, activeBrush.size, activeColor);
      return;
    }

    // Immediate dot on click/tap for Pencil or Eraser
    ctx.save();
    ctx.globalCompositeOperation =
      activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.fillStyle = activeColor;
    ctx.beginPath();
    const dotRadius =
      activeTool === 'eraser' ? Math.max(6, activeBrush.size * 1.1) : activeBrush.size / 2;
    ctx.arc(pt.x, pt.y, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handleBoardPointerMove = (e) => {
    const board = canvasAreaRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const overUI = Boolean(e.target.closest('a, button, [data-tool-ui="true"]'));
    setCursorPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      inside: true,
      overUI,
    });
  };

  const handleCanvasPointerMove = (e) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getLocalPoint(e);
    const last = lastPtRef.current || pt;
    const prevMid = midPtRef.current || last;

    if (activeTool === 'spray') {
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      const steps = Math.max(1, Math.floor(dist / 6));
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        drawSprayAt(
          ctx,
          last.x + (pt.x - last.x) * t,
          last.y + (pt.y - last.y) * t,
          activeBrush.size,
          activeColor
        );
      }
      lastPtRef.current = pt;
      return;
    }

    const newMid = {
      x: (last.x + pt.x) / 2,
      y: (last.y + pt.y) / 2,
    };

    ctx.save();
    ctx.globalCompositeOperation =
      activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = activeColor;
    ctx.lineWidth =
      activeTool === 'eraser' ? Math.max(12, activeBrush.size * 2.2) : activeBrush.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prevMid.x, prevMid.y);
    ctx.quadraticCurveTo(last.x, last.y, newMid.x, newMid.y);
    ctx.stroke();
    ctx.restore();

    lastPtRef.current = pt;
    midPtRef.current = newMid;
  };

  const endDrawing = (e) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    midPtRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const handleResetCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHasDrawn(false);
  };

  const handleNavigate = (target) => {
    onNavigateSection?.(target);
  };

  const showCustomCursor =
    cursorPos.inside && !cursorPos.overUI && !drawingRef.current && activeTool !== 'fill';

  return (
    <footer
      ref={boardRef}
      className="relative flex w-full flex-col overflow-hidden border-t border-[var(--border-strong)] bg-[#141518] text-[#F4F4F0] select-none"
    >
      {/* UPPER INTERACTIVE DRAWING BOARD */}
      <div
        ref={canvasAreaRef}
        onPointerMove={handleBoardPointerMove}
        onPointerLeave={() =>
          setCursorPos((prev) => ({ ...prev, inside: false }))
        }
        className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden md:min-h-[max(560px,100svh)]"
      >
        {/* 1. FULL-SIZE INTERACTIVE DRAWING CANVAS */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={endDrawing}
        onPointerCancel={endDrawing}
        aria-label="STUDLYF interactive drawing board"
        className={`absolute inset-0 z-10 h-full w-full touch-none ${
          cursorPos.overUI
            ? 'cursor-auto'
            : activeTool === 'fill'
              ? 'cursor-crosshair'
              : 'lg:cursor-none cursor-crosshair'
        }`}
      />

      {/* Subtle Empty Canvas Cursor Indicator / Tool Feedback (Desktop) */}
      {cursorPos.inside && !cursorPos.overUI && (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-20 hidden lg:block"
        >
          {activeTool === 'eraser' ? (
            <div
              style={{
                width: Math.max(14, activeBrush.size * 2.2),
                height: Math.max(14, activeBrush.size * 2.2),
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full border-2 border-[#F4F4F0]/80 bg-white/10"
            />
          ) : activeTool === 'spray' ? (
            <div
              style={{
                width: activeBrush.size * 3.2,
                height: activeBrush.size * 3.2,
                borderColor: activeColor,
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full border border-dashed opacity-85"
            />
          ) : activeTool === 'fill' ? (
            <div
              style={{ transform: 'translate(-4px, -20px)' }}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#141518]/90 px-2 py-1 text-[10px] font-mono text-white shadow"
            >
              <PaintBucket className="h-3 w-3" style={{ color: activeColor }} />
              <span>FILL</span>
            </div>
          ) : (
            <div
              style={{
                width: Math.max(8, activeBrush.size),
                height: Math.max(8, activeBrush.size),
                backgroundColor: activeColor,
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full ring-2 ring-white/80"
            />
          )}

          {showCustomCursor && !hasDrawn && activeTool === 'pencil' && (
            <div className="mt-3 ml-3 inline-flex items-center gap-1.5 rounded-full bg-[#3B49DF] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase shadow-md">
              <Pencil className="h-2.5 w-2.5" />
              <span>DRAG TO DRAW</span>
            </div>
          )}
        </div>
      )}

      {/* Center Initial Hint (Disappears immediately once user draws) */}
      {!hasDrawn && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4"
        >
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#1C1E24]/85 px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-[#F4F4F0]/80 uppercase backdrop-blur-xs">
            <Pencil className="h-3.5 w-3.5 text-[#818CF8]" />
            <span>Drag to Draw</span>
          </div>
        </div>
      )}

      {/* 2 & 8. UPPER-CENTER STUDLYF BRANDING + SUBTLE INSTRUCTION HINT */}
      <div className="pointer-events-none relative z-20 mx-auto flex max-w-md flex-col items-center px-4 pt-6 text-center sm:pt-8">
        <a
          href="#top"
          data-tool-ui="true"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate('top');
          }}
          aria-label="STUDLYF — Back to top"
          className="pointer-events-auto inline-flex items-center transition-transform duration-200 hover:scale-[1.02]"
        >
          <StudlyfLogo size="md" surface="plate" />
        </a>

        <div className="mt-2.5 inline-block -rotate-1 rounded-lg border border-[#818CF8]/40 bg-[#3B49DF]/90 px-3.5 py-1 shadow-md">
          <p className="font-serif text-[14px] text-white italic sm:text-[15.5px]">
            Where ideas meet the right opportunities.
          </p>
        </div>

        <p className="mt-2 font-mono text-[10.5px] tracking-[0.12em] text-[#B6B9BF]/80 uppercase">
          Your canvas. Your idea. Start drawing.
        </p>
      </div>

      {/* 2, 3, 4. LEFT-SIDE DRAWING TOOL PANEL + COLOR PALETTE + ASK AI (Desktop & Tablet) */}
      <div
        data-tool-ui="true"
        className="pointer-events-none absolute inset-y-4 left-4 z-20 hidden flex-col justify-between gap-3 md:flex lg:inset-y-6 lg:left-6"
      >
        <div className="flex items-start gap-2.5">
          {/* Tray 1: Tools + Brush Size Controls */}
        <div className="pointer-events-auto flex flex-col items-center rounded-2xl border border-[#DCDCD4] bg-[#F4F4F0] p-2.5 text-[#0E1012] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.7)]">
          {/* Tactile studio grip dots */}
          <div aria-hidden="true" className="mb-2 grid grid-cols-4 gap-1 opacity-30">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="h-1 w-1 rounded-full bg-[#0E1012]" />
            ))}
          </div>

          <div className="flex w-full flex-col gap-1.5">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  aria-pressed={active}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 font-sans text-[12px] font-semibold transition-all ${
                    active
                      ? 'bg-[#3B49DF] text-white shadow-sm'
                      : 'bg-[#141518] text-[#F4F4F0] hover:bg-[#2530A8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tool.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleResetCanvas}
              className="flex items-center gap-2 rounded-full bg-[#842F2F] px-3 py-1.5 font-sans text-[12px] font-semibold text-white transition-colors hover:bg-[#6D2323]"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </button>
          </div>

          {/* Vertical Brush Size Control */}
          <div className="mt-3 flex w-full flex-col items-center gap-2.5 border-t border-[#DCDCD4] pt-3 pb-1">
            <span className="font-mono text-[9px] font-semibold tracking-wider text-[#4E5258] uppercase">
              Size
            </span>
            {BRUSH_SIZES.map((b) => {
              const active = activeBrushId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBrushId(b.id)}
                  aria-label={`${b.label} brush size`}
                  aria-pressed={active}
                  title={b.label}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                    active
                      ? 'scale-110 ring-2 ring-[#3B49DF] ring-offset-2 ring-offset-[#F4F4F0]'
                      : 'hover:scale-105'
                  }`}
                >
                  <span
                    style={{ width: b.dotPx, height: b.dotPx }}
                    className="rounded-full bg-[#141518]"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Tray 2: Vertical Color Palette */}
        <div className="pointer-events-auto flex flex-col items-center rounded-2xl border border-[#DCDCD4] bg-[#F4F4F0] p-2.5 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.7)]">
          {/* Tactile studio grip dots */}
          <div aria-hidden="true" className="mb-2 grid grid-cols-3 gap-1 opacity-30">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-1 w-1 rounded-full bg-[#0E1012]" />
            ))}
          </div>

          {/* Active Color Well */}
          <div
            title={`Active color: ${activeColor}`}
            className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#141518] bg-white p-0.5"
          >
            <span
              style={{ backgroundColor: activeColor }}
              className="h-full w-full rounded-full border border-black/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {COLOR_SWATCHES.map((hex) => {
              const selected = activeColor === hex && activeTool !== 'eraser';
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setActiveColor(hex);
                    if (activeTool === 'eraser') setActiveTool('pencil');
                  }}
                  aria-label={`Select color ${hex}`}
                  aria-pressed={selected}
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-5 rounded-full border border-black/20 transition-transform ${
                    selected
                      ? 'scale-115 ring-2 ring-[#3B49DF] ring-offset-2 ring-offset-[#F4F4F0]'
                      : 'hover:scale-110'
                  }`}
                />
              );
            })}
          </div>
        </div>
        </div>

        {/* BOTTOM-LEFT ASK AI BLOCK ON THE BOARD */}
        <div className="pointer-events-auto max-w-[268px] rounded-xl border border-white/12 bg-[#12141B]/90 p-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[#3B49DF]/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#A5B4FC] uppercase">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              Ask AI
            </span>
            <span className="font-sans text-[11px] text-[#B6B9BF]">
              Explore STUDLYF
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ASK_AI_PROVIDERS.map((ai) => (
              <a
                key={ai.id}
                href={ai.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={ai.ariaLabel}
                title={ai.copiesPrompt ? 'Prompt copied — paste it into Gemini' : undefined}
                onClick={() => handleAskAiClick(ai)}
                className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#191C26] px-2 py-1 font-mono text-[10px] font-medium text-[#E5E7EB] transition-colors hover:border-[#818CF8] hover:text-[#A5B4FC]"
              >
                <span>{ai.label}</span>
                <ArrowUpRight className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* 7. RIGHT-SIDE FLOATING TILTED NAVIGATION TABS (Desktop & Tablet) */}
      <nav
        aria-label="Footer Route Navigation"
        data-tool-ui="true"
        className="pointer-events-none absolute top-1/2 right-0 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 md:flex"
      >
        {FLOATING_NAV_TABS.map((tab) => (
          <motion.a
            key={tab.id}
            href={tab.route}
            onClick={(e) => {
              e.preventDefault();
              handleNavigate(tab.route);
            }}
            style={{
              backgroundColor: tab.bg,
              borderColor: tab.border,
              color: tab.text,
            }}
            initial={shouldReduceMotion ? false : { rotate: tab.restRotate }}
            whileHover={
              shouldReduceMotion
                ? undefined
                : {
                    rotate: tab.hoverRotate,
                    x: -8,
                    scale: 1.04,
                  }
            }
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="pointer-events-auto group mr-[-6px] flex items-center gap-2.5 rounded-l-xl border-y border-l py-2 pr-5 pl-4 shadow-[0_12px_26px_-10px_rgba(0,0,0,0.75)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8]"
          >
            <span className="font-mono text-[10px] opacity-70">{tab.code}</span>
            <span className="font-mono text-[11.5px] font-bold tracking-[0.1em] whitespace-nowrap uppercase">
              {tab.label}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
          </motion.a>
        ))}
      </nav>

      {/* 12. MOBILE DRAWING TOOLBAR + COMPACT ROUTE TABS */}
      <div
        data-tool-ui="true"
        className="pointer-events-none relative z-20 mt-auto flex flex-col gap-3 px-3 pt-44 pb-6 md:hidden"
      >
        {/* Compact Mobile Drawing Toolbar */}
        <div className="pointer-events-auto rounded-2xl border border-[#DCDCD4] bg-[#F4F4F0] p-3 text-[#0E1012] shadow-xl">
          {/* Row 1: Tools + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                    active
                      ? 'bg-[#3B49DF] text-white'
                      : 'bg-[#141518] text-[#F4F4F0]'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleResetCanvas}
              aria-label="Reset canvas"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#842F2F] px-2.5 py-1.5 text-[11px] font-semibold text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* Row 2: Brush Size + Color Swatches */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#DCDCD4] pt-2.5">
            <div className="flex shrink-0 items-center gap-1.5">
              {BRUSH_SIZES.map((b) => {
                const active = activeBrushId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBrushId(b.id)}
                    aria-label={`${b.label} brush size`}
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${
                      active ? 'ring-2 ring-[#3B49DF] ring-offset-1' : ''
                    }`}
                  >
                    <span
                      style={{
                        width: Math.max(5, Math.round(b.dotPx * 0.78)),
                        height: Math.max(5, Math.round(b.dotPx * 0.78)),
                      }}
                      className="rounded-full bg-[#141518]"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5 py-0.5">
              {COLOR_SWATCHES.map((hex) => {
                const selected = activeColor === hex && activeTool !== 'eraser';
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setActiveColor(hex);
                      if (activeTool === 'eraser') setActiveTool('pencil');
                    }}
                    aria-label={`Select color ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`h-5 w-5 shrink-0 rounded-full border border-black/20 ${
                      selected ? 'ring-2 ring-[#3B49DF] ring-offset-1' : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Compact Route Tabs */}
        <div className="pointer-events-auto flex flex-wrap gap-1.5">
          {FLOATING_NAV_TABS.map((tab) => (
            <a
              key={tab.id}
              href={tab.route}
              onClick={(e) => {
                e.preventDefault();
                handleNavigate(tab.route);
              }}
              style={{
                backgroundColor: tab.bg,
                borderColor: tab.border,
                color: tab.text,
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-wider uppercase"
            >
              <span className="opacity-65">{tab.code}</span>
              <span>{tab.label}</span>
            </a>
          ))}
        </div>

        {/* Mobile Ask AI Links */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#B6B9BF] uppercase">
            <Sparkles className="h-3 w-3 text-[#818CF8]" aria-hidden="true" />
            Ask AI:
          </span>
          {ASK_AI_PROVIDERS.map((ai) => (
            <a
              key={ai.id}
              href={ai.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={ai.ariaLabel}
              title={ai.copiesPrompt ? 'Prompt copied — paste it into Gemini' : undefined}
              onClick={() => handleAskAiClick(ai)}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#1C1E24] px-2 py-1 font-mono text-[10px] font-medium text-[#F4F4F0] hover:border-[#818CF8] hover:text-[#818CF8]"
            >
              <span>{ai.label}</span>
              <ArrowUpRight className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      </div>

      {/* STRUCTURED MULTI-COLUMN FOOTER DIRECTORY */}
      <div
        data-tool-ui="true"
        className="relative z-20 border-t border-white/10 bg-[#0B0C0F] px-4 py-8 text-[#F4F4F0] select-text sm:px-8 sm:py-10 lg:px-12"
      >
        <div className="mx-auto max-w-[1320px]">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-8">
            {/* Brand, Tagline & Socials */}
            <div className="space-y-4 lg:col-span-4">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('/');
                }}
                aria-label="STUDLYF Home"
                className="inline-flex items-center transition-opacity hover:opacity-90"
              >
                <StudlyfLogo size="md" surface="plate" />
              </a>

              <p className="max-w-xs font-sans text-[13.5px] leading-relaxed text-[#9CA3AF]">
                Funding, grants, templates and real mentorship for Indian startups — built for
                founders, investors and mentors across every hub.
              </p>

              <div className="flex items-center gap-2.5">
                <a
                  href="https://www.instagram.com/studlyf.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="STUDLYF on Instagram"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#14161D] text-[#D1D5DB] transition-colors hover:border-[#818CF8] hover:text-white"
                >
                  <Instagram className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://www.linkedin.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="STUDLYF on LinkedIn"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#14161D] text-[#D1D5DB] transition-colors hover:border-[#818CF8] hover:text-white"
                >
                  <Linkedin className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://www.youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="STUDLYF on YouTube"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#14161D] text-[#D1D5DB] transition-colors hover:border-[#818CF8] hover:text-white"
                >
                  <Youtube className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="STUDLYF on X"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#14161D] text-xs font-bold text-[#D1D5DB] transition-colors hover:border-[#818CF8] hover:text-white"
                >
                  𝕏
                </a>
                <button
                  type="button"
                  onClick={() => onOpenInfo('contact')}
                  aria-label="Contact STUDLYF"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#14161D] text-[#D1D5DB] transition-colors hover:border-[#818CF8] hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Categorized Directory Link Columns */}
            <nav
              aria-label="Footer Directory Links"
              className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8"
            >
              {FOOTER_LINK_COLUMNS.map((col) => (
                <div key={col.title}>
                  <h3 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-white uppercase">
                    {col.title}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {col.links.map((item) => (
                      <li key={item.label}>
                        <a
                          href={item.href}
                          onClick={(e) => {
                            e.preventDefault();
                            handleNavigate(item.href);
                          }}
                          className="inline-block font-sans text-[13.5px] text-[#9CA3AF] transition-colors hover:text-white"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* Bottom Legal & Utility Row */}
          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 font-sans text-[12.5px] text-[#9CA3AF] sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} STUDLYF. Made in India.</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('/about');
                }}
                className="transition-colors hover:text-white"
              >
                About
              </a>
              <button
                type="button"
                onClick={() => onOpenInfo('contact')}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Contact
              </button>
              <a
                href="/opportunities"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('/opportunities');
                }}
                className="transition-colors hover:text-white"
              >
                Opportunities
              </a>
              <a
                href="/templates"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('/templates');
                }}
                className="transition-colors hover:text-white"
              >
                Templates
              </a>
              <button
                type="button"
                onClick={() => onOpenInfo('privacy')}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => onOpenInfo('terms')}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('top')}
                className="cursor-pointer transition-colors hover:text-white"
              >
                Back to top
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
