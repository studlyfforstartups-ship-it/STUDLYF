import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';

export function formatDateTime(value, opts = {}) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(opts.locale || 'en-IN', {
    dateStyle: opts.dateStyle || 'medium',
    timeStyle: opts.timeStyle || 'short',
    ...opts,
  });
}

export function formatDate(value) {
  return formatDateTime(value, { dateStyle: 'medium', timeStyle: undefined });
}

export function safeExternalUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function StatusPill({ status }) {
  const s = String(status || 'Unknown');
  const lower = s.toLowerCase();
  let cls = 'sw-badge';
  if (['published', 'accepted', 'confirmed', 'approved', 'shortlisted', 'completed', 'active', 'verified', 'sent', 'delivered'].includes(lower)) {
    cls += ' sw-badge-success';
  } else if (['draft', 'requested', 'under review', 'pending', 'submitted', 'in progress', 'viewed', 'expressed'].includes(lower)) {
    cls += ' sw-badge-accent';
  } else if (['reschedule requested', 'due diligence', 'agreement pending', 'proposal', 'external execution pending'].includes(lower)) {
    cls += ' sw-badge-warn';
  } else if (['rejected', 'declined', 'cancelled', 'archived', 'withdrawn', 'expired', 'closed'].includes(lower)) {
    cls += ' sw-badge-danger';
  }
  return <span className={cls}>{s}</span>;
}

export function PanelHeader({ eyebrow, title, description, actions, right }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="sw-eyebrow mb-1">{eyebrow}</div>}
        <h2 className="font-serif text-2xl leading-tight sm:text-[28px]">{title}</h2>
        {description && <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>{description}</p>}
      </div>
      {(actions || right) && <div className="flex flex-wrap items-center gap-2">{actions || right}</div>}
    </div>
  );
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: '#f0b8b8', background: '#fdf0f0', color: '#9b2c2c' }}>
      <AlertCircle size={16} className="shrink-0" />
      <span className="min-w-0 flex-1 sw-wrap">{message}</span>
      {onRetry && <button type="button" className="sw-btn sw-btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function SuccessNote({ message }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[13px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>
      <CheckCircle2 size={16} className="shrink-0" />
      <span className="min-w-0 sw-wrap">{message}</span>
    </div>
  );
}

export function EmptyNote({ title, description, action }) {
  return (
    <div className="sw-card flex flex-col items-center justify-center px-5 py-10 text-center">
      <Inbox size={20} style={{ color: 'var(--text-muted)' }} className="mb-2" />
      <p className="text-[14px] font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-[12.5px]" style={{ color: 'var(--text-muted)' }}>{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingNote({ label = 'Loading…' }) {
  return (
    <div className="flex items-center gap-2 py-8 text-[13px]" style={{ color: 'var(--text-muted)' }}>
      <Loader2 size={16} className="animate-spin" /> {label}
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-[12px] font-medium" style={{ color: 'var(--text)' }}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>{hint}</span>}
    </label>
  );
}

export function Avatar({ name = '', src = '', size = 36 }) {
  const initials = String(name || 'U').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
  return src ? (
    <img src={src} alt={name} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size, border: '1px solid var(--border)' }} />
  ) : (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold" style={{ width: size, height: size, background: '#eef0fc', color: 'var(--accent-text)' }}>
      {initials || 'U'}
    </span>
  );
}

/** Lightweight polling hook for production-safe near-real-time updates over the existing REST API. */
export function usePolling(callback, intervalMs = 8000, enabled = true) {
  const saved = useRef(callback);
  saved.current = callback;
  useEffect(() => {
    if (!enabled || !intervalMs) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') saved.current?.();
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, enabled]);
}
