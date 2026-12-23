import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  Briefcase,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../../services/api';
import { BrandLogo } from '../BrandLogo';
import { FounderStoriesManager } from '../workspaces/FounderStoriesManager';
import { CmsCollectionManager } from './CmsCollectionManager';
import { AdminOverview, MediaLibrary } from './AdminOverview';
import { SystemModeration } from './SystemModeration';
import './adminStyles.css';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ id: 'overview', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Content Management',
    items: [
      { id: 'stories', label: 'Founder Stories', icon: Film },
      { id: 'opportunity', label: 'Funding Opportunities', icon: Award },
      { id: 'accelerator', label: 'Accelerators & Programs', icon: Rocket },
      { id: 'investor', label: 'Investors', icon: Briefcase },
      { id: 'mentor', label: 'Mentors & Experts', icon: Users },
      { id: 'announcement', label: 'Announcements', icon: Bell },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'media', label: 'Media Library', icon: ImageIcon },
      { id: 'system', label: 'Verification & System', icon: ShieldCheck },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

export function AdminPortal({ user, onCloseWorkspace, onSignOut }) {
  const [section, setSection] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [loadError, setLoadError] = useState('');

  const notify = useCallback((message) => {
    setFeedback(message);
    window.setTimeout(() => setFeedback(''), 4200);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.getAdminDashboard();
      setDashboard(res);
      setLoadError('');
    } catch (err) {
      setLoadError(err?.message || 'Unable to load dashboard metrics.');
    }
  }, []);

  useEffect(() => {
    // Server re-verification of the admin role — never trust localStorage alone.
    let active = true;
    api.me()
      .then((res) => {
        if (!active) return;
        if (res?.user?.role !== 'admin') onCloseWorkspace();
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401) onSignOut();
      });
    return () => { active = false; };
  }, [onCloseWorkspace, onSignOut]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeItem = ALL_NAV.find((item) => item.id === section) || ALL_NAV[0];

  const renderSection = () => {
    switch (section) {
      case 'stories':
        return <FounderStoriesManager onNotify={notify} />;
      case 'opportunity':
      case 'accelerator':
      case 'investor':
      case 'mentor':
      case 'announcement':
        return <CmsCollectionManager key={section} type={section} onNotify={notify} />;
      case 'media':
        return <MediaLibrary />;
      case 'system':
        return <SystemModeration onNotify={notify} />;
      case 'overview':
      default:
        return <AdminOverview dashboard={dashboard} onNavigate={setSection} />;
    }
  };

  return (
    <div className="cms-shell">
      <aside className="cms-sidebar" aria-label="Admin navigation">
        <div className="cms-sidebar-brand">
          <BrandLogo />
          <div>
            <div className="text-[12px] font-bold leading-tight">STUDLYF</div>
            <div className="cms-eyebrow">Admin CMS</div>
          </div>
        </div>

        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="cms-sidebar-group">
            <div className="cms-eyebrow !px-2.5 !pb-2">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`cms-nav-item ${section === item.id ? 'is-active' : ''}`}
                    onClick={() => setSection(item.id)}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div className="mt-auto border-t border-[var(--border)] pt-4">
          <p className="cms-eyebrow !px-2">Signed in as admin</p>
          <p className="mt-1 truncate px-2 text-[12.5px] font-semibold">{user?.full_name || 'STUDLYF Admin'}</p>
          <p className="truncate px-2 text-[11.5px] text-[var(--text-muted)]">{user?.email}</p>
        </div>
      </aside>

      <div className="cms-main">
        <header className="cms-topbar">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="cms-badge cms-badge-featured !rounded-md">Admin</span>
            <span className="truncate text-[13.5px] font-semibold">{activeItem.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="cms-btn cms-btn-sm" onClick={loadDashboard}>
              <RefreshCw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Refresh data</span>
            </button>
            <button type="button" className="cms-btn cms-btn-sm" onClick={onCloseWorkspace}>
              <ArrowLeft className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Public site</span>
            </button>
            <button type="button" className="cms-btn cms-btn-sm cms-btn-danger" onClick={onSignOut}>
              <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <nav className="cms-mobile-tabs" aria-label="Admin sections (compact)">
          {ALL_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`cms-btn cms-btn-sm ${section === item.id ? 'cms-btn-primary' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </nav>

        <main className="cms-page">
          {feedback && (
            <div role="status" className="cms-notice">
              <CheckCircle2 className="h-4 w-4" /> {feedback}
            </div>
          )}
          {loadError && section === 'overview' && (
            <p role="alert" className="cms-alert">{loadError}</p>
          )}
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
