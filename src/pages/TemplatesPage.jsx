import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  FileText,
  Filter,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const LEGACY_CATEGORY_MAP = {
  Fundraising: 'Startup Pitch Decks',
  'Team & Legal': 'Legal, Compliance & Investments',
  Growth: 'Sales & Partnerships',
  'Product & Discovery': 'All',
};

const CANONICAL_CATEGORIES = [
  'HR Templates',
  'Company Structure',
  'Legal, Compliance & Investments',
  'Sales & Partnerships',
  'Startup Pitch Decks',
];

function normalizeCategoryParam(raw) {
  if (!raw || raw === 'All') return 'All';
  if (LEGACY_CATEGORY_MAP[raw]) return LEGACY_CATEGORY_MAP[raw];
  const exact = CANONICAL_CATEGORIES.find(
    (c) => c.toLowerCase() === String(raw).trim().toLowerCase()
  );
  return exact || 'All';
}

export function TemplatesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Backward compatibility: /templates?template=<id> or ?id=<id> -> /templates/:slug
  const legacyTemplateParam = searchParams.get('template') || searchParams.get('id');
  useEffect(() => {
    if (legacyTemplateParam) {
      navigate(`/templates/${encodeURIComponent(legacyTemplateParam)}`, {
        replace: true,
      });
    }
  }, [legacyTemplateParam, navigate]);

  const activeCategory = normalizeCategoryParam(searchParams.get('category'));
  const activeQuery = searchParams.get('q') || '';
  const activeEntity = searchParams.get('entity') || '';
  const activeStage = searchParams.get('stage') || '';
  const activeFormat = searchParams.get('format') || '';
  const popularOnly = searchParams.get('popular') === '1' || searchParams.get('popular') === 'true';

  const [searchInput, setSearchInput] = useState(activeQuery);
  useEffect(() => {
    setSearchInput(activeQuery);
  }, [activeQuery]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState([]);
  const [total, setTotal] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [facets, setFacets] = useState({
    categories: CANONICAL_CATEGORIES,
    entities: [],
    stages: [],
    formats: [],
  });

  // Sync debounced search input to ?q=
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput === activeQuery) return;
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) next.set('q', searchInput.trim());
      else next.delete('q');
      setSearchParams(next, { replace: true });
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput, activeQuery, searchParams, setSearchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .getTemplates({
        category: activeCategory !== 'All' ? activeCategory : undefined,
        q: activeQuery || undefined,
        entity: activeEntity || undefined,
        stage: activeStage || undefined,
        format: activeFormat || undefined,
        popular: popularOnly ? '1' : undefined,
        limit: 100,
      })
      .then((res) => {
        if (cancelled) return;
        setTemplates(Array.isArray(res?.templates) ? res.templates : []);
        setTotal(Number(res?.total || 0));
        setCategoryCounts(res?.categoryCounts || {});
        if (res?.facets) {
          setFacets({
            categories:
              Array.isArray(res.facets.categories) && res.facets.categories.length
                ? res.facets.categories
                : CANONICAL_CATEGORIES,
            entities: Array.isArray(res.facets.entities) ? res.facets.entities : [],
            stages: Array.isArray(res.facets.stages) ? res.facets.stages : [],
            formats: Array.isArray(res.facets.formats) ? res.facets.formats : [],
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Unable to load templates right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCategory, activeQuery, activeEntity, activeStage, activeFormat, popularOnly]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const hasActiveFilters = Boolean(
    activeCategory !== 'All' ||
      activeQuery ||
      activeEntity ||
      activeStage ||
      activeFormat ||
      popularOnly
  );

  const allPublishedCount = useMemo(() => {
    if (typeof categoryCounts?.All === 'number') return categoryCounts.All;
    return CANONICAL_CATEGORIES.reduce(
      (sum, cat) => sum + Number(categoryCounts?.[cat] || 0),
      0
    );
  }, [categoryCounts]);

  const sidebarItems = useMemo(
    () => [
      { id: 'All', label: 'All Templates', count: allPublishedCount },
      ...facets.categories.map((cat) => ({
        id: cat,
        label: cat,
        count: Number(categoryCounts?.[cat] || 0),
      })),
    ],
    [allPublishedCount, facets.categories, categoryCounts]
  );

  if (legacyTemplateParam) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F6F6F3] text-sm text-[#4E5258]">
        Opening template...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F6F3] pb-32 pt-10 text-[#0F172A] sm:pt-14">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Hero */}
        <header className="border-b border-[#E5E7EB] pb-8">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3B49DF]">
            STUDLYF Template Library
          </p>
          <h1 className="mt-3 font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-[#0F172A] sm:text-5xl">
            Startup templates,{' '}
            <span className="italic text-[#3B49DF]">built for Indian founders.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#4E5258] sm:text-base">
            Free legal agreements, HR letters, compliance resolutions, sales documents, and
            sector-specific pitch decks — ready to preview, customize, and download with zero
            paywalls.
          </p>
        </header>

        {/* Search & Attribute Filters */}
        <section aria-label="Search and filter templates" className="mt-6 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search templates by name, sector, or use case (e.g. Offer Letter, NDA, SaaS)..."
                aria-label="Search templates"
                className="w-full rounded-xl border border-[#D8DCE3] bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#3B49DF] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    updateFilter('q', '');
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {facets.entities.length > 0 && (
                <select
                  aria-label="Filter by entity type"
                  value={activeEntity}
                  onChange={(e) => updateFilter('entity', e.target.value)}
                  className="rounded-xl border border-[#D8DCE3] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#3B49DF] focus:outline-none"
                >
                  <option value="">All Entities</option>
                  {facets.entities.map((ent) => (
                    <option key={ent} value={ent}>
                      {ent}
                    </option>
                  ))}
                </select>
              )}

              {facets.stages.length > 0 && (
                <select
                  aria-label="Filter by startup stage"
                  value={activeStage}
                  onChange={(e) => updateFilter('stage', e.target.value)}
                  className="rounded-xl border border-[#D8DCE3] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#3B49DF] focus:outline-none"
                >
                  <option value="">All Stages</option>
                  {facets.stages.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}

              {facets.formats.length > 0 && (
                <select
                  aria-label="Filter by format"
                  value={activeFormat}
                  onChange={(e) => updateFilter('format', e.target.value)}
                  className="rounded-xl border border-[#D8DCE3] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#3B49DF] focus:outline-none"
                >
                  <option value="">All Formats</option>
                  {facets.formats.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => updateFilter('popular', popularOnly ? '' : '1')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  popularOnly
                    ? 'border-[#3B49DF] bg-[#EEF2FF] text-[#3B49DF]'
                    : 'border-[#D8DCE3] bg-white text-[#4E5258] hover:border-[#0F172A] hover:text-[#0F172A]'
                }`}
              >
                <Sparkles size={13} />
                Most Popular
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-[#4E5258] hover:bg-white hover:text-[#0F172A]"
                >
                  <X size={13} />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Mobile Horizontal Category Chips */}
          <div className="md:hidden">
            <div className="flex items-center gap-1.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
              <Filter size={11} />
              Show by category
            </div>
            <div
              role="tablist"
              aria-label="Template categories"
              className="flex gap-2 overflow-x-auto pb-2"
            >
              {sidebarItems.map((item) => {
                const selected = activeCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => updateFilter('category', item.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-[#0F172A] bg-[#0F172A] text-white'
                        : 'border-[#D8DCE3] bg-white text-[#4E5258] hover:border-[#0F172A]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        selected ? 'text-white/80' : 'text-[#64748B]'
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Main Two-Column Layout */}
        <div className="mt-6 flex flex-col gap-8 md:flex-row md:items-start">
          {/* Desktop Left Sidebar ("SHOW BY") */}
          <aside className="hidden w-64 shrink-0 md:sticky md:top-8 md:block">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
              <p className="px-3 pb-2 pt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                Show by
              </p>
              <nav aria-label="Template categories" className="divide-y divide-[#F1F5F9]">
                {sidebarItems.map((item) => {
                  const selected = activeCategory === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateFilter('category', item.id)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-[13px] transition-colors first:rounded-t-lg last:rounded-b-lg ${
                        selected
                          ? 'bg-[#EEF2FF] font-semibold text-[#3B49DF]'
                          : 'font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="leading-snug">{item.label}</span>
                      <span
                        className={`shrink-0 font-mono text-[11px] ${
                          selected ? 'text-[#3B49DF]' : 'text-[#64748B]'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Right Listing Column */}
          <main className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                {activeCategory === 'All' ? 'All Templates' : activeCategory}
              </h2>
              <span className="font-mono text-xs text-[#64748B]">
                {loading
                  ? 'Loading...'
                  : `${templates.length} ${templates.length === 1 ? 'template' : 'templates'}`}
              </span>
            </div>

            {error ? (
              <div className="rounded-2xl border border-[#FECACA] bg-white p-6 text-sm text-[#B91C1C]">
                {error}
              </div>
            ) : loading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-2xl border border-[#E5E7EB] bg-white"
                  />
                ))}
              </div>
            ) : templates.length === 0 ? (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center">
                <FileText size={28} className="mx-auto text-[#94A3B8]" />
                <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
                  No templates match your filters
                </h3>
                <p className="mt-1 text-sm text-[#4E5258]">
                  Try clearing your search query or switching to another category.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
                {templates.map((tpl) => {
                  const entities = Array.isArray(tpl.entityTypes) ? tpl.entityTypes : [];
                  const stages = Array.isArray(tpl.startupStages) ? tpl.startupStages : [];
                  return (
                    <Link
                      key={tpl.id || tpl.slug}
                      to={`/templates/${encodeURIComponent(tpl.slug)}`}
                      className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#FAFBFD]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-semibold text-[#0F172A] group-hover:text-[#3B49DF]">
                            {tpl.title}
                          </h3>
                          {tpl.isPopular && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#3B49DF]">
                              <Sparkles size={10} />
                              Most Popular
                            </span>
                          )}
                        </div>

                        {tpl.summary && (
                          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#4E5258]">
                            {tpl.summary}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-medium text-[#334155]">
                            {tpl.category}
                          </span>
                          {tpl.primaryFormat && (
                            <span className="rounded-md border border-[#E2E8F0] px-2 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                              {tpl.primaryFormat}
                            </span>
                          )}
                          {entities.slice(0, 2).map((ent) => (
                            <span
                              key={ent}
                              className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#64748B]"
                            >
                              {ent}
                            </span>
                          ))}
                          {stages.slice(0, 1).map((st) => (
                            <span
                              key={st}
                              className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#64748B]"
                            >
                              {st}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="hidden text-xs font-medium text-[#3B49DF] opacity-0 transition-opacity group-hover:opacity-100 sm:inline">
                          Open
                        </span>
                        <ChevronRight
                          size={18}
                          className="text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3B49DF]"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Informational Note */}
            {total > 0 && (
              <p className="mt-6 text-xs leading-relaxed text-[#64748B]">
                All STUDLYF templates are free to preview and download. Legal and compliance
                templates are provided for informational purposes only — review with a qualified
                professional before execution.
              </p>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
