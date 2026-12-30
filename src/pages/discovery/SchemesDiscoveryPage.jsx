import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Landmark, Search, Sparkles, X } from 'lucide-react';
import { useEcosystemData } from './useEcosystemData';

const QUICK_INTENTS = [
  { id: 'all', label: 'All schemes', q: '' },
  { id: 'seed', label: 'Seed & proof-of-concept', q: 'proof of concept' },
  { id: 'biotech', label: 'Biotech & HealthTech', q: 'biotech' },
  { id: 'hardware', label: 'Hardware & physical prototypes', q: 'prototype' },
  { id: 'state', label: 'State incentives', q: 'Andhra Pradesh' },
];

export function SchemesDiscoveryPage({ opportunities }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { schemes, incubators, loading } = useEcosystemData(opportunities);

  const allSchemes = useMemo(() => {
    const combined = [...schemes];
    const seen = new Set(combined.map((s) => s.id));
    for (const inc of incubators) {
      if (!seen.has(inc.id)) combined.push(inc);
    }
    return combined;
  }, [schemes, incubators]);

  const searchQuery = searchParams.get('q') || '';
  const scopeFilter = searchParams.get('scope') || 'All';
  const locationFilter = searchParams.get('location') || 'All';
  const sectorFilter = searchParams.get('sector') || 'All';
  const sortBy = searchParams.get('sort') || 'default';

  const [showMore, setShowMore] = useState(false);

  // Interactive client-side eligibility checker state (#scheme-matcher)
  const [matcherStage, setMatcherStage] = useState('All');
  const [matcherLocation, setMatcherLocation] = useState('All');
  const [matcherSector, setMatcherSector] = useState('All');
  const [matcherSubmitted, setMatcherSubmitted] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === 'default') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowMore(false);
  };

  const resetAll = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
    setShowMore(false);
  };

  const isStateScheme = (s) => (s.location || '').toLowerCase() !== 'india' && (s.location || '').toLowerCase() !== 'pan-india';

  const supportCounts = useMemo(() => {
    const map = {};
    for (const s of allSchemes) {
      const k = s.grantType || 'Government Grant';
      map[k] = (map[k] || 0) + 1;
    }
    return Object.entries(map);
  }, [allSchemes]);

  const locations = useMemo(
    () => ['All', ...Array.from(new Set(allSchemes.map((s) => s.location).filter(Boolean))).sort()],
    [allSchemes]
  );

  const sectors = useMemo(
    () => ['All', ...Array.from(new Set(allSchemes.map((s) => s.sector).filter(Boolean))).sort()],
    [allSchemes]
  );

  const stages = useMemo(
    () => ['All', ...Array.from(new Set(allSchemes.map((s) => s.stage).filter(Boolean))).sort()],
    [allSchemes]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = allSchemes.filter((s) => {
      if (scopeFilter === 'Central' && isStateScheme(s)) return false;
      if (scopeFilter === 'State' && !isStateScheme(s)) return false;
      if (locationFilter !== 'All' && s.location !== locationFilter) return false;
      if (sectorFilter !== 'All' && s.sector !== sectorFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.provider} ${s.grantType} ${s.sector} ${s.location} ${s.description} ${s.eligibility}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'open') {
      list = list.slice().sort((a, b) => (a.status === 'Closed' ? 1 : 0) - (b.status === 'Closed' ? 1 : 0));
    } else if (sortBy === 'az') {
      list = list.slice().sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [allSchemes, scopeFilter, locationFilter, sectorFilter, searchQuery, sortBy]);

  const matcherResults = useMemo(() => {
    if (!matcherSubmitted) return [];
    return allSchemes.filter((s) => {
      if (matcherStage !== 'All' && s.stage !== matcherStage) return false;
      if (matcherLocation !== 'All' && s.location !== matcherLocation && s.location !== 'India') return false;
      if (matcherSector !== 'All' && s.sector !== matcherSector && s.sector !== 'All Sectors') return false;
      return true;
    });
  }, [matcherSubmitted, allSchemes, matcherStage, matcherLocation, matcherSector]);

  const visible = showMore ? filtered : filtered.slice(0, 9);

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
            STUDLYF Schemes · Central &amp; State Policy
          </span>
        </div>

        {/* Paiir /schemes/ Hero: Inline Search + "I need" Intent Pills + Eligibility Matcher CTA */}
        <section className="rounded-[26px] border border-[#11162B]/10 bg-gradient-to-br from-[#CCFBF1] via-[#ECFEFF] to-[#BAE6FD] p-6 sm:p-10 lg:p-12">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#0369A1] uppercase">
              <Landmark className="h-3.5 w-3.5" />
              <span>Government Schemes · Policy Directory</span>
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.45rem)] leading-[1.04] tracking-[-0.025em] text-[#11162B]">
              Government schemes, <em className="font-normal text-[#0369A1] italic">all in one place.</em>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#374151] sm:text-base">
              {loading
                ? 'Loading verified central and state schemes…'
                : `${allSchemes.length} verified central and state support schemes across India — completely open to search and check eligibility.`}
            </p>

            {/* Integrated Hero Search */}
            <div className="mt-6 flex h-13 items-center gap-2 rounded-2xl border border-white/80 bg-white px-4 shadow-2xs focus-within:border-[#0369A1] sm:h-14">
              <Search className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search schemes (e.g. NIDHI, BIRAC, TIDE, Andhra Pradesh)…"
                aria-label="Search government schemes"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#11162B] placeholder:text-[#6B7280] focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => updateParam('q', '')} aria-label="Clear scheme search" className="text-[#6B7280] hover:text-[#11162B]">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* "I need" Intent Quick-Filter Pills */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#0369A1] uppercase">
                I need:
              </span>
              {QUICK_INTENTS.map((intent) => {
                const active = searchQuery.toLowerCase() === intent.q.toLowerCase();
                return (
                  <button
                    key={intent.id}
                    type="button"
                    onClick={() => updateParam('q', intent.q)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[#11162B] bg-[#11162B] text-white'
                        : 'border-white/80 bg-white/75 text-[#11162B] hover:bg-white'
                    }`}
                  >
                    {intent.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#scheme-matcher"
                className="inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0369A1]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Find schemes for me (Free Check)</span>
              </a>
              <a
                href="#schemes-directory"
                className="inline-flex items-center gap-2 rounded-full border border-[#11162B]/20 bg-white/80 px-5 py-2.5 text-xs font-semibold text-[#11162B] hover:bg-white"
              >
                <span>Browse all schemes</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* By Type of Support Cards (Paiir /schemes/ second section) */}
        {supportCounts.length > 0 && (
          <section className="mt-10">
            <h2 className="font-serif text-xl text-[#11162B]">By type of support</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {supportCounts.map(([label, cnt]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    updateParam('q', label === 'Incubation' ? 'incubation' : '');
                    document.getElementById('schemes-directory')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex items-center justify-between rounded-2xl border border-[#E5E5DF] bg-white p-5 text-left transition hover:border-[#0369A1]"
                >
                  <div>
                    <span className="block text-sm font-semibold text-[#11162B]">{label}</span>
                    <span className="mt-1 block font-mono text-xs text-[#6B7280]">
                      {cnt} {cnt === 1 ? 'verified scheme' : 'verified schemes'}
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#0369A1]" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Full-Width Horizontal Filter Bar + 3-Column Scheme Cards (#schemes-directory) */}
        <section id="schemes-directory" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCDCD4] pb-4">
            <div>
              <h2 className="font-serif text-2xl text-[#11162B]">Every scheme, one search</h2>
              <p className="mt-1 text-xs text-[#4E5258]">
                Showing {filtered.length} of {allSchemes.length} verified schemes
              </p>
            </div>
            {(searchQuery || scopeFilter !== 'All' || locationFilter !== 'All' || sectorFilter !== 'All') && (
              <button type="button" onClick={resetAll} className="font-mono text-xs font-semibold text-[#0369A1] hover:underline">
                Reset filters
              </button>
            )}
          </div>

          {/* Horizontal Filters (Scope Tabs, State Dropdown, Sort, Sector Pills) */}
          <div className="mt-4 space-y-3 rounded-2xl border border-[#E5E5DF] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scheme jurisdiction scope">
                {['All', 'Central', 'State'].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    aria-pressed={scopeFilter === sc}
                    onClick={() => updateParam('scope', sc)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      scopeFilter === sc ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-[#FBFAF7] text-[#4E5258] hover:border-[#0369A1]'
                    }`}
                  >
                    {sc === 'All' ? 'All India & State' : sc}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {locations.length > 1 && (
                  <select
                    value={locationFilter}
                    onChange={(e) => updateParam('location', e.target.value)}
                    aria-label="Filter schemes by state"
                    className="h-9 rounded-lg border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
                  >
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc === 'All' ? 'All States / Regions' : loc}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={sortBy}
                  onChange={(e) => updateParam('sort', e.target.value)}
                  aria-label="Sort schemes"
                  className="h-9 rounded-lg border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
                >
                  <option value="default">Sort: Default</option>
                  <option value="open">Open first</option>
                  <option value="az">A to Z</option>
                </select>
              </div>
            </div>

            {sectors.length > 2 && (
              <div className="flex gap-1.5 overflow-x-auto border-t border-[#ECECE6] pt-3 [scrollbar-width:none]">
                {sectors.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={sectorFilter === sec}
                    onClick={() => updateParam('sector', sec)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                      sectorFilter === sec ? 'border-[#0369A1] bg-[#0369A1] text-white' : 'border-[#E5E5DF] bg-white text-[#4E5258] hover:border-[#0369A1]'
                    }`}
                  >
                    {sec === 'All' ? 'Every sector' : sec}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3-Column Scheme Cards (Paiir .fa-sc hierarchy) */}
          {visible.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#DCDCD4] bg-white p-10 text-center">
              <p className="font-serif text-xl text-[#11162B]">No scheme matches that yet.</p>
              <p className="mt-1 text-sm text-[#4E5258]">Try another keyword or clear your active filters.</p>
              <button type="button" onClick={resetAll} className="mt-4 rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white">
                Clear filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visible.map((s) => {
                const isClosed = s.status === 'Closed';
                const scopeTag = isStateScheme(s) ? `State · ${s.location}` : `Central · ${s.location}`;
                return (
                  <article
                    key={s.id}
                    onClick={() => navigate(s.detailRoute)}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#0369A1] hover:shadow-md"
                  >
                    <div>
                      <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#0369A1] uppercase">
                        {scopeTag}
                      </span>
                      <h3 className="mt-2 font-serif text-lg leading-snug text-[#11162B] group-hover:text-[#0369A1]">
                        <Link to={s.detailRoute} onClick={(e) => e.stopPropagation()} className="focus:underline focus:outline-none">
                          {s.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs font-medium text-[#6B7280]">{s.provider}</p>
                      {(s.support || s.description) && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#374151]">
                          {s.support || s.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#ECECE6] pt-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          isClosed ? 'bg-[#FCEBEB] text-[#C23131]' : 'bg-[#E7F6EC] text-[#0E8F52]'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {s.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#11162B] group-hover:text-[#0369A1]">
                        <span>View</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filtered.length > 9 && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="rounded-full border border-[#DCDCD4] bg-white px-6 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#0369A1]"
              >
                {showMore ? 'Show fewer schemes' : `Show more schemes (${filtered.length - 9} more)`}
              </button>
            </div>
          )}
        </section>

        {/* Interactive Eligibility Matcher (Paiir /schemes/check/ pattern, 100% Free & Real CMS Data) */}
        <section id="scheme-matcher" className="mt-14 rounded-[24px] border border-[#E5E5DF] bg-white p-6 sm:p-8">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#0369A1] uppercase">
              Free Eligibility Check · Zero Sign-up
            </span>
            <h2 className="mt-2 font-serif text-2xl text-[#11162B] sm:text-3xl">
              Find schemes your startup likely qualifies for
            </h2>
            <p className="mt-1.5 text-sm text-[#4E5258]">
              Select your current stage, region, and sector to surface relevant verified schemes immediately.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select
              value={matcherStage}
              onChange={(e) => setMatcherStage(e.target.value)}
              aria-label="Startup stage"
              className="h-10 rounded-xl border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
            >
              {stages.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'Stage: Any' : st}
                </option>
              ))}
            </select>
            <select
              value={matcherLocation}
              onChange={(e) => setMatcherLocation(e.target.value)}
              aria-label="Startup state or location"
              className="h-10 rounded-xl border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'Location: Any India' : loc}
                </option>
              ))}
            </select>
            <select
              value={matcherSector}
              onChange={(e) => setMatcherSector(e.target.value)}
              aria-label="Startup sector"
              className="h-10 rounded-xl border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
            >
              {sectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec === 'All' ? 'Sector: Any' : sec}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setMatcherSubmitted(true)}
              className="h-10 rounded-xl bg-[#11162B] px-4 text-xs font-semibold text-white transition hover:bg-[#0369A1]"
            >
              Check Matching Schemes
            </button>
          </div>

          {matcherSubmitted && (
            <div className="mt-6 border-t border-[#ECECE6] pt-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#11162B]">
                  {matcherResults.length} likely matching {matcherResults.length === 1 ? 'scheme' : 'schemes'} found:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMatcherStage('All');
                    setMatcherLocation('All');
                    setMatcherSector('All');
                    setMatcherSubmitted(false);
                  }}
                  className="font-mono text-xs font-semibold text-[#0369A1] hover:underline"
                >
                  Start again
                </button>
              </div>
              {matcherResults.length === 0 ? (
                <p className="mt-2 text-xs text-[#4E5258]">No verified schemes match that exact combination yet.</p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {matcherResults.map((m) => (
                    <Link
                      key={m.id}
                      to={m.detailRoute}
                      className="flex items-start gap-2.5 rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-4 hover:border-[#0369A1]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E8F52]" />
                      <div>
                        <p className="text-sm font-semibold text-[#11162B]">{m.title}</p>
                        <p className="mt-0.5 text-xs text-[#4E5258]">{m.eligibility}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
export default SchemesDiscoveryPage;
