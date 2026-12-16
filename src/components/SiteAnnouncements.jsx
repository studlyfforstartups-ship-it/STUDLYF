import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../services/api';

/**
 * Renders only real, admin-published announcements. When there is nothing
 * published, the component renders nothing — no placeholder content.
 */
export function SiteAnnouncements() {
  const [items, setItems] = useState([]);
  const [dismissed, setDismissed] = useState({});

  useEffect(() => {
    let active = true;
    api.getPublicContent({ kind: 'announcement' })
      .then((r) => { if (active) setItems(Array.isArray(r?.items) ? r.items : []); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);

  const visible = items.filter((item) => !dismissed[item.id]).slice(0, 2);
  if (visible.length === 0) return null;

  return (
    <div className="relative z-30 border-b border-[#DCDCD4] bg-[#11162B] text-white">
      <div className="studylf-container flex flex-wrap items-center justify-center gap-x-6 gap-y-1 py-2 text-center text-xs">
        {visible.map((item) => (
          <div key={item.id} className="flex items-center gap-2">
            <span className="font-semibold">{item.title}</span>
            {item.body && <span className="text-white/70">{item.body}</span>}
            {item.url && (
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#A5B4FC] hover:underline">
                Learn more
              </a>
            )}
            <button
              type="button"
              aria-label={`Dismiss ${item.title}`}
              onClick={() => setDismissed((d) => ({ ...d, [item.id]: true }))}
              className="text-white/60 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
