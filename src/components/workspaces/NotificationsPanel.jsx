import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../services/api';
import { EmptyNote, ErrorNote, LoadingNote, PanelHeader, StatusPill, formatDateTime, usePolling } from './WorkspaceBits';

export function NotificationBell({ onOpen, unreadCount = 0 }) {
  return (
    <button type="button" className="sw-btn sw-btn-sm relative" onClick={onOpen} aria-label={`Notifications (${unreadCount} unread)`}>
      <Bell size={15} />
      <span className="sw-hide-mobile">Notifications</span>
      {unreadCount > 0 && (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white" style={{ background: 'var(--accent)' }}>
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  );
}

export default function NotificationsPanel({ compact = false, onCountChange }) {
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getNotifications();
      setData(res || { notifications: [], unreadCount: 0 });
      onCountChange?.(res?.unreadCount || 0);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Could not load notifications.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => { load(); }, [load]);
  usePolling(() => load(true), 15000);

  const markRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setData((prev) => ({
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)),
        unreadCount: Math.max(0, prev.unreadCount - (prev.notifications.find((n) => n.id === id && !n.is_read) ? 1 : 0)),
      }));
      const fresh = await api.getNotifications();
      setData(fresh);
      onCountChange?.(fresh.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Could not update notification.');
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await api.markAllNotificationsRead();
      await load(true);
    } catch (err) {
      setError(err.message || 'Could not mark notifications as read.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sw-root min-w-0">
      {!compact && (
        <PanelHeader
          eyebrow="STUDLYF Updates"
          title="Notifications"
          description="Persistent alerts for messages, meetings, opportunities, applications, and platform updates."
          actions={data.unreadCount > 0 ? (
            <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={markAll} disabled={busy}>
              <CheckCheck size={14} /> Mark all read ({data.unreadCount})
            </button>
          ) : null}
        />
      )}
      <ErrorNote message={error} onRetry={() => load()} />
      {loading ? <LoadingNote label="Loading notifications…" /> : data.notifications.length === 0 ? (
        <EmptyNote title="You're all caught up" description="Important workspace activity will appear here." />
      ) : (
        <div className="space-y-2.5">
          {data.notifications.map((n) => (
            <div
              key={n.id}
              className="sw-card flex flex-wrap items-start gap-3 p-3.5 sm:p-4"
              style={!n.is_read ? { borderColor: 'color-mix(in srgb, var(--accent) 35%, var(--border))', background: '#fafbff' } : undefined}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[13.5px] font-semibold leading-snug sw-wrap">{n.title}</p>
                  {!n.is_read && <StatusPill status="New" />}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed sw-wrap" style={{ color: 'var(--text-muted)' }}>{n.body}</p>
                <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{formatDateTime(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <button type="button" className="sw-btn sw-btn-sm" onClick={() => markRead(n.id)}>Mark read</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
