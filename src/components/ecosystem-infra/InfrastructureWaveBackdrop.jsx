import React from 'react';

/**
 * Exact authorized reference wave artwork extracted directly from the
 * reference image (/assets/stripe-scale-wave.png) — no procedural recreation.
 */
export function InfrastructureWaveBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mt-2 w-full overflow-hidden md:absolute md:top-[92px] md:left-0 md:mt-0 md:w-full"
    >
      <img
        src="/assets/stripe-scale-wave.png"
        alt=""
        loading="eager"
        decoding="async"
        className="block h-auto w-full select-none object-contain"
        draggable={false}
      />
    </div>
  );
}
