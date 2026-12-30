import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  ExternalLink,
  FileText,
  Landmark,
  Layers,
  MapPin,
  Rocket,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const AREAS = [
  {
    id: 'Grants',
    shortLabel: 'Grants & Programs',
    eyebrow: 'For founders · Non-dilutive capital',
    titleLead: 'Grants you ',
    titleEm: 'qualify for.',
    subtitle: 'Central, state & institutional proof-of-concept grants — open eligibility criteria and verified official portals.',
    placeholder: 'Search grants (e.g. biotech, DPIIT, hardware, Andhra Pradesh)…',
    mesh: 'bg-gradient-to-br from-[#E0E7FF] via-[#EEF2FF] to-[#C7D2FE]',
    badgeBg: 'bg-[#EEF2FF] text-[#3B49DF]',
    icon: Award,
    emptyTitle: 'No published grants are available yet.',
    emptyBody: 'Verified grants published via the STUDLYF Admin CMS appear here automatically.',
  },
  {
    id: 'Government Scheme',
    shortLabel: 'Government Schemes',
    eyebrow: 'For founders · Central & State policy',
    titleLead: 'Government schemes, ',
    titleEm: 'all in one place.',
    subtitle: 'Official DPIIT, DST, DBT, MeitY, and state innovation policy incentives verified by STUDLYF.',
    placeholder: 'Search schemes (e.g. NIDHI, BIG, SISFS, APIS)…',
    mesh: 'bg-gradient-to-br from-[#CCFBF1] via-[#ECFEFF] to-[#BAE6FD]',
    badgeBg: 'bg-[#ECFEFF] text-[#0369A1]',
    icon: Landmark,
    emptyTitle: 'No government schemes are available yet.',
    emptyBody: 'Published public schemes from the STUDLYF catalog will appear here.',
  },
  {
    id: 'Investors',
    shortLabel: 'Investors',
    eyebrow: 'For founders · Capital partners',
    titleLead: 'Aligned investors for ',
    titleEm: 'your stage.',
    subtitle: 'Verified angel investors, syndicates, and venture funds actively publishing their thesis on STUDLYF.',
    placeholder: 'Search investors (e.g. seed, deep tech, fintech, Bengaluru)…',
    mesh: 'bg-gradient-to-br from-[#FFEDD5] via-[#FFF7ED] to-[#FED7AA]',
    badgeBg: 'bg-[#FFF7ED] text-[#C2410C]',
    icon: Briefcase,
    emptyTitle: 'No investors are available yet.',
    emptyBody: 'Verified investor profiles appear here only when real investors register and publish their mandate.',
  },
  {
    id: 'Incubator',
    shortLabel: 'Incubators',
    eyebrow: 'For founders · Labs & workspaces',
    titleLead: 'Incubators & hubs ',
    titleEm: 'across India.',
    subtitle: 'University TBIs, hardware prototyping hubs, and regional startup missions offering lab space and early grants.',
    placeholder: 'Search incubators (e.g. TIDE, RTIH, hardware, Andhra Pradesh)…',
    mesh: 'bg-gradient-to-br from-[#DBEAFE] via-[#EFF6FF] to-[#BFDBFE]',
    badgeBg: 'bg-[#EFF6FF] text-[#1D4ED8]',
    icon: Building2,
    emptyTitle: 'No incubators are available yet.',
    emptyBody: 'Published incubator programs and TBIs appear here automatically.',
  },
  {
    id: 'Accelerator',
    shortLabel: 'Accelerators',
    eyebrow: 'For founders · Cohort growth',
    titleLead: 'Accelerator cohorts & ',
    titleEm: 'scale tracks.',
    subtitle: 'Structured mentor-driven accelerator programs and demo-day tracks published on STUDLYF.',
    placeholder: 'Search accelerators (e.g. cohort, B2B, seed)…',
    mesh: 'bg-gradient-to-br from-[#EDE9FE] via-[#F5F3FF] to-[#DDD6FE]',
    badgeBg: 'bg-[#F5F3FF] text-[#6D28D9]',
    icon: Rocket,
    emptyTitle: 'No accelerators are available yet.',
    emptyBody: 'Published accelerator cohorts from STUDLYF CMS appear here automatically.',
  },
  {
    id: 'Experts',
    shortLabel: 'Experts & Mentors',
    eyebrow: 'For founders · Operator guidance',
    titleLead: 'Experts & mentors who ',
    titleEm: 'have built before.',
    subtitle: 'Approved operators, legal counsel, CA advisors, and product/tech leaders you can request directly for free.',
    placeholder: 'Search experts & mentors (e.g. legal, finance, technology, GTM)…',
    mesh: 'bg-gradient-to-br from-[#FCE7F3] via-[#FAF5FF] to-[#E9D5FF]',
    badgeBg: 'bg-[#FAF5FF] text-[#7E22CE]',
    icon: Shield,
    emptyTitle: 'No experts or mentors are available yet.',
    emptyBody: 'Approved experts and mentors appear here once they publish their profile.',
  },
  {
    id: 'Resources',
    shortLabel: 'Resources',
    eyebrow: 'For founders · Playbooks & decks',
    titleLead: 'Startup templates, ',
    titleEm: 'ready to use.',
    subtitle: 'Practical markdown playbooks for seed decks, data rooms, customer discovery, vesting, and 90-day GTM.',
    placeholder: 'Search resources (e.g. pitch deck, data room, vesting)…',
    mesh: 'bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#E2E8F0]',
    badgeBg: 'bg-[#EEF2FF] text-[#3B49DF]',
    icon: FileText,
    emptyTitle: 'No matching resources found.',
    emptyBody: 'Try clearing your search or category filter.',
  },
  {
    id: 'All',
    shortLabel: 'All Ecosystem',
    eyebrow: 'Ecosystem Hub · Complete directory',
    titleLead: 'Every STUDLYF resource, ',
    titleEm: 'searchable.',
    subtitle: 'Browse all live published grants, schemes, incubators, mentors, experts, and templates together.',
    placeholder: 'Search across grants, schemes, incubators, mentors, resources…',
    mesh: 'bg-gradient-to-br from-[#E0E7FF] via-[#F4F4F0] to-[#DDD6FE]',
    badgeBg: 'bg-[#EEF2FF] text-[#3B49DF]',
    icon: SlidersHorizontal,
    emptyTitle: 'No ecosystem listings available yet.',
    emptyBody: 'Records published through the STUDLYF CMS appear here automatically.',
  },
];

function parseJsonArr(v) {
  if (Array.isArray(v)) return v;
  try {
    const parsed = JSON.parse(v || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeBucketParam(raw) {
  if (!raw) return null;
  if (raw === 'Mentors') return 'Experts';
  return AREAS.some((a) => a.id === raw) ? raw : null;
}

export function OpportunitiesPage({
  opportunities,
  userSession,
  initialCategory = null,
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [liveData, setLiveData] = useState(
    opportunities || { grants: [], investors: [], mentors: [], experts: [] }
  );
  const [templatesList, setTemplatesList] = useState([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  const loadOpportunities = () => {
    setLoadingLive(true);
    setFetchError(false);
    Promise.allSettled([
      api.getOpportunities({ includeClosed: true }),
      api.getTemplates({ limit: 100 }),
    ])
      .then(([oppRes, tplRes]) => {
        if (oppRes.status === 'fulfilled' && oppRes.value) {
          setLiveData(oppRes.value);
        } else if (oppRes.status === 'rejected') {
          setFetchError(true);
        }
        if (tplRes.status === 'fulfilled' && Array.isArray(tplRes.value?.templates)) {
          setTemplatesList(tplRes.value.templates);
        }
      })
      .finally(() => {
        setLoadingLive(false);
      });
  };

  useEffect(() => {
    loadOpportunities();
  }, []);

  const paramCat = normalizeBucketParam(searchParams.get('category')) || normalizeBucketParam(initialCategory) || 'All';
  const activeArea = AREAS.find((a) => a.id === paramCat) || AREAS[0];
  const categoryFilter = activeArea.id;

  const searchQuery = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || 'All';
  const stageFilter = searchParams.get('stage') || 'All';
  const sectorFilter = searchParams.get('sector') || 'All';
  const locationFilter = searchParams.get('location') || 'All';
  const statusFilter = searchParams.get('status') || 'All';
  const sortBy = searchParams.get('sort') || 'default';

  const [savedOnly, setSavedOnly] = useState(false);
  const [savedOppIds, setSavedOppIds] = useState([]);
  const [showAllRows, setShowAllRows] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === 'default') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAllRows(false);
  };

  const switchArea = (areaId) => {
    const next = new URLSearchParams();
    if (areaId !== 'All') next.set('category', areaId);
    setSearchParams(next, { replace: true });
    setSavedOnly(false);
    setShowAllRows(false);
  };

  const resetAllFilters = () => {
    const next = new URLSearchParams();
    if (categoryFilter !== 'All') next.set('category', categoryFilter);
    setSearchParams(next, { replace: true });
    setSavedOnly(false);
    setShowAllRows(false);
  };

  const allItems = useMemo(() => {
    const list = [];
    const grants = Array.isArray(liveData?.grants) ? liveData.grants : [];
    for (const g of grants) {
      if ((g.publish_status || 'Published') !== 'Published') continue;
      const sectors = parseJsonArr(g.sectors_json);
      const stages = parseJsonArr(g.stages_json);
      const isInc = g.category === 'Incubator' || g.grant_type === 'Incubation';
      const bucket = isInc
        ? 'Incubator'
        : ['Accelerator', 'Government Scheme'].includes(g.category)
          ? g.category
          : 'Grants';
      list.push({
        id: g.id,
        bucket,
        alsoScheme:
          bucket === 'Grants' &&
          (g.grant_type === 'Government Grant' || g.category === 'Government Scheme'),
        typeLabel: g.grant_type || g.category || 'Grant',
        title: g.title,
        provider: g.provider,
        stage: g.startup_stage || stages[0] || '',
        sector: g.industry || sectors[0] || '',
        location: g.location_restriction || '',
        support: g.funding_amount || g.offer_text || g.support_summary || '',
        status: g.status || 'Open',
        verified: g.verification_status || '',
        deadline: g.deadline || '',
        description: g.description || g.support_summary || '',
        eligibility: g.eligibility || '',
        officialWebsite: g.application_url || g.source_url || g.website || '',
        detailRoute: `/opportunities/${encodeURIComponent(g.id)}`,
      });
    }

    for (const inv of liveData?.investors || []) {
      const stages = Array.isArray(inv.investmentStages)
        ? inv.investmentStages
        : parseJsonArr(inv.investment_stages_json);
      const industries = Array.isArray(inv.preferredIndustries)
        ? inv.preferredIndustries
        : parseJsonArr(inv.preferred_industries_json);
      list.push({
        id: inv.id,
        bucket: 'Investors',
        typeLabel: inv.investorType || inv.investor_type || 'Investor',
        title: inv.organization || inv.name || 'Registered Investor',
        provider: inv.name || '',
        stage: stages[0] || '',
        sector: industries[0] || '',
        location: inv.location || '',
        support: inv.investmentRange || inv.investment_range || '',
        status: inv.isVerified || inv.is_verified ? 'Verified' : 'Open',
        verified: inv.isVerified || inv.is_verified ? 'Verified' : '',
        deadline: '',
        description: inv.investmentPreferences || inv.portfolioInfo || '',
        eligibility: stages.length ? `Stages: ${stages.join(', ')}` : '',
        officialWebsite: inv.website || '',
        detailRoute: `/investors/${encodeURIComponent(inv.id)}`,
      });
    }

    for (const m of liveData?.mentors || []) {
      list.push({
        id: m.id,
        bucket: 'Experts',
        typeLabel: 'Mentor',
        title: m.name,
        provider: [m.experience_years, m.organization].filter(Boolean).join(' · '),
        stage: '',
        sector: m.industry || '',
        location: '',
        support: m.expertise || '',
        status: m.is_verified ? 'Verified' : 'Published',
        verified: m.is_verified ? 'Verified' : '',
        deadline: m.availability || '',
        description: m.description || '',
        eligibility: '',
        officialWebsite: m.linkedin || '',
        detailRoute: `/mentors/${encodeURIComponent(m.id)}`,
      });
    }

    for (const e of liveData?.experts || []) {
      list.push({
        id: e.id,
        bucket: 'Experts',
        typeLabel: e.category || 'Expert',
        title: e.name,
        provider: [e.experience_years, e.organization].filter(Boolean).join(' · '),
        stage: '',
        sector: e.industry || e.category || '',
        location: '',
        support: e.expertise || '',
        status: e.is_verified ? 'Verified' : 'Published',
        verified: e.is_verified ? 'Verified' : '',
        deadline: e.availability || '',
        description: e.description || '',
        eligibility: '',
        officialWebsite: e.linkedin || '',
        detailRoute: `/experts/${encodeURIComponent(e.id)}`,
      });
    }

    for (const tpl of templatesList) {
      list.push({
        id: `tpl-${tpl.id}`,
        bucket: 'Resources',
        typeLabel: tpl.category,
        title: tpl.title,
        provider: `STUDLYF Templates · ${tpl.primaryFormat || 'Template'}`,
        stage: Array.isArray(tpl.startupStages) ? tpl.startupStages.join(', ') : '',
        sector: tpl.category,
        location: '',
        support: tpl.primaryFormat || 'Template',
        status: 'Free',
        verified: 'STUDLYF Curated',
        deadline: '',
        description: tpl.summary,
        eligibility: '',
        officialWebsite: '',
        detailRoute: `/templates/${encodeURIComponent(tpl.slug)}`,
      });
    }

    return list;
  }, [liveData, templatesList]);

  const bucketMatches = (item, areaId) => {
    if (areaId === 'All') return true;
    if (areaId === 'Government Scheme') return item.bucket === 'Government Scheme' || item.alsoScheme;
    return item.bucket === areaId;
  };

  const activeBucketItems = useMemo(
    () => allItems.filter((i) => bucketMatches(i, categoryFilter)),
    [allItems, categoryFilter]
  );

  // Dynamically derive ONLY supported facets from real records in the active area
  const facetGroups = useMemo(() => {
    const groups = [];
    const uniq = (arr) => Array.from(new Set(arr.filter(Boolean))).sort();

    const types = uniq(activeBucketItems.map((i) => i.typeLabel));
    if (types.length > 1) groups.push({ key: 'type', label: 'Type', current: typeFilter, options: ['All', ...types] });

    const statuses = uniq(activeBucketItems.map((i) => i.status));
    if (statuses.length > 1) groups.push({ key: 'status', label: 'Status', current: statusFilter, options: ['All', ...statuses] });

    const stages = uniq(activeBucketItems.map((i) => i.stage));
    if (stages.length > 1) groups.push({ key: 'stage', label: 'Stage', current: stageFilter, options: ['All', ...stages] });

    const sectors = uniq(activeBucketItems.map((i) => i.sector));
    if (sectors.length > 1) groups.push({ key: 'sector', label: 'Sector', current: sectorFilter, options: ['All', ...sectors] });

    const locs = uniq(activeBucketItems.map((i) => i.location));
    if (locs.length > 1) groups.push({ key: 'location', label: 'Location', current: locationFilter, options: ['All', ...locs] });

    return groups;
  }, [activeBucketItems, typeFilter, statusFilter, stageFilter, sectorFilter, locationFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let res = activeBucketItems.filter((item) => {
      if (typeFilter !== 'All' && item.typeLabel !== typeFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (stageFilter !== 'All' && item.stage !== stageFilter) return false;
      if (sectorFilter !== 'All' && item.sector !== sectorFilter) return false;
      if (locationFilter !== 'All' && item.location !== locationFilter) return false;
      if (savedOnly && !savedOppIds.includes(item.id)) return false;

      if (q) {
        const hay = `${item.title} ${item.provider} ${item.typeLabel} ${item.sector} ${item.stage} ${item.location} ${item.description} ${item.eligibility}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'open') {
      res = res.slice().sort((a, b) => (a.status === 'Closed' ? 1 : 0) - (b.status === 'Closed' ? 1 : 0));
    } else if (sortBy === 'az') {
      res = res.slice().sort((a, b) => a.title.localeCompare(b.title));
    }
    return res;
  }, [
    activeBucketItems,
    typeFilter,
    statusFilter,
    stageFilter,
    sectorFilter,
    locationFilter,
    savedOnly,
    savedOppIds,
    searchQuery,
    sortBy,
  ]);

  const activeChips = useMemo(() => {
    const chips = [];
    if (searchQuery) chips.push({ key: 'q', label: `Search: "${searchQuery}"` });
    if (typeFilter !== 'All') chips.push({ key: 'type', label: typeFilter });
    if (statusFilter !== 'All') chips.push({ key: 'status', label: `Status: ${statusFilter}` });
    if (stageFilter !== 'All') chips.push({ key: 'stage', label: `Stage: ${stageFilter}` });
    if (sectorFilter !== 'All') chips.push({ key: 'sector', label: `Sector: ${sectorFilter}` });
    if (locationFilter !== 'All') chips.push({ key: 'location', label: locationFilter });
    return chips;
  }, [searchQuery, typeFilter, statusFilter, stageFilter, sectorFilter, locationFilter]);

  const visibleItems = showAllRows ? filteredItems : filteredItems.slice(0, 8);
  const openCount = activeBucketItems.filter((i) => i.status !== 'Closed').length;
  const closedCount = activeBucketItems.filter((i) => i.status === 'Closed').length;
  const locationCount = new Set(activeBucketItems.map((i) => i.location).filter(Boolean)).size;

  const toggleSaveOpp = async (e, opp) => {
    e.stopPropagation();
    const isSaved = savedOppIds.includes(opp.id);
    setSavedOppIds((prev) => (isSaved ? prev.filter((id) => id !== opp.id) : [...prev, opp.id]));
    if (userSession?.role === 'founder' && opp.bucket !== 'Resources') {
      try {
        if (isSaved) await api.unsaveGrant(opp.id);
        else await api.saveGrant(opp.id);
      } catch {
        // Best-effort sync
      }
    }
  };

  const HeroIcon = activeArea.icon;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--bg)] pt-22 pb-20 text-[var(--text)]">
      <div className="studylf-container max-w-[1180px]">
        {/* Top Back Navigation */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/#opportunities"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#3B49DF] uppercase hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Ecosystem Hub</span>
          </Link>
          <span className="font-mono text-[11px] text-[#6B7280]">
            STUDLYF · Open &amp; Free Founder Discovery
          </span>
        </div>

        {/* Paiir-Inspired Discovery Hero Band */}
        <section className={`rounded-[24px] border border-[#11162B]/10 p-6 sm:p-9 lg:p-11 ${activeArea.mesh}`}>
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#4338CA] uppercase">
                <HeroIcon className="h-3.5 w-3.5" />
                <span>{activeArea.eyebrow}</span>
              </p>
              <h1 className="mt-3 font-serif text-[clamp(2rem,4.3vw,3.35rem)] leading-[1.04] tracking-[-0.025em] text-[#11162B]">
                {activeArea.titleLead}
                <em className="font-normal text-[#4F46E5] italic">{activeArea.titleEm}</em>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#374151] sm:text-base">
                {activeArea.subtitle}
              </p>
            </div>

            {/* 2x2 Real Data Metric Tiles */}
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {loadingLive ? '—' : activeBucketItems.length}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  published {activeArea.shortLabel.toLowerCase()} in directory
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {loadingLive ? '—' : openCount}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  {closedCount > 0 ? `active open (${closedCount} closed tracked)` : 'active entries available'}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  {locationCount > 1 ? `${locationCount} hubs` : 'India'}
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  verified coverage across records
                </dd>
              </div>
              <div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-xs">
                <dt className="font-serif text-2xl font-medium text-[#11162B] sm:text-[26px]">
                  Free
                </dt>
                <dd className="mt-1 text-xs leading-snug text-[#4E5258]">
                  open eligibility &amp; official portals
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Prominent Centered Discovery Search Bar */}
        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="mx-auto mt-6 max-w-[1000px]"
        >
          <div className="flex h-14 items-center gap-2 rounded-[18px] border border-[#DCDCD4] bg-white px-4 shadow-2xs focus-within:border-[#4F46E5] focus-within:ring-2 focus-within:ring-[#4F46E5]/15 sm:h-16">
            <Search className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder={activeArea.placeholder}
              aria-label="Search ecosystem directory"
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

        {/* Paiir-Style 2-Column Discovery Split (248px Sidebar + Results Stream) */}
        <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-10">
          {/* Left Facet Sidebar (collapses to horizontal scrolling strip on tablet/mobile) */}
          <aside aria-label="Filters" className="min-w-0">
            {/* Switch between dedicated ecosystem areas */}
            <div className="mb-5">
              <p className="mb-2 font-mono text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                Resource Directory
              </p>
              <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible">
                {AREAS.map((area) => {
                  const selected = area.id === categoryFilter;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => switchArea(area.id)}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? 'border-[#11162B] bg-[#11162B] text-white'
                          : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                      }`}
                    >
                      {area.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category-Specific Supported Facets */}
            {facetGroups.map((group) => (
              <div key={group.key} className="mb-4">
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
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Saved Toggle */}
            <div className="pt-1">
              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={() => setSavedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  savedOnly
                    ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#3B49DF]'
                    : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#11162B]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} />
                <span>Saved ({savedOppIds.length})</span>
              </button>
            </div>
          </aside>

          {/* Right Live Results Panel */}
          <div
            aria-live="polite"
            className="min-w-0 rounded-[22px] border border-[#DCDCD4] bg-white px-5 py-3 shadow-2xs sm:px-7"
          >
            {/* Results Stream Summary + Removable Chips + Sort */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECECE6] py-3">
              <div>
                <p className="text-sm font-medium text-[#11162B]">
                  {loadingLive
                    ? 'Loading live ecosystem records…'
                    : `${filteredItems.length} ${activeArea.shortLabel.toLowerCase()} match your view.`}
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
                      onClick={resetAllFilters}
                      className="ml-1 font-mono text-[11px] font-semibold text-[#3B49DF] hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>

              {filteredItems.length > 1 && (
                <select
                  value={sortBy}
                  onChange={(e) => updateParam('sort', e.target.value)}
                  aria-label="Sort results"
                  className="h-9 rounded-lg border border-[#DCDCD4] bg-[#FBFAF7] px-3 text-xs font-medium text-[#11162B] focus:border-[#4F46E5] focus:outline-none"
                >
                  <option value="default">Sort: Default</option>
                  <option value="open">Open first</option>
                  <option value="az">Title: A to Z</option>
                </select>
              )}
            </div>

            {/* Result Stream States */}
            {fetchError ? (
              <div className="py-12 text-center">
                <p className="font-serif text-xl text-[#11162B]">Unable to reach STUDLYF directory</p>
                <p className="mt-1 text-sm text-[#4E5258]">Please retry loading live records.</p>
                <button
                  type="button"
                  onClick={loadOpportunities}
                  className="mt-4 rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white"
                >
                  Retry
                </button>
              </div>
            ) : loadingLive ? (
              <div className="divide-y divide-[#ECECE6]">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="space-y-2.5 py-5">
                    <div className="h-3 w-28 animate-pulse rounded bg-[#ECECE6]" />
                    <div className="h-5 w-2/3 animate-pulse rounded bg-[#ECECE6]" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-[#ECECE6]" />
                  </div>
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-14 text-center">
                <p className="font-serif text-xl text-[#11162B]">
                  {activeBucketItems.length === 0
                    ? activeArea.emptyTitle
                    : 'No records match your current search or filters'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5258]">
                  {activeBucketItems.length === 0
                    ? activeArea.emptyBody
                    : 'Try clearing a filter pill or broadening your search term.'}
                </p>
                {activeChips.length > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-4 rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#ECECE6]">
                {visibleItems.map((item) => {
                  const isSaved = savedOppIds.includes(item.id);
                  const isClosed = item.status === 'Closed';
                  const RowIcon = activeArea.icon;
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
                      {/* Left Category Icon Badge */}
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${activeArea.badgeBg}`}
                        aria-hidden="true"
                      >
                        <RowIcon className="h-4.5 w-4.5" />
                      </div>

                      {/* Main Scannable Paiir-Style Stack */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#6B7280]">
                            {item.typeLabel}
                            {item.location ? ` · ${item.location}` : ''}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              isClosed
                                ? 'bg-[#FCEBEB] text-[#C23131]'
                                : 'bg-[#E7F6EC] text-[#0E8F52]'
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

                        {item.provider && (
                          <p className="mt-0.5 text-xs font-medium text-[#4E5258]">
                            {item.provider}
                          </p>
                        )}

                        {item.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4E5258]">
                            {item.description}
                          </p>
                        )}

                        {/* High-Signal Value Pills */}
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

                      {/* Right Actions */}
                      <div className="flex shrink-0 items-center gap-1.5 self-center">
                        <button
                          type="button"
                          onClick={(e) => toggleSaveOpp(e, item)}
                          aria-label={isSaved ? `Unsave ${item.title}` : `Save ${item.title}`}
                          className={`rounded-lg border p-2 transition ${
                            isSaved
                              ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]'
                              : 'border-[#E5E5DF] text-[#6B7280] hover:border-[#11162B] hover:text-[#11162B]'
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
                            aria-label={`Open ${item.title} official link`}
                            className="hidden rounded-lg border border-[#E5E5DF] p-2 text-[#6B7280] hover:border-[#11162B] hover:text-[#11162B] sm:inline-flex"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4F46E5] group-hover:translate-x-0.5 transition">
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filteredItems.length > 8 && (
              <div className="border-t border-[#ECECE6] py-4 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2 text-xs font-semibold text-[#11162B] hover:border-[#4F46E5] hover:text-[#3B49DF]"
                >
                  {showAllRows ? 'Show fewer' : `Show more (${filteredItems.length - 8} more)`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
export default OpportunitiesPage;
