import React from 'react';
import studylfLogoImg from '../assets/studylf-logo.png';

const SIZE_CLASSES = {
  sm: 'h-4 sm:h-5',
  md: 'h-5 sm:h-6',
  lg: 'h-6 sm:h-7',
  xl: 'h-7 sm:h-8',
};

/**
 * Renders the official founder-provided STUDLYF logo as a transparent PNG
 * with solid black letterforms and preserved aspect ratio.
 */
export function StudlyfLogo({
  size = 'md',
  surface = 'light',
  className = '',
  showTag = false,
}) {
  const imgHeight = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const logoImg = (
    <img
      src={studylfLogoImg}
      alt="STUDLYF"
      decoding="async"
      className={`${imgHeight} w-auto shrink-0 object-contain select-none`}
    />
  );

  if (surface === 'plate') {
    return (
      <span
        className={`inline-flex flex-col items-center rounded-xl border border-[#DCDCD4] bg-white px-4 py-2.5 shadow-sm ${className}`}
      >
        {logoImg}
        {showTag && (
          <span className="mt-1.5 font-mono text-[9.5px] font-medium tracking-[0.16em] text-[#4E5258] uppercase">
            India Startup Ecosystem
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col leading-none ${className}`}>
      {logoImg}
      {showTag && (
        <span className="mt-1.5 font-mono text-[9.5px] font-medium tracking-[0.16em] text-[#4E5258] uppercase">
          India Startup Ecosystem
        </span>
      )}
    </span>
  );
}
