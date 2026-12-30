import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Search, Shield, X } from 'lucide-react';
import { useEcosystemData } from './useEcosystemData';

export function ExpertsMentorsDiscoveryPage({ opportunities }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { mentors, experts, loading } = useEcosystemData(opportunities);

  const searchQuery = searchParams.get('q') || '';
  const roleFilter = searchParams.get('role') || 'All';
  const topicFilter = searchParams.get('topic') || 'All';
  const [showAll, setShowAll] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setShowAll(false);
  };

  const profiles = useMemo(() => {
    const mList = (mentors || []).map((m) => ({
      id: m.id,
      roleKind: 'mentor',
      roleLabel: 'Mentor',
      badge: m.industry || 'Operator Mentor',
      name: m.name || 'STUDLYF Mentor',
      org: m.organization || '',
      exp: m.experience_years || '',
      expertise: m.expertise || '',
      desc: m.description || '',
      avail: m.availability || 'By Appointment',
      verified: Boolean(m.is_verified),
      detailRoute: `/mentors/${encodeURIComponent(m.id)}`,
    }));

    const eList = (experts || []).map((e) => ({
      id: e.id,
      roleKind: 'expert',
      roleLabel: 'Expert',
      badge: e.category || e.industry || 'Domain Expert',
      name: e.name || 'STUDLYF Expert',
      org: e.organization || '',
      exp: e.experience_years || '',
      expertise: e.expertise || '',
      desc: e.description || '',
      avail: e.availability || 'By Appointment',
      verified: Boolean(e.is_verified),
      detailRoute: `/experts/${encodeURIComponent(e.id)}`,
    }));

    return [...eList, ...mList];
  }, [mentors, experts]);

  const topics = useMemo(() => {
    const set = new Set(profiles.map((p) => p.badge).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [profiles]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter === 'mentors' && p.roleKind !== 'mentor') return false;
      if (roleFilter === 'experts' && p.roleKind !== 'expert') return false;
      if (topicFilter !== 'All' && p.badge !== topicFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.roleLabel} ${p.badge} ${p.org} ${p.expertise} ${p.desc} ${p.avail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [profiles, roleFilter, topicFilter, searchQuery]);

  const visible = showAll ? filtered : filtered.slice(0, 9);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--bg)] pb-20 text-[var(--text)]">
      {/* Paiir /experts/ Dark Ink Hero Band with Integrated Search + Role/Topic Filter Pills */}
      <section className="bg-[#11162B] pt-22 pb-12 text-white">
        <div className="studylf-container max-w-[1160px]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/#opportunities"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#A5B4FC] uppercase hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Ecosystem Hub</span>
            </Link>
            <span className="font-mono text-[11px] text-[#94A3B8]">
              STUDLYF Advisors · Free 1:1 Request Flow
            </span>
          </div>

          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#F0ABFC] uppercase">
              <Shield className="h-3.5 w-3.5" />
              <span>Experts &amp; Mentors</span>
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.2rem,4.5vw,3.5rem)] leading-[1.04] tracking-[-0.025em] text-white">
              Talk to someone who has <em className="font-normal text-[#C4B5FD] italic">done it.</em>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
              Browse verified operators (<strong className="text-white">Mentors</strong>) and functional specialists in legal, tax, and tech (<strong className="text-white">Experts</strong>).
            </p>

            {/* Search Input inside Hero (Paiir /experts/ signature layout) */}
            <div className="mt-6 flex h-13 items-center gap-2.5 rounded-2xl border border-white/15 bg-white/8 px-4 focus-within:border-[#A5B4FC] sm:h-14">
              <Search className="h-4.5 w-4.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search fundraising, GTM, legal, tax, architecture…"
                aria-label="Search experts and mentors"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-[#94A3B8] focus:outline-none sm:text-base"
              />
              {searchQuery && (
                <button type="button" onClick={() => updateParam('q', '')} aria-label="Clear search" className="text-[#94A3B8] hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Distinct Mentors vs Experts Switcher + Dynamic Topic Pills */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {[
                { id: 'All', label: `All (${profiles.length})` },
                { id: 'mentors', label: `Mentors (${mentors.length})` },
                { id: 'experts', label: `Experts (${experts.length})` },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={roleFilter === r.id}
                  onClick={() => updateParam('role', r.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    roleFilter === r.id
                      ? 'border-white bg-white text-[#11162B]'
                      : 'border-white/20 bg-transparent text-[#E2E8F0] hover:border-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
              {topics.length > 2 && <span className="mx-1 h-4 w-px bg-white/20" aria-hidden="true" />}
              {topics.length > 2 &&
                topics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={topicFilter === t}
                    onClick={() => updateParam('topic', t)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      topicFilter === t
                        ? 'border-[#C4B5FD] bg-[#4F46E5] text-white'
                        : 'border-white/15 bg-white/5 text-[#CBD5E1] hover:border-white/40'
                    }`}
                  >
                    {t}
                  </button>
                ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-4 font-mono text-[11px] text-[#94A3B8]">
              <span>✓ Approved by STUDLYF</span>
              <span>✓ Free 1:1 session requests</span>
              <span>✓ Clear Mentor &amp; Expert roles</span>
            </div>
          </div>
        </div>
      </section>

      {/* Storefront Profile Grid on Warm Paper */}
      <section className="studylf-container max-w-[1160px] pt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-[#11162B]">
            {loading ? 'Loading advisory network…' : `${filtered.length} ${filtered.length === 1 ? 'profile' : 'profiles'} available`}
          </h2>
          {(searchQuery || roleFilter !== 'All' || topicFilter !== 'All') && (
            <button
              type="button"
              onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
              className="font-mono text-xs font-semibold text-[#3B49DF] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#DCDCD4] bg-white p-10 text-center">
            <p className="font-serif text-xl text-[#11162B]">
              {roleFilter === 'experts'
                ? 'No experts are available yet.'
                : roleFilter === 'mentors'
                  ? 'No mentors are available yet.'
                  : profiles.length === 0
                    ? 'No mentors or experts are available yet.'
                    : 'No profiles match your search.'}
            </p>
            <p className="mt-1.5 text-sm text-[#4E5258]">
              STUDLYF only lists verified, approved mentors and experts — never placeholder profiles.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => {
              const initials = p.name
                .split(/\s+/)
                .slice(0, 2)
                .map((s) => s[0] || '')
                .join('')
                .toUpperCase();
              const isExp = p.roleKind === 'expert';

              return (
                <article
                  key={`${p.roleKind}-${p.id}`}
                  onClick={() => navigate(p.detailRoute)}
                  className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#E5E5DF] bg-white transition hover:border-[#4F46E5] hover:shadow-md"
                >
                  <div>
                    {/* Paiir Storefront Header Strip */}
                    <div
                      className={`flex items-center justify-between px-5 py-4 ${
                        isExp
                          ? 'bg-gradient-to-r from-[#FCE7F3] via-[#FAF5FF] to-[#E9D5FF]'
                          : 'bg-gradient-to-r from-[#E0E7FF] via-[#EEF2FF] to-[#C7D2FE]'
                      }`}
                    >
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          isExp ? 'bg-[#7E22CE] text-white' : 'bg-[#3B49DF] text-white'
                        }`}
                      >
                        {p.roleLabel}
                      </span>
                      {p.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0E8F52]">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>

                    <div className="p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#11162B] font-mono text-xs font-bold text-white">
                          {initials || 'ST'}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate font-serif text-lg text-[#11162B] group-hover:text-[#3B49DF]">
                            <Link to={p.detailRoute} onClick={(e) => e.stopPropagation()} className="focus:underline focus:outline-none">
                              {p.name}
                            </Link>
                          </h3>
                          {(p.exp || p.org) && (
                            <p className="truncate font-mono text-[11px] text-[#6B7280]">
                              {[p.exp, p.org].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      {p.expertise && (
                        <p className="mt-3 text-xs font-semibold text-[#3B49DF]">{p.expertise}</p>
                      )}
                      {p.desc && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4E5258]">{p.desc}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#ECECE6] bg-[#FBFAF7] px-5 py-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#4E5258]">
                      <Calendar className="h-3.5 w-3.5 text-[#3B49DF]" />
                      <span>{p.avail}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#11162B] group-hover:text-[#3B49DF]">
                      <span>View &amp; request</span>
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
              onClick={() => setShowAll((v) => !v)}
              className="rounded-full border border-[#DCDCD4] bg-white px-6 py-2.5 text-xs font-semibold text-[#11162B]"
            >
              {showAll ? 'Show fewer' : `Show more (${filtered.length - 9} more)`}
            </button>
          </div>
        )}

        {/* Bottom Operator Recruitment Strip */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E5DF] bg-white p-6">
          <div>
            <h3 className="font-serif text-xl text-[#11162B]">Are you an operator, CA, lawyer, or tech lead?</h3>
            <p className="mt-1 text-xs text-[#4E5258]">
              Share structured office hours with Indian startup founders through STUDLYF.
            </p>
          </div>
          <Link
            to="/mentors"
            className="inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3B49DF]"
          >
            <span>Explore Mentor Network</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
export default ExpertsMentorsDiscoveryPage;
