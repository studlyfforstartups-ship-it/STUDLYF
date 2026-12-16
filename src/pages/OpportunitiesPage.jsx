import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Filter,
  Layers,
  MapPin,
  Rocket,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { api } from '../services/api';
const CATEGORY_TABS = [
  { id: 'All', label: 'All Opportunities', icon: SlidersHorizontal },
  { id: 'Grants', label: 'Grants', icon: Award },
  { id: 'Investors', label: 'Investors', icon: Briefcase },
  { id: 'Accelerators', label: 'Accelerators', icon: Rocket },
  { id: 'Programs', label: 'Programs', icon: Layers },
];

function normalizeOpportunity(item) {
  const type = String(item.type || item.category || 'grant').toLowerCase();
  const categoryLabel =
    type === 'grant' || type === 'government_scheme' ? 'Grants'
      : type === 'investor' ? 'Investors'
        : type === 'accelerator' || type === 'incubator' ? 'Accelerators'
          : 'Programs';
  return {
    id: item.id,
    category: categoryLabel,
    type,
    title: item.title || 'Untitled opportunity',
    provider: item.organization || item.provider || 'STUDYLF',
    stage: item.startup_stage || item.stage || 'All Stages',
    industry: item.industry || 'All Sectors',
    location: item.location || 'Pan-India',
    fundingAmount: item.funding_info || item.fundingAmount || 'Details on official page',
    status: item.status === 'PUBLISHED' ? 'Open' : (item.status || 'Open'),
    deadline: item.deadline || 'See official page',
    description: item.description || '',
    eligibility: item.eligibility || 'See official listing.',
    requirements: item.requirements || item.source_reference || 'See official listing.',
    officialWebsite: item.application_url || item.website || item.officialWebsite || '',
    tags: Array.isArray(item.tags) ? item.tags : [],
  };
}

function buildOpportunitiesFromApi(opportunities = {}) {
  // The published, admin-managed `opportunities` collection is the ONLY source
  // for this page. No hardcoded catalog and no legacy-table fallback: when the
  // database has nothing published, the page intentionally shows an empty state.
  const published = Array.isArray(opportunities?.opportunities)
    ? opportunities.opportunities
    : [];
  return published
    .filter((item) => !item.status || String(item.status).toUpperCase() === 'PUBLISHED')
    .map(normalizeOpportunity);
}

const STAGE_FILTERS = ['All', 'Pre-Seed', 'Seed', 'Series A', 'Series B'];
const STATUS_FILTERS = ['All', 'Open', 'Rolling', 'Cohort-based', 'Closed'];

export function OpportunitiesPage({
  opportunities,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();

  const allItems = useMemo(
    () => buildOpportunitiesFromApi(opportunities),
    [opportunities]
  );
  const industryOptions = useMemo(() => {
    const set = new Set(allItems.map((i) => i.industry).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [allItems]);

  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Saved & Detail Drawer State
  const [savedOppIds, setSavedOppIds] = useState([]);
  const [activeOpportunity, setActiveOpportunity] = useState(null);
  const [actionMessage, setActionMessage] = useState('');

  // Saved opportunities are real database records for signed-in founders.
  useEffect(() => {
    if (userSession?.role !== 'founder') return;
    api.getSavedOpportunities()
      .then((r) => setSavedOppIds(Array.isArray(r?.ids) ? r.ids : []))
      .catch(() => { /* keep local state if the API is unavailable */ });
  }, [userSession?.role]);

  const toggleSaveOpp = (id) => {
    const isSaved = savedOppIds.includes(id);
    setSavedOppIds((prev) =>
      isSaved ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (userSession?.role === 'founder') {
      const call = isSaved ? api.unsaveOpportunity(id) : api.saveOpportunity(id);
      call.catch(() => {
        setSavedOppIds((prev) =>
          isSaved ? [...prev, id] : prev.filter((item) => item !== id)
        );
        setActionMessage('Could not update saved opportunities. Please try again.');
      });
    }
  };

  const locationOptions = useMemo(() => {
    const set = new Set(allItems.map((i) => i.location).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [allItems]);

  const categoryCounts = useMemo(() => {
    const counts = { All: allItems.length, Grants: 0, Investors: 0, Accelerators: 0, Programs: 0 };
    for (const item of allItems) {
      if (counts[item.category] !== undefined) counts[item.category] += 1;
    }
    return counts;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (stageFilter !== 'All' && item.stage !== stageFilter) return false;
      if (
        industryFilter !== 'All' &&
        item.industry !== industryFilter &&
        item.industry !== 'All Sectors'
      ) {
        return false;
      }
      if (locationFilter !== 'All' && item.location !== locationFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (savedOnly && !savedOppIds.includes(item.id)) return false;

      if (q) {
        const hay = `${item.title} ${item.provider} ${item.category} ${item.industry} ${item.location} ${item.description} ${(item.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allItems,
    categoryFilter,
    stageFilter,
    industryFilter,
    locationFilter,
    statusFilter,
    savedOnly,
    savedOppIds,
    searchQuery,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    categoryFilter !== 'All' ||
    stageFilter !== 'All' ||
    industryFilter !== 'All' ||
    locationFilter !== 'All' ||
    statusFilter !== 'All' ||
    savedOnly;

  const resetAllFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setStageFilter('All');
    setIndustryFilter('All');
    setLocationFilter('All');
    setStatusFilter('All');
    setSavedOnly(false);
  };

  const handleApplyOrConnect = (opp) => {
    if (userSession?.role === 'founder') {
      onOpenWorkspace?.();
      return;
    }
    setActionMessage(
      `Ready to apply for "${opp.title}". Login or create your free Founder profile to submit directly.`
    );
    onOpenAuth?.('founder');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--bg)] pb-16 text-[var(--text)]">
      {/* Compact Product Command Bar (No marketing hero!) */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)] py-5">
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#3B49DF]" />
                <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#2F3CC8] uppercase">
                  STUDLYF • OPPORTUNITIES
                </span>
                <span className="hidden text-[var(--border)] sm:inline">|</span>
                <span className="hidden font-mono text-[10px] font-medium tracking-[0.12em] text-[var(--text-muted)] uppercase sm:inline">
                  DISCOVER → FILTER → EXPLORE → CONNECT
                </span>
              </div>
              <h1 className="mt-1 font-sans text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                Grants, Investors, Accelerators &amp; Programs
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono font-semibold text-[var(--text)]">
                {filteredItems.length} of {allItems.length} shown
              </span>
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors ${
                  savedOnly
                    ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#2F3CC8]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--text)]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} />
                <span>Saved ({savedOppIds.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMobileFilters((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-semibold lg:hidden"
              >
                <Filter className="h-3.5 w-3.5 text-[#3B49DF]" />
                <span>Filters</span>
              </button>
            </div>
          </div>

          {/* Search Bar + Category Filter Pills */}
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search grants, investors, accelerators, programs, sectors, cities..."
                aria-label="Search opportunities"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pr-9 pl-10 text-sm focus:border-[#3B49DF] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div
              className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:pb-0"
              role="tablist"
              aria-label="Opportunity categories"
            >
              {CATEGORY_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-[var(--bg-dark)] bg-[var(--bg-dark)] text-[var(--text-on-dark)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[#3B49DF]/50'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#818CF8]' : 'text-[#3B49DF]'}`} />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        active ? 'bg-white/15 text-white' : 'bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {categoryCounts[tab.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Faceted Filters Row (always visible on lg+, toggleable on mobile) */}
          <div
            className={`mt-3 grid grid-cols-1 gap-2.5 border-t border-[var(--border)] pt-3 sm:grid-cols-2 lg:grid lg:grid-cols-5 ${
              showMobileFilters ? 'grid' : 'hidden lg:grid'
            }`}
          >
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter by stage"
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
            >
              {STAGE_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Stages' : `Stage: ${s}`}
                </option>
              ))}
            </select>

            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              aria-label="Filter by industry"
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
            >
              {industryOptions.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Industries' : c}
                </option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
            >
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'All Locations' : loc}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
            >
              {STATUS_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'Any Status' : `Status: ${st}`}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-end">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-9 w-full rounded-lg border border-[#3B49DF]/30 bg-[#EEF0FC] px-3 text-xs font-semibold text-[#2F3CC8] hover:bg-[#3B49DF] hover:text-white"
                >
                  Reset All Filters
                </button>
              ) : (
                <span className="text-xs text-[var(--text-muted)]">
                  No filters applied
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Opportunity Grid */}
      <section className="pt-7">
        <div className="studylf-container">
          {actionMessage && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#3B49DF]/30 bg-[#EEF0FC] px-4 py-3 text-xs font-medium text-[#0E1012]">
              <span>{actionMessage}</span>
              <button
                type="button"
                onClick={() => setActionMessage('')}
                className="text-[#2F3CC8] hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-12 text-center">
              <p className="text-base font-bold text-[var(--text)]">
                {allItems.length === 0 ? 'No opportunities available yet' : 'No matching opportunities found'}
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {allItems.length === 0
                  ? 'New grants, investors, accelerators, and programs will appear here when they are published by STUDLYF.'
                  : 'Try clearing a stage, industry, or location filter to broaden your view.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-4 rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((opp) => {
                const isSaved = savedOppIds.includes(opp.id);
                const statusTone =
                  opp.status === 'Closed'
                    ? 'bg-[#EAEAE4] text-[#4E5258]'
                    : 'bg-[#EEF0FC] text-[#2F3CC8]';

                return (
                  <motion.article
                    key={opp.id}
                    layout={!shouldReduceMotion}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xs transition-colors hover:border-[#3B49DF]/50"
                  >
                    <div>
                      {/* Top Row: Category + Status + Save */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-[var(--bg-dark)] px-2 py-0.5 font-mono text-[10px] font-semibold text-white uppercase">
                            {opp.category}
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${statusTone}`}>
                            {opp.status}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSaveOpp(opp.id)}
                          aria-label={isSaved ? `Unsave ${opp.title}` : `Save ${opp.title}`}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            isSaved
                              ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                              : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <h2 className="mt-3 font-sans text-[16px] font-bold leading-snug text-[var(--text)]">
                        {opp.title}
                      </h2>
                      <p className="mt-0.5 text-xs font-medium text-[#2F3CC8]">
                        {opp.provider}
                      </p>

                      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                        {opp.description}
                      </p>

                      {/* Metadata Grid: Stage | Industry | Location | Amount | Deadline */}
                      <dl className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[11.5px]">
                        <div>
                          <dt className="font-mono text-[9.5px] text-[var(--text-muted)] uppercase">
                            Stage
                          </dt>
                          <dd className="truncate font-semibold text-[var(--text)]">{opp.stage}</dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9.5px] text-[var(--text-muted)] uppercase">
                            Industry
                          </dt>
                          <dd className="truncate font-semibold text-[var(--text)]">{opp.industry}</dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9.5px] text-[var(--text-muted)] uppercase">
                            Location
                          </dt>
                          <dd className="flex items-center gap-1 truncate font-medium text-[var(--text)]">
                            <MapPin className="h-3 w-3 shrink-0 text-[#3B49DF]" />
                            <span className="truncate">{opp.location}</span>
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9.5px] text-[var(--text-muted)] uppercase">
                            Funding / Cheque
                          </dt>
                          <dd className="truncate font-semibold text-[#2F3CC8]">
                            {opp.fundingAmount}
                          </dd>
                        </div>
                        <div className="col-span-2 border-t border-[var(--border)] pt-1.5">
                          <dt className="inline font-mono text-[9.5px] text-[var(--text-muted)] uppercase">
                            Deadline:{' '}
                          </dt>
                          <dd className="inline font-medium text-[var(--text)]">
                            {opp.deadline}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
                      <button
                        type="button"
                        onClick={() => setActiveOpportunity(opp)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#3B49DF] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2F3CC8]"
                      >
                        <span>View Opportunity</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      {opp.officialWebsite && (
                        <a
                          href={opp.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${opp.title} official website`}
                          className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-muted)] hover:border-[var(--text)] hover:text-[var(--text)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Interactive "View Opportunity" Slide-Over Drawer / Modal */}
      <AnimatePresence>
        {activeOpportunity && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-[#0E1012]/50 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={activeOpportunity.title}
            onClick={() => setActiveOpportunity(null)}
          >
            <motion.aside
              initial={shouldReduceMotion ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-xl flex-col justify-between overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
            >
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[var(--bg-dark)] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white uppercase">
                        {activeOpportunity.category}
                      </span>
                      <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]">
                        {activeOpportunity.status}
                      </span>
                    </div>
                    <h2 className="mt-3 font-serif text-2xl leading-tight text-[var(--text)] sm:text-3xl">
                      {activeOpportunity.title}
                    </h2>
                    <p className="mt-1 text-xs font-semibold text-[#2F3CC8]">
                      {activeOpportunity.provider}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveOpportunity(null)}
                    aria-label="Close opportunity drawer"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                      Stage
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {activeOpportunity.stage}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                      Industry
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {activeOpportunity.industry}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                      Location
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {activeOpportunity.location}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                      Funding / Support
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#2F3CC8]">
                      {activeOpportunity.fundingAmount}
                    </dd>
                  </div>
                  <div className="col-span-2 border-t border-[var(--border)] pt-2">
                    <dt className="flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)] uppercase">
                      <Calendar className="h-3 w-3 text-[#3B49DF]" />
                      Deadline / Window
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {activeOpportunity.deadline}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 space-y-4 text-sm leading-relaxed">
                  <div>
                    <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      Overview
                    </h3>
                    <p className="mt-1.5 text-[var(--text)]">{activeOpportunity.description}</p>
                  </div>
                  <div>
                    <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      Eligibility
                    </h3>
                    <p className="mt-1.5 flex items-start gap-2 text-xs text-[var(--text-muted)]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3B49DF]" />
                      <span>{activeOpportunity.eligibility}</span>
                    </p>
                  </div>
                  <div>
                    <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      Required Materials / Process
                    </h3>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {activeOpportunity.requirements}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] pt-5">
                <button
                  type="button"
                  onClick={() => handleApplyOrConnect(activeOpportunity)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#3B49DF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>
                    {userSession?.role === 'founder'
                      ? 'Apply in Founder Workspace'
                      : 'Apply / Express Interest'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {activeOpportunity.officialWebsite && (
                  <a
                    href={activeOpportunity.officialWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="studylf-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold"
                  >
                    <span>Official Site</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
