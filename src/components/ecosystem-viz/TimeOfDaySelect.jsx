import React, { useEffect, useId, useRef, useState } from 'react';
import { TIME_OF_DAY_OPTIONS } from './palettes';

/**
 * Stripe's 6-state animated sun/moon SVG icon (20x20 viewBox):
 * pre-dawn, sunrise, daytime, dusk, sunset, and night each animate
 * distinct sun arcs, rays, and moon phase.
 */
function TimeOfDayIcon({ value }) {
  return (
    <svg
      className="time-of-day-select-icon"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      data-value={value}
    >
      <g className="time-of-day-select-icon__sun-group">
        <circle
          className="time-of-day-select-icon__sun-center"
          cx="10"
          cy="10"
          r="3.25"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-one"
          pathLength="1"
          x1="10"
          y1="2.2"
          x2="10"
          y2="4.2"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-two"
          pathLength="1"
          x1="15.5"
          y1="4.5"
          x2="14.1"
          y2="5.9"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-three"
          pathLength="1"
          x1="17.8"
          y1="10"
          x2="15.8"
          y2="10"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-four"
          pathLength="1"
          x1="15.5"
          y1="15.5"
          x2="14.1"
          y2="14.1"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-five"
          pathLength="1"
          x1="10"
          y1="17.8"
          x2="10"
          y2="15.8"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-six"
          pathLength="1"
          x1="4.5"
          y1="15.5"
          x2="5.9"
          y2="14.1"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-seven"
          pathLength="1"
          x1="2.2"
          y1="10"
          x2="4.2"
          y2="10"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          className="time-of-day-select-icon__ray time-of-day-select-icon__ray-eight"
          pathLength="1"
          x1="4.5"
          y1="4.5"
          x2="5.9"
          y2="5.9"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </g>
      <path
        className="time-of-day-select-icon__moon"
        d="M15.4 12.1A5.6 5.6 0 0 1 7.9 4.6a5.6 5.6 0 1 0 7.5 7.5Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TimeOfDaySelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, TIME_OF_DAY_OPTIONS.findIndex((o) => o.value === value))
  );
  const rootRef = useRef(null);
  const listboxId = useId();
  const selectedOption =
    TIME_OF_DAY_OPTIONS.find((o) => o.value === value) || TIME_OF_DAY_OPTIONS[1];

  useEffect(() => {
    const idx = TIME_OF_DAY_OPTIONS.findIndex((o) => o.value === value);
    if (idx !== -1) setActiveIndex(idx);
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % TIME_OF_DAY_OPTIONS.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + TIME_OF_DAY_OPTIONS.length) % TIME_OF_DAY_OPTIONS.length
        );
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const opt = TIME_OF_DAY_OPTIONS[activeIndex];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
        }
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeIndex, onChange]);

  return (
    <div ref={rootRef} className="time-of-day-select">
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={`${selectedOption.label}. Choose a time of day`}
        data-value={value}
        onClick={() => setOpen((prev) => !prev)}
        className="time-of-day-select__trigger"
      >
        <span className="time-of-day-select__trigger-icon">
          <TimeOfDayIcon value={value} />
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-orientation="vertical"
          aria-label="Time of day theme"
          className={`time-of-day-select__menu stats-section--time-${value}`}
          data-status="open"
          data-value={value}
        >
          {TIME_OF_DAY_OPTIONS.map((option, idx) => {
            const isSelected = option.value === value;
            const isActive = idx === activeIndex;
            return (
              <div
                key={option.value}
                role="option"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={[
                  'time-of-day-select__option',
                  isSelected && 'time-of-day-select__option--selected',
                  isActive && 'time-of-day-select__option--active',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="time-of-day-select__option-icon">
                  <TimeOfDayIcon value={option.value} />
                </span>
                <span className="time-of-day-select__option-label">{option.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
