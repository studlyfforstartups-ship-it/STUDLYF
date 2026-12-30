import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, Rocket, Search, X } from 'lucide-react';
import { useEcosystemData } from './useEcosystemData';

export function AcceleratorsDiscoveryPage({ opportunities }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { accelerators, loading } = useEcosystemData(opportunities);

  const searchQuery = searchParams.get('q') || '';
  const stageFilter = searchParams.get('stage') || 'All';
  const [showAll, setShowAll] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAll(false);
  };

  const stages = useMemo(
    () => ['All', ...Array.from(new Set(accelerators.map((a) => a.stage).filter(Boolean))).sort()],
    [accelerators]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accelerators.filter((acc) => {
      if (stageFilter !== 'All' && acc.stage !== stageFilter) return false;
      if (q) {
        const hay = `${acc.title} ${acc.provider} ${acc.location} ${acc.sector} ${acc.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accelerators, stageFilter, searchQuery]);

  const visible = showAll ? filtered : filtered.slice(0, 8);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--bg)] pt-22 pb-20 text-[var(--text)]">
      <div className="studylf-container max-w-[1160px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/#opportunities"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#3B49DF] uppercase hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Ecosystem Hub</span>
          </Link>
          <span className="font-mono text-[11px] text-[#6B7280]">
            STUDLYF Accelerators · Cohort Discovery
          </span>
        </div>

        {/* Paiir /accelerators/ Hero: Direct White Surface -> Immediately Into Stage Split List */}
        <section className="rounded-[26px] border border-[#E5E5DF] bg-white p-6 shadow-2xs sm:p-10 lg:p-12">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#6D28D9] uppercase">
              <Rocket className="h-3.5 w-3.5" />
              <span>Ecosystem Hub / Accelerators</span>
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.35rem)] leading-[1.05] tracking-[-0.025em] text-[#11162B]">
              Startup accelerators <em className="font-normal text-[#6D28D9] italic">in India.</em>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4E5258] sm:text-base">
              Structured cohort programs for MVP acceleration, GTM traction, and institutional seed readiness.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#accelerator-list"
                className="inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#6D28D9]"
              >
                <span>Browse cohorts</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                to="/incubators"
                className="inline-flex items-center gap-2 rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#6D28D9]"
              >
                <span>See incubators by hub</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Immediate 2-Column List + Sticky Sidebar (#accelerator-list) */}
        <section id="accelerator-list" className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="flex h-12 items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-3.5 focus-within:border-[#6D28D9]">
              <Search className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search accelerator by name, sector, or city…"
                aria-label="Search accelerators"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#11162B] placeholder:text-[#6B7280] focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => updateParam('q', '')} aria-label="Clear search" className="text-[#6B7280]">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {stages.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {stages.map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={stageFilter === st}
                    onClick={() => updateParam('stage', st)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      stageFilter === st ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#6D28D9]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[1, 2].map((k) => (
                  <div key={k} className="h-40 animate-pulse rounded-2xl border border-[#E5E5DF] bg-white" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#DCDCD4] bg-white p-10 text-center">
                <p className="font-serif text-xl text-[#11162B]">
                  {accelerators.length === 0 ? 'No accelerators are published yet.' : 'No accelerators match your search.'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5258]">
                  {accelerators.length === 0
                    ? 'Published accelerator programs from STUDLYF CMS appear here automatically. In the meantime, explore active TBIs and grants.'
                    : 'Try clearing your search or stage filter.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {(searchQuery || stageFilter !== 'All') ? (
                    <button
                      type="button"
                      onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
                      className="rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white"
                    >
                      Clear filters
                    </button>
                  ) : (
                    <>
                      <Link to="/incubators" className="rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white">
                        Browse Incubators
                      </Link>
                      <Link to="/grants" className="rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2 text-xs font-semibold text-[#11162B]">
                        Browse Grants
                      </Link>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {visible.map((acc) => (
                  <article
                    key={acc.id}
                    onClick={() => navigate(acc.detailRoute)}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#6D28D9]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#F5F3FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#6D28D9] uppercase">
                          Accelerator
                        </span>
                        <span className="font-mono text-[10.5px] font-medium text-[#0E8F52]">
                          {acc.deadline || acc.status}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-lg leading-snug text-[#11162B] group-hover:text-[#6D28D9]">
                        <Link to={acc.detailRoute} onClick={(e) => e.stopPropagation()} className="focus:underline focus:outline-none">
                          {acc.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-[#6B7280]">
                        {acc.provider} · {acc.location}
                      </p>
                      {(acc.support || acc.description) && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#374151]">
                          {acc.support || acc.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#ECECE6] pt-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B49DF]">
                        <span>View program details</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                      {acc.officialWebsite && (
                        <a
                          href={acc.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open ${acc.title} official link`}
                          className="text-[#6B7280] hover:text-[#11162B]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {filtered.length > 8 && (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="rounded-full border border-[#DCDCD4] bg-white px-5 py-2 text-xs font-semibold text-[#11162B]"
                >
                  {showAll ? 'Show fewer' : `Show more (${filtered.length - 8} more)`}
                </button>
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-2xs lg:sticky lg:top-24">
            <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#6D28D9] uppercase">
              Cohort Readiness
            </span>
            <h3 className="mt-2 font-serif text-xl text-[#11162B]">
              Get ready before cohorts open
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4E5258]">
              Accelerators evaluate clarity of customer pain, pilot velocity, and a sharp 12-slide story.
            </p>
            <div className="mt-4 space-y-2">
              <Link
                to="/templates?template=seed-pitch-deck-outline"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#6D28D9]"
              >
                <span>Seed Pitch Deck Outline</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#6D28D9]" />
              </Link>
              <Link
                to="/templates?template=gtm-launch-plan-template"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#6D28D9]"
              >
                <span>90-Day GTM Launch Plan</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#6D28D9]" />
              </Link>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}
export default AcceleratorsDiscoveryPage;
