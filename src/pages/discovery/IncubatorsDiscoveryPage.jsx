import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, ExternalLink, MapPin, Search, X } from 'lucide-react';
import { useEcosystemData } from './useEcosystemData';

export function IncubatorsDiscoveryPage({ opportunities }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { incubators, loading } = useEcosystemData(opportunities);

  const searchQuery = searchParams.get('q') || '';
  const regionFilter = searchParams.get('region') || 'All';
  const stageFilter = searchParams.get('stage') || 'All';
  const [showAll, setShowAll] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAll(false);
  };

  const regions = useMemo(
    () => ['All', ...Array.from(new Set(incubators.map((i) => i.location).filter(Boolean))).sort()],
    [incubators]
  );

  const stages = useMemo(
    () => ['All', ...Array.from(new Set(incubators.map((i) => i.stage).filter(Boolean))).sort()],
    [incubators]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incubators.filter((inc) => {
      if (regionFilter !== 'All' && inc.location !== regionFilter) return false;
      if (stageFilter !== 'All' && inc.stage !== stageFilter) return false;
      if (q) {
        const hay = `${inc.title} ${inc.provider} ${inc.location} ${inc.sector} ${inc.description} ${inc.support}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incubators, regionFilter, stageFilter, searchQuery]);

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
            STUDLYF Incubators · TBIs &amp; Innovation Hubs
          </span>
        </div>

        {/* Paiir /incubators/ Light Editorial Hero */}
        <section className="rounded-[26px] border border-[#E5E5DF] bg-white p-6 shadow-2xs sm:p-10 lg:p-12">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#3B49DF] uppercase">
              <Building2 className="h-3.5 w-3.5" />
              <span>Ecosystem Hub / Incubators</span>
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.35rem)] leading-[1.05] tracking-[-0.025em] text-[#11162B]">
              Startup incubators in India, <em className="font-normal text-[#4F46E5] italic">by hub.</em>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4E5258] sm:text-base">
              Verified Technology Business Incubators (TBIs), state hub-and-spoke networks, and physical prototyping centres.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#incubator-list"
                className="inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#3B49DF]"
              >
                <span>Browse incubators</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                to="/accelerators"
                className="inline-flex items-center gap-2 rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>See accelerators</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Paiir /incubators/ Regional Hub Selector Strip */}
        <section className="mt-8 rounded-2xl border border-[#E5E5DF] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl text-[#11162B]">Incubators near you</h2>
              <p className="mt-0.5 text-xs text-[#4E5258]">
                {loading ? 'Loading hubs…' : `${incubators.length} verified incubation hubs currently published. Pick a region:`}
              </p>
            </div>
            <span className="font-mono text-[11px] text-[#6B7280]">Free · Official intake info</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {regions.map((reg) => {
              const active = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    updateParam('region', reg);
                    document.getElementById('incubator-list')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    active ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-[#FBFAF7] text-[#11162B] hover:border-[#3B49DF]'
                  }`}
                >
                  <MapPin className="h-3 w-3 opacity-75" />
                  <span>{reg === 'All' ? 'All India & Regional Hubs' : reg}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2-Column Incubator List + Sticky Sidebar */}
        <section id="incubator-list" className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="flex h-12 items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-3.5 focus-within:border-[#3B49DF]">
              <Search className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search by incubator name, city, or sector…"
                aria-label="Search incubators"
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
                      stageFilter === st ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#3B49DF]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            {visible.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#DCDCD4] bg-white p-10 text-center">
                <p className="font-serif text-xl text-[#11162B]">
                  {incubators.length === 0 ? 'No incubators are available yet.' : 'No incubators match your search.'}
                </p>
                <p className="mt-1.5 text-sm text-[#4E5258]">
                  {(searchQuery || regionFilter !== 'All' || stageFilter !== 'All')
                    ? 'Try clearing filters or selecting All hubs.'
                    : 'Published incubation programs from STUDLYF CMS appear here.'}
                </p>
                {(searchQuery || regionFilter !== 'All' || stageFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
                    className="mt-4 rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {visible.map((inc) => (
                  <article
                    key={inc.id}
                    onClick={() => navigate(inc.detailRoute)}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#3B49DF]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8] uppercase">
                          Incubator
                        </span>
                        <span className="font-mono text-[10.5px] font-medium text-[#0E8F52]">
                          {inc.deadline || inc.status}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-lg leading-snug text-[#11162B] group-hover:text-[#3B49DF]">
                        <Link to={inc.detailRoute} onClick={(e) => e.stopPropagation()} className="focus:underline focus:outline-none">
                          {inc.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-[#6B7280]">
                        {inc.provider} · {inc.location}
                      </p>
                      {(inc.support || inc.description) && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#374151]">
                          {inc.support || inc.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#ECECE6] pt-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B49DF]">
                        <span>View incubator &amp; apply</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                      {inc.officialWebsite && (
                        <a
                          href={inc.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open ${inc.title} portal`}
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
            <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#3B49DF] uppercase">
              Incubation Prep
            </span>
            <h3 className="mt-2 font-serif text-xl text-[#11162B]">
              Applying to a TBI or hub?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4E5258]">
              Most TBIs ask for a concise 1-page summary, validated user problem notes, and an early product deck.
            </p>
            <div className="mt-4 space-y-2">
              <Link
                to="/templates?template=one-page-executive-summary"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>One-Page Executive Summary</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#3B49DF]" />
              </Link>
              <Link
                to="/grants"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>Browse Proof-of-Concept Grants</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#3B49DF]" />
              </Link>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}
export default IncubatorsDiscoveryPage;
