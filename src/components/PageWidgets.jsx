import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Smoothly counts up to `value` once visible, respecting prefers-reduced-motion.
 */
export function AnimatedCounter({ value, suffix = '', prefix = '' }) {
  const numericTarget = Number(value) || 0;
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(shouldReduceMotion ? numericTarget : 0);
  const ref = useRef(null);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplay(numericTarget);
      return undefined;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setDisplay(numericTarget);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || animatedRef.current) return;
        animatedRef.current = true;
        const duration = 650;
        const start = performance.now();

        const step = (now) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(Math.round(eased * numericTarget));
          if (progress < 1) {
            requestAnimationFrame(step);
          }
        };

        requestAnimationFrame(step);
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [numericTarget, shouldReduceMotion]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * Subtle section reveal animation when scrolling into view.
 */
export function SectionReveal({ children, className = '', delay = 0 }) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Loading skeleton placeholder card for async directory hydration.
 */
export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-[#EAEAEA] bg-white p-5"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#EAEAEA]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-[#EAEAEA]" />
              <div className="h-3 w-1/3 rounded bg-[#F5F5F0]" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-3 w-full rounded bg-[#F4F4F0]" />
            <div className="h-3 w-4/5 rounded bg-[#F4F4F0]" />
          </div>
        </div>
      ))}
    </div>
  );
}
