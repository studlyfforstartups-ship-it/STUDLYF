import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { StudlyfLogo } from './StudlyfLogo';

const PORTAL_IDENTITY = {
  '/founders': { label: 'for founders', authMode: 'founder' },
  '/investors': { label: 'for investors', authMode: 'investor' },
  '/mentors': { label: 'for mentors', authMode: 'mentor' },
  '/opportunities': { label: 'opportunities', authMode: 'founder' },
  '/about': { label: 'about us', authMode: 'founder' },
};

export function RolePortalHeader({
  hidden = false,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const { pathname } = useLocation();
  const portal =
    PORTAL_IDENTITY[pathname] ||
    (pathname.startsWith('/startups/')
      ? { label: 'startup profile', authMode: 'investor' }
      : { label: '', authMode: 'founder' });

  return (
    <header
      aria-hidden={hidden || undefined}
      className={`sticky top-0 z-40 border-b border-[var(--border)] bg-white/95 backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        hidden
          ? 'pointer-events-none -translate-y-full opacity-0'
          : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="studylf-container flex min-h-16 flex-wrap items-center justify-between gap-2.5 py-2 sm:h-18 sm:flex-nowrap sm:gap-4 sm:py-0">
        {/* Left: Dominant Official STUDLYF Logo + Lowercase Role Text */}
        <div className="flex min-w-0 items-end gap-2 sm:gap-2.5">
          <Link
            to="/"
            aria-label="STUDLYF Home"
            className="inline-flex shrink-0 items-center py-0.5 transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <StudlyfLogo size="lg" surface="light" />
          </Link>

          {portal.label && (
            <span className="shrink-0 pb-0.5 font-sans text-[13px] font-normal leading-none text-[var(--text-muted)] select-none sm:text-[15px]">
              {portal.label}
            </span>
          )}
        </div>

        {/* Right: Home | Login | Join STUDLYF */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-sans text-[11.5px] font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--text)] sm:px-3 sm:text-[12.5px]"
          >
            <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Home</span>
          </Link>

          {userSession ? (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="studylf-btn-primary rounded-lg px-3 py-1.5 font-sans text-[11.5px] font-medium tracking-[0.03em] sm:px-4 sm:text-[12.5px]"
            >
              Open Workspace
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth?.('login')}
                className="studylf-btn-secondary rounded-lg px-2.5 py-1.5 font-sans text-[11.5px] font-medium tracking-[0.03em] sm:px-4 sm:text-[12.5px]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.(portal.authMode)}
                className="studylf-btn-primary rounded-lg px-2.5 py-1.5 font-sans text-[11.5px] font-medium tracking-[0.03em] sm:px-4 sm:text-[12.5px]"
              >
                Join STUDLYF
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
