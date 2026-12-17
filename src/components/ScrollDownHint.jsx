import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';

const APPEAR_DELAY_MS = 3000;
const HIDE_SCROLL_THRESHOLD_PX = 80;

/**
 * Floating landing-page cue reminding visitors they can scroll down to explore STUDYLF.
 * Appears 3s after mount while near the top of the page, hides past 80px, and returns at top.
 */
export function ScrollDownHint() {
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [isAtTop, setIsAtTop] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY <= HIDE_SCROLL_THRESHOLD_PX : true
  );
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDelayElapsed(true);
    }, APPEAR_DELAY_MS);

    const handleScroll = () => {
      setIsAtTop(window.scrollY <= HIDE_SCROLL_THRESHOLD_PX);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleScrollDown = () => {
    const prefersReduced =
      shouldReduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const distance = Math.round(window.innerHeight * 0.85);
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const targetTop = Math.min(maxScroll, window.scrollY + distance);

    window.scrollTo({
      top: targetTop,
      behavior: prefersReduced ? 'instant' : 'smooth',
    });
  };

  const visible = delayElapsed && isAtTop;

  return (
    <AnimatePresence>
      {visible && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 sm:bottom-6">
          <motion.button
            type="button"
            onClick={handleScrollDown}
            aria-label="Scroll down"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: shouldReduceMotion ? 0.12 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#E6E6E0] bg-white/95 px-4 py-2 text-[13px] font-medium tracking-[0.02em] text-[#2F3CC8] shadow-[0_10px_28px_-10px_rgba(59,73,223,0.22)] backdrop-blur-md transition-colors hover:border-[#3B49DF]/30 hover:bg-[#EEF0FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B49DF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            <span>Scroll</span>
            <motion.span
              aria-hidden="true"
              className="inline-flex text-[#2F3CC8]"
              animate={shouldReduceMotion ? undefined : { y: [0, 3, 0] }}
              transition={
                shouldReduceMotion
                  ? undefined
                  : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.25} />
            </motion.span>
          </motion.button>
        </div>
      )}
    </AnimatePresence>
  );
}
