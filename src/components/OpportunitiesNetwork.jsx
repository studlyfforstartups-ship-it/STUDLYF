import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';

const TABS = [
  {
    id: 'grants',
    label: 'Grants',
    icon: Award,
    // PLACEHOLDER IMAGE: Replace with government/startup grant award or founder desk photography
    image: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=640&q=80',
    alt: 'Startup grant application documents and funding strategy review',
  },
  {
    id: 'investors',
    label: 'Investors',
    icon: Briefcase,
    // PLACEHOLDER IMAGE: Replace with venture capital / angel investor meeting photography
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=640&q=80',
    alt: 'Early-stage investors discussing startup portfolio opportunities',
  },
  {
    id: 'mentors',
    label: 'Mentors',
    icon: Users,
    // PLACEHOLDER IMAGE: Replace with founder mentorship / coaching session photography
    image: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=640&q=80',
    alt: 'Experienced operator mentoring startup founders in a workshop',
  },
  {
    id: 'experts',
    label: 'Experts',
    icon: ShieldCheck,
    // PLACEHOLDER IMAGE: Replace with legal, finance & tech specialist consultation photography
    image: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=640&q=80',
    alt: 'Startup legal, financial, and technology specialists reviewing plans',
  },
];

const EXPERT_CATEGORIES = [
  'All',
  'Legal',
  'Financial',
  'Marketing',
  'Technology',
  'Business Development',
  'Startup Compliance',
];

export function OpportunitiesNetwork({
  opportunities,
  userSession,
  onOpenAuth,
  onApplyGrant,
  onApplyInvestor,
  onRequestNetwork,
  onOpenWorkspace,
}) {
  const [activeTab, setActiveTab] = useState('grants');
  const [query, setQuery] = useState('');
  const [grantTypeFilter, setGrantTypeFilter] = useState('All');
  const [expertCategory, setExpertCategory] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const shouldReduceMotion = useReducedMotion();

  const grants = opportunities?.grants || [];
  const investors = opportunities?.investors || [];
  const mentors = opportunities?.mentors || [];
  const experts = opportunities?.experts || [];

  const locationOptions = useMemo(() => {
    const locs = new Set();
    investors.forEach((i) => i.location && locs.add(i.location));
    grants.forEach((g) => g.location_restriction && locs.add(g.location_restriction));
    return ['All', ...Array.from(locs).slice(0, 8)];
  }, [investors, grants]);

  const filteredGrants = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grants.filter((g) => {
      const matchType = grantTypeFilter === 'All' || g.grant_type === grantTypeFilter;
      const matchLoc =
        locationFilter === 'All' ||
        (g.location_restriction || 'India').toLowerCase().includes(locationFilter.toLowerCase());
      const matchQ =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.provider.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      return matchType && matchLoc && matchQ;
    });
  }, [grants, grantTypeFilter, locationFilter, query]);

  const filteredInvestors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return investors.filter((i) => {
      const matchLoc =
        locationFilter === 'All' ||
        (i.location || '').toLowerCase().includes(locationFilter.toLowerCase());
      const matchQ =
        !q ||
        i.name.toLowerCase().includes(q) ||
        (i.organization || '').toLowerCase().includes(q) ||
        (i.location || '').toLowerCase().includes(q) ||
        (i.preferredIndustries || []).join(' ').toLowerCase().includes(q);
      return matchLoc && matchQ;
    });
  }, [investors, locationFilter, query]);

  const filteredMentors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mentors.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.expertise.toLowerCase().includes(q) ||
        m.industry.toLowerCase().includes(q)
    );
  }, [mentors, query]);

  const filteredExperts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return experts.filter((e) => {
      const matchCat = expertCategory === 'All' || e.category === expertCategory;
      const matchQ =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.expertise.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [experts, expertCategory, query]);

  return (
    <section
      data-nav-section="opportunities"
      className="studylf-section bg-[var(--bg)]"
    >
      <div className="studylf-container">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span
              id="opportunities"
              className="studylf-section-anchor studylf-eyebrow"
            >
              Ecosystem Hub
            </span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.12] text-[var(--text)]">
              Opportunities &amp; Network
            </h2>
            <p className="mt-3 font-sans text-[15.5px] leading-[1.66] text-[var(--text-muted)]">
              Explore government &amp; private grants, connect with aligned investors, schedule
              mentorship, and engage legal, financial, and technology experts—all in one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {userSession ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-[14px] font-semibold"
              >
                <span>Open My Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('mentor')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#16140F]/20 bg-white px-4.5 py-2.5 text-[14px] font-semibold text-[#16140F] hover:border-[#16140F]"
              >
                <UserCheck className="h-4 w-4 text-[#138808]" />
                <span>Join as Mentor / Expert</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Category Boxes strictly in ONE HORIZONTAL ROW on desktop (scrollable strip on mobile) */}
        <div
          className="studylf-no-scrollbar mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-4 md:overflow-visible md:pb-0"
          role="tablist"
          aria-label="Opportunities and Network categories"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const count =
              tab.id === 'grants'
                ? grants.length
                : tab.id === 'investors'
                  ? investors.length
                  : tab.id === 'mentors'
                    ? mentors.length
                    : experts.length;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setQuery('');
                  setLocationFilter('All');
                }}
                className={`group relative flex min-w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200 md:min-w-0 md:shrink ${
                  active
                    ? 'border-[var(--text)] bg-[var(--text)] text-white shadow-md'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]/50 hover:shadow-xs'
                }`}
              >
                <div className="h-24 w-full overflow-hidden">
                  <img
                    src={tab.image}
                    alt={tab.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex w-full items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <motion.span
                      animate={shouldReduceMotion ? undefined : { scale: active ? 1.08 : 1 }}
                      transition={{ duration: 0.2 }}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-white/15 text-[var(--accent)]' : 'bg-[#FFF5F0] text-[var(--accent)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </motion.span>
                    <span className="font-sans text-[14.5px] font-bold">{tab.label}</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      active ? 'bg-white/15 text-white' : 'bg-[var(--bg)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Consistent Search, Industry/Category, Location & Clear Filter Bar */}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#EAEAEA] bg-white p-4 shadow-2xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              aria-label={`Search ${activeTab}`}
              className="studylf-input h-10 w-full pr-4 pl-10 font-sans text-sm placeholder:text-[var(--text-muted)]"
            />
          </div>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filter by location"
            className="studylf-input h-10 px-3 font-sans text-xs font-medium"
          >
            {locationOptions.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'All' ? 'All Locations' : loc}
              </option>
            ))}
          </select>

          {activeTab === 'grants' && (
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Government Grant', 'Incubation', 'Competition'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setGrantTypeFilter(type)}
                  className={`rounded-full px-3 py-1.5 font-sans text-xs font-medium transition-colors ${
                    grantTypeFilter === type
                      ? 'bg-[var(--bg-dark)] text-[var(--text-on-dark)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--ink)]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'experts' && (
            <div className="flex flex-wrap gap-1.5">
              {EXPERT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setExpertCategory(cat)}
                  className={`rounded-full px-3 py-1.5 font-sans text-xs font-medium transition-colors ${
                    expertCategory === cat
                      ? 'bg-[var(--bg-dark)] text-[var(--text-on-dark)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--ink)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {(query || grantTypeFilter !== 'All' || expertCategory !== 'All' || locationFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setGrantTypeFilter('All');
                setExpertCategory('All');
                setLocationFilter('All');
              }}
              className="font-sans text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Active Tab Content with smooth fade-and-slide transition */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6"
          >
          {activeTab === 'grants' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredGrants.map((grant) => (
                <article
                  key={grant.id}
                  className="flex flex-col justify-between rounded-xl border border-[#DCDCD4] bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md border border-[#3B49DF]/25 bg-[#EEF0FC] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2F3CC8]">
                        {grant.grant_type}
                      </span>
                      <span className="text-[11.5px] font-semibold text-[#2F3CC8]">
                        {grant.status}
                      </span>
                    </div>
                    <h3 className="mt-3 font-sans text-[17px] font-bold text-[#0E1012]">
                      {grant.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-[#4E5258]">{grant.provider}</p>
                    <p className="mt-3 text-[14px] leading-relaxed text-[#0E1012]/80">
                      {grant.description}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-[#DCDCD4] pt-3 text-[12.5px] text-[#4E5258]">
                      <p>
                        <strong className="text-[#0E1012]">Support:</strong> {grant.support_summary}
                      </p>
                      <p>
                        <strong className="text-[#0E1012]">Eligibility:</strong> {grant.eligibility}
                      </p>
                      <p>
                        <strong className="text-[#0E1012]">Deadline:</strong> {grant.deadline}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#DCDCD4] pt-4">
                    {grant.website && (
                      <a
                        href={grant.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4E5258] hover:text-[#0E1012]"
                      >
                        <span>Official Portal</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onApplyGrant(grant)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F3CC8] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3B49DF]"
                    >
                      <span>Apply for Grant</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {activeTab === 'investors' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredInvestors.map((inv) => (
                <article
                  key={inv.id}
                  className="flex flex-col justify-between rounded-xl border border-[#DCDCD4] bg-white p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded-md border border-[#2F3CC8]/25 bg-[#2F3CC8]/8 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2530A8]">
                          {inv.investorType}
                        </span>
                        <h3 className="mt-2.5 font-sans text-[18px] font-bold text-[#0E1012]">
                          {inv.organization || inv.name}
                        </h3>
                        <p className="text-xs font-medium text-[#4E5258]">
                          Partner: {inv.name} · {inv.location || 'India'}
                        </p>
                      </div>
                      <Building2 className="h-5 w-5 text-[#4E5258]" />
                    </div>

                    <p className="mt-3 text-[14px] leading-relaxed text-[#0E1012]/80">
                      {inv.investmentPreferences || inv.portfolioInfo}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {(inv.preferredIndustries || []).map((ind) => (
                        <span
                          key={ind}
                          className="rounded-full border border-[#DCDCD4] bg-[#F4F4F0] px-2.5 py-0.5 text-[11.5px] font-medium text-[#0E1012]"
                        >
                          {ind}
                        </span>
                      ))}
                      {(inv.investmentStages || []).map((st) => (
                        <span
                          key={st}
                          className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2F3CC8]"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#DCDCD4] pt-4">
                    <span className="text-xs font-medium text-[#4E5258]">
                      Focus: {inv.investmentRange || 'Early Stage'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyInvestor(inv)}
                      className="studylf-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
                    >
                      <span>Apply / Connect</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {activeTab === 'mentors' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredMentors.map((mtr) => (
                <article
                  key={mtr.id}
                  className="flex flex-col justify-between rounded-xl border border-[#DCDCD4] bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-[#F4F4F0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0E1012]">
                        {mtr.industry}
                      </span>
                      <span className="text-xs font-medium text-[#4E5258]">
                        {mtr.experience_years}
                      </span>
                    </div>
                    <h3 className="mt-3 font-sans text-[17px] font-bold text-[#0E1012]">
                      {mtr.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#3B49DF]">{mtr.organization}</p>
                    <p className="mt-2 text-[13px] font-semibold text-[#0E1012]">{mtr.expertise}</p>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#4E5258]">
                      {mtr.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#DCDCD4] pt-4">
                    <p className="mb-3 flex items-center gap-1.5 text-xs text-[#4E5258]">
                      <Calendar className="h-3.5 w-3.5 text-[#2F3CC8]" />
                      <span>{mtr.availability}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onRequestNetwork('mentor', mtr)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2F3CC8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3B49DF]"
                    >
                      <span>Request Mentorship</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {activeTab === 'experts' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredExperts.map((exp) => (
                <article
                  key={exp.id}
                  className="flex flex-col justify-between rounded-xl border border-[#DCDCD4] bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-md border border-[#2F3CC8]/25 bg-[#2F3CC8]/8 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#2530A8]">
                        {exp.category}
                      </span>
                      <span className="text-xs font-medium text-[#4E5258]">
                        {exp.experience_years}
                      </span>
                    </div>
                    <h3 className="mt-3 font-sans text-[17px] font-bold text-[#0E1012]">
                      {exp.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#4E5258]">{exp.organization}</p>
                    <p className="mt-2 text-[13px] font-semibold text-[#0E1012]">{exp.expertise}</p>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#4E5258]">
                      {exp.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#DCDCD4] pt-4">
                    <p className="mb-3 flex items-center gap-1.5 text-xs text-[#4E5258]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2F3CC8]" />
                      <span>{exp.availability}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onRequestNetwork('expert', exp)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0E1012]/20 bg-[#F4F4F0] px-4 py-2 text-xs font-semibold text-[#0E1012] transition-colors hover:bg-[#0E1012] hover:text-white"
                    >
                      <span>Schedule Consultation</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
