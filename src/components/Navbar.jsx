import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const NAV_LINKS = [
  { id: 'investors', label: 'For Investors', href: '/investors' },
  { id: 'founders', label: 'For Founders', href: '/founders' },
  { id: 'mentors', label: 'For Mentors', href: '/mentors' },
  { id: 'opportunities', label: 'Opportunities', href: '/opportunities' },
  { id: 'about', label: 'About Us', href: '/about' },
];

export function Navbar({
  visible = true,
  activeSection,
  onNavigateSection,
  onNavigateRoute,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState(null);

  const handleNavClick = (e, link) => {
    e.preventDefault();
    if (onNavigateRoute) {
      onNavigateRoute(link.href);
    } else {
      onNavigateSection?.(link.id);
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[12px] z-50 flex justify-center md:bottom-[36px]">
          <motion.header
            key="studylf-bottom-glass-navbar"
            initial={shouldReduceMotion ? { opacity: 0 } : { y: 12, opacity: 0 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { y: 12, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{
              background: 'rgba(244, 244, 240, 0.92)',
              backdropFilter: 'blur(16px) saturate(140%)',
              WebkitBackdropFilter: 'blur(16px) saturate(140%)',
              border: '1px solid var(--border)',
              borderRadius: '9999px',
              boxShadow: '0 10px 30px rgba(14, 16, 18, 0.10)',
              fontFamily: 'var(--font-body)',
            }}
            className="pointer-events-auto flex h-[48px] w-[calc(100%-24px)] items-center justify-between gap-3 px-3 md:w-fit md:px-5"
          >
            {/* Single-Row Minimal Navigation Links */}
            <nav
              aria-label="Primary Navigation"
              onMouseLeave={() => setHoveredId(null)}
              className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:gap-3 md:overflow-visible"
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
                    className={`group relative shrink-0 rounded-[10px] px-3 py-1.5 font-sans text-[12px] tracking-[0.05em] uppercase whitespace-nowrap transition-colors duration-[250ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-[12.5px] ${
                      isActive
                        ? 'bg-[var(--bg-dark)] font-semibold text-[var(--text-on-dark)]'
                        : 'font-medium text-[var(--text)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {/* Subtle hover pill */}
                    {isHovered && !isActive && (
                      <motion.span
                        layoutId={shouldReduceMotion ? undefined : 'studylf-nav-hover-pill'}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-[10px] bg-[var(--bg-dark)]/[0.08]"
                      />
                    )}

                    <span className="relative z-10">{link.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Compact Login / Dashboard action (visible from sm upwards) */}
            {userSession ? (
              <button
                type="button"
                onClick={() => onOpenWorkspace?.()}
                className="hidden shrink-0 rounded-[10px] bg-[var(--accent)] px-3 py-1.5 font-sans text-[12px] font-semibold tracking-[0.04em] text-white transition-colors hover:bg-[var(--accent-deep)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:inline-flex"
              >
                Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth?.('login')}
                className="hidden shrink-0 rounded-[10px] bg-[var(--accent)] px-3 py-1.5 font-sans text-[12px] font-semibold tracking-[0.04em] text-white transition-colors hover:bg-[var(--accent-deep)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:inline-flex"
              >
                Login
              </button>
            )}
          </motion.header>
        </div>
      )}
    </AnimatePresence>
  );
}
