import React from 'react';
import { ArrowUpRight, Bookmark, Globe, MapPin } from 'lucide-react';
import { StartupLogo } from './StartupLogo';

const STAGE_STYLES = {
  'Pre-Seed': 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]',
  Seed: 'border-[var(--accent)]/40 bg-[var(--bg)] text-[var(--accent-text)]',
  'Series A': 'border-[var(--bg-dark)]/25 bg-[var(--bg)] text-[var(--text)]',
};

export function StartupCard({
  startup,
  isSaved,
  onToggleSave,
  onViewDetails,
  compact = false,
}) {
  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]/35 hover:shadow-md ${
        compact ? 'p-4.5' : 'p-6'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <StartupLogo startup={startup} size={compact ? 'sm' : 'md'} />
            <div className="min-w-0">
              <h3 className="truncate font-sans text-[16px] font-bold tracking-tight text-[var(--text)] transition-colors group-hover:text-[var(--accent-text)]">
                {startup.name}
              </h3>
              <p className="font-sans text-[14px] font-medium text-[var(--text-muted)]">
                {startup.category}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(startup.id)}
            aria-label={
              isSaved
                ? `Remove ${startup.name} from saved startups`
                : `Save ${startup.name} to watchlist`
            }
            title={isSaved ? 'Saved in watchlist' : 'Save startup'}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isSaved
                ? 'border-[var(--accent)] bg-[var(--bg)] text-[var(--accent-text)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`} />
          </button>
        </div>

        <p
          className={`mt-3.5 font-sans text-[14.5px] leading-[1.6] text-[var(--text-muted)] ${
            compact ? 'line-clamp-2' : 'line-clamp-3'
          }`}
        >
          {startup.shortDescription}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
              STAGE_STYLES[startup.stage] || STAGE_STYLES['Pre-Seed']
            }`}
          >
            {startup.stage}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 font-sans text-[12px] font-medium text-[var(--text-muted)]">
            <MapPin className="h-3 w-3 text-[var(--accent)]" />
            {startup.location}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
        <div className="min-w-0">
          {startup.website ? (
            <a
              href={startup.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 truncate font-sans text-[13px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-text)]"
              title={`Visit ${startup.name}`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span className="truncate">{startup.website.replace(/^https?:\/\/(www\.)?/, '')}</span>
            </a>
          ) : (
            <span className="font-sans text-[13px] font-medium text-[var(--text-muted)]">
              {startup.fundingAsk}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(startup)}
          className="studylf-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-sans text-[13px] font-semibold"
        >
          <span>View Profile</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}
