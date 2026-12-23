import React, { useState } from 'react';

/**
 * Renders the company's official logo image with lazy loading and clean error fallback.
 */
export function StartupLogo({ startup, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-9 w-9 rounded-lg p-1.5'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl p-2'
        : 'h-11 w-11 rounded-lg p-1.5';

  const monogramText =
    startup.monogram ||
    (startup.name || 'ST')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

  if (startup.logo && !imgFailed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#DCDCD4] bg-white shadow-2xs ${dims}`}
      >
        <img
          src={startup.logo}
          alt={`${startup.name} logo`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-[#DCDCD4] font-sans text-xs font-bold tracking-wider text-white shadow-2xs ${dims}`}
      style={{ backgroundColor: startup.accent || '#0E1012' }}
      aria-label={`${startup.name} mark`}
    >
      {monogramText}
    </div>
  );
}
