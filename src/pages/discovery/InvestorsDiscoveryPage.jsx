import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Briefcase, ExternalLink, ShieldCheck, Search, X } from 'lucide-react';
import { useEcosystemData } from './useEcosystemData';

export function InvestorsDiscoveryPage({ opportunities, userSession, onOpenAuth, onOpenWorkspace }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { investors, loading } = useEcosystemData(opportunities);

  const searchQuery = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || 'All';
  const [showAll, setShowAll] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAll(false);
  };

  const investorTypes = useMemo(
    () => ['All', ...Array.from(new Set(investors.map((i) => i.investorType).filter(Boolean))).sort()],
    [investors]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return investors.filter((inv) => {
      if (typeFilter !== 'All' && inv.investorType !== typeFilter) return false;
      if (q) {
        const hay = `${inv.name} ${inv.organization} ${inv.investorType} ${inv.location} ${(inv.preferredIndustries || []).join(' ')} ${(inv.investmentStages || []).join(' ')} ${inv.investmentPreferences || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [investors, typeFilter, searchQuery]);

  const featuredInvestor = investors[0] || null;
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
            STUDLYF Investors · Open Mandate Discovery
          </span>
        </div>

        {/* Paiir /investors/ Dark Hero + Featured Real Mandate Card (Zero Fake Data) */}
        <section className="rounded-[26px] bg-[#11162B] p-6 text-white sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#FDBA74] uppercase">
                <Briefcase className="h-3.5 w-3.5" />
                <span>STUDLYF Investors</span>
              </p>
              <h1 className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[1.05] tracking-[-0.025em] text-white">
                Find investors who back startups <em className="font-normal text-[#FDBA74] italic">like yours.</em>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                Browse verified angel investors, syndicates, and venture mandates registered on STUDLYF — zero brokerage fees.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#investor-list"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#11162B] transition hover:bg-[#FFEDD5]"
                >
                  <span>Browse investors</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
                <Link
                  to="/templates?template=investor-data-room-checklist"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-xs font-semibold text-white transition hover:border-white"
                >
                  <span>Data Room Checklist</span>
                </Link>
              </div>
            </div>

            {/* Right Featured Preview Card (Live Investor OR Honest Onboarding Card) */}
            <div className="rounded-2xl border border-white/15 bg-white/6 p-6 backdrop-blur-xs">
              {featuredInvestor ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FFEDD5]/15 px-3 py-1 font-mono text-[10.5px] font-semibold text-[#FDBA74] uppercase">
                      {featuredInvestor.investorType || 'Investor'}
                    </span>
                    {featuredInvestor.isVerified && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#86EFAC] uppercase">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 font-serif text-2xl text-white">
                    {featuredInvestor.organization || featuredInvestor.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#CBD5E1]">
                    Partner: {featuredInvestor.name} · {featuredInvestor.location || 'India'}
                  </p>
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs text-[#E2E8F0]">
                    {featuredInvestor.investmentRange && (
                      <div>
                        <span className="text-[#94A3B8]">Ticket:</span> {featuredInvestor.investmentRange}
                      </div>
                    )}
                    {(featuredInvestor.investmentStages || []).length > 0 && (
                      <div>
                        <span className="text-[#94A3B8]">Stages:</span> {featuredInvestor.investmentStages.join(', ')}
                      </div>
                    )}
                  </div>
                  <Link
                    to={`/investors/${encodeURIComponent(featuredInvestor.id)}`}
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDBA74] hover:underline"
                  >
                    <span>Open investor profile</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold text-[#FDBA74] uppercase">
                    Live Registry Status
                  </span>
                  <h2 className="mt-4 font-serif text-2xl text-white">
                    Real Verified Mandates Only
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                    STUDLYF never pads the directory with demo funds. Verified angel investors and VCs appear here as they register and publish their mandate.
                  </p>
                  <button
                    type="button"
                    onClick={() => (userSession?.role === 'investor' ? onOpenWorkspace?.() : onOpenAuth?.('investor'))}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-[#EA580C]"
                  >
                    <span>{userSession?.role === 'investor' ? 'Manage Investor Workspace' : 'Join as Verified Investor'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 4-Tile Directory Strip */}
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-4">
            <dt className="font-serif text-2xl text-[#11162B]">{loading ? '—' : investors.length}</dt>
            <dd className="mt-0.5 text-xs text-[#4E5258]">verified investor mandates published</dd>
          </div>
          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-4">
            <dt className="font-serif text-2xl text-[#11162B]">{investors.filter((i) => i.isVerified).length}</dt>
            <dd className="mt-0.5 text-xs text-[#4E5258]">admin-verified partner profiles</dd>
          </div>
          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-4">
            <dt className="font-serif text-2xl text-[#11162B]">Direct</dt>
            <dd className="mt-0.5 text-xs text-[#4E5258]">pitch via Founder Workspace</dd>
          </div>
          <div className="rounded-2xl border border-[#E5E5DF] bg-white p-4">
            <dt className="font-serif text-2xl text-[#11162B]">₹0 fee</dt>
            <dd className="mt-0.5 text-xs text-[#4E5258]">zero brokerage on any round</dd>
          </div>
        </dl>

        {/* Paiir /investors/ 2-Column List + Sticky Sidebar (#investor-list) */}
        <section id="investor-list" className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-[#11162B]">Investor directory</h2>
              <span className="font-mono text-xs text-[#6B7280]">{filtered.length} shown</span>
            </div>

            <div className="mt-4 flex h-12 items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-3.5 focus-within:border-[#4F46E5]">
              <Search className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search by investor name, firm, city or sector…"
                aria-label="Search investors"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#11162B] placeholder:text-[#6B7280] focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => updateParam('q', '')} aria-label="Clear search" className="text-[#6B7280]">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {investorTypes.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {investorTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={typeFilter === t}
                    onClick={() => updateParam('type', t)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      typeFilter === t ? 'border-[#11162B] bg-[#11162B] text-white' : 'border-[#DCDCD4] bg-white text-[#4E5258] hover:border-[#4F46E5]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[1, 2].map((k) => (
                  <div key={k} className="h-44 animate-pulse rounded-2xl border border-[#E5E5DF] bg-white" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#DCDCD4] bg-white p-10 text-center">
                <p className="font-serif text-xl text-[#11162B]">
                  {investors.length === 0 ? 'No investors are available yet.' : 'No investors match your search.'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5258]">
                  {investors.length === 0
                    ? 'Verified angel investors and VC profiles appear here only once real investors register and publish on STUDLYF.'
                    : 'Try clearing your search filter to view all registered mandates.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {searchQuery || typeFilter !== 'All' ? (
                    <button
                      type="button"
                      onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
                      className="rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white"
                    >
                      Clear filters
                    </button>
                  ) : (
                    <>
                      <Link to="/grants" className="rounded-full bg-[#3B49DF] px-5 py-2 text-xs font-semibold text-white">
                        Explore Grants &amp; Programs
                      </Link>
                      <button
                        type="button"
                        onClick={() => onOpenAuth?.('investor')}
                        className="rounded-full border border-[#DCDCD4] bg-[#FBFAF7] px-5 py-2 text-xs font-semibold text-[#11162B]"
                      >
                        Register as Investor
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {visible.map((inv) => (
                    <article
                      key={inv.id}
                      onClick={() => navigate(`/investors/${encodeURIComponent(inv.id)}`)}
                      className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#C2410C]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#FFF7ED] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#C2410C] uppercase">
                            {inv.investorType || 'Investor'}
                          </span>
                          {inv.isVerified && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#0E8F52] uppercase">
                              <ShieldCheck className="h-3.5 w-3.5" /> Verified
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 font-serif text-lg text-[#11162B] group-hover:text-[#C2410C]">
                          <Link to={`/investors/${encodeURIComponent(inv.id)}`} onClick={(e) => e.stopPropagation()} className="focus:underline focus:outline-none">
                            {inv.organization || inv.name}
                          </Link>
                        </h3>
                        <p className="mt-0.5 text-xs text-[#4E5258]">
                          {[inv.location, (inv.investmentStages || []).join(', ')].filter(Boolean).join(' · ')}
                        </p>
                        {inv.investmentRange && (
                          <p className="mt-3 font-mono text-xs font-semibold text-[#11162B]">{inv.investmentRange}</p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#ECECE6] pt-3">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B49DF]">
                          <span>View profile &amp; pitch</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                        {inv.website && (
                          <a
                            href={inv.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Open ${inv.organization || inv.name} website`}
                            className="text-[#6B7280] hover:text-[#11162B]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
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
              </>
            )}
          </div>

          {/* Right Sticky Prep Card (Paiir sticky sidebar pattern, 100% Free) */}
          <aside className="rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-2xs lg:sticky lg:top-24">
            <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#C2410C] uppercase">
              Founder Prep · Free
            </span>
            <h3 className="mt-2 font-serif text-xl text-[#11162B]">
              Prepare before you pitch
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4E5258]">
              Tighten your deck, data room, and one-page summary using STUDLYF’s open templates before initiating investor outreach.
            </p>
            <div className="mt-4 space-y-2">
              <Link
                to="/templates?template=seed-pitch-deck-outline"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>Seed Pitch Deck Outline</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#3B49DF]" />
              </Link>
              <Link
                to="/templates?template=investor-data-room-checklist"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>Investor Data Room Checklist</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#3B49DF]" />
              </Link>
              <Link
                to="/templates?template=one-page-executive-summary"
                className="flex items-center justify-between rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                <span>One-Page Executive Summary</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#3B49DF]" />
              </Link>
            </div>
            <button
              type="button"
              onClick={() => (userSession?.role === 'founder' ? onOpenWorkspace?.() : onOpenAuth?.('founder'))}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#11162B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3B49DF]"
            >
              <span>{userSession?.role === 'founder' ? 'Open Founder Workspace' : 'Create Founder Profile'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </aside>
        </section>
      </div>
    </div>
  );
}
export default InvestorsDiscoveryPage;
