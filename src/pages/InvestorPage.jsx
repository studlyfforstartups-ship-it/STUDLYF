import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Bookmark,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Filter,
  GitCompare,
  Handshake,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { STARTUP_CATEGORIES } from '../data/ecosystemData';
import {
  INDIAN_STATES,
  INVESTMENT_RANGES,
  INVESTOR_BENEFITS,
  STAGE_OPTIONS,
} from '../data/pagesData';
import { api } from '../services/api';
import { StartupLogo } from '../components/StartupLogo';
import { AnimatedCounter, CardSkeleton, SectionReveal } from '../components/PageWidgets';
import { getVerificationBadge } from './StartupProfilePage';

const PORTAL_INVESTOR_CATEGORIES = [
  'Angel Investor',
  'Venture Capital',
  'Private Equity',
  'Corporate Investor',
  'Family Office',
  'Institutional Investor',
];

const INVESTOR_JOURNEY = [
  {
    id: 'discover',
    code: '01',
    label: 'DISCOVER',
    title: 'Thesis-filtered pan-India deal flow',
    detail: 'Screen verified & founder-submitted startups across 10+ hubs and 8 sectors.',
    icon: Compass,
  },
  {
    id: 'evaluate',
    code: '02',
    label: 'EVALUATE',
    title: 'Structured decks, metrics & AI diligence',
    detail: 'Inspect problem statements, unit economics, and side-by-side startup comparisons.',
    icon: FileText,
  },
  {
    id: 'connect',
    code: '03',
    label: 'CONNECT',
    title: 'Direct founder intros & calendar scheduling',
    detail: 'Request locked data rooms and book 30-minute partner diligence calls in one click.',
    icon: Handshake,
  },
  {
    id: 'invest',
    code: '04',
    label: 'INVEST',
    title: 'Track pipeline from shortlist to term sheet',
    detail: 'Manage watchlists, diligence notes, and active investment stages in your workspace.',
    icon: TrendingUp,
  },
];

const AI_ANALYSIS_MODES = [
  'Business Analysis',
  'Revenue Analysis',
  'Growth Analysis',
  'Competitor Analysis',
  'Market Opportunity',
  'Financial Risk',
  'Startup Comparison',
  'Pitch Deck Summary',
  'Due Diligence Questions',
];

function formatUpcomingDay(daysAhead) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

const MEETING_SLOTS = [
  { id: 'slot-1', day: formatUpcomingDay(1), time: '11:00 AM IST', format: 'Google Meet · 30 min' },
  { id: 'slot-2', day: formatUpcomingDay(2), time: '03:30 PM IST', format: 'Zoom Diligence · 30 min' },
  { id: 'slot-3', day: formatUpcomingDay(4), time: '10:30 AM IST', format: 'Partner Briefing · 45 min' },
  { id: 'slot-4', day: formatUpcomingDay(5), time: '05:00 PM IST', format: 'Google Meet · 30 min' },
];

function parseFundingScore(reqText = '') {
  const txt = String(reqText).toLowerCase();
  if (!txt) return 0;
  const num = parseFloat(txt.replace(/[^0-9.]/g, '')) || 0;
  if (txt.includes('cr')) return num * 100;
  if (txt.includes('m') || txt.includes('million')) return num * 83;
  if (txt.includes('l') || txt.includes('lakh')) return num;
  return num;
}

function buildDeterministicAnalysis(startup, mode) {
  if (!startup) return null;
  const name = startup.name || 'Selected Startup';
  const stage = startup.stage || 'Early Stage';
  const hasRevenue = Boolean(startup.revenueRange);
  const hasTraction = Boolean(startup.traction);

  return {
    summary: `${mode} for ${name} (${startup.industry}, ${stage}) based on submitted public fields.`,
    strengths: [
      `Operating in ${startup.industry} from ${startup.headquarters}, ${startup.stateName}.`,
      startup.solutionUvp || startup.shortDescription || 'Defined product focus.',
      startup.dpiitRecognized
        ? 'DPIIT-recognized startup status listed.'
        : `Clear ${stage} positioning.`,
    ],
    weaknesses: [
      !hasRevenue
        ? 'Detailed monthly/annual revenue breakdown not publicly disclosed.'
        : 'Revenue durability requires cohort verification.',
      !startup.pitchDeckDocId
        ? 'Supporting pitch deck authorization not yet requested.'
        : 'Independent financial audit pending partner review.',
    ],
    growthIndicators: [
      hasTraction
        ? startup.traction
        : `Ecosystem engagement score: ${startup.popularityScore || 60}/100.`,
      `Target market focus: ${startup.targetCustomers || startup.b2bB2c || 'India market'}.`,
    ],
    potentialRisks: [
      'Competitive intensity in core category and customer acquisition payback.',
      'Working capital / burn efficiency ahead of next institutional milestone.',
    ],
    financialObservations: [
      `Funding requirement: ${startup.fundingRequirements || 'On founder request'}.`,
      `Revenue range: ${startup.revenueRange || 'Private — requires dataroom authorization'}.`,
    ],
    missingInformation: [
      !startup.revenueRange && 'Monthly burn rate & net revenue retention',
      !startup.marketInfo && 'Bottom-up TAM / SAM sizing',
      'Audited cap table & unit-economics sensitivity model',
    ].filter(Boolean),
    suggestedQuestions: [
      `What are ${name}'s 6-month customer retention and gross margin trends?`,
      `How will the ${startup.fundingRequirements || 'target'} round extend runway across key milestones?`,
      'What is the defensible moat against incumbent or well-funded competitors?',
    ],
  };
}

export function InvestorPage({
  startups,
  opportunities,
  loadingStartups,
  savedIds,
  viewCounts,
  onToggleSave,
  userSession,
  onAuthSuccess,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();

  // Animated Hero Deal Discovery state
  const [heroDealIdx, setHeroDealIdx] = useState(0);
  const [activeJourneyId, setActiveJourneyId] = useState('discover');

  // Interactive Pitch Deck & Founder Preview modal state
  const [deckPreviewStartup, setDeckPreviewStartup] = useState(null);
  const [deckSlideIdx, setDeckSlideIdx] = useState(0);

  // Interactive Connect & Meeting Scheduler state
  const [scheduleStartupId, setScheduleStartupId] = useState(() => startups[0]?.id || '');
  const [selectedSlotId, setSelectedSlotId] = useState(MEETING_SLOTS[0].id);
  const [meetingAgenda, setMeetingAgenda] = useState(
    'Review product roadmap, unit economics & current round allocation'
  );
  const [meetingSentFor, setMeetingSentFor] = useState('');

  // Discovery filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [requirementFilter, setRequirementFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('recent');

  // Compare (up to 4 startups) & Investor Dashboard state
  const [compareIds, setCompareIds] = useState([]);
  const [workspaceData, setWorkspaceData] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    organization: '',
    investorType: 'Angel Investor',
    investmentRange: '₹50L – ₹2Cr',
    location: '',
    website: '',
    linkedin: '',
    investmentExperience: '',
  });

  // AI Investment Analysis state
  const [aiStartupId, setAiStartupId] = useState(() => startups[0]?.id || '');
  const [aiMode, setAiMode] = useState(AI_ANALYSIS_MODES[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiLiveNote, setAiLiveNote] = useState('');
  const [aiLiveOutput, setAiLiveOutput] = useState(null);

  // Investor Registration form state
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    organization: '',
    investorType: 'Angel Investor',
    investmentExperience: '',
    investmentRange: '₹50L – ₹2Cr',
    preferredIndustries: ['AI', 'FinTech'],
    investmentStages: ['Pre-Seed', 'Seed'],
    preferredLocations: ['Karnataka', 'Maharashtra'],
    linkedin: '',
    website: '',
    bio: '',
  });
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  useEffect(() => {
    if (!aiStartupId && startups[0]?.id) {
      setAiStartupId(startups[0].id);
    }
    if (!scheduleStartupId && startups[0]?.id) {
      setScheduleStartupId(startups[0].id);
    }
  }, [startups, aiStartupId, scheduleStartupId]);

  useEffect(() => {
    if (userSession?.role !== 'investor') {
      setWorkspaceData(null);
      return;
    }
    api
      .getInvestorWorkspace()
      .then((res) => {
        setWorkspaceData(res);
        if (res?.profile) {
          setProfileDraft({
            organization: res.profile.organization || '',
            investorType: res.profile.investor_type || 'Angel Investor',
            investmentRange: res.profile.investment_range || '₹50L – ₹2Cr',
            location: res.profile.location || '',
            website: res.profile.website || '',
            linkedin: res.profile.linkedin || '',
            investmentExperience: res.profile.investment_experience || '',
          });
        }
      })
      .catch(() => {});
  }, [userSession]);

  const heroRadarStartups = useMemo(
    () =>
      [...startups]
        .sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0))
        .slice(0, 4),
    [startups]
  );

  useEffect(() => {
    if (shouldReduceMotion || heroRadarStartups.length < 2) return undefined;
    const timer = setInterval(() => {
      setHeroDealIdx((prev) => (prev + 1) % heroRadarStartups.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [heroRadarStartups.length, shouldReduceMotion]);

  const locations = useMemo(() => {
    const set = new Set(startups.map((s) => s.stateName).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [startups]);

  const verifiedStartups = useMemo(
    () => startups.filter((s) => s.isVerified),
    [startups]
  );

  const filteredStartups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = startups.filter((s) => {
      if (q) {
        const hay = `${s.name} ${s.industry} ${s.shortDescription} ${s.headquarters} ${s.stateName} ${s.founders || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (industryFilter !== 'All' && s.industry !== industryFilter) return false;
      if (locationFilter !== 'All' && s.stateName !== locationFilter) return false;
      if (stageFilter !== 'All') {
        const stg = (s.stage || '').toLowerCase();
        if (stageFilter === 'Series B' && !stg.includes('series b') && !stg.includes('growth')) {
          return false;
        } else if (stageFilter !== 'Series B' && stg !== stageFilter.toLowerCase()) {
          return false;
        }
      }
      if (requirementFilter !== 'All') {
        const score = parseFundingScore(s.fundingRequirements);
        if (requirementFilter === 'Under ₹2Cr' && (score <= 0 || score > 200)) return false;
        if (requirementFilter === '₹2Cr – ₹10Cr' && (score < 200 || score > 1000)) return false;
        if (requirementFilter === '₹10Cr+' && score < 1000) return false;
      }
      if (statusFilter === 'Verified' && !s.isVerified) return false;
      if (statusFilter === 'Founder Submitted' && s.isVerified) return false;
      return true;
    });

    list = [...list];
    if (sortBy === 'funding') {
      list.sort(
        (a, b) =>
          parseFundingScore(b.fundingRequirements) - parseFundingScore(a.fundingRequirements)
      );
    } else if (sortBy === 'traction') {
      list.sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));
    } else if (sortBy === 'industry') {
      list.sort((a, b) => (a.industry || '').localeCompare(b.industry || ''));
    } else {
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    }
    return list;
  }, [
    startups,
    searchQuery,
    industryFilter,
    locationFilter,
    stageFilter,
    requirementFilter,
    statusFilter,
    sortBy,
  ]);

  const confirmedOpportunities = useMemo(() => {
    return startups
      .filter((s) => Boolean(s.fundingRequirements) || s.isVerified)
      .slice(0, 6);
  }, [startups]);

  const sectorBreakdown = useMemo(() => {
    const counts = {};
    for (const s of startups) {
      counts[s.industry] = (counts[s.industry] || 0) + 1;
    }
    return STARTUP_CATEGORIES.map((cat) => ({
      category: cat,
      count: counts[cat] || 0,
    })).sort((a, b) => b.count - a.count);
  }, [startups]);

  const comparedStartups = useMemo(
    () => startups.filter((s) => compareIds.includes(s.id)),
    [startups, compareIds]
  );

  const selectedAiStartup = useMemo(
    () => startups.find((s) => s.id === aiStartupId) || startups[0] || null,
    [startups, aiStartupId]
  );

  const scheduledStartup = useMemo(
    () => startups.find((s) => s.id === scheduleStartupId) || startups[0] || null,
    [startups, scheduleStartupId]
  );

  const aiAnalysis = useMemo(() => {
    if (aiLiveOutput) return aiLiveOutput;
    return buildDeterministicAnalysis(selectedAiStartup, aiMode);
  }, [aiLiveOutput, selectedAiStartup, aiMode]);

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const toggleArrayValue = (field, value) => {
    setRegForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((v) => v !== value) : [...prev[field], value],
      };
    });
  };

  const handleRunLiveAi = async () => {
    if (!selectedAiStartup) return;
    setAiLiveNote('');
    if (!userSession) {
      setAiLiveOutput(null);
      setAiLiveNote(
        'Showing structured baseline analysis. Login as an Investor for live AI runs.'
      );
      return;
    }
    setAiLoading(true);
    try {
      const res = await api.runAiAssist({
        startupId: selectedAiStartup.id,
        mode: aiMode,
        prompt: `Provide ${aiMode} for ${selectedAiStartup.name}`,
      });
      if (res?.analysis) {
        setAiLiveOutput(res.analysis);
      }
    } catch (err) {
      setAiLiveOutput(null);
      setAiLiveNote(
        err?.message || 'Using structured analytical preview (AI model key not configured).'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveInvestorProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage('');
    try {
      await api.updateInvestorProfile(profileDraft);
      setProfileMessage('Investor profile updated.');
    } catch (err) {
      setProfileMessage(err?.message || 'Unable to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');
    setRegSubmitting(true);
    try {
      const res = await api.register({
        role: 'investor',
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim(),
        phone: regForm.phone.trim(),
        password: regForm.password,
        organization: regForm.organization.trim(),
        investorType: regForm.investorType,
        investmentExperience: regForm.investmentExperience.trim(),
        investmentRange: regForm.investmentRange,
        preferredIndustries: regForm.preferredIndustries,
        investmentStages: regForm.investmentStages,
        preferredLocations: regForm.preferredLocations,
        linkedin: regForm.linkedin.trim(),
        website: regForm.website.trim(),
        bio: regForm.bio.trim(),
      });
      setRegSuccess('Account created successfully! Welcome to STUDLYF.');
      onAuthSuccess?.(res.token, res.user, true);
    } catch (err) {
      setRegError(err?.message || 'Unable to register investor account.');
    } finally {
      setRegSubmitting(false);
    }
  };

  const scrollToEl = (id) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  const openPitchDeckPreview = (startup) => {
    setDeckPreviewStartup(startup);
    setDeckSlideIdx(0);
  };

  const openConnectScheduler = (startup) => {
    setScheduleStartupId(startup.id);
    setMeetingSentFor('');
    scrollToEl('investor-connect-scheduler');
  };

  const handleConfirmMeeting = () => {
    if (!scheduledStartup) return;
    if (userSession?.role === 'investor') {
      onOpenWorkspace?.();
      return;
    }
    const slot = MEETING_SLOTS.find((s) => s.id === selectedSlotId) || MEETING_SLOTS[0];
    setMeetingSentFor(
      `Diligence call slot (${slot.day} · ${slot.time}) staged for ${scheduledStartup.name}. Login or register below to send the live founder invite.`
    );
  };

  const viewedCount = Object.keys(viewCounts || {}).length;
  const registeredInvestorCount = opportunities?.investors?.length || 0;
  const activeRadarStartup = heroRadarStartups[heroDealIdx] || startups[0];

  const deckSlides = useMemo(() => {
    if (!deckPreviewStartup) return [];
    return [
      {
        title: '01 · Problem Statement',
        heading: `Why ${deckPreviewStartup.name} Exists`,
        body:
          deckPreviewStartup.problemStatement ||
          deckPreviewStartup.shortDescription ||
          'Addressing high-friction workflow and infrastructure gaps in the Indian market.',
        highlight: `${deckPreviewStartup.industry} · ${deckPreviewStartup.headquarters}, ${deckPreviewStartup.stateName}`,
      },
      {
        title: '02 · Solution & Differentiation',
        heading: 'Product Architecture & Edge',
        body:
          deckPreviewStartup.solutionUvp ||
          deckPreviewStartup.productInfo ||
          deckPreviewStartup.description ||
          'Modular, high-retention product engineered for India-first and global enterprise scale.',
        highlight: `Model: ${deckPreviewStartup.businessModel || 'B2B / Platform'}`,
      },
      {
        title: '03 · Traction & Capital Ask',
        heading: 'Round Structure & Momentum',
        body:
          deckPreviewStartup.traction ||
          `Ecosystem signal score ${deckPreviewStartup.popularityScore || 75}/100 with verified founder leadership (${deckPreviewStartup.founders || 'Core Team'}).`,
        highlight: `Target Raise: ${deckPreviewStartup.fundingRequirements || 'On Founder Request'} (${deckPreviewStartup.stage || 'Seed'})`,
      },
    ];
  }, [deckPreviewStartup]);

  return (
    <div className="bg-[var(--bg)] pb-16 text-[var(--text)]">
      {/* 1. Investor-Focused Obsidian Hero + Animated Startup Discovery Interface */}
      <section className="relative overflow-hidden border-b border-[var(--border-on-dark)] bg-[var(--bg-dark)] py-14 text-[var(--text-on-dark)] sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/3 h-96 w-96 rounded-full bg-[#3B49DF]/20 blur-3xl"
        />
        <div className="studylf-container relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.16em] text-[#818CF8] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Investor Deal-Flow Portal
            </span>

            {/* Core Journey Pill */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] text-[#B6B9BF] uppercase">
              {INVESTOR_JOURNEY.map((step, i) => (
                <React.Fragment key={step.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveJourneyId(step.id);
                      scrollToEl('investor-journey-strip');
                    }}
                    className={`rounded-md px-2 py-0.5 transition-colors ${
                      i === 0 ? 'bg-[#3B49DF] font-semibold text-white' : 'hover:text-white'
                    }`}
                  >
                    {step.label}
                  </button>
                  {i < INVESTOR_JOURNEY.length - 1 && <span className="text-white/25">→</span>}
                </React.Fragment>
              ))}
            </div>

            <h1 className="mt-5 font-serif text-[clamp(2.5rem,4.6vw,4rem)] leading-[1.04] tracking-[-0.02em] text-white">
              Evaluate India&apos;s Highest-Signal{' '}
              <span className="italic text-[#818CF8]">Ventures</span> Early.
            </h1>
            <p className="mt-4 max-w-xl text-[16px] leading-[1.68] text-[var(--muted-on-dark)]">
              Screen startups by sector, stage, and funding ask—preview problem statements, pitch
              decks, and founder profiles, then schedule partner calls directly.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToEl('investor-search')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#2F3CC8]"
              >
                <span>Screen Startups</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToEl('investor-connect-scheduler')}
                className="studylf-btn-dark-outline inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <Calendar className="h-4 w-4 text-[#818CF8]" />
                <span>Schedule Preview</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToEl('investor-ai')}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-semibold text-[#818CF8] hover:underline"
              >
                <span>AI Diligence</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Animated Startup Discovery Interface */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/15 bg-[#1B1D23] p-5 shadow-2xl sm:p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#818CF8]" />
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#B6B9BF] uppercase">
                    Live Startup Discovery Radar
                  </span>
                </div>
                <span className="rounded-full bg-[#3B49DF]/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#818CF8]">
                  {startups.length} Listed
                </span>
              </div>

              {/* Startup switcher pills */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {heroRadarStartups.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setHeroDealIdx(idx)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      heroDealIdx === idx
                        ? 'bg-white text-[#0E1012]'
                        : 'bg-white/5 text-[#B6B9BF] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>

              {activeRadarStartup && (
                <div className="mt-4 min-h-[215px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeRadarStartup.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                      transition={{ duration: 0.25 }}
                      className="rounded-xl border border-white/10 bg-[#141518] p-4 sm:p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <StartupLogo startup={activeRadarStartup} size="sm" />
                          <div>
                            <h2 className="text-base font-bold text-white">
                              {activeRadarStartup.name}
                            </h2>
                            <p className="text-xs text-[#B6B9BF]">
                              {activeRadarStartup.industry} · {activeRadarStartup.stage} ·{' '}
                              {activeRadarStartup.headquarters}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full bg-[#3B49DF]/25 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#818CF8]">
                          {activeRadarStartup.fundingRequirements || 'Raising Seed'}
                        </span>
                      </div>

                      <div className="mt-3.5 rounded-lg bg-white/5 p-3">
                        <p className="font-mono text-[10px] tracking-wider text-[#818CF8] uppercase">
                          Problem &amp; Thesis Preview
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#F4F4F0]/90">
                          {activeRadarStartup.problemStatement ||
                            activeRadarStartup.shortDescription ||
                            activeRadarStartup.description}
                        </p>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#B6B9BF]">
                          Founders:{' '}
                          <strong className="text-white">
                            {activeRadarStartup.founders || 'Founding Team'}
                          </strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openPitchDeckPreview(activeRadarStartup)}
                            className="rounded-md border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10"
                          >
                            Preview Deck
                          </button>
                          <button
                            type="button"
                            onClick={() => openConnectScheduler(activeRadarStartup)}
                            className="rounded-md bg-[#3B49DF] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2F3CC8]"
                          >
                            Schedule Intro
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Verified Startups', value: verifiedStartups.length },
                  { label: 'Active Raises', value: confirmedOpportunities.length },
                  { label: 'Registered Investors', value: registeredInvestorCount },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center"
                  >
                    <div className="font-serif text-2xl text-white">
                      <AnimatedCounter value={stat.value} />
                    </div>
                    <p className="text-[10.5px] font-medium text-[#B6B9BF]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Investor Core Journey Strip: DISCOVER → EVALUATE → CONNECT → INVEST */}
      <section
        id="investor-journey-strip"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-12"
      >
        <div className="studylf-container">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {INVESTOR_JOURNEY.map((item) => {
              const Icon = item.icon;
              const active = activeJourneyId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveJourneyId(item.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                    active
                      ? 'border-[#3B49DF] bg-[#EEF0FC]/55 shadow-xs'
                      : 'border-[var(--border)] bg-[var(--bg)] hover:border-[#3B49DF]/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#2F3CC8] uppercase">
                        {item.code} · {item.label}
                      </span>
                      <Icon className="h-4 w-4 text-[#3B49DF]" />
                    </div>
                    <h3 className="mt-2.5 text-[15px] font-bold text-[var(--text)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {item.detail}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Startup Search and Filters */}
      <section id="investor-search" className="border-b border-[var(--border)] bg-[var(--bg)] pt-14 pb-8">
        <div className="studylf-container">
          <SectionReveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="studylf-eyebrow">Startup Search &amp; Screening</span>
                <h2 className="mt-2 font-serif text-[28px] leading-tight text-[var(--text)] sm:text-[34px]">
                  Screen Indian Ventures by Thesis
                </h2>
              </div>
              <p className="text-sm text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text)]">{filteredStartups.length}</span>{' '}
                startups match
              </p>
            </div>
          </SectionReveal>

          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xs sm:p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search startups, founders, sectors..."
                  aria-label="Search startups"
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] pr-3 pl-10 text-sm"
                />
              </div>
              <select
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                aria-label="Filter by industry"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm md:col-span-2"
              >
                <option value="All">All Industries</option>
                {STARTUP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm md:col-span-2"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc === 'All' ? 'All Locations' : loc}
                  </option>
                ))}
              </select>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                aria-label="Filter by funding stage"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm md:col-span-2"
              >
                <option value="All">All Stages</option>
                {STAGE_OPTIONS.map((stg) => (
                  <option key={stg} value={stg}>
                    {stg}
                  </option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort startups"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-medium md:col-span-2"
              >
                <option value="recent">Sort: Recently Added</option>
                <option value="funding">Sort: Highest Funding</option>
                <option value="traction">Sort: Most Traction</option>
                <option value="industry">Sort: Industry</option>
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
              <select
                value={requirementFilter}
                onChange={(e) => setRequirementFilter(e.target.value)}
                aria-label="Filter by investment requirement"
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
              >
                <option value="All">Any Requirement</option>
                <option value="Under ₹2Cr">Under ₹2Cr</option>
                <option value="₹2Cr – ₹10Cr">₹2Cr – ₹10Cr</option>
                <option value="₹10Cr+">₹10Cr+</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by verification status"
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium"
              >
                <option value="All">All Verification Statuses</option>
                <option value="Verified">Verified</option>
                <option value="Founder Submitted">Founder Submitted</option>
              </select>
              {(searchQuery ||
                industryFilter !== 'All' ||
                locationFilter !== 'All' ||
                stageFilter !== 'All' ||
                requirementFilter !== 'All' ||
                statusFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setIndustryFilter('All');
                    setLocationFilter('All');
                    setStageFilter('All');
                    setRequirementFilter('All');
                    setStatusFilter('All');
                  }}
                  className="ml-auto text-xs font-semibold text-[#2F3CC8] hover:underline"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Startup Cards with Problem Preview, Funding Requirement, Pitch Deck & Founder Profile Preview */}
      <section id="investor-discovery" className="border-b border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-serif text-[28px] text-[var(--text)]">
                Curated Startup Deal Flow
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Inspect problem statements, capital ask, pitch deck highlights, and founder
                profiles before booking a call.
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Showing {Math.min(12, filteredStartups.length)} of {filteredStartups.length}
            </span>
          </div>

          <div className="mt-6">
            {loadingStartups ? (
              <CardSkeleton count={6} />
            ) : filteredStartups.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-10 text-center">
                <p className="font-semibold text-[var(--text)]">No startups match these filters</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Try adjusting your search criteria.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredStartups.slice(0, 12).map((st) => {
                  const isSaved = savedIds.includes(st.id);
                  const isCompared = compareIds.includes(st.id);
                  const badge = getVerificationBadge(st);
                  return (
                    <motion.article
                      key={st.id}
                      whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xs transition-colors hover:border-[#3B49DF]/45"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <StartupLogo startup={st} size="md" />
                            <div className="min-w-0">
                              <h3 className="truncate text-[16px] font-semibold text-[var(--text)]">
                                {st.name}
                              </h3>
                              <p className="text-xs font-medium text-[#3B49DF]">
                                {st.industry} · {st.stage || 'Seed'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleSave(st.id)}
                            aria-label={
                              isSaved
                                ? `Remove ${st.name} from shortlist`
                                : `Shortlist ${st.name}`
                            }
                            className={`rounded-lg border p-1.5 ${
                              isSaved
                                ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                                : 'border-[var(--border)] text-[var(--text-muted)]'
                            }`}
                          >
                            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${badge.tone}`}
                          >
                            {badge.label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10.5px] text-[var(--text-muted)]">
                            <MapPin className="h-2.5 w-2.5 text-[#3B49DF]" />
                            {st.headquarters}, {st.stateName}
                          </span>
                        </div>

                        {/* Startup Problem Statement Preview */}
                        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                          <p className="font-mono text-[10px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                            Problem Statement Preview
                          </p>
                          <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--text)]">
                            {st.problemStatement || st.shortDescription || st.description}
                          </p>
                        </div>

                        {/* Funding Requirement + Founder Profile Preview */}
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg border border-[var(--border)] px-2.5 py-2">
                            <p className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                              Funding Ask
                            </p>
                            <p className="mt-0.5 truncate font-semibold text-[#2F3CC8]">
                              {st.fundingRequirements || 'On Request'}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[var(--border)] px-2.5 py-2">
                            <p className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                              Founders
                            </p>
                            <p className="mt-0.5 truncate font-semibold text-[var(--text)]">
                              {st.founders || 'Founding Team'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openPitchDeckPreview(st)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-semibold text-[var(--text)] hover:border-[#3B49DF] hover:text-[#2F3CC8]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Deck Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openConnectScheduler(st)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2F3CC8] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#2530A8]"
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Connect</span>
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/startups/${st.id}`}
                            className="text-xs font-semibold text-[#2F3CC8] hover:underline"
                          >
                            Full Startup Dossier →
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleCompare(st.id)}
                            aria-pressed={isCompared}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                              isCompared
                                ? 'bg-[#EEF0FC] text-[#3B49DF]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            <GitCompare className="h-3 w-3" />
                            <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. Connect With Founder & Meeting Scheduling UI Preview */}
      <section
        id="investor-connect-scheduler"
        className="border-b border-[var(--border)] bg-[var(--bg)] py-16"
      >
        <div className="studylf-container">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="studylf-eyebrow">Direct Founder Access</span>
              <h2 className="mt-2 font-serif text-[28px] leading-tight text-[var(--text)] sm:text-[34px]">
                Connect With Founders &amp; Schedule Diligence Calls
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                Select any startup, preview the founder&apos;s leadership profile, choose a 30-minute
                diligence slot, and initiate a direct intro without cold intermediaries.
              </p>

              {scheduledStartup && (
                <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                      Founder Profile Preview
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2F3CC8]">
                      <UserCheck className="h-3 w-3" /> Verified Team
                    </span>
                  </div>
                  <div className="mt-4 flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-dark)] font-mono text-sm font-bold text-white">
                      {(scheduledStartup.founders || scheduledStartup.name || 'FT')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[var(--text)]">
                        {scheduledStartup.founders || 'Founding Team'}
                      </h3>
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Founders · {scheduledStartup.name} ({scheduledStartup.headquarters})
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                    {scheduledStartup.shortDescription || scheduledStartup.description}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3 text-xs">
                    <span className="rounded-md bg-[var(--bg)] px-2.5 py-1 font-medium">
                      Sector: {scheduledStartup.industry}
                    </span>
                    <span className="rounded-md bg-[#EEF0FC] px-2.5 py-1 font-semibold text-[#2F3CC8]">
                      Ask: {scheduledStartup.fundingRequirements || 'Seed Round'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Meeting Scheduling UI Preview */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4.5 w-4.5 text-[#3B49DF]" />
                    <h3 className="text-base font-bold text-[var(--text)]">
                      Partner Call Scheduler
                    </h3>
                  </div>
                  <select
                    value={scheduleStartupId}
                    onChange={(e) => {
                      setScheduleStartupId(e.target.value);
                      setMeetingSentFor('');
                    }}
                    aria-label="Choose startup for meeting"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold"
                  >
                    {startups.slice(0, 15).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.stage || 'Seed'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4">
                  <p className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                    Select Diligence Slot (IST)
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {MEETING_SLOTS.map((slot) => {
                      const active = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#0E1012]'
                              : 'border-[var(--border)] bg-[var(--bg)] hover:border-[#3B49DF]/40'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold">{slot.day}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                              <Clock className="h-3 w-3 text-[#3B49DF]" />
                              {slot.time}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-mono text-[10px] font-semibold text-[#2F3CC8]">
                            <Video className="h-3 w-3" />
                            30m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block font-mono text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                    Meeting Agenda / Diligence Focus
                  </label>
                  <input
                    type="text"
                    value={meetingAgenda}
                    onChange={(e) => setMeetingAgenda(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                  />
                </div>

                {meetingSentFor && (
                  <div className="mt-4 rounded-xl border border-[#3B49DF]/30 bg-[#EEF0FC] px-4 py-3 text-xs font-medium text-[#2F3CC8]">
                    {meetingSentFor}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                  <span className="text-xs text-[var(--text-muted)]">
                    Includes NDA-safe data room request option
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmMeeting}
                      className="rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                    >
                      {userSession?.role === 'investor'
                        ? 'Book in Investor Workspace'
                        : 'Request Founder Intro'}
                    </button>
                    {!userSession && (
                      <button
                        type="button"
                        onClick={() => onOpenAuth?.('investor')}
                        className="studylf-btn-secondary rounded-lg px-3.5 py-2 text-xs font-semibold"
                      >
                        Login
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. AI Investment Analysis */}
      <section id="investor-ai" className="border-b border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
                <Bot className="h-4 w-4" /> AI Investment Analysis
              </span>
              <h2 className="mt-2 font-serif text-[28px] text-[var(--text)] sm:text-[34px]">
                Due Diligence &amp; Risk Research Assistant
              </h2>
            </div>
            <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)]">
              Informational AI analysis — not verified investment advice
            </span>
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={aiStartupId}
                onChange={(e) => {
                  setAiStartupId(e.target.value);
                  setAiLiveOutput(null);
                }}
                aria-label="Select startup for AI analysis"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium"
              >
                {startups.slice(0, 20).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.industry})
                  </option>
                ))}
              </select>

              <select
                value={aiMode}
                onChange={(e) => {
                  setAiMode(e.target.value);
                  setAiLiveOutput(null);
                }}
                aria-label="Select AI analysis mode"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                {AI_ANALYSIS_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleRunLiveAi}
                disabled={aiLoading}
                className="rounded-lg bg-[#2F3CC8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2530A8] disabled:opacity-60"
              >
                {aiLoading ? 'Analyzing...' : 'Run AI Diligence'}
              </button>
            </div>

            {aiLiveNote && (
              <p className="mt-3 text-xs font-medium text-[#3B49DF]">{aiLiveNote}</p>
            )}

            {aiAnalysis && (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Strengths', aiAnalysis.strengths],
                  ['Weaknesses', aiAnalysis.weaknesses],
                  ['Growth Indicators', aiAnalysis.growthIndicators],
                  ['Potential Risks', aiAnalysis.potentialRisks],
                  ['Financial Observations', aiAnalysis.financialObservations],
                  ['Missing Information', aiAnalysis.missingInformation],
                ].map(([heading, items]) => (
                  <div
                    key={heading}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                  >
                    <h3 className="text-xs font-semibold text-[#2F3CC8] uppercase">{heading}</h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-muted)]">
                      {(items || []).map((line, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B49DF]" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:col-span-2 lg:col-span-3">
                  <h3 className="text-xs font-semibold text-[#3B49DF] uppercase">
                    Suggested Founder Due Diligence Questions
                  </h3>
                  <ol className="mt-2 list-inside list-decimal space-y-1 text-xs text-[var(--text)]">
                    {(aiAnalysis.suggestedQuestions || []).map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7. Startup Comparison & Exclusive Investor Dashboard */}
      <section id="investor-dashboard" className="border-b border-[var(--border)] bg-[var(--bg)] py-16">
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="studylf-eyebrow">Comparison &amp; Investor Dashboard</span>
              <h2 className="mt-2 font-serif text-[28px] text-[var(--text)] sm:text-[34px]">
                Compare Up to 4 Startups &amp; Manage Pipeline
              </h2>
            </div>
            {userSession?.role === 'investor' ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="studylf-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Open Full Deal-Room Workspace
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth?.('signin')}
                className="studylf-btn-secondary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Login
              </button>
            )}
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <GitCompare className="h-4 w-4 text-[#3B49DF]" />
                Startup Comparison Matrix ({comparedStartups.length}/4)
              </h3>
              {comparedStartups.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Clear all
                </button>
              )}
            </div>

            {comparedStartups.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Select &ldquo;Compare&rdquo; on up to 4 startup cards above to compare industry,
                stage, revenue, growth, customers, team size, business model, funding, valuation,
                and equity offered.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                      <th className="py-2 pr-4 font-semibold">Dimension</th>
                      {comparedStartups.map((st) => (
                        <th key={st.id} className="px-3 py-2 font-semibold text-[var(--text)]">
                          <div className="flex items-center justify-between gap-2">
                            <span>{st.name}</span>
                            <button
                              type="button"
                              onClick={() => toggleCompare(st.id)}
                              aria-label={`Remove ${st.name}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {[
                      ['Industry', (s) => s.industry],
                      ['Funding Stage', (s) => s.stage || 'Seed'],
                      ['Revenue', (s) => s.revenueRange || 'Not Disclosed'],
                      ['Growth / Traction', (s) => s.traction || `Score ${s.popularityScore || 60}/100`],
                      ['Customer Base', (s) => s.targetCustomers || s.b2bB2c || 'B2B'],
                      ['Team Size', (s) => s.customerMetrics || 'Core Team'],
                      ['Business Model', (s) => s.businessModel || 'SaaS / Tech'],
                      ['Funding Req.', (s) => s.fundingRequirements || 'On Request'],
                      ['Valuation / Equity', () => 'In Deal Room'],
                    ].map(([label, getter]) => (
                      <tr key={label}>
                        <td className="py-2.5 pr-4 font-medium text-[var(--text-muted)]">{label}</td>
                        {comparedStartups.map((st) => (
                          <td key={st.id} className="px-3 py-2.5 text-[var(--text)]">
                            {getter(st)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Stats & Watchlist */}
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ['Startups Viewed', viewedCount],
              ['Shortlisted', savedIds.length],
              ['Active Opportunities', confirmedOpportunities.length],
              ['Meeting Requests', workspaceData?.meetings?.length || 0],
            ].map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <p className="font-serif text-2xl text-[var(--text)]">{val}</p>
                <p className="text-xs text-[var(--text-muted)]">{label}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Shortlist, Activities &amp; Notifications</h3>
                <Bell className="h-4 w-4 text-[#3B49DF]" />
              </div>
              <div className="mt-3 space-y-2">
                {startups
                  .filter((s) => savedIds.includes(s.id))
                  .slice(0, 4)
                  .map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">
                        {st.name} · {st.stage}
                      </span>
                      <div className="flex items-center gap-3">
                        <Link to={`/startups/${st.id}`} className="font-semibold text-[#2F3CC8]">
                          Inspect
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleSave(st.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
              {workspaceData?.recentActivity?.length > 0 && (
                <ul className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
                  {workspaceData.recentActivity.slice(0, 3).map((act) => (
                    <li key={act.id} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#3B49DF]" />
                      <span>{act.summary || act.action_type}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form
              onSubmit={handleSaveInvestorProfile}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6"
            >
              <h3 className="text-base font-semibold">Manage Investor Profile</h3>
              {userSession?.role !== 'investor' ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Login as an Investor or submit the Investor Registration form below to manage
                  your live profile, meeting requests, and connections.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={profileDraft.organization}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, organization: e.target.value }))
                    }
                    placeholder="Organization / Fund"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                  />
                  <select
                    value={profileDraft.investorType}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, investorType: e.target.value }))
                    }
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                  >
                    {PORTAL_INVESTOR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={profileDraft.investmentRange}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, investmentRange: e.target.value }))
                    }
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                  >
                    {INVESTMENT_RANGES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={profileDraft.location}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, location: e.target.value }))}
                    placeholder="Preferred Location"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                  />
                  <div className="flex items-center justify-between sm:col-span-2">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="rounded-lg bg-[#2F3CC8] px-4 py-2 text-xs font-semibold text-white"
                    >
                      {profileSaving ? 'Saving...' : 'Save Investor Profile'}
                    </button>
                    {profileMessage && (
                      <span className="text-xs text-[#2F3CC8]">{profileMessage}</span>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* 8. Investor Benefits + Registration */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="studylf-container">
          <h2 className="font-serif text-[28px] text-[var(--text)]">Why Investors Use STUDLYF</h2>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {INVESTOR_BENEFITS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5"
              >
                <div className="h-1.5 w-8 rounded-full bg-[#3B49DF]" />
                <h3 className="mt-3 text-[15px] font-semibold text-[var(--text)]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="investor-registration" className="border-b border-[var(--border)] bg-[var(--bg)] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
            <span className="studylf-eyebrow">Investor Registration</span>
            <h2 className="mt-2 font-serif text-[28px] text-[var(--text)]">
              Create Investor Profile
            </h2>
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Full Name *"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Work Email *"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <input
                  type="tel"
                  value={regForm.phone}
                  onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone Number"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regForm.password}
                  onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Password (min 6 chars) *"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={regForm.organization}
                  onChange={(e) => setRegForm((p) => ({ ...p, organization: e.target.value }))}
                  placeholder="Organization / Fund *"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <select
                  value={regForm.investorType}
                  onChange={(e) => setRegForm((p) => ({ ...p, investorType: e.target.value }))}
                  aria-label="Investor category"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                >
                  {PORTAL_INVESTOR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={regForm.investmentExperience}
                  onChange={(e) =>
                    setRegForm((p) => ({ ...p, investmentExperience: e.target.value }))
                  }
                  placeholder="Investment Experience (e.g. 10 deals)"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <select
                  value={regForm.investmentRange}
                  onChange={(e) => setRegForm((p) => ({ ...p, investmentRange: e.target.value }))}
                  aria-label="Investment range"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                >
                  {INVESTMENT_RANGES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={regForm.linkedin}
                  onChange={(e) => setRegForm((p) => ({ ...p, linkedin: e.target.value }))}
                  placeholder="LinkedIn Profile URL"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
                <input
                  type="url"
                  value={regForm.website}
                  onChange={(e) => setRegForm((p) => ({ ...p, website: e.target.value }))}
                  placeholder="Website URL"
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold">Preferred Industries</p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTUP_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleArrayValue('preferredIndustries', c)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        regForm.preferredIndustries.includes(c)
                          ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold">Preferred Funding Stages</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAGE_OPTIONS.slice(0, 4).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleArrayValue('investmentStages', s)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        regForm.investmentStages.includes(s)
                          ? 'border-[#2F3CC8] bg-[#EEF0FC] text-[#2F3CC8]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold">Preferred Locations</p>
                <div className="flex flex-wrap gap-1.5">
                  {INDIAN_STATES.slice(0, 7).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => toggleArrayValue('preferredLocations', st.name)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        regForm.preferredLocations.includes(st.name)
                          ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {st.name}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                value={regForm.bio}
                onChange={(e) => setRegForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="Professional Biography & Investment Thesis"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-sm"
              />

              {regError && (
                <div className="rounded-lg border border-[#4E5258]/30 bg-[#EAEAE4] px-3 py-2 text-xs font-medium text-[#0E1012]">
                  {regError}
                </div>
              )}
              {regSuccess && (
                <div className="rounded-lg border border-[#2F3CC8]/30 bg-[#EEF0FC] px-3 py-2 text-xs font-medium text-[#2F3CC8]">
                  {regSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full rounded-lg bg-[#3B49DF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8] disabled:opacity-60"
              >
                {regSubmitting ? 'Creating Investor Profile...' : 'Register Investor Profile'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 9. Strong Final Investor CTA + Risk Disclaimer */}
      <section className="bg-[var(--surface)] py-14">
        <div className="studylf-container space-y-6">
          <div className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-dark)] px-6 py-12 text-center text-white sm:px-12">
            <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#818CF8] uppercase">
              Build Your Deal Pipeline
            </span>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08]">
              Discover High-Conviction Indian Startups Before Everyone Else.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--muted-on-dark)]">
              Create your investor thesis profile, request private data rooms, and connect directly
              with founders across India.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {userSession?.role === 'investor' ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Open Investor Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('investor')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Join as Investor</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <Link
                to="/opportunities"
                className="studylf-btn-dark-outline inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
              >
                <span>Explore Full Ecosystem</span>
              </Link>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#3B49DF]" />
            <p>
              <strong className="text-[var(--text)]">Investment Risk Disclaimer:</strong>{' '}
              Early-stage startup investing carries high capital risk and illiquidity. STUDLYF
              provides startup discovery tools and informational AI analysis only and does not offer
              SEBI-registered investment, legal, or tax advice. Perform independent legal and
              financial due diligence before committing capital.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Pitch Deck Preview Modal */}
      {deckPreviewStartup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1012]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`${deckPreviewStartup.name} pitch deck preview`}
          onClick={() => setDeckPreviewStartup(null)}
        >
          <div
            className="relative w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDeckPreviewStartup(null)}
              aria-label="Close pitch deck preview"
              className="absolute top-5 right-5 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 pr-10">
              <StartupLogo startup={deckPreviewStartup} size="sm" />
              <div>
                <p className="font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                  Pitch Deck Summary Preview
                </p>
                <h3 className="text-lg font-bold text-[var(--text)]">
                  {deckPreviewStartup.name}
                </h3>
              </div>
            </div>

            {/* Slide selector */}
            <div className="mt-5 flex gap-2">
              {deckSlides.map((sl, idx) => (
                <button
                  key={sl.title}
                  type="button"
                  onClick={() => setDeckSlideIdx(idx)}
                  className={`flex-1 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                    deckSlideIdx === idx
                      ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#2F3CC8]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                  }`}
                >
                  {sl.title}
                </button>
              ))}
            </div>

            {deckSlides[deckSlideIdx] && (
              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-dark)] p-6 text-white">
                <p className="font-mono text-[11px] font-semibold text-[#818CF8] uppercase">
                  {deckSlides[deckSlideIdx].title}
                </p>
                <h4 className="mt-2 font-serif text-2xl text-white">
                  {deckSlides[deckSlideIdx].heading}
                </h4>
                <p className="mt-3 text-sm leading-relaxed text-[#F4F4F0]/90">
                  {deckSlides[deckSlideIdx].body}
                </p>
                <div className="mt-5 inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs text-[#818CF8]">
                  {deckSlides[deckSlideIdx].highlight}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Link
                to={`/startups/${deckPreviewStartup.id}`}
                className="text-xs font-semibold text-[#2F3CC8] hover:underline"
              >
                Open Full Startup Profile →
              </Link>
              <button
                type="button"
                onClick={() => {
                  const target = deckPreviewStartup;
                  setDeckPreviewStartup(null);
                  openConnectScheduler(target);
                }}
                className="rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
              >
                Connect &amp; Schedule Call
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
