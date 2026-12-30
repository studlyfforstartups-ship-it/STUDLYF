import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const NAV_LINKS = [
  { id: 'investors', label: 'For Investors', href: '/investors' },
  { id: 'founders', label: 'For Founders', href: '/founders' },
  { id: 'mentors', label: 'For Mentors', href: '/mentors' },
  { id: 'opportunities', label: 'Opportunities', href: '/opportunities' },
  { id: 'templates', label: 'Templates', href: '/templates' },
  { id: 'about', label: 'About Us', href: '/about' },
];

function parseRgbLuminance(bgColor) {
  if (!bgColor || bgColor === 'transparent') return null;
  const match = bgColor.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!match) return null;
  const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;
  if (alpha < 0.25) return null;
  const r = parseFloat(match[1]);
  const g = parseFloat(match[2]);
  const b = parseFloat(match[3]);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function resolveColorSurface(el, view) {
  let node = el;
  while (node && node.nodeType === 1) {
    const explicit = node.getAttribute?.('data-nav-surface');
    if (explicit === 'dark' || explicit === 'light') return explicit;
    const lum = parseRgbLuminance(view.getComputedStyle(node).backgroundColor);
    if (lum !== null) return lum < 0.38 ? 'dark' : 'light';
    node = node.parentElement;
  }
  return null;
}

function sampleSurfaceAt(x, y, shellEl) {
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (shellEl && shellEl.contains(el)) continue;

    const explicit = el.closest?.('[data-nav-surface]')?.getAttribute('data-nav-surface');
    if (explicit === 'dark' || explicit === 'light') return explicit;

    if (el.tagName === 'IFRAME') {
      try {
        const doc = el.contentDocument;
        const win = el.contentWindow;
        if (doc && win) {
          const ir = el.getBoundingClientRect();
          const innerStack = doc.elementsFromPoint(x - ir.left, y - ir.top);
          for (const innerEl of innerStack) {
            const innerSurf = resolveColorSurface(innerEl, win);
            if (innerSurf) return innerSurf;
          }
        }
      } catch {
        // Ignore cross-origin iframes if any ever exist
      }
      continue;
    }

    const lum = parseRgbLuminance(window.getComputedStyle(el).backgroundColor);
    if (lum !== null) return lum < 0.38 ? 'dark' : 'light';
  }
  return 'light';
}

export function Navbar({ visible = true, activeSection, onNavigateSection, onNavigateRoute }) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState(null);
  const [surface, setSurface] = useState('light');
  const shellRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    if (!visible) return undefined;

    let rafId = 0;
    const evaluate = () => {
      rafId = 0;
      const headerEl = headerRef.current;
      const shellEl = shellRef.current;
      if (!headerEl || !shellEl) return;

      const rect = headerEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const midX = rect.left + rect.width / 2;
      const midY = rect.top + rect.height / 2;
      const topProbe = sampleSurfaceAt(midX, Math.max(0, midY - 6), shellEl);
      const botProbe = sampleSurfaceAt(midX, Math.min(window.innerHeight - 1, midY + 6), shellEl);

      // Hysteresis: only flip polarity when both probes agree cleanly
      if (topProbe === botProbe) {
        setSurface((prev) => (prev === topProbe ? prev : topProbe));
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(evaluate);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [visible, activeSection]);

  const handleNavClick = (e, link) => {
    e.preventDefault();
    if (onNavigateRoute) {
      onNavigateRoute(link.href);
    } else {
      onNavigateSection?.(link.id);
    }
  };

  const isDarkSurface = surface === 'dark';

  const glassStyle = isDarkSurface
    ? {
        background: 'rgba(15, 21, 46, 0.72)',
        backdropFilter: 'blur(18px) saturate(165%)',
        WebkitBackdropFilter: 'blur(18px) saturate(165%)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 14px 36px rgba(4, 7, 20, 0.45)',
        fontFamily: 'var(--font-body)',
        transition: shouldReduceMotion
          ? 'none'
          : 'background-color 350ms ease, border-color 350ms ease, box-shadow 350ms ease',
      }
    : {
        background: 'rgba(244, 244, 240, 0.56)',
        backdropFilter: 'blur(18px) saturate(165%)',
        WebkitBackdropFilter: 'blur(18px) saturate(165%)',
        border: '1px solid rgba(14, 16, 18, 0.10)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 10px 30px rgba(14, 16, 18, 0.10)',
        fontFamily: 'var(--font-body)',
        transition: shouldReduceMotion
          ? 'none'
          : 'background-color 350ms ease, border-color 350ms ease, box-shadow 350ms ease',
      };

  return (
    <AnimatePresence>
      {visible && (
        <div
          ref={shellRef}
          data-studylf-nav-shell="true"
          className="pointer-events-none fixed inset-x-0 bottom-[12px] z-50 flex justify-center md:bottom-[36px]"
        >
          <motion.header
            ref={headerRef}
            key="studylf-bottom-glass-navbar"
            data-nav-mode={surface}
            initial={shouldReduceMotion ? { opacity: 0 } : { y: 12, opacity: 0 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { y: 12, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={glassStyle}
            className="pointer-events-auto flex w-[calc(100%-20px)] max-w-[540px] items-center justify-center rounded-2xl px-2.5 py-1.5 md:h-[48px] md:w-fit md:max-w-none md:rounded-full md:px-5 md:py-0"
          >
            {/* Responsive Navigation Links (wraps cleanly on narrow mobile, single-row pill on md+) */}
            <nav
              aria-label="Primary Navigation"
              onMouseLeave={() => setHoveredId(null)}
              className="flex min-w-0 flex-wrap items-center justify-center gap-1 md:flex-nowrap md:gap-3"
            >
              {NAV_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                const isHovered = hoveredId === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link)}
                    onMouseEnter={() => setHoveredId(link.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`group relative shrink-0 rounded-[10px] px-2.5 py-1 font-sans text-[11px] tracking-[0.04em] uppercase whitespace-nowrap transition-colors duration-[350ms] ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-3 sm:py-1.5 sm:text-[12.5px] sm:tracking-[0.05em] ${
                      isActive
                        ? isDarkSurface
                          ? 'bg-[#4F46E5] font-semibold text-white'
                          : 'bg-[var(--bg-dark)] font-semibold text-[var(--text-on-dark)]'
                        : isDarkSurface
                          ? 'font-medium text-[#F4F4F0] hover:text-white'
                          : 'font-medium text-[var(--text)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {/* Subtle hover pill */}
                    {isHovered && !isActive && (
                      <motion.span
                        layoutId={shouldReduceMotion ? undefined : 'studylf-nav-hover-pill'}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className={`absolute inset-0 -z-10 rounded-[10px] ${
                          isDarkSurface ? 'bg-white/[0.12]' : 'bg-[var(--bg-dark)]/[0.08]'
                        }`}
                      />
                    )}

                    <span className="relative z-10">{link.label}</span>
                  </a>
                );
              })}
            </nav>
          </motion.header>
        </div>
      )}
    </AnimatePresence>
  );
}
