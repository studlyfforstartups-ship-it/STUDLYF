import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  computePopularityScore,
  FUNDING_STAGES,
  STARTUP_CATEGORIES,
} from '../data/ecosystemData';
import { StartupCard } from './StartupCard';

const PAGE_SIZE = 9;

export function StartupDiscovery({
  startups,
  savedIds,
  viewCounts,
  onToggleSave,
  onViewDetails,
  onOpenFounderJoin,
  externalCityFilter,
  onClearExternalCityFilter,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStage, setSelectedStage] = useState('All Stages');
  const [sortBy, setSortBy] = useState('popular');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (externalCityFilter) {
      setSearchQuery(externalCityFilter);
      setSelectedCategory('All');
      setSelectedStage('All Stages');
      setCurrentPage(1);
    }
  }, [externalCityFilter]);

  const filteredStartups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = startups.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesStage =
        selectedStage === 'All Stages' || item.stage === selectedStage;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        (item.stateName || '').toLowerCase().includes(q) ||
        (item.founders || '').toLowerCase().includes(q);

      return matchesCategory && matchesStage && matchesQuery;
    });

    const sorted = [...filtered];
    if (sortBy === 'name-asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'stage') {
      const order = { 'Pre-Seed': 1, Seed: 2, 'Series A': 3, 'Growth / Public': 4 };
      sorted.sort((a, b) => (order[a.stage] || 9) - (order[b.stage] || 9));
    } else {
      sorted.sort(
        (a, b) =>
          computePopularityScore(b, savedIds, viewCounts) -
          computePopularityScore(a, savedIds, viewCounts)
      );
    }
    return sorted;
  }, [startups, searchQuery, selectedCategory, selectedStage, sortBy, savedIds, viewCounts]);

  const totalPages = Math.max(1, Math.ceil(filteredStartups.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStartups = useMemo(
    () => filteredStartups.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredStartups, safePage]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedStage('All Stages');
    setSortBy('popular');
    setCurrentPage(1);
    onClearExternalCityFilter?.();
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedStage !== 'All Stages' ||
    sortBy !== 'popular';

  return (
    <section
      data-nav-section="discover"
      className="border-t border-b border-[#EAEAEA] bg-[#FAFAF8] py-18 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-[#EAEAEA] pb-10 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <span
              id="discover"
              className="studylf-section-anchor inline-block text-xs font-semibold tracking-[0.14em] text-[#D83290] uppercase"
            >
              Discover Startups
            </span>
            <h1 className="mt-3 font-serif text-[36px] leading-[1.08] tracking-[-0.02em] text-[#000000] sm:text-[48px] lg:text-[54px]">
              India&apos;s Startup Discovery Directory
            </h1>
            <p className="mt-3.5 max-w-2xl text-[16px] leading-[1.66] text-[#737373] sm:text-[17px]">
              Explore ventures building across AI, FinTech, SaaS, HealthTech, EdTech, DeepTech,
              CleanTech, and E-commerce. Save companies or inspect full startup profiles.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenFounderJoin}
            className="studylf-btn-primary inline-flex shrink-0 items-center gap-2 self-start rounded-lg px-5 py-3 text-[14.5px] font-semibold"
          >
            <span>Register Your Startup</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {/* Search, Stage & Sort Controls */}
        <div className="mt-9 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                  if (!e.target.value) onClearExternalCityFilter?.();
                }}
                placeholder="Search startups, states, cities, industries, or founders..."
                aria-label="Search startups"
                className="h-12 w-full rounded-lg border border-[#EAEAEA] bg-[#FAFAF8] pr-9 pl-10 text-[15px] text-[#16140F] placeholder:text-[#737373] focus:border-[#281058] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                    onClearExternalCityFilter?.();
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#737373] hover:text-[#281058]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="relative md:col-span-3">
              <label htmlFor="stage-filter" className="sr-only">
                Filter by funding stage
              </label>
              <select
                id="stage-filter"
                value={selectedStage}
                onChange={(e) => {
                  setSelectedStage(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-12 w-full appearance-none rounded-lg border border-[#EAEAEA] bg-[#FAFAF8] pr-10 pl-4 text-[15px] font-medium text-[#16140F] focus:border-[#281058] focus:bg-white focus:outline-none"
              >
                {FUNDING_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            </div>

            <div className="relative md:col-span-3">
              <label htmlFor="sort-startups" className="sr-only">
                Sort startups
              </label>
              <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#281058]" />
              <select
                id="sort-startups"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-12 w-full appearance-none rounded-lg border border-[#EAEAEA] bg-[#FAFAF8] pr-10 pl-10.5 text-[15px] font-medium text-[#16140F] focus:border-[#281058] focus:bg-white focus:outline-none"
              >
                <option value="popular">Sort: Popularity</option>
                <option value="stage">Funding Stage: Early to Late</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setCurrentPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${selectedCategory === 'All'
                ? 'bg-[#281058] text-white'
                : 'border border-[#EAEAEA] bg-[#FAFAF8] text-[#16140F] hover:border-[#281058]/35'
                }`}
            >
              All Industries
            </button>
            {STARTUP_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    setCurrentPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${active
                    ? 'studylf-gradient-bg text-white'
                    : 'border border-[#EAEAEA] bg-[#FAFAF8] text-[#16140F]/80 hover:border-[#281058]/35 hover:text-[#281058]'
                    }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Meta */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-[#737373]">
          <span>
            Showing <strong className="font-semibold text-[#16140F]">{paginatedStartups.length}</strong> of{' '}
            <strong className="font-semibold text-[#16140F]">{filteredStartups.length}</strong>{' '}
            {filteredStartups.length === 1 ? 'startup' : 'startups'}
            {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-[#D83290] hover:underline"
            >
              Reset all filters
            </button>
          )}
        </div>

        {/* Paginated Startup Cards Grid */}
        {paginatedStartups.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#EAEAEA] bg-white p-12 text-center">
            <p className="font-serif text-2xl text-[#16140F]">No matching startups found</p>
            <p className="mt-2 text-[15px] text-[#737373]">
              Try adjusting your search keywords, industry, or funding stage filter.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-lg bg-[#16140F] px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-black"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {paginatedStartups.map((startup) => (
                <StartupCard
                  key={startup.id}
                  startup={startup}
                  isSaved={savedIds.includes(startup.id)}
                  onToggleSave={onToggleSave}
                  onViewDetails={onViewDetails}
                />
              ))}
            </div>

            {/* Clean Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-8 flex flex-col gap-3 border-t border-[#EAEAEA] pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-[#737373]">
                  Page {safePage} of {totalPages}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#16140F] disabled:opacity-40 hover:border-[#16140F]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`h-8 w-8 rounded-lg text-xs font-semibold tabular-nums transition-colors ${pageNum === safePage
                        ? 'bg-[#16140F] text-white'
                        : 'border border-[#EAEAEA] bg-white text-[#16140F] hover:border-[#16140F]'
                        }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#16140F] disabled:opacity-40 hover:border-[#16140F]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
