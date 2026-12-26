import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Full-width editorial image banner placed directly below the Hero.
 * Placeholder image: swap for a wide-angle architectural shot of an Indian startup studio or coworking hub.
 */
export function EditorialBanner() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      aria-label="India Startup Ecosystem Editorial Banner"
      className="relative w-full overflow-hidden border-b border-[var(--border-on-dark)] bg-[var(--bg-dark)]"
    >
      <div className="relative h-[46svh] min-h-[340px] max-h-[520px] w-full overflow-hidden">
        {/* PLACEHOLDER IMAGE: Replace with wide-angle collaborative Indian founder workspace photography (1600x700px) */}
        <img
          src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80"
          srcSet="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=75 800w, https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80 1600w"
          sizes="100vw"
          alt="Sunlit modern startup studio where founders and operators collaborate"
          loading="lazy"
          className="studylf-photo h-full w-full"
        />

        {/* Deep burgundy editorial overlay for crisp cream text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#380D16]/72"
        />

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 mx-auto flex max-w-4xl flex-col items-center justify-center px-6 text-center text-[var(--text-on-dark)]"
        >
          <span className="font-mono text-[11px] font-medium tracking-[0.26em] text-[var(--accent)] uppercase">
            Built Across India&apos;s Innovation Hubs
          </span>
          <p className="mt-3 text-[clamp(1.75rem,3.6vw,2.75rem)] leading-[1.2] font-medium tracking-[-0.018em] text-[var(--text-on-dark)]">
            Where India&apos;s <span className="font-editorial">next-generation</span> builders meet aligned capital.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
