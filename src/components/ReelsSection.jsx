import React from 'react';
import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';

/**
 * Reels were previously rendered from a hardcoded local list. There is no
 * backend-managed reel content today, so this section renders an intentional
 * empty state instead of showing fabricated stories. The `reels` anchor is
 * preserved because the site navigation links to it.
 */
export function ReelsSection() {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg)] py-16 text-[var(--text)] sm:py-20">
      <div className="studylf-container">
        <section
          data-nav-section="reels"
          aria-labelledby="reels-heading"
          className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center"
        >
          <span
            id="reels"
            className="studylf-section-anchor inline-block text-xs font-semibold tracking-[0.16em] text-[#F16B45] uppercase"
          >
            Founder Stories
          </span>
          <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF5F0]">
            <Film className="h-5 w-5 text-[#F16B45]" />
          </div>
          <h2 id="reels-heading" className="mt-4 font-serif text-[28px] sm:text-[36px]">
            Stories Behind the Startups
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            Founder reels and stories will appear here when they are published. In the meantime,
            explore the founders building in the STUDYLF ecosystem.
          </p>
          <Link
            to="/founders"
            className="studylf-btn-secondary mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold"
          >
            Explore Founders
          </Link>
        </section>
      </div>
    </div>
  );
}
