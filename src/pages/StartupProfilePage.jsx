import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileLock2,
  Globe,
  Layers,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { StartupLogo } from '../components/StartupLogo';

export function getVerificationBadge(startup) {
  const raw = String(startup?.verificationStatus || '').toLowerCase();
  if (startup?.isSample || raw.includes('illustrative')) {
    return { label: 'Illustrative showcase', tone: 'bg-[#F4F4F0] text-[#4E5258] border-[#DCDCD4]', icon: Layers };
  }
  if (startup?.isVerified || raw.includes('verified public') || raw === 'verified') {
    return { label: 'Verified', tone: 'bg-[#EEF0FC] text-[#2F3CC8] border-[#2F3CC8]/25', icon: ShieldCheck };
  }
  if (raw.includes('failed')) {
    return { label: 'Verification Failed', tone: 'bg-[#EAEAE4] text-[#0E1012] border-[#4E5258]/30', icon: ShieldAlert };
  }
  if (raw.includes('review')) {
    return { label: 'Under Review', tone: 'bg-[#EEF0FC] text-[#3B49DF] border-[#3B49DF]/30', icon: Layers };
  }
  if (startup?.pitchDeckDocId || raw.includes('document')) {
    return { label: 'Document Submitted', tone: 'bg-[#EEF0FC] text-[#2F3CC8] border-[#2F3CC8]/20', icon: CheckCircle2 };
  }
  return { label: 'Founder Submitted', tone: 'bg-[#F4F4F0] text-[#4E5258] border-[#DCDCD4]', icon: Users };
}

export function StartupProfilePage({
  startups,
  savedIds,
  onToggleSave,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const { startupId } = useParams();
  const shouldReduceMotion = useReducedMotion();
  const [startup, setStartup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessNotice, setAccessNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const localMatch = startups.find((s) => s.id === startupId) || null;

    api
      .getStartupById(startupId)
      .then((res) => {
        if (!active) return;
        if (res?.startup) setStartup(res.startup);
        else if (localMatch) setStartup(localMatch);
        else setError('Startup profile not found.');
      })
      .catch(() => {
        if (!active) return;
        if (localMatch) setStartup(localMatch);
        else setError('Unable to load startup profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [startupId, startups]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-44 rounded bg-[#DCDCD4]" />
          <div className="h-44 rounded-2xl bg-white p-6" />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="h-52 rounded-2xl bg-white" />
            <div className="h-52 rounded-2xl bg-white" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !startup) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-28 pb-24 text-center sm:px-6">
        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-8">
          <h1 className="font-serif text-2xl text-[#0E1012]">Startup Profile Not Found</h1>
          <p className="mt-2 text-sm text-[#4E5258]">{error || 'This startup listing is unavailable.'}</p>
          <Link
            to="/investors"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Investor Portal</span>
          </Link>
        </div>
      </div>
    );
  }

  const isSaved = savedIds.includes(startup.id);
  const badge = getVerificationBadge(startup);
  const BadgeIcon = badge.icon;
  const restrictedDocs = startup.restrictedDocuments || [
    { key: 'pitchDeck', label: 'Pitch Deck', available: Boolean(startup.pitchDeckDocId), authorized: false },
    { key: 'financials', label: 'Detailed Financial Reports', available: false, authorized: false },
    { key: 'businessPlan', label: 'Business Plan & Legal Documents', available: false, authorized: false },
  ];

  const handleRequestAccess = () => {
    if (userSession?.role === 'investor') {
      setAccessNotice('Access request logged. Use your Investor Workspace to request founder authorization.');
    } else {
      onOpenAuth?.('investor');
    }
  };

  return (
    <div className="bg-[var(--bg)] pt-6 pb-24 text-[var(--text)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/investors"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E1012] hover:text-[#3B49DF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Investor Discovery</span>
          </Link>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.tone}`}>
            <BadgeIcon className="h-3.5 w-3.5" />
            <span>{badge.label}</span>
          </span>
        </div>

        {/* 1. Company Overview */}
        <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-2xs sm:p-8">
          <p className="mb-3 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4E5258] uppercase">
            1. Company Overview
          </p>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
            <div className="flex items-start gap-4">
              <StartupLogo startup={startup} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-[28px] leading-tight text-[#0E1012] sm:text-[34px]">
                    {startup.name}
                  </h1>
                  {startup.dpiitRecognized && (
                    <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]">
                      DPIIT Recognized
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium text-[#3B49DF]">
                  {startup.industry} {startup.subIndustry ? `· ${startup.subIndustry}` : ''}
                </p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4E5258]">
                  {startup.description || startup.shortDescription}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#4E5258]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#3B49DF]" />
                    {startup.headquarters}, {startup.stateName}
                  </span>
                  <span>Founded: {startup.foundingYear || 'Not disclosed'}</span>
                  <span>Entity: {startup.legalEntityType || 'Private Limited / Startup'}</span>
                  {startup.website && (
                    <a
                      href={startup.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#2F3CC8] hover:underline"
                    >
                      <Globe className="h-3.5 w-3.5" /> Website <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onToggleSave(startup.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                  isSaved
                    ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                    : 'border-[#DCDCD4] bg-white text-[#0E1012] hover:border-[#3B49DF]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                <span>{isSaved ? 'Shortlisted' : 'Shortlist Startup'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  userSession?.role === 'investor'
                    ? onOpenWorkspace?.()
                    : onOpenAuth?.('investor')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Request Founder Meeting</span>
              </button>
            </div>
          </div>
        </section>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Main Column */}
          <div className="space-y-6 lg:col-span-8">
            {/* 2. Problem and Solution */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">2. Problem & Solution</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] p-4">
                  <p className="text-xs font-semibold text-[#3B49DF] uppercase">Problem Statement</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#0E1012]">
                    {startup.problemStatement || 'Founder-submitted description covers core market pain point.'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] p-4">
                  <p className="text-xs font-semibold text-[#2F3CC8] uppercase">Proposed Solution & USP</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#0E1012]">
                    {startup.solutionUvp || startup.shortDescription}
                  </p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[#DCDCD4] pt-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-[#4E5258]">Target Customers</dt>
                  <dd className="mt-0.5 font-medium text-[#0E1012]">
                    {startup.targetCustomers || startup.b2bB2c || 'B2B & Enterprise'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4E5258]">Business Model</dt>
                  <dd className="mt-0.5 font-medium text-[#0E1012]">
                    {startup.businessModel || 'SaaS / Platform'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4E5258]">Market Opportunity</dt>
                  <dd className="mt-0.5 font-medium text-[#0E1012]">
                    {startup.marketInfo || 'India & Emerging Markets'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* 3. Product Demo */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">3. Product Overview & Demo</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4E5258]">
                {startup.productInfo || startup.description}
              </p>
              {startup.techCategories?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {startup.techCategories.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#DCDCD4] bg-[#F4F4F0] px-3 py-1 text-xs font-medium text-[#0E1012]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Founders and Team */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">4. Founders & Team</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] p-4">
                  <p className="text-sm font-semibold text-[#0E1012]">{startup.founders || 'Founding Team'}</p>
                  <p className="text-xs text-[#3B49DF]">Co-Founder(s) & Leadership</p>
                  <p className="mt-2 text-xs text-[#4E5258]">
                    {startup.customerMetrics || 'Core leadership team verified via company profile.'}
                  </p>
                </div>
              </div>
            </section>

            {/* 5. Business Traction */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-[#0E1012]">5. Business Traction</h2>
                <TrendingUp className="h-4 w-4 text-[#3B49DF]" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Stage', startup.stage || 'Seed'],
                  ['Users / Customers', startup.customerMetrics || 'Not Disclosed'],
                  ['Traction Signal', startup.traction || 'Early Adoption'],
                  ['Ecosystem Score', `${startup.popularityScore || 60}/100`],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] p-3">
                    <p className="text-[11px] text-[#4E5258]">{label}</p>
                    <p className="mt-1 truncate text-sm font-semibold text-[#0E1012]">{val}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* 6. Financial Performance */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">6. Financial Performance</h2>
              <p className="mt-1 text-xs text-[#4E5258]">
                Publicly shared summary only. Detailed P&L statements require founder authorization.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody className="divide-y divide-[#DCDCD4]">
                    {[
                      ['Revenue Range', startup.revenueRange || 'Not Disclosed (Private)'],
                      ['Monthly Burn Rate', 'Restricted — Founder Authorization Required'],
                      ['Profitability Status', startup.stage === 'Growth / Public' ? 'Mature / Scaling' : 'Growth Reinvestment'],
                      ['Financial Projections', 'Included in authorized dataroom'],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-2.5 pr-4 font-semibold text-[#4E5258]">{k}</td>
                        <td className="py-2.5 text-[#0E1012]">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Right Column: Funding, Previous Rounds, Restricted Docs, Verification */}
          <div className="space-y-6 lg:col-span-4">
            {/* 7. Funding Requirements */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">7. Funding Requirements</h2>
              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between border-b border-[#DCDCD4] pb-2">
                  <dt className="text-[#4E5258]">Current Stage</dt>
                  <dd className="font-semibold text-[#2F3CC8]">{startup.stage || 'Seed'}</dd>
                </div>
                <div className="flex justify-between border-b border-[#DCDCD4] pb-2">
                  <dt className="text-[#4E5258]">Target Requirement</dt>
                  <dd className="font-semibold text-[#0E1012]">
                    {startup.fundingRequirements || 'On Founder Request'}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#DCDCD4] pb-2">
                  <dt className="text-[#4E5258]">Equity / Valuation</dt>
                  <dd className="font-semibold text-[#0E1012]">Shared in Deal Room</dd>
                </div>
              </dl>
            </section>

            {/* 8. Previous Investments */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">8. Previous Investments</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#4E5258]">
                {startup.previousFunding || 'No prior institutional rounds publicly disclosed.'}
              </p>
            </section>

            {/* 9. Documents & Pitch Deck (Restricted Access) */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-[#0E1012]">9. Restricted Documents</h2>
                <FileLock2 className="h-4 w-4 text-[#3B49DF]" />
              </div>
              <p className="mt-1.5 text-xs text-[#4E5258]">
                Pitch decks, financial reports, and legal docs require explicit founder permission.
                Personal KYC (PAN, Aadhaar, bank info) is never exposed.
              </p>

              <div className="mt-4 space-y-2.5">
                {restrictedDocs.map((doc) => (
                  <div
                    key={doc.key}
                    className="flex items-center justify-between rounded-xl border border-[#DCDCD4] bg-[#F4F4F0] px-3 py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-[#0E1012]">
                      <Lock className="h-3.5 w-3.5 text-[#4E5258]" />
                      {doc.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[#4E5258]">Protected</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleRequestAccess}
                className="mt-4 w-full rounded-lg border border-[#2F3CC8] bg-white px-3 py-2 text-xs font-semibold text-[#2F3CC8] hover:bg-[#EEF0FC]"
              >
                Request Document Authorization
              </button>
              {accessNotice && (
                <p className="mt-2 text-xs font-medium text-[#2F3CC8]">{accessNotice}</p>
              )}
            </section>

            {/* 10. Verification Information */}
            <section className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
              <h2 className="font-serif text-xl text-[#0E1012]">10. Verification Status</h2>
              <div className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.tone}`}>
                <BadgeIcon className="h-3.5 w-3.5" />
                <span>{badge.label}</span>
              </div>
              <dl className="mt-3 space-y-1.5 text-xs text-[#4E5258]">
                <p>
                  <span className="font-semibold text-[#0E1012]">Source:</span>{' '}
                  {startup.sourceName || 'User submitted'}
                </p>
                <p>
                  <span className="font-semibold text-[#0E1012]">Last Checked:</span>{' '}
                  {startup.lastVerifiedAt || startup.retrievedAt || 'Pending verification review'}
                </p>
                {startup.verificationNote && (
                  <p>
                    <span className="font-semibold text-[#0E1012]">Notes:</span>{' '}
                    {startup.verificationNote}
                  </p>
                )}
              </dl>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
