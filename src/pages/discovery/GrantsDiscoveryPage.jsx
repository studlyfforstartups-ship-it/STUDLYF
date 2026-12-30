import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Building2,
  Briefcase,
  Check,
  ExternalLink,
  Landmark,
  Search,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useEcosystemData } from './useEcosystemData';

export function GrantsDiscoveryPage({ opportunities, userSession }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { grants, loading, error, reload } = useEcosystemData(opportunities);

  const searchQuery = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || 'All';
  const statusFilter = searchParams.get('status') || 'All';
  const stageFilter = searchParams.get('stage') || 'All';
  const sectorFilter = searchParams.get('sector') || 'All';
  const locationFilter = searchParams.get('location') || 'All';
  const sortBy = searchParams.get('sort') || 'default';

  const [savedIds, setSavedIds] = useState([]);
  const [showAll, setShowAll] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === 'default') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAll(false);
  };

  const resetAll = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
    setShowAll(false);
  };

  const facetGroups = useMemo(() => {
    const uniq = (vals) => Array.from(new Set(vals.filter(Boolean))).sort();
    const groups = [];
    const types = uniq(grants.map((g) => g.grantType));
    if (types.length > 1) groups.push({ key: 'type', label: 'Type', current: typeFilter, options: ['All', ...types] });

    const statuses = uniq(grants.map((g) => g.status));
    if (statuses.length > 1) groups.push({ key: 'status', label: 'Status', current: statusFilter, options: ['All', ...statuses] });

    const stages = uniq(grants.map((g) => g.stage));
    if (stages.length > 1) groups.push({ key: 'stage', label: 'Stage', current: stageFilter, options: ['All', ...stages] });

    const sectors = uniq(grants.map((g) => g.sector));
    if (sectors.length > 1) groups.push({ key: 'sector', label: 'Sector', current: sectorFilter, options: ['All', ...sectors] });

    const locs = uniq(grants.map((g) => g.location));
    if (locs.length > 1) groups.push({ key: 'location', label: 'State / Region', current: locationFilter, options: ['All', ...locs] });
    return groups;
  }, [grants, typeFilter, statusFilter, stageFilter, sectorFilter, locationFilter]);

  const distinctLocations = useMemo(
    () => Array.from(new Set(grants.map((g) => g.location).filter(Boolean))).sort(),
    [grants]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = grants.filter((g) => {
      if (typeFilter !== 'All' && g.grantType !== typeFilter) return false;
      if (statusFilter !== 'All' && g.status !== statusFilter) return false;
      if (stageFilter !== 'All' && g.stage !== stageFilter) return false;
      if (sectorFilter !== 'All' && g.sector !== sectorFilter) return false;
      if (locationFilter !== 'All' && g.location !== locationFilter) return false;
      if (q) {
        const hay = `${g.title} ${g.provider} ${g.grantType} ${g.sector} ${g.stage} ${g.location} ${g.description} ${g.eligibility}`.toLowerCase();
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
  }, [grants, typeFilter, statusFilter, stageFilter, sectorFilter, locationFilter, searchQuery, sortBy]);

  const activeChips = useMemo(() => {
    const c = [];
    if (searchQuery) c.push({ key: 'q', label: `Search: "${searchQuery}"` });
    if (typeFilter !== 'All') c.push({ key: 'type', label: typeFilter });
    if (statusFilter !== 'All') c.push({ key: 'status', label: `Status: ${statusFilter}` });
    if (stageFilter !== 'All') c.push({ key: 'stage', label: `Stage: ${stageFilter}` });
    if (sectorFilter !== 'All') c.push({ key: 'sector', label: `Sector: ${sectorFilter}` });
    if (locationFilter !== 'All') c.push({ key: 'location', label: locationFilter });
    return c;
  }, [searchQuery, typeFilter, statusFilter, stageFilter, sectorFilter, locationFilter]);

  const openCount = grants.filter((g) => g.status !== 'Closed').length;
  const closedCount = grants.filter((g) => g.status === 'Closed').length;
  const visible = showAll ? filtered : filtered.slice(0, 8);

  const toggleSave = async (e, item) => {
    e.stopPropagation();
    const saved = savedIds.includes(item.id);
    setSavedIds((prev) => (saved ? prev.filter((id) => id !== item.id) : [...prev, item.id]));
    if (userSession?.role === 'founder') {
      try {
        if (saved) await api.unsaveGrant(item.id);
        else await api.saveGrant(item.id);
      } catch {
        // Best-effort save
      }
    }
  };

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
            STUDLYF Grants · Open &amp; Free Discovery
          </span>
        </div>

        {/* Paiir /grants/ Lavender-Indigo Hero Card + 2x2 Real KPI Tiles */}
        <section className="rounded-[26px] border border-[#11162B]/10 bg-gradient-to-br from-[#E0E7FF] via-[#EEF2FF] to-[#C7D2FE] p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#4338CA] uppercase">
                <Award className="h-3.5 w-3.5" />
                <span>For founders · Find non-dilutive capital</span>
              </p>
              <h1 className="mt-3 font-serif text-[clamp(2.15rem,4.6vw,3.6rem)] leading-[1.03] tracking-[-0.028em] text-[#11162B]">
                Grants you <em className="font-normal text-[#4F46E5] italic">qualify for.</em>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#374151] sm:text-[16.5px]">
                Verified Indian central, state &amp; institutional startup grants with open eligibility rules and direct official application links.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {loading ? '—' : grants.length}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  published grants in STUDLYF catalog
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {loading ? '—' : openCount}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  active open {closedCount > 0 ? `(${closedCount} closed tracked)` : 'cycles'}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {distinctLocations.length || 1} {distinctLocations.length === 1 ? 'hub' : 'hubs'}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  pan-India &amp; state grant coverage
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  Free
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  no paywall · direct portal links
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Centered Natural Search Input (Paiir #ax-form positioning) */}
        <form role="search" onSubmit={(e) => e.preventDefault()} className="mx-auto mt-6 max-w-[1000px]">
          <div className="flex h-14 items-center gap-2.5 rounded-[18px] border border-[#DCDCD4] bg-white px-4 shadow-2xs focus-within:border-[#4F46E5] focus-within:ring-2 focus-within:ring-[#4F46E5]/15 sm:h-16">
            <Search className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search grants (e.g. biotech, DPIIT, hardware, Andhra Pradesh)…"
              aria-label="Search grants"
              className="h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-[#11162B] placeholder:text-[#6B7280] focus:outline-none sm:text-base"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => updateParam('q', '')}
                aria-label="Clear search"
                className="rounded-full p-1.5 text-[#6B7280] hover:text-[#11162B]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>

        {/* Paiir /grants/ 2-Column Explorer: Left Rail Facets + Right Scannable Stream */}
        <div id="grants-explorer" className="mt-8 grid grid-cols-1 items-start gap-7 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <aside aria-label="Grant filters" className="min-w-0">
            {facetGroups.length === 0 ? (
              <p className="font-mono text-xs text-[#6B7280]">Showing all published grants</p>
            ) : (
              facetGroups.map((group) => (
                <div key={group.key} className="mb-5">
                  <p className="mb-2 font-mono text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    {group.label}
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible">
                    {group.options.map((opt) => {
                      const pressed = group.current === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() => updateParam(group.key, opt)}
                          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            pressed
                              ? 'border-[#11162B] bg-[#11162B] text-white'
                              : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </aside>

          {/* Right Live Grants Stream */}
          <div aria-live="polite" className="min-w-0 rounded-[22px] border border-[#DCDCD4] bg-white px-5 py-3 shadow-2xs sm:px-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECECE6] py-3">
              <div>
                <p className="text-sm font-medium text-[#11162B]">
                  {loading
                    ? 'Searching STUDLYF grant catalog…'
                    : `${filtered.length} ${filtered.length === 1 ? 'grant fits' : 'grants fit'} your criteria.`}
                </p>
                {activeChips.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {activeChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => updateParam(chip.key, 'All')}
                        aria-label={`Remove ${chip.label}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-2.5 py-1 text-[11px] font-medium text-[#11162B] hover:border-[#4F46E5]"
                      >
                        <span>{chip.label}</span>
                        <X className="h-3 w-3 text-[#6B7280]" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={resetAll}
                      className="ml-1 font-mono text-[11px] font-semibold text-[#3B49DF] hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>

              {filtered.length > 1 && (
                <select
                  value={sortBy}
                  onChange={(e) => updateParam('sort', e.target.value)}
                  aria-label="Sort grants"
                  className="h-9 rounded-lg border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B]"
                >
                  <option value="default">Sort: Default</option>
                  <option value="open">Open first</option>
                  <option value="az">Title: A to Z</option>
                </select>
              )}
            </div>

            {error ? (
              <div className="py-12 text-center">
                <p className="font-serif text-xl text-[#11162B]">Unable to load grants catalog</p>
                <button type="button" onClick={reload} className="mt-3 rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white">
                  Retry
                </button>
              </div>
            ) : loading ? (
              <div className="divide-y divide-[#ECECE6]">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="space-y-2.5 py-5">
                    <div className="h-3 w-28 animate-pulse rounded bg-[#ECECE6]" />
                    <div className="h-5 w-2/3 animate-pulse rounded bg-[#ECECE6]" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-[#ECECE6]" />
                  </div>
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="py-14 text-center">
                <p className="font-serif text-xl text-[#11162B]">
                  {grants.length === 0 ? 'No published grants are available yet.' : 'No grants match your current filters.'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5258]">
                  {grants.length === 0
                    ? 'Grants published in the STUDLYF CMS will appear here.'
                    : 'Try clearing a filter pill or broadening your search query.'}
                </p>
                {activeChips.length > 0 && (
                  <button type="button" onClick={resetAll} className="mt-4 rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white">
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#ECECE6]">
                {visible.map((item) => {
                  const isSaved = savedIds.includes(item.id);
                  const isClosed = item.status === 'Closed';
                  const matchReasons = [];
                  if (searchQuery) matchReasons.push(`Matches "${searchQuery}"`);
                  if (locationFilter !== 'All') matchReasons.push(locationFilter);
                  if (stageFilter !== 'All') matchReasons.push(stageFilter);
                  if (sectorFilter !== 'All') matchReasons.push(sectorFilter);

                  return (
                    <article
                      key={item.id}
                      onClick={() => navigate(item.detailRoute)}
                      className="group flex cursor-pointer items-start gap-4 py-5 transition-colors hover:bg-[#FBFAF7]/70 sm:px-2"
                    >
                      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#3B49DF]" aria-hidden="true">
                        <Award className="h-4.5 w-4.5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#6B7280]">
                            {item.grantType} · {item.location}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              isClosed ? 'bg-[#FCEBEB] text-[#C23131]' : 'bg-[#E7F6EC] text-[#0E8F52]'
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {item.status}
                          </span>
                        </div>

                        <h2 className="mt-1 font-serif text-[19px] leading-snug font-medium text-[#11162B] group-hover:text-[#3B49DF] group-hover:underline group-hover:underline-offset-4">
                          <Link
                            to={item.detailRoute}
                            onClick={(e) => e.stopPropagation()}
                            className="focus:underline focus:outline-none"
                          >
                            {item.title}
                          </Link>
                        </h2>

                        {item.provider && <p className="mt-0.5 text-xs font-medium text-[#4E5258]">{item.provider}</p>}
                        {item.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4E5258]">{item.description}</p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {item.support && (
                            <span className="rounded-md bg-[#EEF2FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#3B49DF]">
                              {item.support}
                            </span>
                          )}
                          {item.deadline && (
                            <span className="rounded-md bg-[#F4F4F0] px-2.5 py-1 text-[11.5px] font-medium text-[#11162B]">
                              {item.deadline}
                            </span>
                          )}
                          {item.stage && (
                            <span className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 text-[11.5px] text-[#4E5258]">
                              {item.stage}
                            </span>
                          )}
                        </div>

                        {matchReasons.length > 0 && (
                          <p className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0E8F52]">
                            <Check className="h-3 w-3" />
                            <span>{matchReasons.join(' · ')}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 self-center">
                        <button
                          type="button"
                          onClick={(e) => toggleSave(e, item)}
                          aria-label={isSaved ? `Unsave ${item.title}` : `Save ${item.title}`}
                          className={`rounded-lg border p-2 transition ${
                            isSaved ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]' : 'border-[#E5E5DF] text-[#6B7280] hover:border-[#11162B]'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                        {item.officialWebsite && (
                          <a
                            href={item.officialWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Open ${item.title} official portal`}
                            className="hidden rounded-lg border border-[#E5E5DF] p-2 text-[#6B7280] hover:border-[#11162B] sm:inline-flex"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4F46E5] transition group-hover:translate-x-0.5">
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filtered.length > 8 && (
              <div className="border-t border-[#ECECE6] py-4 text-center">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2 text-xs font-semibold text-[#11162B] hover:border-[#4F46E5]"
                >
                  {showAll ? 'Show fewer grants' : `Show all ${filtered.length} grants`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Paiir-Matched Regional Quick-Filter Directory + Related Ecosystem Strip */}
        <section className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-6">
            <h2 className="font-serif text-xl text-[#11162B]">Grants by state &amp; scope</h2>
            <p className="mt-1 text-xs text-[#4E5258]">Jump straight to published regional or national funding scopes:</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {['All', ...distinctLocations].map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    updateParam('location', loc);
                    document.getElementById('grants-explorer')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    locationFilter === loc ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-[#FBFAF7] text-[#11162B] hover:border-[#4F46E5]'
                  }`}
                >
                  {loc === 'All' ? 'All India & Regional' : loc}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-6">
            <h2 className="font-serif text-xl text-[#11162B]">More startup funding paths</h2>
            <p className="mt-1 text-xs text-[#4E5258]">Explore companion directories across the STUDLYF ecosystem:</p>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Link to="/schemes" className="flex items-center gap-2 rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-3 text-xs font-semibold text-[#11162B] hover:border-[#4F46E5]">
                <Landmark className="h-4 w-4 text-[#0369A1]" />
                <span>Schemes</span>
              </Link>
              <Link to="/incubators" className="flex items-center gap-2 rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-3 text-xs font-semibold text-[#11162B] hover:border-[#4F46E5]">
                <Building2 className="h-4 w-4 text-[#3B49DF]" />
                <span>Incubators</span>
              </Link>
              <Link to="/discover/investors" className="flex items-center gap-2 rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-3 text-xs font-semibold text-[#11162B] hover:border-[#4F46E5]">
                <Briefcase className="h-4 w-4 text-[#C2410C]" />
                <span>Investors</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
export default GrantsDiscoveryPage;
