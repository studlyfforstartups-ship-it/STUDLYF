import React, { useEffect, useRef } from 'react';

/**
 * Six-box OTP input.
 *
 * Props:
 *   value      string[6]  — controlled digit array
 *   onChange   (next: string[6]) => void
 *   disabled   boolean
 *   autoFocus  boolean
 */
export function OtpInput({ value, onChange, disabled = false, autoFocus = true, className = '' }) {
  const refs = useRef([]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const applyDigits = (start, raw) => {
    const digits = String(raw).replace(/\D/g, '').slice(0, 6 - start);
    if (!digits) return;
    const next = [...value];
    for (let i = 0; i < digits.length; i++) next[start + i] = digits[i];
    onChange(next);
    refs.current[Math.min(start + digits.length, 5)]?.focus();
  };

  const handleChange = (index, e) => {
    const v = e.target.value.replace(/\D/g, '');
    if (!v) {
      const next = [...value];
      next[index] = '';
      onChange(next);
      return;
    }
    applyDigits(index, v);
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...value];
      if (next[index]) {
        next[index] = '';
        onChange(next);
      } else if (index > 0) {
        next[index - 1] = '';
        onChange(next);
        refs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      refs.current[index + 1]?.focus();
    }
  };

  return (
    <div
      className={`au-otp-row ${className}`.trim()}
      onPaste={(e) => {
        e.preventDefault();
        applyDigits(0, e.clipboardData.getData('text'));
      }}
    >
      {value.map((digit, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          aria-label={`Verification digit ${i + 1}`}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          disabled={disabled}
          onFocus={(e) => e.target.select()}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => {
            e.preventDefault();
            applyDigits(i, e.clipboardData.getData('text'));
          }}
          className={`au-otp-digit${digit ? ' is-filled' : ''}`}
        />
      ))}
    </div>
  );
}
