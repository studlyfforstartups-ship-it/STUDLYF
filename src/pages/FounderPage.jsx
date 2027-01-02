import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  FileUp,
  Handshake,
  ImagePlus,
  Landmark,
  Layers,
  Lightbulb,
  MapPin,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { STARTUP_CATEGORIES } from '../data/ecosystemData';
import {
  INDIAN_GRANT_SCHEMES,
  INDIAN_STATES,
  INVESTMENT_RANGES,
  INVESTOR_TYPES,
  STAGE_OPTIONS,
  STARTUP_RESOURCES,
} from '../data/pagesData';
import { ACCELERATORS_DATA, PROGRAMS_DATA } from '../data/opportunitiesCatalog';
import { api, getStoredToken, setStoredToken } from '../services/api';
import { AnimatedCounter, SectionReveal } from '../components/PageWidgets';

const FOUNDER_JOURNEY_STEPS = [
  {
    id: 'discover',
    step: '01',
    label: 'DISCOVER',
    title: 'Surface grants, investors & programs built for your stage',
    summary:
      'Skip cold spreadsheets. Filter active Indian grants, thesis-matched angel syndicates, accelerators, and cloud credit programs by stage, sector, and city.',
    metric: '4 Opportunity Tracks',
    deliverable: 'Curated shortlist matched to your sector & stage',
    icon: Compass,
  },
  {
    id: 'apply',
    step: '02',
    label: 'APPLY',
    title: 'Submit once with a structured, investor-grade startup profile',
    summary:
      'Present your problem thesis, traction metrics, funding ask, and pitch deck in a standardized STUDLYF profile ready for both VCs and grant committees.',
    metric: '1-Click Packet',
    deliverable: 'Verified profile + locked private data room',
    icon: FileCheck2,
  },
  {
    id: 'connect',
    step: '03',
    label: 'CONNECT',
    title: 'Move directly from discovery to warm partner conversations',
    summary:
      'Track interest signals, respond to diligence questions, and unlock direct founder-to-investor and mentor sessions without warm-intro gatekeeping.',
    metric: 'Direct Intro Flow',
    deliverable: 'Scheduled pitch & diligence threads',
    icon: Handshake,
  },
  {
    id: 'grow',
    step: '04',
    label: 'GROW',
    title: 'Scale faster with non-dilutive capital, mentors & cloud perks',
    summary:
      'Combine grant funding, accelerator cohorts, and functional experts in GTM, AI architecture, and compliance as you scale from Pre-Seed to Series A.',
    metric: 'Full-Stack Support',
    deliverable: 'Milestones, follow-on rounds & ecosystem reach',
    icon: TrendingUp,
  },
];

const OPP_PILLARS = [
  { id: 'grants', label: 'Grants', icon: Award },
  { id: 'investors', label: 'Investors', icon: Briefcase },
  { id: 'accelerators', label: 'Accelerators', icon: Rocket },
  { id: 'programs', label: 'Programs', icon: Layers },
];

const MENTOR_TABS = [
  'All',
  'Startup mentors',
  'Business advisors',
  'Technical experts',
  'Marketing experts',
  'Legal and financial consultants',
];

const FLOW_STAGES = [
  { id: 'matched', label: 'Profile Matched', detail: 'Thesis, stage & location aligned' },
  { id: 'submitted', label: 'Application Sent', detail: 'Structured startup brief shared' },
  { id: 'review', label: 'Partner Review', detail: 'Committee / GP evaluating fit' },
  { id: 'connected', label: 'Direct Connection', detail: 'Intro call & data room unlocked' },
];

export function FounderPage({
  opportunities,
  userSession,
  onAuthSuccess,
  onOpenAuth,
  onOpenWorkspace,
  onStartupCreated,
}) {
  const shouldReduceMotion = useReducedMotion();

  // Interactive Hero Discovery Visual state
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  // Interactive "How it works" journey state
  const [activeJourneyIdx, setActiveJourneyIdx] = useState(0);

  // 4-Pillar Opportunities tab (Grants | Investors | Accelerators | Programs)
  const [activePillar, setActivePillar] = useState('grants');

  // Application flow simulation state
  const [selectedFlowOppId, setSelectedFlowOppId] = useState('');
  const [flowStageIdx, setFlowStageIdx] = useState(1);
  const [appliedOppIds, setAppliedOppIds] = useState([]);

  // Discover Investors filters
  const [invSearch, setInvSearch] = useState('');
  const [invTypeFilter, setInvTypeFilter] = useState('All');
  const [invIndustryFilter, setInvIndustryFilter] = useState('All');
  const [invRangeFilter, setInvRangeFilter] = useState('All');
  const [invStageFilter, setInvStageFilter] = useState('All');
  const [invLocationFilter, setInvLocationFilter] = useState('All');

  // Mentors & Experts category filter
  const [mentorTab, setMentorTab] = useState('All');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  // Founder Workspace Dashboard data (when signed in as founder)
  const [founderDash, setFounderDash] = useState(null);

  // Startup Registration Form state (also powers live Startup Profile Preview!)
  const [form, setForm] = useState({
    startupName: '',
    fullName: '',
    email: '',
    phone: '',
    password: '',
    website: '',
    industry: 'AI',
    headquarters: '',
    stateId: 'ka',
    foundingYear: String(new Date().getFullYear()),
    startupDescription: '',
    problemStatement: '',
    solutionUvp: '',
    businessModel: '',
    fundingStage: 'Pre-Seed',
    fundingRequirements: '',
    traction: '',
    teamSize: '',
  });
  const [pitchDeckDocId, setPitchDeckDocId] = useState('');
  const [pitchDeckName, setPitchDeckName] = useState('');
  const [logoDocId, setLogoDocId] = useState('');
  const [logoName, setLogoName] = useState('');
  const [pendingFiles, setPendingFiles] = useState({ pitchDeck: null, logo: null });
  const [uploadingField, setUploadingField] = useState('');
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  useEffect(() => {
    if (userSession?.role !== 'founder') {
      setFounderDash(null);
      return;
    }
    api
      .getFounderWorkspace()
      .then((res) => setFounderDash(res))
      .catch(() => {});
  }, [userSession]);

  // Use backend-verified investor records directly
  const allInvestors = useMemo(() => {
    return (opportunities?.investors || []).map((inv) => ({
      ...inv,
      isSample: false,
      previousInvestments:
        inv.portfolioInfo || inv.investmentPreferences || 'Active ecosystem investor',
      linkedin: inv.linkedin || '',
    }));
  }, [opportunities]);

  const investorLocations = useMemo(() => {
    const set = new Set(allInvestors.map((i) => i.location).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [allInvestors]);

  const filteredInvestors = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return allInvestors.filter((inv) => {
      if (q) {
        const hay = `${inv.name} ${inv.organization} ${inv.location} ${(inv.preferredIndustries || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (
        invTypeFilter !== 'All' &&
        !(inv.investorType || '')
          .toLowerCase()
          .includes(invTypeFilter.toLowerCase().replace(' investor', ''))
      ) {
        return false;
      }
      if (
        invIndustryFilter !== 'All' &&
        !(inv.preferredIndustries || []).includes(invIndustryFilter)
      ) {
        return false;
      }
      if (invRangeFilter !== 'All' && inv.investmentRange !== invRangeFilter) return false;
      if (invStageFilter !== 'All' && !(inv.investmentStages || []).includes(invStageFilter)) {
        return false;
      }
      if (invLocationFilter !== 'All' && inv.location !== invLocationFilter) return false;
      return true;
    });
  }, [
    allInvestors,
    invSearch,
    invTypeFilter,
    invIndustryFilter,
    invRangeFilter,
    invStageFilter,
    invLocationFilter,
  ]);

  // Combine DB grants & verified public Indian schemes
  const allGrants = useMemo(() => {
    const rawGrants = Array.isArray(opportunities?.grants) ? opportunities.grants : [];
    const liveGrants = rawGrants.map((g) => ({
      id: g.id || `grant-${Math.random().toString(36).slice(2)}`,
      name: g.title || g.name || 'Startup Grant Program',
      organization: g.provider || g.organization || 'Public Program',
      eligibility: g.eligibility || 'Refer to official scheme guidelines.',
      fundingSupport:
        g.funding_amount || g.support_summary || g.description || 'Check official guidelines.',
      applicationProcess:
        g.required_documents || 'Submit online application on official portal.',
      officialWebsite:
        g.website || g.source_url || g.application_link || 'https://www.startupindia.gov.in/',
      deadline: g.deadline || null,
      status: g.status || 'Open',
      deadlineNote: g.deadline ? '' : 'Verify active cohort dates on official portal.',
      isSample: false,
    }));
    return liveGrants.length > 0 ? liveGrants : INDIAN_GRANT_SCHEMES;
  }, [opportunities]);

  // Use DB mentors and experts directly without injecting sample directory profiles
  const allMentorsExperts = useMemo(() => {
    const rawMentors = Array.isArray(opportunities?.mentors) ? opportunities.mentors : [];
    const rawExperts = Array.isArray(opportunities?.experts) ? opportunities.experts : [];
    const liveMentors = rawMentors.map((m) => ({
      id: m.id,
      name: m.name || 'Ecosystem Mentor',
      category: 'Startup mentors',
      roleTitle: m.organization || 'Ecosystem Mentor',
      expertise: m.expertise || m.industry || 'Startup Guidance',
      experience: m.experience_years || 'Experienced Operator',
      organization: m.organization || 'STUDLYF Network',
      isSample: false,
    }));
    const liveExperts = rawExperts.map((ex) => ({
      id: ex.id,
      name: ex.name || 'Ecosystem Expert',
      category: ex.category || 'Business advisors',
      roleTitle: ex.organization || 'Domain Specialist',
      expertise: ex.expertise || ex.industry || 'Advisory',
      experience: ex.experience_years || 'Specialist',
      organization: ex.organization || 'STUDLYF Network',
      isSample: false,
    }));
    return [...liveMentors, ...liveExperts];
  }, [opportunities]);

  const filteredMentors = useMemo(() => {
    if (mentorTab === 'All') return allMentorsExperts;
    return allMentorsExperts.filter((m) =>
      (m.category || '').toLowerCase().includes(mentorTab.toLowerCase().split(' ')[0])
    );
  }, [allMentorsExperts, mentorTab]);

  // Hero animated discovery feed
  const heroDiscoveryItems = useMemo(
    () => [
      {
        category: 'Grant',
        title: allGrants[1]?.name || 'NIDHI-PRAYAS Prototype Grant',
        provider: allGrants[1]?.organization || 'DST, Govt. of India',
        badge: 'Non-Dilutive',
        amount: 'Up to ₹10L – ₹20L',
        stage: 'Pre-Seed / Prototype',
        location: 'Pan-India TBIs',
      },
      {
        category: 'Investor',
        title: allInvestors[0]?.organization || 'Deccan Seed Collective',
        provider: `${allInvestors[0]?.name || 'Meera Nair'} · ${allInvestors[0]?.investorType || 'Angel'}`,
        badge: 'Thesis Match 94%',
        amount: allInvestors[0]?.investmentRange || '₹50L – ₹2Cr',
        stage: (allInvestors[0]?.investmentStages || ['Pre-Seed', 'Seed']).join(', '),
        location: allInvestors[0]?.location || 'Bengaluru',
      },
      {
        category: 'Accelerator',
        title: ACCELERATORS_DATA[0].title,
        provider: ACCELERATORS_DATA[0].provider,
        badge: ACCELERATORS_DATA[0].status,
        amount: ACCELERATORS_DATA[0].fundingAmount,
        stage: ACCELERATORS_DATA[0].stage,
        location: ACCELERATORS_DATA[0].location,
      },
      {
        category: 'Program',
        title: PROGRAMS_DATA[1].title,
        provider: PROGRAMS_DATA[1].provider,
        badge: 'Equity-Free',
        amount: PROGRAMS_DATA[1].fundingAmount,
        stage: PROGRAMS_DATA[1].stage,
        location: PROGRAMS_DATA[1].location,
      },
    ],
    [allGrants, allInvestors]
  );

  // Auto-cycle hero discovery card gently unless reduced motion
  useEffect(() => {
    if (shouldReduceMotion) return undefined;
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroDiscoveryItems.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [heroDiscoveryItems.length, shouldReduceMotion]);

  // Flow simulation opportunities
  const flowOptions = useMemo(
    () => [
      {
        id: 'flow-grant-1',
        type: 'Grant',
        title: allGrants[1]?.name || 'NIDHI-PRAYAS',
        org: allGrants[1]?.organization || 'DST',
        amount: 'Prototype Grant',
      },
      {
        id: 'flow-inv-1',
        type: 'Investor',
        title: allInvestors[0]?.organization || 'Deccan Seed Collective',
        org: allInvestors[0]?.name || 'Meera Nair',
        amount: allInvestors[0]?.investmentRange || '₹50L – ₹2Cr',
      },
      {
        id: 'flow-acc-1',
        type: 'Accelerator',
        title: ACCELERATORS_DATA[0].title,
        org: ACCELERATORS_DATA[0].provider,
        amount: 'Cohort Incubation',
      },
      {
        id: 'flow-prog-1',
        type: 'Program',
        title: PROGRAMS_DATA[1].title,
        org: PROGRAMS_DATA[1].provider,
        amount: 'Up to $150K Credits',
      },
    ],
    [allGrants, allInvestors]
  );

  useEffect(() => {
    if (!selectedFlowOppId && flowOptions[0]?.id) {
      setSelectedFlowOppId(flowOptions[0].id);
    }
  }, [flowOptions, selectedFlowOppId]);

  const activeFlowOpp =
    flowOptions.find((o) => o.id === selectedFlowOppId) || flowOptions[0];

  const scrollToEl = (id) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  const handleFileUpload = async (file, kind) => {
    if (!file) return;
    setRegError('');
    if (!getStoredToken()) {
      setPendingFiles((prev) => ({ ...prev, [kind]: file }));
      if (kind === 'pitchDeck') setPitchDeckName(file.name);
      else setLogoName(file.name);
      return;
    }
    setUploadingField(kind);
    try {
      const res = await api.uploadDocument(
        file,
        kind === 'pitchDeck' ? 'pitch_deck' : 'startup_logo'
      );
      if (res?.id) {
        if (kind === 'pitchDeck') {
          setPitchDeckDocId(res.id);
          setPitchDeckName(res.originalName || file.name);
        } else {
          setLogoDocId(res.id);
          setLogoName(res.originalName || file.name);
        }
      }
    } catch (err) {
      setRegError(err?.message || `Unable to upload ${kind}.`);
    } finally {
      setUploadingField('');
    }
  };

  const handleConnectAction = (label, oppId) => {
    if (oppId) {
      setAppliedOppIds((prev) => (prev.includes(oppId) ? prev : [...prev, oppId]));
    }
    if (userSession?.role === 'founder') {
      onOpenWorkspace?.();
    } else {
      setFeedbackNotice(
        `Added ${label} to your active intent list — log in or register below to submit.`
      );
      onOpenAuth?.('founder');
    }
  };

  const handleRegisterStartup = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');
    setRegSubmitting(true);
    try {
      const matchedState = INDIAN_STATES.find((s) => s.id === form.stateId);
      const res = await api.register({
        role: 'founder',
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        startupName: form.startupName.trim(),
        website: form.website.trim(),
        industry: form.industry,
        headquarters: form.headquarters.trim(),
        stateId: form.stateId,
        stateName: matchedState?.name || form.stateId,
        foundingYear: form.foundingYear ? Number(form.foundingYear) : undefined,
        startupDescription: form.startupDescription.trim(),
        problemStatement: form.problemStatement.trim(),
        solutionUvp: form.solutionUvp.trim(),
        businessModel: form.businessModel.trim(),
        fundingStage: form.fundingStage,
        fundingRequirements: form.fundingRequirements.trim(),
        traction: form.traction.trim(),
        teamSize: form.teamSize.trim(),
        pitchDeckDocId: pitchDeckDocId || undefined,
        logoDocId: logoDocId || undefined,
      });

      if (res?.token && (pendingFiles.pitchDeck || pendingFiles.logo)) {
        setStoredToken(res.token, true);
        let nextPitchId = pitchDeckDocId;
        let nextLogoId = logoDocId;
        try {
          if (pendingFiles.pitchDeck) {
            const up = await api.uploadDocument(pendingFiles.pitchDeck, 'pitch_deck');
            if (up?.id) nextPitchId = up.id;
          }
          if (pendingFiles.logo) {
            const up = await api.uploadDocument(pendingFiles.logo, 'startup_logo');
            if (up?.id) nextLogoId = up.id;
          }
          if (nextPitchId || nextLogoId) {
            await api.saveFounderStartup({
              name: form.startupName.trim(),
              description: form.startupDescription.trim(),
              website: form.website.trim(),
              industry: form.industry,
              stateId: form.stateId,
              stateName: matchedState?.name || form.stateId,
              headquarters: form.headquarters.trim(),
              foundingYear: form.foundingYear ? Number(form.foundingYear) : undefined,
              problemStatement: form.problemStatement.trim(),
              solutionUvp: form.solutionUvp.trim(),
              businessModel: form.businessModel.trim(),
              fundingStage: form.fundingStage,
              fundingRequirements: form.fundingRequirements.trim(),
              traction: form.traction.trim(),
              pitchDeckDocId: nextPitchId || undefined,
              logoDocId: nextLogoId || undefined,
            });
          }
        } catch {
          // Non-blocking: founder account was registered cleanly
        }
      }

      setRegSuccess('Account created successfully! Welcome to STUDLYF.');
      onStartupCreated?.();
      onAuthSuccess?.(res.token, res.user, true);
    } catch (err) {
      setRegError(err?.message || 'Unable to register founder startup.');
    } finally {
      setRegSubmitting(false);
    }
  };

  const completionPct = useMemo(() => {
    if (founderDash?.startup) {
      const s = founderDash.startup;
      const checks = [
        s.name,
        s.description,
        s.industry,
        s.headquarters,
        s.funding_stage,
        s.funding_requirements,
        s.problem_statement,
        s.business_model,
      ];
      return Math.round((checks.filter(Boolean).length / checks.length) * 100);
    }
    const draftChecks = [
      form.startupName,
      form.fullName,
      form.email,
      form.headquarters,
      form.startupDescription,
      form.problemStatement,
      form.solutionUvp,
      form.fundingRequirements,
    ];
    return Math.max(
      25,
      Math.round((draftChecks.filter(Boolean).length / draftChecks.length) * 100)
    );
  }, [founderDash, form]);

  const previewStateName =
    INDIAN_STATES.find((s) => s.id === form.stateId)?.name || 'Karnataka';
  const activeJourney = FOUNDER_JOURNEY_STEPS[activeJourneyIdx];
  const activeHeroItem = heroDiscoveryItems[heroSlideIdx] || heroDiscoveryItems[0];

  return (
    <div className="bg-[var(--bg)] pb-16 text-[var(--text)]">
      {/* 1. Founder-Focused Hero + Animated Opportunity Discovery Visual */}
      <section className="relative overflow-hidden border-b border-dashed border-[var(--border)] bg-[var(--bg)] py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#3B49DF]/10 blur-3xl"
        />
        <div className="studylf-container relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="studylf-eyebrow">
              STUDLYF For Founders
            </span>

            {/* Core Journey Pill Strip */}
            <div className="mt-4 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[10.5px] font-medium tracking-[0.14em] text-[var(--text-muted)] uppercase">
              {FOUNDER_JOURNEY_STEPS.map((st, idx) => (
                <React.Fragment key={st.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveJourneyIdx(idx);
                      scrollToEl('founder-how-it-works');
                    }}
                    className={`rounded-full px-2 py-0.5 transition-colors ${
                      idx === 0
                        ? 'bg-[#EEF0FC] font-semibold text-[#2F3CC8]'
                        : 'hover:text-[var(--text)]'
                    }`}
                  >
                    {st.label}
                  </button>
                  {idx < FOUNDER_JOURNEY_STEPS.length - 1 && (
                    <span className="text-[var(--border)]">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>

            <h1 className="mt-5 font-serif text-[clamp(2.5rem,4.6vw,4rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
              Build Once. Unlock Every{' '}
              <span className="italic text-[#3B49DF]">Opportunity</span> Across India.
            </h1>

            <p className="mt-4 max-w-xl text-[16px] leading-[1.68] text-[var(--text-muted)]">
              Discover non-dilutive government grants, thesis-matched angel &amp; VC investors,
              top accelerators, and cloud programs—then connect directly with decision makers.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToEl('founder-opportunities-hub')}
                className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToEl('founder-registration')}
                className="studylf-btn-secondary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[14px] font-semibold"
              >
                <span>Create Startup Profile</span>
              </button>
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-semibold text-[#2F3CC8] hover:underline"
              >
                <span>Open Full Catalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Animated Opportunity Discovery Visual */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_24px_60px_-28px_rgba(59,73,223,0.22)] sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-[#3B49DF]" />
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    Live Opportunity Discovery
                  </span>
                </div>
                <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#2F3CC8]">
                  {completionPct}% Profile Ready
                </span>
              </div>

              {/* Interactive Category Switcher inside Visual */}
              <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--bg)] p-1">
                {heroDiscoveryItems.map((item, idx) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => setHeroSlideIdx(idx)}
                    className={`rounded-lg px-2 py-1.5 font-sans text-xs font-semibold transition-all ${
                      heroSlideIdx === idx
                        ? 'bg-[var(--bg-dark)] text-[var(--text-on-dark)] shadow-2xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {item.category}
                  </button>
                ))}
              </div>

              {/* Animated Card Preview */}
              <div className="mt-4 min-h-[198px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeHeroItem.category}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded-md bg-[#EEF0FC] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                          {activeHeroItem.category}
                        </span>
                        <h2 className="mt-2 font-sans text-[17px] font-bold text-[var(--text)]">
                          {activeHeroItem.title}
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                          {activeHeroItem.provider}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#3B49DF]/25 bg-white px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#2F3CC8]">
                        {activeHeroItem.badge}
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3 text-xs">
                      <div>
                        <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                          Support / Cheque
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text)]">
                          {activeHeroItem.amount}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                          Stage Fit
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text)]">
                          {activeHeroItem.stage}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                          Hub
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text)]">
                          {activeHeroItem.location}
                        </dd>
                      </div>
                    </dl>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Active Investors', value: allInvestors.length },
                  { label: 'Grants & Schemes', value: allGrants.length },
                  { label: 'Accelerators & Programs', value: ACCELERATORS_DATA.length + PROGRAMS_DATA.length },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center"
                  >
                    <div className="font-serif text-2xl text-[var(--text)]">
                      <AnimatedCounter value={tile.value} />
                    </div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{tile.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive "How It Works" Founder Journey (DISCOVER → APPLY → CONNECT → GROW) */}
      <section
        id="founder-how-it-works"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20"
      >
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">How STUDLYF Works</span>
            <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
                From Idea to Funded Trajectory.
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                Select any phase in the founder journey to inspect how STUDLYF structures your
                discovery, applications, and direct partner connections.
              </p>
            </div>
          </SectionReveal>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Stepper Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {FOUNDER_JOURNEY_STEPS.map((st, idx) => {
                const Icon = st.icon;
                const active = activeJourneyIdx === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveJourneyIdx(idx)}
                    className={`group flex items-start gap-4 rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? 'border-[var(--bg-dark)] bg-[var(--bg-dark)] text-[var(--text-on-dark)] shadow-md'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[#3B49DF]/50'
                    }`}
                  >
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ${
                        active
                          ? 'bg-[#3B49DF] text-white'
                          : 'border border-[var(--border)] bg-[var(--surface)] text-[#2F3CC8]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] font-semibold tracking-[0.14em] uppercase ${
                            active ? 'text-[#818CF8]' : 'text-[#2F3CC8]'
                          }`}
                        >
                          {st.step} · {st.label}
                        </span>
                        <span
                          className={`font-mono text-[10.5px] ${
                            active ? 'text-[var(--muted-on-dark)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {st.metric}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold leading-snug">{st.title}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Interactive Journey Detail Stage */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeJourney.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-8"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                      <span className="inline-flex items-center gap-2 rounded-full bg-[#EEF0FC] px-3 py-1 font-mono text-xs font-semibold text-[#2F3CC8]">
                        PHASE {activeJourney.step} — {activeJourney.label}
                      </span>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {activeJourney.metric}
                      </span>
                    </div>

                    <h3 className="mt-5 font-serif text-[28px] leading-tight text-[var(--text)] sm:text-[34px]">
                      {activeJourney.title}
                    </h3>
                    <p className="mt-3 text-[15.5px] leading-[1.7] text-[var(--text-muted)]">
                      {activeJourney.summary}
                    </p>

                    <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                      <p className="font-mono text-[11px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                        Founder Outcome
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B49DF]" />
                        <span>{activeJourney.deliverable}</span>
                      </p>
                    </div>
                  </div>

                  {/* Step progress bar + CTA */}
                  <div className="mt-8 border-t border-[var(--border)] pt-5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Journey Progress</span>
                      <span className="font-mono font-semibold text-[var(--text)]">
                        {activeJourneyIdx + 1} / {FOUNDER_JOURNEY_STEPS.length}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {FOUNDER_JOURNEY_STEPS.map((s, idx) => (
                        <div
                          key={s.id}
                          className={`h-1.5 rounded-full transition-colors ${
                            idx <= activeJourneyIdx ? 'bg-[#3B49DF]' : 'bg-[var(--border)]'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveJourneyIdx(
                            (prev) => (prev + 1) % FOUNDER_JOURNEY_STEPS.length
                          )
                        }
                        className="studylf-btn-secondary rounded-lg px-4 py-2 text-xs font-semibold"
                      >
                        Next Step →
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToEl('founder-registration')}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                      >
                        <span>Start With Your Profile</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Unified Founder Opportunities Hub: Grants | Investors | Accelerators | Programs */}
      <section
        id="founder-opportunities-hub"
        className="border-b border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20"
      >
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <span className="studylf-eyebrow">Opportunity Tracks</span>
              <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.1] text-[var(--text)]">
                Grants, Investors, Accelerators &amp; Programs
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                Switch across all four capital and ecosystem pillars curated for Indian founders.
              </p>
            </div>

            <Link
              to="/opportunities"
              className="studylf-btn-secondary inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold"
            >
              <span>Open Searchable Opportunity Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* 4 Pillar Tabs */}
          <div className="mt-7 flex flex-wrap gap-2.5" role="tablist">
            {OPP_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const active = activePillar === pillar.id;
              const count =
                pillar.id === 'grants'
                  ? allGrants.length
                  : pillar.id === 'investors'
                    ? allInvestors.length
                    : pillar.id === 'accelerators'
                      ? ACCELERATORS_DATA.length
                      : PROGRAMS_DATA.length;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActivePillar(pillar.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                    active
                      ? 'border-[var(--bg-dark)] bg-[var(--bg-dark)] text-[var(--text-on-dark)] shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[#3B49DF]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#818CF8]' : 'text-[#3B49DF]'}`} />
                  <span>{pillar.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-[var(--bg)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pillar Cards */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activePillar}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mt-6"
            >
              {activePillar === 'grants' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {allGrants.slice(0, 6).map((grant) => (
                    <article
                      key={grant.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all hover:-translate-y-0.5 hover:border-[#3B49DF]/50 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                            Grant
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                            {grant.status || 'Open'}
                          </span>
                        </div>
                        <h3 className="mt-3 text-[16px] font-bold text-[var(--text)]">
                          {grant.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-[#2F3CC8]">
                          {grant.organization}
                        </p>
                        <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-muted)]">
                          {grant.fundingSupport}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                        <a
                          href={grant.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          <span>Official Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleConnectAction(grant.name, grant.id)}
                          className="rounded-lg bg-[#3B49DF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                        >
                          {appliedOppIds.includes(grant.id) ? 'Saved' : 'Apply / Track'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {activePillar === 'investors' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {allInvestors.slice(0, 6).map((inv) => (
                    <article
                      key={inv.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all hover:-translate-y-0.5 hover:border-[#3B49DF]/50 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                            {inv.investorType || 'Investor'}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                            {inv.investmentRange || 'Seed'}
                          </span>
                        </div>
                        <h3 className="mt-3 text-[16px] font-bold text-[var(--text)]">
                          {inv.organization || inv.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                          {inv.name} · {inv.location || 'India'}
                        </p>
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                          {inv.previousInvestments}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {(inv.preferredIndustries || []).slice(0, 3).map((ind) => (
                            <span
                              key={ind}
                              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium"
                            >
                              {ind}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {(inv.investmentStages || ['Pre-Seed', 'Seed']).join(', ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleConnectAction(inv.organization || inv.name, inv.id)}
                          className="rounded-lg bg-[var(--bg-dark)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                        >
                          Connect &amp; Pitch
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {activePillar === 'accelerators' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {ACCELERATORS_DATA.map((acc) => (
                    <article
                      key={acc.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all hover:-translate-y-0.5 hover:border-[#3B49DF]/50 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                            Accelerator
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#2F3CC8]">
                            {acc.status}
                          </span>
                        </div>
                        <h3 className="mt-3 text-[16px] font-bold text-[var(--text)]">
                          {acc.title}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                          {acc.provider} · {acc.location}
                        </p>
                        <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-muted)]">
                          {acc.description}
                        </p>
                        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs">
                          <span className="font-semibold text-[var(--text)]">Support:</span>{' '}
                          <span className="text-[var(--text-muted)]">{acc.fundingAmount}</span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                        <a
                          href={acc.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          <span>Program Site</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleConnectAction(acc.title, acc.id)}
                          className="rounded-lg bg-[#3B49DF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                        >
                          {appliedOppIds.includes(acc.id) ? 'Saved' : 'Apply via Profile'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {activePillar === 'programs' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {PROGRAMS_DATA.map((prog) => (
                    <article
                      key={prog.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all hover:-translate-y-0.5 hover:border-[#3B49DF]/50 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2F3CC8] uppercase">
                            Program
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#2F3CC8]">
                            {prog.status}
                          </span>
                        </div>
                        <h3 className="mt-3 text-[16px] font-bold text-[var(--text)]">
                          {prog.title}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                          {prog.provider} · {prog.stage}
                        </p>
                        <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-muted)]">
                          {prog.description}
                        </p>
                        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs">
                          <span className="font-semibold text-[var(--text)]">Perks:</span>{' '}
                          <span className="text-[var(--text-muted)]">{prog.fundingAmount}</span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
                        <a
                          href={prog.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          <span>Official Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleConnectAction(prog.title, prog.id)}
                          className="rounded-lg bg-[var(--bg-dark)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                        >
                          {appliedOppIds.includes(prog.id) ? 'Saved' : 'Save & Apply'}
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

      {/* 4. Startup Profile Preview + Application Flow Visualization (Dark Obsidian Band) */}
      <section className="studylf-section-dark">
        <div className="studylf-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Left: Live Startup Profile Preview */}
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
                <Sparkles className="h-3.5 w-3.5" /> Startup Profile Preview
              </span>
              <h2 className="mt-2 font-serif text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.12] text-[var(--text-on-dark)]">
                How Partners See Your Startup
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-on-dark)]">
                Updates live as you fill in your startup profile below—giving investors and grant
                committees instant thesis clarity.
              </p>

              <div className="mt-6 rounded-2xl border border-[var(--border-on-dark)] bg-[#1C1E24] p-6 shadow-xl">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#3B49DF] font-mono text-sm font-bold text-white">
                      {(form.startupName || 'VS').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">
                        {form.startupName || 'Your Startup'}
                      </h3>
                      <p className="text-xs text-[#B6B9BF]">
                        {form.industry} · {form.fundingStage} ·{' '}
                        {form.headquarters || 'Bengaluru'}, {previewStateName}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#3B49DF]/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#818CF8]">
                    {completionPct}% Ready
                  </span>
                </div>

                <div className="mt-4 space-y-3 text-xs leading-relaxed">
                  <div>
                    <p className="font-mono text-[10px] tracking-wider text-[#818CF8] uppercase">
                      Problem Statement
                    </p>
                    <p className="mt-1 text-[#F4F4F0]/90">
                      {form.problemStatement ||
                        'Regional SMEs lack low-latency vernacular voice automation for customer support and collections.'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] tracking-wider text-[#818CF8] uppercase">
                      Solution &amp; UVP
                    </p>
                    <p className="mt-1 text-[#F4F4F0]/90">
                      {form.solutionUvp ||
                        form.startupDescription ||
                        'Fine-tuned Indic speech-to-action engine cutting enterprise support cost by 58%.'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-white/10 pt-4 text-xs">
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <p className="font-mono text-[10px] text-[#B6B9BF] uppercase">Ask</p>
                    <p className="mt-0.5 font-semibold text-white">
                      {form.fundingRequirements || '₹2 Cr Seed'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <p className="font-mono text-[10px] text-[#B6B9BF] uppercase">Traction</p>
                    <p className="mt-0.5 truncate font-semibold text-white">
                      {form.traction || '14 B2B Pilots'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <p className="font-mono text-[10px] text-[#B6B9BF] uppercase">Model</p>
                    <p className="mt-0.5 truncate font-semibold text-white">
                      {form.businessModel || 'B2B SaaS'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Interactive Founder → Opportunity → Connection Flow */}
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#818CF8] uppercase">
                <Send className="h-3.5 w-3.5" /> Application &amp; Connection Flow
              </span>
              <h2 className="mt-2 font-serif text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.12] text-[var(--text-on-dark)]">
                Founder → Opportunity → Connection
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-on-dark)]">
                Pick an opportunity below and step through how your application moves from thesis
                match to a direct partner conversation.
              </p>

              <div className="mt-6 rounded-2xl border border-[var(--border-on-dark)] bg-[#1C1E24] p-6">
                <label className="block font-mono text-[10.5px] font-semibold tracking-wider text-[#B6B9BF] uppercase">
                  Select Target Opportunity
                </label>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {flowOptions.map((opt) => {
                    const active = activeFlowOpp?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedFlowOppId(opt.id);
                          setFlowStageIdx(1);
                        }}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#818CF8] bg-[#3B49DF]/20 text-white'
                            : 'border-white/10 bg-white/5 text-[#B6B9BF] hover:border-white/25'
                        }`}
                      >
                        <span className="font-mono text-[10px] font-semibold text-[#818CF8] uppercase">
                          {opt.type} · {opt.amount}
                        </span>
                        <p className="mt-0.5 truncate text-xs font-semibold text-white">
                          {opt.title}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* 4-stage pipeline visualization */}
                <div className="mt-5 space-y-2.5">
                  {FLOW_STAGES.map((stage, idx) => {
                    const done = idx <= flowStageIdx;
                    const current = idx === flowStageIdx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => setFlowStageIdx(idx)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                          current
                            ? 'border-[#818CF8] bg-[#3B49DF]/25 text-white'
                            : done
                              ? 'border-white/15 bg-white/8 text-white'
                              : 'border-white/10 bg-transparent text-[#B6B9BF]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                              done
                                ? 'bg-[#3B49DF] text-white'
                                : 'border border-white/25 text-[#B6B9BF]'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <div>
                            <p className="text-xs font-semibold">{stage.label}</p>
                            <p className="text-[11px] text-[#B6B9BF]">{stage.detail}</p>
                          </div>
                        </div>
                        {current && (
                          <span className="rounded-full bg-[#818CF8]/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#818CF8]">
                            Active
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <span className="text-xs text-[#B6B9BF]">
                    Target: <strong className="text-white">{activeFlowOpp?.title}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFlowStageIdx((prev) => (prev + 1) % FLOW_STAGES.length)}
                      className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Simulate Next Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConnectAction(activeFlowOpp?.title || 'Opportunity')}
                      className="rounded-lg bg-[#3B49DF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2F3CC8]"
                    >
                      {userSession?.role === 'founder' ? 'Open Workspace' : 'Apply Now'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Discover Aligned Indian Investors (Interactive Filterable Directory) */}
      <section
        id="founder-investors"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20"
      >
        <div className="studylf-container">
          <SectionReveal>
            <span className="studylf-eyebrow">Investor Directory</span>
            <h2 className="mt-2 font-serif text-[30px] leading-tight text-[var(--text)] sm:text-[36px]">
              Discover Aligned Indian Investors
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
              Verified investor accounts appear alongside clearly marked sample profiles for layout
              demonstration.
            </p>
          </SectionReveal>

          {feedbackNotice && (
            <div className="mt-4 rounded-xl border border-[#3B49DF]/30 bg-[#EEF0FC] px-4 py-2.5 text-xs font-medium text-[#0E1012]">
              {feedbackNotice}
            </div>
          )}

          {/* Filters */}
          <div className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search investors, funds, sectors..."
                className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-sm"
              />
            </div>
            <select
              value={invTypeFilter}
              onChange={(e) => setInvTypeFilter(e.target.value)}
              aria-label="Filter by investor type"
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium"
            >
              <option value="All">All Investor Types</option>
              {INVESTOR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={invIndustryFilter}
              onChange={(e) => setInvIndustryFilter(e.target.value)}
              aria-label="Filter by preferred industry"
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium"
            >
              <option value="All">All Industries</option>
              {STARTUP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={invStageFilter}
              onChange={(e) => setInvStageFilter(e.target.value)}
              aria-label="Filter by funding stage"
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium"
            >
              <option value="All">All Stages</option>
              {STAGE_OPTIONS.slice(0, 4).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={invLocationFilter}
              onChange={(e) => setInvLocationFilter(e.target.value)}
              aria-label="Filter by investor location"
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium"
            >
              {investorLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'All Locations' : loc}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {['All', ...INVESTMENT_RANGES].map((rng) => (
              <button
                key={rng}
                type="button"
                onClick={() => setInvRangeFilter(rng)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  invRangeFilter === rng
                    ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                {rng === 'All' ? 'Any Check Size' : rng}
              </button>
            ))}
          </div>

          {filteredInvestors.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-10 text-center">
              <p className="font-semibold text-[var(--text)]">No investors match these filters</p>
              <button
                type="button"
                onClick={() => {
                  setInvSearch('');
                  setInvTypeFilter('All');
                  setInvIndustryFilter('All');
                  setInvRangeFilter('All');
                  setInvStageFilter('All');
                  setInvLocationFilter('All');
                }}
                className="mt-2 text-xs font-semibold text-[#3B49DF] hover:underline"
              >
                Reset investor filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredInvestors.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xs transition-all hover:border-[#3B49DF]/45"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2F3CC8] text-sm font-bold text-white">
                          {(inv.name || 'IN').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-[15.5px] font-semibold text-[var(--text)]">
                            {inv.name}
                          </h3>
                          <p className="text-xs font-medium text-[var(--text-muted)]">
                            {inv.organization}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                          inv.isSample
                            ? 'bg-[var(--bg)] text-[var(--text-muted)]'
                            : 'bg-[#EEF0FC] text-[#2F3CC8]'
                        }`}
                      >
                        {inv.isSample ? 'Sample' : inv.investorType || 'Investor'}
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-[var(--text-muted)]">
                      <p>
                        <span className="font-semibold text-[var(--text)]">Type:</span>{' '}
                        {inv.investorType} ·{' '}
                        <span className="font-semibold text-[var(--text)]">Range:</span>{' '}
                        {inv.investmentRange || 'Seed / Early'}
                      </p>
                      <p className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#3B49DF]" />
                        <span>{inv.location || 'India'}</span>
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--text)]">Stages:</span>{' '}
                        {(inv.investmentStages || []).join(', ') || 'Pre-Seed, Seed'}
                      </p>
                      <p className="line-clamp-2">
                        <span className="font-semibold text-[var(--text)]">Thesis / Past:</span>{' '}
                        {inv.previousInvestments}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(inv.preferredIndustries || []).slice(0, 4).map((ind) => (
                        <span
                          key={ind}
                          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)]"
                        >
                          {ind}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3.5">
                    <button
                      type="button"
                      onClick={() => handleConnectAction(inv.name, inv.id)}
                      className="flex-1 rounded-lg bg-[#3B49DF] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2F3CC8]"
                    >
                      Connect &amp; Pitch
                    </button>
                    {inv.linkedin && (
                      <a
                        href={inv.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-[var(--border)] px-2.5 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--text)]"
                      >
                        LinkedIn
                      </a>
                    )}
                    {inv.website && (
                      <a
                        href={inv.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${inv.organization} website`}
                        className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-muted)] hover:text-[var(--text)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Mentors, Advisors & Growth Resources */}
      <section className="border-b border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
        <div className="studylf-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="studylf-eyebrow">Advisory &amp; Playbooks</span>
              <h2 className="mt-2 font-serif text-[30px] text-[var(--text)] sm:text-[36px]">
                Mentors, Functional Experts &amp; Growth Kits
              </h2>
            </div>
            <Link
              to="/mentors"
              className="text-xs font-semibold text-[#2F3CC8] hover:underline"
            >
              Explore Mentor Network →
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {MENTOR_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMentorTab(tab)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  mentorTab === tab
                    ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredMentors.slice(0, 6).map((person) => (
              <div
                key={person.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]">
                      {person.category}
                    </span>
                    {person.isSample && (
                      <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                        Sample profile
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                    {person.name}
                  </h3>
                  <p className="text-xs font-medium text-[#3B49DF]">{person.roleTitle}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)]">Expertise:</span>{' '}
                    {person.expertise}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)]">Experience:</span>{' '}
                    {person.experience}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleConnectAction(person.name)}
                  className="mt-4 w-full rounded-lg border border-[#2F3CC8] bg-white px-3 py-2 text-xs font-semibold text-[#2F3CC8] transition-colors hover:bg-[#EEF0FC]"
                >
                  Request Mentorship Session
                </button>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STARTUP_RESOURCES.map((res) => (
              <div
                key={res.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-[#3B49DF] uppercase">
                  <Lightbulb className="h-3.5 w-3.5" /> {res.tag}
                </span>
                <h3 className="mt-2 text-[15px] font-semibold text-[var(--text)]">
                  {res.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {res.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Startup Registration Form */}
      <section
        id="founder-registration"
        className="border-b border-[var(--border)] bg-[var(--surface)] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 shadow-sm sm:p-8">
            <span className="studylf-eyebrow">Founder Onboarding</span>
            <h2 className="mt-2 font-serif text-[28px] text-[var(--text)] sm:text-[34px]">
              Register Your Startup on STUDLYF
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              Submit your venture details, pitch deck, and logo to get discovered by Indian angels,
              VCs, accelerators, and mentors.
            </p>

            <form onSubmit={handleRegisterStartup} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Startup Name *</label>
                  <input
                    type="text"
                    required
                    value={form.startupName}
                    onChange={(e) => setForm((p) => ({ ...p, startupName: e.target.value }))}
                    placeholder="Your Startup Name"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Founder Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Aarav Kulkarni"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="founder@yourcompany.in"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98450 00000"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Account Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Website</label>
                  <input
                    type="url"
                    value={form.website}
                    onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                    placeholder="https://yourcompany.in"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Industry *</label>
                  <select
                    value={form.industry}
                    onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  >
                    {STARTUP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">City *</label>
                    <input
                      type="text"
                      required
                      value={form.headquarters}
                      onChange={(e) => setForm((p) => ({ ...p, headquarters: e.target.value }))}
                      placeholder="Bengaluru"
                      className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">State</label>
                    <select
                      value={form.stateId}
                      onChange={(e) => setForm((p) => ({ ...p, stateId: e.target.value }))}
                      className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Founded Year</label>
                  <input
                    type="number"
                    min="1990"
                    max="2027"
                    value={form.foundingYear}
                    onChange={(e) => setForm((p) => ({ ...p, foundingYear: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Current Funding Stage</label>
                  <select
                    value={form.fundingStage}
                    onChange={(e) => setForm((p) => ({ ...p, fundingStage: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  >
                    {STAGE_OPTIONS.slice(0, 4).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Funding Requirement</label>
                  <input
                    type="text"
                    value={form.fundingRequirements}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, fundingRequirements: e.target.value }))
                    }
                    placeholder="e.g., ₹2 Cr Seed"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Revenue / Traction</label>
                  <input
                    type="text"
                    value={form.traction}
                    onChange={(e) => setForm((p) => ({ ...p, traction: e.target.value }))}
                    placeholder="e.g., ₹18L ARR, 14 enterprise pilots"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Business Model</label>
                  <input
                    type="text"
                    value={form.businessModel}
                    onChange={(e) => setForm((p) => ({ ...p, businessModel: e.target.value }))}
                    placeholder="B2B SaaS / Usage-based"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Team Size</label>
                  <input
                    type="text"
                    value={form.teamSize}
                    onChange={(e) => setForm((p) => ({ ...p, teamSize: e.target.value }))}
                    placeholder="e.g., 8 full-time"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Startup Description *</label>
                <textarea
                  rows={2}
                  required
                  value={form.startupDescription}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, startupDescription: e.target.value }))
                  }
                  placeholder="Concise summary of what your startup builds and for whom."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Problem Statement</label>
                  <textarea
                    rows={2}
                    value={form.problemStatement}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, problemStatement: e.target.value }))
                    }
                    placeholder="Core customer pain point you are solving."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Solution</label>
                  <textarea
                    rows={2}
                    value={form.solutionUvp}
                    onChange={(e) => setForm((p) => ({ ...p, solutionUvp: e.target.value }))}
                    placeholder="How your product solves it 10x better."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs hover:border-[#3B49DF]">
                  <span className="flex items-center gap-2 font-medium text-[var(--text)]">
                    <FileUp className="h-4 w-4 text-[#3B49DF]" />
                    {uploadingField === 'pitchDeck'
                      ? 'Uploading pitch deck...'
                      : pitchDeckName || 'Upload Pitch Deck (PDF)'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'pitchDeck')}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs hover:border-[#3B49DF]">
                  <span className="flex items-center gap-2 font-medium text-[var(--text)]">
                    <ImagePlus className="h-4 w-4 text-[#2F3CC8]" />
                    {uploadingField === 'logo'
                      ? 'Uploading logo...'
                      : logoName || 'Upload Startup Logo (PNG/SVG)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'logo')}
                  />
                </label>
              </div>

              {regError && (
                <div className="rounded-lg border border-[#4E5258]/30 bg-[#EAEAE4] px-3.5 py-2.5 text-xs font-medium text-[#0E1012]">
                  {regError}
                </div>
              )}
              {regSuccess && (
                <div className="rounded-lg border border-[#2F3CC8]/30 bg-[#EEF0FC] px-3.5 py-2.5 text-xs font-medium text-[#2F3CC8]">
                  {regSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full rounded-lg bg-[#3B49DF] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2F3CC8] disabled:opacity-60"
              >
                {regSubmitting ? 'Submitting Startup Profile...' : 'Register Startup Profile'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 8. Strong Final Founder CTA */}
      <section className="bg-[var(--bg)] py-16">
        <div className="studylf-container">
          <div className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-dark)] px-6 py-12 text-center text-[var(--text-on-dark)] sm:px-12 sm:py-16">
            <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#818CF8] uppercase">
              Ready to Build?
            </span>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] text-white">
              Your Next Investor, Grant, or Mentor Is One Profile Away.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted-on-dark)] sm:text-base">
              Launch your structured startup profile on STUDLYF and unlock curated opportunities
              across India&apos;s innovation hubs.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {userSession?.role === 'founder' ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Open Founder Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('founder')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B49DF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2F3CC8]"
                >
                  <span>Launch Founder Account</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <Link
                to="/opportunities"
                className="studylf-btn-dark-outline inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
              >
                <span>Browse All Opportunities</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
