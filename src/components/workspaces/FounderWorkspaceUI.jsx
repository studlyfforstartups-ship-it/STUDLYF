import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

export function AnimatedNumber({ value }) {
  const shouldReduceMotion = useReducedMotion();
  const numericTarget = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const [display, setDisplay] = useState(numericTarget ?? value);

  useEffect(() => {
    if (numericTarget === null || shouldReduceMotion) {
      setDisplay(value);
      return undefined;
    }

    let frameId = null;
    const duration = 420;
    const start = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(numericTarget * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [numericTarget, shouldReduceMotion, value]);

  return <>{display}</>;
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#E5E5DF] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
            {eyebrow}
          </span>
        )}
        <h1 className="mt-1 font-serif text-[26px] leading-tight text-[#0E1012] sm:text-[32px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#4E5258] sm:text-[15px]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function StatGrid({ stats }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      {stats.map((stat, idx) => {
        const Icon = stat.icon;
        return (
          <motion.div
            key={stat.label}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion ? { duration: 0 } : { duration: 0.22, delay: idx * 0.04 }
            }
            className="group min-w-0 rounded-2xl border border-[#E2E2DC] bg-white p-4 shadow-[0_8px_24px_-18px_rgba(14,16,18,0.16)] transition duration-200 hover:-translate-y-0.5 hover:border-[#3B49DF]/40 hover:shadow-[0_14px_30px_-18px_rgba(59,73,223,0.22)] sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#4E5258] uppercase">
                {stat.label}
              </p>
              {Icon && (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF0FC] text-[#3B49DF] transition group-hover:bg-[#3B49DF] group-hover:text-white">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </div>
            <p className="mt-2.5 font-sans text-2xl font-bold text-[#0E1012] tabular-nums sm:text-[28px]">
              <AnimatedNumber value={stat.value} />
            </p>
            {stat.hint && <p className="mt-1 text-xs text-[#6B7280]">{stat.hint}</p>}
          </motion.div>
        );
      })}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  let cls = 'border-[#DCDCD4] bg-[#F4F4F0] text-[#0E1012]';
  if (s.includes('shortlist') || s.includes('accept') || s.includes('approv') || s.includes('submit')) {
    cls = 'border-emerald-200 bg-emerald-50 text-emerald-700';
  } else if (s.includes('review') || s.includes('progress') || s.includes('schedul') || s.includes('sent')) {
    cls = 'border-[#3B49DF]/25 bg-[#EEF0FC] text-[#2F3CC8]';
  } else if (s.includes('reject') || s.includes('declin') || s.includes('withdrawn') || s.includes('expir')) {
    cls = 'border-red-200 bg-red-50 text-red-700';
  } else if (s.includes('pending') || s.includes('draft') || s.includes('clarif')) {
    cls = 'border-amber-200 bg-amber-50 text-amber-800';
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}

export function DetailModal({ open, onClose, title, subtitle, children }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1012]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCDCD4] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E5DF] px-6 py-4">
          <div>
            {subtitle && (
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#3B49DF] uppercase">
                {subtitle}
              </p>
            )}
            <h2 className="mt-0.5 font-serif text-2xl text-[#0E1012]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-[#DCDCD4] p-1.5 text-[#4E5258] hover:text-[#0E1012]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}
