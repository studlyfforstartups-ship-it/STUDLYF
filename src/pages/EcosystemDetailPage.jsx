import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Layers,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';

function parseJsonArr(v) {
  if (Array.isArray(v)) return v;
  try {
    const p = JSON.parse(v || '[]');
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

export function EcosystemDetailPage({
  mode = 'opportunity',
  opportunities,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [record, setRecord] = useState(null);
  const [catalogData, setCatalogData] = useState(opportunities || {});

  const [isSaved, setIsSaved] = useState(false);
  const [actionStatus, setActionStatus] = useState('');

  const [topic, setTopic] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError('');
      setActionStatus('');
      try {
        if (mode === 'opportunity') {
          const [detailRes, listRes] = await Promise.all([
            api.getOpportunityById(id).catch(() => null),
            api.getOpportunities({ includeClosed: true }).catch(() => opportunities || {}),
          ]);
          if (!active) return;
          if (listRes) setCatalogData(listRes);
          if (detailRes?.opportunity) {
            setRecord({ kind: 'opportunity', item: detailRes.opportunity });
          } else {
            const fallback = (listRes?.grants || []).find((g) => g.id === id);
            if (fallback) {
              setRecord({
                kind: 'opportunity',
                item: {
                  id: fallback.id,
                  title: fallback.title,
                  provider: fallback.provider,
                  category: fallback.category || fallback.grant_type || 'Grant',
                  description: fallback.description || '',
                  supportSummary: fallback.support_summary || '',
                  fundingAmount: fallback.funding_amount || fallback.offer_text || '',
                  eligibility: fallback.eligibility || '',
                  deadline: fallback.deadline || '',
                  openingDate: fallback.opening_date || '',
                  location: fallback.location_restriction || 'India',
                  sector: fallback.industry || '',
                  sectors: parseJsonArr(fallback.sectors_json),
                  stage: fallback.startup_stage || '',
                  stages: parseJsonArr(fallback.stages_json),
                  officialUrl: fallback.application_url || fallback.source_url || fallback.website || '',
                  source: fallback.source_name || fallback.provider || '',
                  lastVerifiedAt: fallback.last_verified_at || '',
                  verificationStatus: fallback.verification_status || '',
                  requiredDocuments: fallback.required_documents || '',
                  status: fallback.status || 'Open',
                },
              });
            } else {
              setRecord(null);
              setError('This opportunity could not be found or is no longer published.');
            }
          }
        } else {
          const listRes = await api.getOpportunities({ includeClosed: true }).catch(() => opportunities || {});
          if (!active) return;
          if (listRes) setCatalogData(listRes);

          const pool =
            mode === 'investor'
              ? listRes?.investors || []
              : mode === 'mentor'
                ? listRes?.mentors || []
                : listRes?.experts || [];
          const match = pool.find((entry) => entry.id === id);
          if (match) {
            setRecord({ kind: mode, item: match });
          } else {
            setRecord(null);
            setError(`This ${mode} profile could not be found or is not published.`);
          }
        }
      } catch {
        if (active) setError('Unable to load record right now.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [id, mode]);

  const relatedItems = useMemo(() => {
    if (!record) return [];
    if (record.kind === 'opportunity') {
      const cat = (record.item.category || '').toLowerCase();
      return (catalogData?.grants || [])
        .filter((g) => g.id !== record.item.id)
        .filter((g) => !cat || (g.category || '').toLowerCase() === cat || (g.grant_type || '').toLowerCase() === cat)
        .slice(0, 3)
        .map((g) => ({
          id: g.id,
          route: `/opportunities/${encodeURIComponent(g.id)}`,
          badge: g.grant_type || g.category || 'Grant',
          title: g.title,
          sub: g.provider,
        }));
    }
    const pool =
      record.kind === 'investor'
        ? catalogData?.investors || []
        : record.kind === 'mentor'
          ? catalogData?.mentors || []
          : catalogData?.experts || [];
    const base = record.kind === 'investor' ? '/investors/' : record.kind === 'mentor' ? '/mentors/' : '/experts/';
    return pool
      .filter((p) => p.id !== record.item.id)
      .slice(0, 3)
      .map((p) => ({
        id: p.id,
        route: `${base}${encodeURIComponent(p.id)}`,
        badge: p.investorType || p.category || p.industry || record.kind,
        title: p.organization || p.name,
        sub: p.name || p.organization || '',
      }));
  }, [record, catalogData]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/opportunities');
    }
  };

  const handleSaveOpportunity = async () => {
    if (!record?.item?.id) return;
    if (!userSession) {
      onOpenAuth?.('founder');
      return;
    }
    try {
      if (isSaved) {
        await api.unsaveGrant(record.item.id);
        setIsSaved(false);
        setActionStatus('Removed from saved opportunities.');
      } else {
        await api.saveGrant(record.item.id);
        setIsSaved(true);
        setActionStatus('Saved to your Founder Workspace.');
      }
    } catch (err) {
      setActionStatus(err?.message || 'Sign in as a founder to save opportunities.');
    }
  };

  const handleNetworkRequest = async (e) => {
    e.preventDefault();
    if (!userSession) {
      onOpenAuth?.('founder');
      return;
    }
    if (!topic.trim()) {
      setActionStatus('Please enter a topic before submitting your request.');
      return;
    }
    setSubmittingRequest(true);
    try {
      await api.requestNetworkSession({
        targetType: record.kind === 'expert' ? 'expert' : 'mentor',
        targetId: record.item.id,
        topic: topic.trim(),
        preferredTime: preferredTime.trim(),
        requirements: requirements.trim(),
      });
      setTopic('');
      setPreferredTime('');
      setRequirements('');
      setActionStatus('Session request sent cleanly. Track status inside your workspace.');
    } catch (err) {
      setActionStatus(err?.message || 'Unable to submit request right now.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  if (loading) {
    return (
      <section className="min-h-[75vh] bg-[var(--bg)] pt-28 pb-20 text-[var(--text)]">
        <div className="studylf-container max-w-[1140px]">
          <div className="rounded-2xl border border-[var(--border)] bg-white p-8">
            <div className="h-4 w-32 animate-pulse rounded bg-[#ECECE6]" />
            <div className="mt-4 h-10 w-2/3 animate-pulse rounded bg-[#ECECE6]" />
            <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-[#ECECE6]" />
          </div>
        </div>
      </section>
    );
  }

  if (error || !record) {
    return (
      <section className="min-h-[75vh] bg-[var(--bg)] pt-28 pb-20 text-[var(--text)]">
        <div className="studylf-container max-w-2xl text-center">
          <span className="studylf-eyebrow">Ecosystem Hub</span>
          <h1 className="mt-4 font-serif text-3xl text-[#11162B] sm:text-4xl">
            Record unavailable
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#4E5258]">
            {error || 'This ecosystem listing may have been unpublished or archived.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Ecosystem Hub</span>
            </button>
            <Link
              to="/opportunities"
              className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              <span>Browse Full Directory</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const item = record.item;
  const isOpp = record.kind === 'opportunity';
  const isInvestor = record.kind === 'investor';
  const isPerson = record.kind === 'mentor' || record.kind === 'expert';

  const statusLabel = item.status || 'Open';
  const isClosed = statusLabel.toLowerCase() === 'closed';
  const supportText = isOpp ? item.fundingAmount || item.offer || item.supportSummary : '';
  const oppSectors = isOpp
    ? Array.from(new Set([item.sector, ...(item.sectors || [])].filter(Boolean)))
    : [];
  const oppStages = isOpp
    ? Array.from(new Set([item.stage, ...(item.stages || [])].filter(Boolean)))
    : [];

  const highlightPrimary = isOpp
    ? supportText || item.category || 'Official Support'
    : isInvestor
      ? item.investmentRange || item.investorType || 'Registered Investor'
      : item.expertise || item.industry || item.category || 'Verified Profile';

  const specRows = [];
  if (isOpp) {
    if (supportText) specRows.push(['What you get', supportText, true]);
    if (item.provider) specRows.push(['Who runs it', item.provider, false]);
    if (oppSectors.length) specRows.push(['Sector', oppSectors.join(', '), false]);
    if (oppStages.length) specRows.push(['Stage', oppStages.join(', '), false]);
    if (item.location) specRows.push(['Where', item.location, false]);
    if (item.openingDate) specRows.push(['Cycle', item.openingDate, false]);
    if (item.deadline) specRows.push(['Deadline / Window', item.deadline, false]);
  } else if (isInvestor) {
    if (item.investmentRange) specRows.push(['Cheque / Ticket Range', item.investmentRange, true]);
    if (item.investorType) specRows.push(['Investor Type', item.investorType, false]);
    if (item.location) specRows.push(['Location', item.location, false]);
    if ((item.investmentStages || []).length) specRows.push(['Stages', item.investmentStages.join(', '), false]);
    if ((item.preferredIndustries || []).length) specRows.push(['Sectors', item.preferredIndustries.join(', '), false]);
  } else if (isPerson) {
    if (item.expertise) specRows.push(['Core Expertise', item.expertise, true]);
    if (item.industry) specRows.push(['Industry Focus', item.industry, false]);
    if (item.experience_years) specRows.push(['Experience', item.experience_years, false]);
    if (item.availability) specRows.push(['Availability', item.availability, false]);
    if (item.organization) specRows.push(['Organization', item.organization, false]);
  }

  return (
    <section className="min-h-[82vh] border-b border-[var(--border)] bg-[var(--bg)] pt-22 pb-24 text-[var(--text)] sm:pt-26">
      <div className="studylf-container max-w-[1140px]">
        {/* Top Navigation + Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#3B49DF] uppercase hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Discovery</span>
          </button>

          <nav aria-label="Breadcrumb" className="font-mono text-[11px] text-[#6B7280]">
            <Link to="/#opportunities" className="hover:text-[#11162B]">
              Ecosystem Hub
            </Link>
            <span className="mx-1.5">/</span>
            <Link to="/opportunities" className="hover:text-[#11162B]">
              {isOpp ? item.category || 'Opportunities' : isInvestor ? 'Investors' : record.kind === 'expert' ? 'Experts' : 'Mentors'}
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-[#11162B]">{isInvestor ? item.organization || item.name : item.title || item.name}</span>
          </nav>
        </div>

        {/* Paiir-Inspired 2-Column Hero Band + Standout Highlight Tile */}
        <header className="mt-5 grid grid-cols-1 items-stretch gap-6 rounded-[24px] border border-[#E5E5DF] bg-white p-6 shadow-2xs sm:p-8 lg:grid-cols-[1.65fr_1fr]">
          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#EEF0FC] px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider text-[#4338CA] uppercase">
                {isOpp
                  ? item.category || 'Grant'
                  : isInvestor
                    ? item.investorType || 'Investor'
                    : record.kind === 'expert'
                      ? item.category || 'Expert'
                      : item.industry || 'Mentor'}
              </span>
              {isOpp && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase ${
                    isClosed ? 'bg-[#FCEBEB] text-[#C23131]' : 'bg-[#E7F6EC] text-[#0E8F52]'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {statusLabel}
                </span>
              )}
              {(item.verificationStatus || item.isVerified || item.is_verified) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F6EC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#0E8F52] uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {item.verificationStatus || 'Verified'}
                </span>
              )}
            </div>

            <h1 className="mt-4 font-serif text-[clamp(1.85rem,3.5vw,2.75rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]">
              {isInvestor ? item.organization || item.name : item.title || item.name}
            </h1>

            {(isOpp ? item.provider : isInvestor ? item.name : item.organization) && (
              <p className="mt-2 font-mono text-xs text-[#4E5258]">
                {isOpp
                  ? item.provider
                  : isInvestor
                    ? `Partner: ${item.name}`
                    : [item.experience_years, item.organization].filter(Boolean).join(' · ')}
              </p>
            )}

            {(item.description || item.supportSummary || item.investmentPreferences) && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4E5258] sm:text-base">
                {item.supportSummary || item.description || item.investmentPreferences}
              </p>
            )}
          </div>

          {/* Right Highlight Summary Tile */}
          <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-[#E0E7FF] to-[#DDD6FE] p-6 text-[#11162B]">
            <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#4338CA] uppercase">
              {isOpp ? 'Key Support' : isInvestor ? 'Mandate Focus' : 'Specialty'}
            </span>
            <p className="my-4 font-serif text-xl leading-snug font-medium text-[#11162B] sm:text-2xl">
              {highlightPrimary}
            </p>
            <div className="flex flex-wrap items-center gap-3 border-t border-[#11162B]/10 pt-3 font-mono text-[11px] text-[#374151]">
              {item.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#3B49DF]" />
                  {item.location}
                </span>
              )}
              {(item.deadline || item.availability) && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#3B49DF]" />
                  {item.deadline || item.availability}
                </span>
              )}
            </div>
          </div>
        </header>

        {actionStatus && (
          <div className="mt-5 rounded-xl border border-[#3B49DF]/25 bg-[#EEF2FF] px-4 py-3 text-xs font-medium text-[#11162B]">
            {actionStatus}
          </div>
        )}

        {/* Paiir-Style Split Detail Layout: Structured Left Article + Sticky Right Action Card */}
        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_336px]">
          <article className="space-y-6 rounded-2xl border border-[#E5E5DF] bg-white p-6 shadow-2xs sm:p-8">
            {/* Key-Value Summary Sheet */}
            {specRows.length > 0 && (
              <section>
                <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  At a Glance
                </h2>
                <dl className="mt-3 divide-y divide-[#ECECE6] rounded-xl border border-[#ECECE6] bg-[#FBFAF7] px-5">
                  {specRows.map(([label, val, accent]) => (
                    <div
                      key={label}
                      className="grid grid-cols-1 gap-1 py-3.5 text-sm sm:grid-cols-[165px_1fr] sm:gap-4"
                    >
                      <dt className="font-mono text-[11px] font-semibold text-[#6B7280] uppercase">
                        {label}
                      </dt>
                      <dd className={accent ? 'font-semibold text-[#3B49DF]' : 'text-[#11162B]'}>
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Overview */}
            {(item.description || item.portfolioInfo) && (
              <section>
                <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  Overview
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-line text-[#2D3139]">
                  {item.description || item.portfolioInfo}
                </p>
              </section>
            )}

            {/* Eligibility Callout */}
            {isOpp && item.eligibility && (
              <section className="rounded-xl border border-[#E5E5DF] bg-[#F4F4F0]/70 p-5">
                <h2 className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#11162B] uppercase">
                  <CheckCircle2 className="h-4 w-4 text-[#3B49DF]" />
                  <span>Who Can Apply (Eligibility)</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#2D3139]">{item.eligibility}</p>
              </section>
            )}

            {/* Numbered 3-Step How to Apply Checklist */}
            {isOpp && (
              <section>
                <h2 className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  <FileText className="h-4 w-4 text-[#3B49DF]" />
                  <span>How to Apply</span>
                </h2>
                <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <li className="rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-4">
                    <span className="font-mono text-xs font-bold text-[#3B49DF]">01</span>
                    <p className="mt-1.5 text-xs font-semibold text-[#11162B]">Confirm fit</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#4E5258]">
                      Verify stage ({oppStages.join(', ') || 'Early Stage'}) and eligibility criteria above.
                    </p>
                  </li>
                  <li className="rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-4">
                    <span className="font-mono text-xs font-bold text-[#3B49DF]">02</span>
                    <p className="mt-1.5 text-xs font-semibold text-[#11162B]">Prepare packet</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#4E5258]">
                      {item.requiredDocuments || 'Prepare incorporation details, founder pitch deck, and product brief.'}
                    </p>
                  </li>
                  <li className="rounded-xl border border-[#ECECE6] bg-[#FBFAF7] p-4">
                    <span className="font-mono text-xs font-bold text-[#3B49DF]">03</span>
                    <p className="mt-1.5 text-xs font-semibold text-[#11162B]">Submit officially</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#4E5258]">
                      Apply directly via {item.source || item.provider || 'the official portal'} — no fees on STUDLYF.
                    </p>
                  </li>
                </ol>
              </section>
            )}

            {/* Mentor / Expert Request Form */}
            {isPerson && (
              <form
                onSubmit={handleNetworkRequest}
                className="rounded-2xl border border-[#E5E5DF] bg-[#FBFAF7] p-5 sm:p-6"
              >
                <h2 className="flex items-center gap-2 font-serif text-xl text-[#11162B]">
                  <Sparkles className="h-4 w-4 text-[#3B49DF]" />
                  <span>Request {record.kind === 'expert' ? 'Consultation' : 'Mentorship'}</span>
                </h2>
                <p className="mt-1 text-xs text-[#4E5258]">
                  Free to request on STUDLYF — share your startup context and preferred IST timing.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Topic (e.g. GTM, compliance, seed deck)"
                    aria-label="Session topic"
                    className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm text-[#11162B] focus:border-[#3B49DF] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    placeholder="Preferred timing (e.g. Weekdays 6 PM IST)"
                    aria-label="Preferred timing"
                    className="h-10 rounded-lg border border-[#DCDCD4] bg-white px-3 text-sm text-[#11162B] focus:border-[#3B49DF] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={3}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Briefly share your startup stage and specific question…"
                  aria-label="Session details"
                  className="mt-3 w-full rounded-lg border border-[#DCDCD4] bg-white p-3 text-sm text-[#11162B] focus:border-[#3B49DF] focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submittingRequest}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#3B49DF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3CC8] disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    <span>{userSession ? 'Send Request' : 'Sign in to Request'}</span>
                  </button>
                  {item.linkedin && (
                    <a
                      href={item.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4E5258] hover:text-[#3B49DF]"
                    >
                      <span>LinkedIn Profile</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </form>
            )}

            {/* Source Verification Provenance */}
            {isOpp && (item.source || item.officialUrl || item.lastVerifiedAt) && (
              <section className="border-t border-[#ECECE6] pt-4 font-mono text-[11px] text-[#6B7280]">
                Official Source: <span className="text-[#11162B]">{item.source || item.provider}</span>
                {item.lastVerifiedAt && <span> · Verified {item.lastVerifiedAt}</span>}
              </section>
            )}
          </article>

          {/* Right Sticky Action Sidebar (Paiir .sd-side equivalent, 100% Free) */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-2xs">
              <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#3B49DF] uppercase">
                Next Action · Free on STUDLYF
              </span>
              <h2 className="mt-2 font-serif text-xl text-[#11162B]">
                {isOpp
                  ? isClosed
                    ? 'Program window closed'
                    : 'Ready to apply?'
                  : isInvestor
                    ? 'Connect with investor'
                    : 'Schedule directly'}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5258]">
                {isOpp
                  ? 'STUDLYF connects you directly to verified official portals with open eligibility access.'
                  : isInvestor
                    ? 'Use your free STUDLYF founder profile to pitch aligned investors directly.'
                    : 'Submit your topic via the form to coordinate office hours on STUDLYF.'}
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                {isOpp && item.officialUrl && (
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B49DF] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#2F3CC8]"
                  >
                    <span>Apply on official portal</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

                {isOpp && (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveOpportunity}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-4 py-2.5 text-sm font-semibold text-[#11162B] hover:border-[#3B49DF] hover:text-[#3B49DF]"
                    >
                      <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current text-[#3B49DF]' : ''}`} />
                      <span>{isSaved ? 'Saved in Workspace' : 'Save Opportunity'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => (userSession?.role === 'founder' ? onOpenWorkspace?.() : onOpenAuth?.('founder'))}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCDCD4] bg-[#FBFAF7] px-4 py-2.5 text-sm font-semibold text-[#11162B] hover:border-[#11162B]"
                    >
                      <span>{userSession?.role === 'founder' ? 'Open Founder Workspace' : 'Track in Founder Workspace'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </>
                )}

                {isInvestor && (
                  <>
                    <button
                      type="button"
                      onClick={() => (userSession?.role === 'founder' ? onOpenWorkspace?.() : onOpenAuth?.('founder'))}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B49DF] px-4 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                    >
                      <span>{userSession?.role === 'founder' ? 'Pitch via Founder Workspace' : 'Sign up free to connect'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    {item.website && (
                      <a
                        href={item.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-4 py-2.5 text-sm font-semibold text-[#11162B] hover:border-[#3B49DF]"
                      >
                        <span>Official Website</span>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </>
                )}

                {isPerson && item.linkedin && (
                  <a
                    href={item.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-4 py-2.5 text-sm font-semibold text-[#11162B] hover:border-[#3B49DF]"
                  >
                    <span>View LinkedIn</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            <Link
              to="/templates"
              className="block rounded-2xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#3B49DF]"
            >
              <span className="font-mono text-[10px] font-semibold tracking-wider text-[#4338CA] uppercase">
                Founder Prep
              </span>
              <p className="mt-1 font-serif text-base text-[#11162B]">
                Need a pitch deck or executive memo?
              </p>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#3B49DF]">
                <span>Open free STUDLYF templates</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </aside>
        </div>

        {/* Related Directory Items */}
        {relatedItems.length > 0 && (
          <section className="mt-12">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-[#4E5258] uppercase">
              <Layers className="h-3.5 w-3.5 text-[#3B49DF]" />
              <span>More in This Category</span>
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {relatedItems.map((rel) => (
                <Link
                  key={rel.id}
                  to={rel.route}
                  className="rounded-xl border border-[#E5E5DF] bg-white p-5 transition hover:border-[#3B49DF]"
                >
                  <span className="font-mono text-[10px] font-semibold tracking-wider text-[#4338CA] uppercase">
                    {rel.badge}
                  </span>
                  <h3 className="mt-2 font-serif text-lg leading-snug text-[#11162B]">
                    {rel.title}
                  </h3>
                  {rel.sub && <p className="mt-1 text-xs text-[#6B7280]">{rel.sub}</p>}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}

export default EcosystemDetailPage;
