import React, { useCallback, useEffect, useMemo, useState } from 'react';
import indiaMap from '@svg-maps/india';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { api, getStoredToken } from '../../services/api';
import { STARTUP_CATEGORIES } from '../../data/ecosystemData';
import { INDIAN_GRANT_SCHEMES, SAMPLE_INVESTORS, SAMPLE_MENTORS_EXPERTS } from '../../data/pagesData';
import { buildFounderDemoWorkspace } from '../../data/founderDemoWorkspace';
import { BrandLogo } from '../BrandLogo';
import { ErrorBoundary } from '../ErrorBoundary';
import { StudylfAiPanel } from './StudylfAiPanel';
import {
  AnimatedNumber,
  DetailModal,
  PageHeader,
  StatGrid,
  StatusBadge,
} from './FounderWorkspaceUI';

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Startup Profile', icon: Building2 },
  { id: 'applications', label: 'Applications', icon: Inbox },
  { id: 'investors', label: 'Investors', icon: Briefcase },
  { id: 'grants', label: 'Grants', icon: Award },
  { id: 'network', label: 'Mentors & Experts', icon: Users },
  { id: 'assignments', label: 'Assignments', icon: ClipboardList },
  { id: 'meetings', label: 'Meetings', icon: Calendar },
  { id: 'offers', label: 'Offer Letters', icon: FileText },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
  { id: 'ai', label: 'STUDYLF AI', icon: Sparkles },
];

const DOCUMENT_CATEGORIES = [
  { value: 'pitch_deck', label: 'Pitch Deck' },
  { value: 'business_plan', label: 'Business Plan' },
  { value: 'financials', label: 'Financial Statements' },
  { value: 'incorporation', label: 'Incorporation Documents' },
  { value: 'dpiit_certificate', label: 'DPIIT Certificate' },
  { value: 'product_doc', label: 'Product Documents' },
  { value: 'investor_requested', label: 'Investor-Requested Files' },
];

const NETWORK_CATEGORIES = [
  'All',
  'Business strategy',
  'Fundraising',
  'Legal and compliance',
  'Finance and accounting',
  'Marketing and growth',
  'Product management',
  'Technology and engineering',
  'Sales',
  'HR and hiring',
];

const APPLICATION_STATUSES = [
  'All',
  'Draft',
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Accepted',
  'Rejected',
  'Withdrawn',
];

const VALID_TAB_IDS = new Set(SIDEBAR_ITEMS.map((item) => item.id));

function resolveInitialWorkspaceTab() {
  if (typeof window === 'undefined') return 'overview';
  try {
    const paramTab = new URLSearchParams(window.location.search).get('tab');
    if (paramTab && VALID_TAB_IDS.has(paramTab)) return paramTab;
  } catch {
    // Ignore URL parse issues
  }
  return 'overview';
}

function applicationProgressPct(status) {
  const s = (status || '').toLowerCase();
  if (s === 'accepted' || s === 'approved') return 100;
  if (s === 'shortlisted') return 78;
  if (s === 'under review') return 55;
  if (s === 'submitted') return 35;
  if (s === 'draft') return 15;
  if (s === 'rejected' || s === 'withdrawn') return 100;
  return 40;
}

export function FounderWorkspace({
  user,
  opportunities,
  onCloseWorkspace,
  onSignOut,
  onStartupUpdated,
}) {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTabState] = useState(resolveInitialWorkspaceTab);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const setActiveTab = useCallback((nextTab) => {
    if (!VALID_TAB_IDS.has(nextTab)) return;
    setActiveTabState(nextTab);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', nextTab);
      window.history.pushState({ founderTab: nextTab }, '', url.toString());
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveTabState(resolveInitialWorkspaceTab());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Startup Profile Form
  const [form, setForm] = useState({
    name: '',
    logoUrl: '',
    shortDescription: '',
    description: '',
    website: '',
    industry: STARTUP_CATEGORIES[0],
    subIndustry: '',
    stateId: 'ka',
    stateName: 'Karnataka',
    headquarters: '',
    foundingYear: '',
    legalEntityType: '',
    founderDetails: user?.full_name || '',
    teamMembersText: '',
    problemStatement: '',
    solutionUvp: '',
    businessModel: '',
    targetCustomers: '',
    marketInfo: '',
    productInfo: '',
    traction: '',
    revenueRange: '',
    customerMetrics: '',
    fundingStage: 'Pre-Seed',
    fundingRequirements: '',
    previousFunding: '',
    b2bB2c: 'B2B',
    dpiitRecognized: false,
  });

  // Detail & Action Modals
  const [publicProfileOpen, setPublicProfileOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [selectedInvestor, setSelectedInvestor] = useState(null);
  const [selectedGrant, setSelectedGrant] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [scheduleMeetingOpen, setScheduleMeetingOpen] = useState(false);
  const [deleteDocTarget, setDeleteDocTarget] = useState(null);

  // Filters & Search
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [appReplyMap, setAppReplyMap] = useState({});

  const [invSearch, setInvSearch] = useState('');
  const [invStageFilter, setInvStageFilter] = useState('All');
  const [invTypeFilter, setInvTypeFilter] = useState('All');
  const [applyingInvestorId, setApplyingInvestorId] = useState('');
  const [pitchNote, setPitchNote] = useState('');

  const [grantSearch, setGrantSearch] = useState('');
  const [grantTrackFilter, setGrantTrackFilter] = useState('All');
  const [applyingGrantId, setApplyingGrantId] = useState('');
  const [grantStatement, setGrantStatement] = useState('');
  const [grantDocId, setGrantDocId] = useState(null);

  const [networkSearch, setNetworkSearch] = useState('');
  const [networkCat, setNetworkCat] = useState('All');
  const [requestTarget, setRequestTarget] = useState(null);
  const [reqTopic, setReqTopic] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqTime, setReqTime] = useState('');

  const [asgNotesMap, setAsgNotesMap] = useState({});
  const [asgDocMap, setAsgDocMap] = useState({});
  const [asgCommentMap, setAsgCommentMap] = useState({});

  const [meetingDraft, setMeetingDraft] = useState({
    title: '',
    organizer_name: '',
    date: '',
    time: '11:00',
    agenda: '',
  });

  const [previewOfferId, setPreviewOfferId] = useState(null);
  const [acceptingOfferId, setAcceptingOfferId] = useState(null);
  const [founderSignature, setFounderSignature] = useState(user?.full_name || '');
  const [offerResponseNote, setOfferResponseNote] = useState('');

  const [uploadCat, setUploadCat] = useState('pitch_deck');

  const applyWorkspaceData = useCallback(
    (data) => {
      setWorkspace(data);
      if (data?.startup) {
        setForm({
          name: data.startup.name || '',
          logoUrl: data.startup.logo || '',
          shortDescription: data.startup.shortDescription || '',
          description: data.startup.description || '',
          website: data.startup.website || '',
          industry: data.startup.industry || STARTUP_CATEGORIES[0],
          subIndustry: data.startup.subIndustry || '',
          stateId: data.startup.stateId || 'ka',
          stateName: data.startup.stateName || 'Karnataka',
          headquarters: data.startup.headquarters || '',
          foundingYear: data.startup.foundingYear ? String(data.startup.foundingYear) : '',
          legalEntityType: data.startup.legalEntityType || '',
          founderDetails: data.startup.founders || user?.full_name || '',
          teamMembersText: (data.startup.teamMembers || []).join(', '),
          problemStatement: data.startup.problemStatement || '',
          solutionUvp: data.startup.solutionUvp || '',
          businessModel: data.startup.businessModel || '',
          targetCustomers: data.startup.targetCustomers || '',
          marketInfo: data.startup.marketInfo || '',
          productInfo: data.startup.productInfo || '',
          traction: data.startup.traction || '',
          revenueRange: data.startup.revenueRange || '',
          customerMetrics: data.startup.customerMetrics || '',
          fundingStage: data.startup.fundingStage || 'Pre-Seed',
          fundingRequirements: data.startup.fundingRequirements || '',
          previousFunding: data.startup.previousFunding || '',
          b2bB2c: data.startup.b2bB2c || 'B2B',
          dpiitRecognized: Boolean(data.startup.dpiitRecognized),
        });
      }
    },
    [user?.full_name]
  );

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    if (!getStoredToken()) {
      applyWorkspaceData(buildFounderDemoWorkspace(user, opportunities));
      setLoading(false);
      return;
    }
    try {
      const data = await api.getFounderWorkspace();
      applyWorkspaceData(data);
    } catch {
      applyWorkspaceData(buildFounderDemoWorkspace(user, opportunities));
    } finally {
      setLoading(false);
    }
  }, [applyWorkspaceData, opportunities, user]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const notifyUser = (msg) => {
    setFeedback(msg);
    setError('');
    window.setTimeout(() => setFeedback(''), 5000);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim() || !form.headquarters.trim()) {
      setError('Startup name, detailed description, and headquarters city are required.');
      return;
    }
    const matched = indiaMap.locations.find((l) => l.id === form.stateId);
    const updatedStartup = {
      ...(workspace?.startup || {}),
      ...form,
      logo: form.logoUrl,
      founders: form.founderDetails,
      stateName: matched ? matched.name : form.stateName,
      teamMembers: form.teamMembersText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    if (!getStoredToken()) {
      setWorkspace((prev) => ({
        ...(prev || {}),
        startup: updatedStartup,
        overview: {
          ...(prev?.overview || {}),
          profileCompletion: 100,
        },
      }));
      onStartupUpdated?.(updatedStartup);
      notifyUser('Startup profile saved in workspace.');
      return;
    }

    try {
      const res = await api.saveFounderStartup({
        ...form,
        stateName: matched ? matched.name : form.stateName,
        teamMembers: updatedStartup.teamMembers,
      });
      await loadWorkspace();
      onStartupUpdated?.(res.startup);
      notifyUser('Startup profile saved to database.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadDoc = async (file, category, linkToStartup = true) => {
    if (!getStoredToken()) {
      const localDoc = {
        id: `demo-doc-${Date.now()}`,
        original_name: file.name,
        category,
        uploaded_at: new Date().toISOString(),
        size_bytes: file.size || 0,
        isDemo: true,
      };
      setWorkspace((prev) => ({
        ...(prev || {}),
        documents: [localDoc, ...(prev?.documents || [])],
      }));
      notifyUser(`Added ${file.name} to documents.`);
      return localDoc;
    }

    try {
      const uploaded = await api.uploadDocument(file, category);
      if (linkToStartup && form.name.trim() && form.description.trim() && form.headquarters.trim()) {
        const patch = { ...form };
        if (category === 'pitch_deck') patch.pitchDeckDocId = uploaded.id;
        else if (category === 'financials') patch.financialDocId = uploaded.id;
        else if (category === 'dpiit_certificate') patch.dpiitCertificateDocId = uploaded.id;
        else if (category === 'startup_logo') patch.logoDocId = uploaded.id;
        await api.saveFounderStartup(patch);
      }
      await loadWorkspace();
      notifyUser(`Uploaded ${uploaded.originalName}`);
      return uploaded;
    } catch (err) {
      setError(err.message);
      return null;
    }
  };

  const startup = workspace?.startup || null;
  const overview = workspace?.overview || {};
  const applications = workspace?.applications || [];
  const grantApplications = workspace?.grantApplications || [];
  const savedGrantIds = workspace?.savedGrantIds || [];
  const assignments = workspace?.assignments || [];
  const meetings = workspace?.meetings || [];
  const offers = workspace?.offers || [];
  const documents = workspace?.documents || [];
  const mentorshipRequests = workspace?.mentorshipRequests || [];
  const notifications = workspace?.notifications || [];

  const grants = useMemo(() => {
    if (opportunities?.grants?.length > 0) return opportunities.grants;
    return INDIAN_GRANT_SCHEMES.map((g) => ({
      id: g.id,
      title: g.name,
      provider: g.organization,
      description: g.fundingSupport,
      eligibility: g.eligibility,
      funding_amount: g.fundingSupport,
      industry: 'All Sectors',
      startup_stage: 'Pre-Seed / Seed',
      location_restriction: 'India',
      deadline: g.deadline,
      official_website: g.officialWebsite,
      grant_type: 'Government Grant',
    }));
  }, [opportunities?.grants]);

  const investors = useMemo(() => {
    if (opportunities?.investors?.length > 0) return opportunities.investors;
    return SAMPLE_INVESTORS.map((inv) => ({
      id: inv.id,
      name: inv.name,
      organization: inv.organization,
      investorType: inv.type || 'Angel Syndicate',
      location: inv.location || 'India',
      investmentRange: inv.ticketSize || '₹25L – ₹2Cr',
      preferredIndustries: inv.sectors || ['AI', 'SaaS'],
      investmentStages: inv.stages || ['Pre-Seed', 'Seed'],
      bio: inv.thesis || 'Active early-stage Indian startup investor.',
    }));
  }, [opportunities?.investors]);

  const mentors = useMemo(() => {
    if (opportunities?.mentors?.length > 0) return opportunities.mentors;
    return SAMPLE_MENTORS_EXPERTS.filter((p) => (p.roleType || 'mentor') === 'mentor');
  }, [opportunities?.mentors]);

  const experts = useMemo(() => {
    if (opportunities?.experts?.length > 0) return opportunities.experts;
    return SAMPLE_MENTORS_EXPERTS.filter((p) => p.roleType === 'expert');
  }, [opportunities?.experts]);

  const filteredApplications = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((a) => {
      const matchStatus = appStatusFilter === 'All' || a.status === appStatusFilter;
      const matchQ =
        !q ||
        (a.investor_org || '').toLowerCase().includes(q) ||
        (a.investor_name || '').toLowerCase().includes(q) ||
        (a.pitch_note || '').toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [applications, appSearch, appStatusFilter]);

  const filteredInvestors = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return investors.filter((inv) => {
      const matchStage =
        invStageFilter === 'All' || (inv.investmentStages || []).includes(invStageFilter);
      const matchType =
        invTypeFilter === 'All' ||
        (inv.investorType || '').toLowerCase().includes(invTypeFilter.toLowerCase());
      const matchQ =
        !q ||
        inv.name.toLowerCase().includes(q) ||
        (inv.organization || '').toLowerCase().includes(q) ||
        (inv.location || '').toLowerCase().includes(q) ||
        (inv.preferredIndustries || []).join(' ').toLowerCase().includes(q);
      return matchStage && matchType && matchQ;
    });
  }, [investors, invSearch, invStageFilter, invTypeFilter]);

  const grantsWithEligibility = useMemo(() => {
    const q = grantSearch.trim().toLowerCase();
    return grants
      .filter((g) => {
        const matchTrack =
          grantTrackFilter === 'All' ||
          (g.grant_type || 'Government Grant')
            .toLowerCase()
            .includes(grantTrackFilter.toLowerCase());
        const matchQ =
          !q ||
          g.title.toLowerCase().includes(q) ||
          g.provider.toLowerCase().includes(q) ||
          (g.description || '').toLowerCase().includes(q);
        return matchTrack && matchQ;
      })
      .map((g) => {
        const indMatch =
          g.industry === 'All Sectors' ||
          (startup?.industry && g.industry.toLowerCase().includes(startup.industry.toLowerCase()));
        const stageMatch =
          !startup?.fundingStage ||
          (g.startup_stage || '').toLowerCase().includes(startup.fundingStage.toLowerCase()) ||
          (g.startup_stage || '').toLowerCase().includes('early');
        const dpiitNote =
          (g.eligibility || '').toLowerCase().includes('dpiit') && !startup?.dpiitRecognized
            ? 'Requires DPIIT recognition'
            : 'Check official criteria';
        return {
          ...g,
          likelyFit: Boolean(startup && indMatch && stageMatch),
          dpiitNote,
        };
      });
  }, [grants, grantSearch, grantTrackFilter, startup]);

  const networkList = useMemo(() => {
    const q = networkSearch.trim().toLowerCase();
    const combined = [
      ...mentors.map((m) => ({ ...m, _type: 'mentor' })),
      ...experts.map((e) => ({ ...e, _type: 'expert' })),
    ];
    return combined.filter((p) => {
      const matchCat =
        networkCat === 'All' ||
        (p.category || '').toLowerCase().includes(networkCat.toLowerCase()) ||
        (p.expertise || '').toLowerCase().includes(networkCat.toLowerCase());
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.expertise || '').toLowerCase().includes(q) ||
        (p.organization || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [mentors, experts, networkSearch, networkCat]);

  const renderSidebarNav = () => (
    <div className="rounded-2xl border border-[#E2E2DC] bg-white p-3.5 shadow-[0_12px_30px_-24px_rgba(14,16,18,0.2)]">
      <div className="mb-3.5 border-b border-[#ECECE6] px-2.5 pb-3.5">
        <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
          Founder Account
        </p>
        <p className="mt-1 truncate text-sm font-bold text-[#0E1012]">
          {user?.full_name || 'Founder Member'}
        </p>
        <p className="truncate text-xs text-[#4E5258]">
          {startup?.name || 'Kinetix AI Labs'}
        </p>
      </div>

      <nav className="space-y-1" aria-label="Founder Workspace Navigation">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-semibold transition-colors ${
                active ? 'text-white' : 'text-[#272A30] hover:bg-[#F3F4FC] hover:text-[#2F3CC8]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : 'fw-active-nav'}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#2F3CC8] to-[#4F46E5] shadow-xs"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  active ? 'text-white' : 'text-[#4E5258]'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F8FA] text-[#0E1012]">
      {/* Full-Width Balanced Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#DCDCD4] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex w-[96%] max-w-[1600px] items-center justify-between gap-3 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle workspace navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCDCD4] bg-white text-[#0E1012] lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
            <BrandLogo />
            <span className="hidden rounded-full border border-[#3B49DF]/25 bg-[#EEF0FC] px-3 py-1 font-mono text-[11px] font-semibold text-[#2F3CC8] sm:inline-block">
              Founder Workspace · {startup?.name || 'Kinetix AI Labs'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCloseWorkspace}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] px-3.5 text-xs font-semibold text-[#0E1012] transition hover:border-[#0E1012]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Platform</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-3 text-xs font-semibold text-[#4E5258] transition hover:bg-[#F4F4F0] hover:text-[#2F3CC8]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-[#0E1012]/45 backdrop-blur-xs lg:hidden"
          >
            <motion.aside
              initial={shouldReduceMotion ? false : { x: -280 }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: -280 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-[275px] overflow-y-auto bg-[#F8F8FA] p-4 shadow-2xl"
            >
              {renderSidebarNav()}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Enterprise Container (~96% width, max 1600px, full height) */}
      <div className="mx-auto flex w-[96%] max-w-[1600px] flex-1 flex-col gap-6 py-5 lg:flex-row lg:items-stretch lg:gap-7 lg:py-6">
        <aside className="hidden lg:sticky lg:top-[76px] lg:block lg:w-[260px] lg:shrink-0 lg:self-start">
          {renderSidebarNav()}
        </aside>

        <main className="flex min-w-0 flex-1 flex-col space-y-5">
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-[#2F3CC8]/30 bg-[#EEF0FC] p-3.5 text-sm font-medium text-[#2530A8]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {error && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm font-medium text-amber-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="rounded border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800"
              >
                Dismiss
              </button>
            </div>
          )}

          <ErrorBoundary>
            {loading ? (
              <div className="space-y-5">
                <div className="h-40 animate-pulse rounded-2xl border border-[#DCDCD4] bg-white" />
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-28 animate-pulse rounded-2xl border border-[#DCDCD4] bg-white"
                    />
                  ))}
                </div>
                <div className="h-64 animate-pulse rounded-2xl border border-[#DCDCD4] bg-white" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className={activeTab === 'ai' ? 'flex flex-1 flex-col' : 'space-y-6'}
                >
                  {/* 01. OVERVIEW */}
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* Startup Welcome Section */}
                      <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-xs sm:p-7">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="max-w-3xl">
                            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
                              Welcome back, {user?.full_name || 'Founder'}
                            </span>
                            <h1 className="mt-1.5 font-serif text-[28px] leading-tight text-[#0E1012] sm:text-[32px]">
                              {startup?.name || 'Kinetix AI Labs'}
                            </h1>
                            <p className="mt-2 text-sm leading-relaxed text-[#4E5258] sm:text-[15px]">
                              {startup?.description ||
                                'Complete your startup profile so verified investors and grant programs can evaluate your venture.'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#EEF0FC] px-3 py-1 font-mono text-xs font-semibold text-[#2F3CC8]">
                              {startup?.industry || 'AI'}
                            </span>
                            <span className="rounded-full border border-[#DCDCD4] bg-[#F4F4F0] px-3 py-1 font-mono text-xs font-semibold text-[#0E1012]">
                              {startup?.fundingStage || 'Seed'}
                            </span>
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                              Sample Demo Workspace
                            </span>
                          </div>
                        </div>

                        {/* Animated Profile Completion Progress */}
                        <div className="mt-6">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-[#4E5258]">Startup Profile Completion</span>
                            <span className="font-mono text-[#0E1012] tabular-nums">
                              {overview.profileCompletion ?? 88}%
                            </span>
                          </div>
                          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEFF5]">
                            <motion.div
                              initial={shouldReduceMotion ? false : { width: 0 }}
                              animate={{ width: `${overview.profileCompletion ?? 88}%` }}
                              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                              className="h-full rounded-full bg-gradient-to-r from-[#2F3CC8] to-[#6D28D9]"
                            />
                          </div>
                        </div>

                        <div className="mt-6 flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveTab('profile')}
                            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2F3CC8] px-5 text-xs font-semibold text-white transition hover:bg-[#3B49DF]"
                          >
                            <span>Complete Profile</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPublicProfileOpen(true)}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-5 text-xs font-semibold text-[#0E1012] transition hover:border-[#0E1012]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Public Profile</span>
                          </button>
                        </div>
                      </div>

                      {/* 7 Dashboard KPI Cards */}
                      <StatGrid
                        stats={[
                          {
                            label: 'Applications Submitted',
                            value: overview.applicationsSubmitted ?? applications.length,
                            icon: Inbox,
                            hint: 'Sample investor outreach',
                          },
                          {
                            label: 'Under Review',
                            value: overview.applicationsUnderReview ?? 1,
                            icon: Clock,
                            hint: 'Active diligence',
                          },
                          {
                            label: 'Shortlisted',
                            value: overview.shortlistedApplications ?? 1,
                            icon: CheckCircle2,
                            hint: 'Partner review stage',
                          },
                          {
                            label: 'Investor Connections',
                            value: overview.investorConnections ?? investors.length,
                            icon: Briefcase,
                            hint: 'Aligned ecosystem funds',
                          },
                          {
                            label: 'Upcoming Meetings',
                            value: overview.upcomingMeetings ?? meetings.length,
                            icon: Calendar,
                            hint: 'Scheduled calls',
                          },
                          {
                            label: 'Pending Assignments',
                            value: overview.pendingAssignments ?? 1,
                            icon: ClipboardList,
                            hint: 'Due from investors',
                          },
                          {
                            label: 'Offers Received',
                            value: overview.offersReceived ?? offers.length,
                            icon: FileText,
                            hint: 'Sample term sheets',
                          },
                        ]}
                      />

                      {/* Rich 2-Column Overview Grid */}
                      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                        {/* Application Progress */}
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                          <div className="flex items-center justify-between border-b border-[#ECECE6] pb-3.5">
                            <h2 className="text-base font-bold text-[#0E1012]">
                              Application Progress
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('applications')}
                              className="text-xs font-semibold text-[#2F3CC8] hover:underline"
                            >
                              View All
                            </button>
                          </div>
                          <div className="mt-4 space-y-4">
                            {applications.slice(0, 3).map((a) => {
                              const pct = applicationProgressPct(a.status);
                              return (
                                <div key={a.id} className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-[#0E1012]">
                                      {a.investor_org || a.investor_name}
                                    </span>
                                    <StatusBadge status={a.status} />
                                  </div>
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEFF5]">
                                    <div
                                      className="h-full rounded-full bg-[#3B49DF]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Upcoming Meetings */}
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                          <div className="flex items-center justify-between border-b border-[#ECECE6] pb-3.5">
                            <h2 className="text-base font-bold text-[#0E1012]">
                              Upcoming Meetings
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('meetings')}
                              className="text-xs font-semibold text-[#2F3CC8] hover:underline"
                            >
                              View All
                            </button>
                          </div>
                          <div className="mt-4 space-y-3">
                            {meetings.slice(0, 3).map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-[#ECECE6] bg-[#FCFCFA] p-3.5 text-xs"
                              >
                                <div>
                                  <p className="font-semibold text-[#0E1012]">{m.title}</p>
                                  <p className="mt-0.5 text-[#4E5258]">
                                    {m.organizer_name} ·{' '}
                                    {new Date(m.scheduled_at).toLocaleDateString()}
                                  </p>
                                </div>
                                <StatusBadge status={m.status} />
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Recommended Investors */}
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                          <div className="flex items-center justify-between border-b border-[#ECECE6] pb-3.5">
                            <h2 className="text-base font-bold text-[#0E1012]">
                              Recommended Investors
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('investors')}
                              className="text-xs font-semibold text-[#2F3CC8] hover:underline"
                            >
                              View All
                            </button>
                          </div>
                          <ul className="mt-3 divide-y divide-[#ECECE6] text-xs">
                            {investors.slice(0, 3).map((inv) => (
                              <li key={inv.id} className="flex items-center justify-between py-3">
                                <div>
                                  <p className="font-semibold text-[#0E1012]">{inv.name}</p>
                                  <p className="text-[#4E5258]">
                                    {inv.organization} · {inv.investmentRange}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('investors')}
                                  className="font-semibold text-[#2F3CC8] hover:underline"
                                >
                                  Connect
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Recommended Grants & Notifications */}
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                          <div className="flex items-center justify-between border-b border-[#ECECE6] pb-3.5">
                            <h2 className="flex items-center gap-2 text-base font-bold text-[#0E1012]">
                              <Bell className="h-4 w-4 text-[#3B49DF]" />
                              <span>Notifications &amp; Grants</span>
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('grants')}
                              className="text-xs font-semibold text-[#2F3CC8] hover:underline"
                            >
                              View Grants
                            </button>
                          </div>
                          <ul className="mt-3 divide-y divide-[#ECECE6] text-xs">
                            {notifications.slice(0, 3).map((n) => (
                              <li key={n.id} className="py-3">
                                <p className="font-semibold text-[#0E1012]">{n.title}</p>
                                <p className="mt-0.5 text-[#4E5258]">{n.body}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 02. MY STARTUP PROFILE */}
                  {activeTab === 'profile' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Company Record"
                        title="My Startup Profile"
                        description="Manage Kinetix AI Labs details, founding team, traction, and funding requirements."
                        actions={
                          <button
                            type="button"
                            onClick={() => setPublicProfileOpen(true)}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DCDCD4] bg-white px-4 text-xs font-semibold text-[#0E1012] hover:border-[#0E1012]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview Public Profile</span>
                          </button>
                        }
                      />

                      <form
                        onSubmit={handleSaveProfile}
                        className="space-y-5 rounded-2xl border border-[#DCDCD4] bg-white p-6 sm:p-8"
                      >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Startup Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={form.name}
                              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Website
                            </label>
                            <input
                              type="text"
                              value={form.website}
                              onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Industry *
                            </label>
                            <select
                              value={form.industry}
                              onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            >
                              {STARTUP_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Headquarters City *
                            </label>
                            <input
                              type="text"
                              required
                              value={form.headquarters}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, headquarters: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Founding Year
                            </label>
                            <input
                              type="text"
                              value={form.foundingYear}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, foundingYear: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Funding Stage
                            </label>
                            <select
                              value={form.fundingStage}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, fundingStage: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            >
                              {['Pre-Seed', 'Seed', 'Series A', 'Growth'].map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Founder Details
                            </label>
                            <input
                              type="text"
                              value={form.founderDetails}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, founderDetails: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Funding Requirements
                            </label>
                            <input
                              type="text"
                              value={form.fundingRequirements}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, fundingRequirements: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                            Detailed Company Description *
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={form.description}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, description: e.target.value }))
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Problem Statement
                            </label>
                            <textarea
                              rows={2}
                              value={form.problemStatement}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, problemStatement: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                              Solution &amp; Value Proposition
                            </label>
                            <textarea
                              rows={2}
                              value={form.solutionUvp}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, solutionUvp: e.target.value }))
                              }
                              className="mt-1.5 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECECE6] pt-4">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0E1012]">
                            <input
                              type="checkbox"
                              checked={form.dpiitRecognized}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, dpiitRecognized: e.target.checked }))
                              }
                              className="h-4 w-4 accent-[#2F3CC8]"
                            />
                            <span>DPIIT Startup India Recognized</span>
                          </label>

                          <button
                            type="submit"
                            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0E1012] px-6 text-sm font-semibold text-white transition hover:bg-[#3B49DF]"
                          >
                            Save Changes
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* 03. APPLICATIONS */}
                  {activeTab === 'applications' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Outreach & Pipeline"
                        title="Applications"
                        description="Track and manage your startup funding, investor, and incubation applications."
                        actions={
                          <button
                            type="button"
                            onClick={() => setActiveTab('investors')}
                            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2F3CC8] px-4 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>New Application</span>
                          </button>
                        }
                      />

                      <StatGrid
                        stats={[
                          { label: 'Total Applications', value: applications.length, icon: Inbox },
                          {
                            label: 'Under Review',
                            value: applications.filter((a) => a.status === 'Under Review').length,
                            icon: Clock,
                          },
                          {
                            label: 'Shortlisted',
                            value: applications.filter((a) => a.status === 'Shortlisted').length,
                            icon: CheckCircle2,
                          },
                          {
                            label: 'Approved',
                            value: applications.filter((a) =>
                              ['Accepted', 'Approved'].includes(a.status)
                            ).length,
                            icon: Award,
                          },
                        ]}
                      />

                      {/* Search & Status Filters */}
                      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCDCD4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="relative w-full sm:max-w-xs">
                          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                          <input
                            type="search"
                            value={appSearch}
                            onChange={(e) => setAppSearch(e.target.value)}
                            placeholder="Search investor or program..."
                            className="h-10 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] pr-3 pl-9 text-sm"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {APPLICATION_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setAppStatusFilter(st)}
                              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                appStatusFilter === st
                                  ? 'bg-[#2F3CC8] text-white'
                                  : 'border border-[#DCDCD4] bg-[#F8F8FA] text-[#4E5258] hover:text-[#0E1012]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>

                      {filteredApplications.length === 0 ? (
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-10 text-center">
                          <Inbox className="mx-auto h-8 w-8 text-[#6B7280]" />
                          <p className="mt-2 font-serif text-xl text-[#0E1012]">
                            No applications match your filter
                          </p>
                          <p className="mt-1 text-sm text-[#4E5258]">
                            Explore investors or reset your filters to view all sample applications.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {filteredApplications.map((a) => {
                            const pct = applicationProgressPct(a.status);
                            return (
                              <div
                                key={a.id}
                                className="rounded-2xl border border-[#DCDCD4] bg-white p-6 transition hover:border-[#3B49DF]/35"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <h3 className="text-base font-bold text-[#0E1012]">
                                      {a.investor_org || a.investor_name}
                                    </h3>
                                    <p className="mt-0.5 text-xs text-[#4E5258]">
                                      Partner: {a.investor_name || 'Investor Partner'} · Submitted{' '}
                                      {(a.created_at || a.createdAt || '').slice(0, 10) || 'Recent'}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge status={a.status} />
                                    <button
                                      type="button"
                                      onClick={() => setSelectedApp(a)}
                                      className="rounded-lg border border-[#DCDCD4] bg-[#F8F8FA] px-3 py-1.5 text-xs font-semibold text-[#0E1012] hover:border-[#3B49DF]"
                                    >
                                      View Details
                                    </button>
                                    {!['Accepted', 'Rejected', 'Withdrawn'].includes(a.status) && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          if (!getStoredToken()) {
                                            setWorkspace((prev) => ({
                                              ...(prev || {}),
                                              applications: (prev?.applications || []).map((item) =>
                                                item.id === a.id
                                                  ? { ...item, status: 'Withdrawn' }
                                                  : item
                                              ),
                                            }));
                                            notifyUser('Application withdrawn.');
                                            return;
                                          }
                                          await api.withdrawApplication(a.id);
                                          await loadWorkspace();
                                          notifyUser('Application withdrawn.');
                                        }}
                                        className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold text-[#4E5258] hover:text-red-600"
                                      >
                                        Withdraw
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="mt-4">
                                  <div className="flex justify-between text-[11px] font-semibold text-[#4E5258]">
                                    <span>Application Progress</span>
                                    <span>{pct}%</span>
                                  </div>
                                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFF5]">
                                    <div
                                      className="h-full rounded-full bg-[#3B49DF]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>

                                {a.info_request_message && (
                                  <div className="mt-4 rounded-xl border border-[#3B49DF]/30 bg-[#EEF0FC] p-3.5 text-xs">
                                    <p className="font-semibold text-[#2F3CC8]">
                                      Investor Requested Information: {a.info_request_message}
                                    </p>
                                    <form
                                      onSubmit={async (e) => {
                                        e.preventDefault();
                                        const txt = appReplyMap[a.id];
                                        if (!txt?.trim()) return;
                                        if (!getStoredToken()) {
                                          setWorkspace((prev) => ({
                                            ...(prev || {}),
                                            applications: (prev?.applications || []).map((item) =>
                                              item.id === a.id
                                                ? { ...item, founder_response_message: txt.trim() }
                                                : item
                                            ),
                                          }));
                                          setAppReplyMap((p) => ({ ...p, [a.id]: '' }));
                                          notifyUser('Response sent in workspace.');
                                          return;
                                        }
                                        await api.respondApplicationInfo(a.id, txt.trim());
                                        setAppReplyMap((p) => ({ ...p, [a.id]: '' }));
                                        await loadWorkspace();
                                        notifyUser('Response sent to investor.');
                                      }}
                                      className="mt-2.5 flex gap-2"
                                    >
                                      <input
                                        type="text"
                                        value={appReplyMap[a.id] || ''}
                                        onChange={(e) =>
                                          setAppReplyMap((p) => ({ ...p, [a.id]: e.target.value }))
                                        }
                                        placeholder="Write your response..."
                                        className="flex-1 rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs"
                                      />
                                      <button
                                        type="submit"
                                        className="rounded-lg bg-[#0E1012] px-3.5 py-1.5 text-xs font-semibold text-white"
                                      >
                                        Reply
                                      </button>
                                    </form>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 04. INVESTORS */}
                  {activeTab === 'investors' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Capital Discovery"
                        title="Investors"
                        description="Explore angel investors, syndicates, and venture funds aligned with your sector and stage."
                      />

                      <StatGrid
                        stats={[
                          { label: 'Featured Investors', value: investors.length, icon: Briefcase },
                          {
                            label: 'Angel Investors',
                            value: investors.filter((i) =>
                              (i.investorType || '').toLowerCase().includes('angel')
                            ).length,
                            icon: Users,
                          },
                          {
                            label: 'VC & Syndicates',
                            value: investors.filter((i) =>
                              !(i.investorType || '').toLowerCase().includes('angel')
                            ).length,
                            icon: Building2,
                          },
                          { label: 'Connected', value: applications.length, icon: CheckCircle2 },
                        ]}
                      />

                      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCDCD4] bg-white p-4 sm:grid-cols-12">
                        <input
                          type="text"
                          value={invSearch}
                          onChange={(e) => setInvSearch(e.target.value)}
                          placeholder="Search investors, sectors, or cities..."
                          className="h-10 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 text-sm sm:col-span-6"
                        />
                        <select
                          value={invStageFilter}
                          onChange={(e) => setInvStageFilter(e.target.value)}
                          className="h-10 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3 text-sm sm:col-span-3"
                        >
                          {['All', 'Pre-Seed', 'Seed', 'Series A', 'Growth'].map((st) => (
                            <option key={st} value={st}>
                              Stage: {st}
                            </option>
                          ))}
                        </select>
                        <select
                          value={invTypeFilter}
                          onChange={(e) => setInvTypeFilter(e.target.value)}
                          className="h-10 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3 text-sm sm:col-span-3"
                        >
                          {['All', 'Angel', 'VC', 'Syndicate'].map((t) => (
                            <option key={t} value={t}>
                              Type: {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                        {filteredInvestors.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex flex-col justify-between rounded-2xl border border-[#DCDCD4] bg-white p-6 transition hover:border-[#3B49DF]/40"
                          >
                            <div>
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="text-base font-bold text-[#0E1012]">{inv.name}</h3>
                                  <p className="text-xs font-medium text-[#3B49DF]">
                                    {inv.organization} · {inv.investorType} · {inv.location}
                                  </p>
                                </div>
                                <span className="rounded-full bg-[#F4F4F0] px-2.5 py-1 font-mono text-[11px] font-semibold">
                                  {inv.investmentRange}
                                </span>
                              </div>
                              <p className="mt-2.5 text-sm leading-relaxed text-[#4E5258]">
                                {inv.bio}
                              </p>
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {(inv.preferredIndustries || []).map((ind) => (
                                  <span
                                    key={ind}
                                    className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]"
                                  >
                                    {ind}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="mt-5 flex flex-wrap gap-2 border-t border-[#ECECE6] pt-4">
                              <button
                                type="button"
                                onClick={() => setSelectedInvestor(inv)}
                                className="rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E1012] hover:border-[#0E1012]"
                              >
                                View Details
                              </button>
                              <button
                                type="button"
                                onClick={() => setApplyingInvestorId(inv.id)}
                                className="rounded-lg bg-[#2F3CC8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                              >
                                Apply / Connect
                              </button>
                            </div>

                            {applyingInvestorId === inv.id && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (!getStoredToken()) {
                                    const newApp = {
                                      id: `demo-app-${Date.now()}`,
                                      investor_id: inv.id,
                                      investor_name: inv.name,
                                      investor_org: inv.organization || '',
                                      status: 'Under Review',
                                      pitch_note: pitchNote,
                                      created_at: new Date().toISOString(),
                                    };
                                    setWorkspace((prev) => ({
                                      ...(prev || {}),
                                      applications: [newApp, ...(prev?.applications || [])],
                                      overview: {
                                        ...(prev?.overview || {}),
                                        applicationsSubmitted:
                                          (prev?.overview?.applicationsSubmitted || 0) + 1,
                                      },
                                    }));
                                    setPitchNote('');
                                    setApplyingInvestorId('');
                                    notifyUser('Application submitted in workspace.');
                                    return;
                                  }
                                  await api.applyToInvestor({ investorUserId: inv.id, pitchNote });
                                  setPitchNote('');
                                  setApplyingInvestorId('');
                                  await loadWorkspace();
                                  notifyUser('Application submitted cleanly.');
                                }}
                                className="mt-4 space-y-2.5 border-t border-[#ECECE6] pt-3"
                              >
                                <textarea
                                  rows={2}
                                  required
                                  value={pitchNote}
                                  onChange={(e) => setPitchNote(e.target.value)}
                                  placeholder="Explain startup-investor fit..."
                                  className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] p-3 text-xs"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="submit"
                                    className="rounded-lg bg-[#0E1012] px-4 py-1.5 text-xs font-semibold text-white"
                                  >
                                    Submit Application
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setApplyingInvestorId('')}
                                    className="text-xs text-[#4E5258]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 05. GRANTS */}
                  {activeTab === 'grants' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Non-Dilutive Capital"
                        title="Grants"
                        description="Explore government grants, institutional schemes, and incubator funding pathways."
                      />

                      <StatGrid
                        stats={[
                          { label: 'Available Grants', value: grants.length, icon: Award },
                          {
                            label: 'Matching Fit',
                            value: grantsWithEligibility.filter((g) => g.likelyFit).length,
                            icon: CheckCircle2,
                          },
                          { label: 'Saved Grants', value: savedGrantIds.length, icon: Bookmark },
                          {
                            label: 'Tracked Applications',
                            value: grantApplications.length,
                            icon: Inbox,
                          },
                        ]}
                      />

                      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCDCD4] bg-white p-4 sm:flex-row">
                        <input
                          type="text"
                          value={grantSearch}
                          onChange={(e) => setGrantSearch(e.target.value)}
                          placeholder="Search grants, ministries, or sectors..."
                          className="h-10 flex-1 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 text-sm"
                        />
                        <select
                          value={grantTrackFilter}
                          onChange={(e) => setGrantTrackFilter(e.target.value)}
                          className="h-10 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3 text-sm"
                        >
                          {['All', 'Government', 'Private', 'Incubator'].map((t) => (
                            <option key={t} value={t}>
                              Category: {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-4">
                        {grantsWithEligibility.map((g) => {
                          const isSaved = savedGrantIds.includes(g.id);
                          return (
                            <div
                              key={g.id}
                              className="rounded-2xl border border-[#DCDCD4] bg-white p-6"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="max-w-2xl">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8]">
                                      {g.likelyFit ? 'Likely Fit' : g.dpiitNote}
                                    </span>
                                    <span className="font-mono text-xs text-[#4E5258]">
                                      {g.funding_amount || g.description}
                                    </span>
                                  </div>
                                  <h3 className="mt-2 font-serif text-xl text-[#0E1012]">
                                    {g.title}
                                  </h3>
                                  <p className="text-xs font-medium text-[#4E5258]">
                                    {g.provider} · {g.location_restriction || 'India'}
                                    {g.deadline ? ` · Deadline: ${g.deadline}` : ''}
                                  </p>
                                  <p className="mt-2 text-sm text-[#4E5258]">{g.eligibility}</p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedGrant(g)}
                                    className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold"
                                  >
                                    View Details
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!getStoredToken()) {
                                        setWorkspace((prev) => {
                                          const cur = prev?.savedGrantIds || [];
                                          const next = isSaved
                                            ? cur.filter((id) => id !== g.id)
                                            : [...cur, g.id];
                                          return { ...(prev || {}), savedGrantIds: next };
                                        });
                                        return;
                                      }
                                      if (isSaved) await api.unsaveGrant(g.id);
                                      else await api.saveGrant(g.id);
                                      await loadWorkspace();
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                      isSaved
                                        ? 'border-[#3B49DF] bg-[#EEF0FC] text-[#3B49DF]'
                                        : 'border-[#DCDCD4] bg-white text-[#0E1012]'
                                    }`}
                                  >
                                    <Bookmark className="h-3.5 w-3.5" />
                                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setApplyingGrantId(g.id)}
                                    className="rounded-lg bg-[#0E1012] px-3.5 py-1.5 text-xs font-semibold text-white"
                                  >
                                    Apply Now
                                  </button>
                                </div>
                              </div>

                              {applyingGrantId === g.id && (
                                <form
                                  onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (!getStoredToken()) {
                                      setWorkspace((prev) => ({
                                        ...(prev || {}),
                                        grantApplications: [
                                          {
                                            id: `demo-gapp-${Date.now()}`,
                                            grantId: g.id,
                                            grantTitle: g.title,
                                            statement: grantStatement,
                                            status: 'Tracked',
                                            createdAt: new Date().toISOString(),
                                          },
                                          ...(prev?.grantApplications || []),
                                        ],
                                      }));
                                      setGrantStatement('');
                                      setGrantDocId(null);
                                      setApplyingGrantId('');
                                      notifyUser('Grant application tracked.');
                                      return;
                                    }
                                    await api.applyToGrant(g.id, {
                                      statement: grantStatement,
                                      documentId: grantDocId,
                                    });
                                    setGrantStatement('');
                                    setGrantDocId(null);
                                    setApplyingGrantId('');
                                    await loadWorkspace();
                                    notifyUser('Grant application tracked.');
                                  }}
                                  className="mt-4 space-y-2.5 border-t border-[#ECECE6] pt-3"
                                >
                                  <textarea
                                    rows={2}
                                    required
                                    value={grantStatement}
                                    onChange={(e) => setGrantStatement(e.target.value)}
                                    placeholder="Outline your eligibility and milestone plan..."
                                    className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] p-3 text-xs"
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="submit"
                                      className="rounded-lg bg-[#2F3CC8] px-4 py-1.5 text-xs font-semibold text-white"
                                    >
                                      Confirm Track
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setApplyingGrantId('')}
                                      className="text-xs text-[#4E5258]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 06. MENTORS & EXPERTS */}
                  {activeTab === 'network' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Advisory & Operators"
                        title="Mentors & Experts"
                        description="Connect with startup mentors, legal, finance, and technology specialists."
                      />

                      <StatGrid
                        stats={[
                          {
                            label: 'Total Advisors',
                            value: mentors.length + experts.length,
                            icon: Users,
                          },
                          { label: 'Mentors', value: mentors.length, icon: Sparkles },
                          { label: 'Domain Experts', value: experts.length, icon: Award },
                          {
                            label: 'Session Requests',
                            value: mentorshipRequests.length,
                            icon: MessageSquare,
                          },
                        ]}
                      />

                      <div className="space-y-3 rounded-2xl border border-[#DCDCD4] bg-white p-4">
                        <input
                          type="text"
                          value={networkSearch}
                          onChange={(e) => setNetworkSearch(e.target.value)}
                          placeholder="Search mentors and domain experts..."
                          className="h-10 w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 text-sm"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {NETWORK_CATEGORIES.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNetworkCat(c)}
                              className={`rounded-full px-3 py-1 text-xs font-medium ${
                                networkCat === c
                                  ? 'bg-[#0E1012] text-white'
                                  : 'border border-[#DCDCD4] bg-[#F8F8FA] text-[#0E1012]'
                              }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {networkList.map((person) => (
                          <div
                            key={person.id}
                            className="flex flex-col justify-between rounded-2xl border border-[#DCDCD4] bg-white p-6"
                          >
                            <div>
                              <span className="rounded-full bg-[#EEF0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F3CC8] uppercase">
                                {person._type}
                                {person.category ? ` · ${person.category}` : ''}
                              </span>
                              <h3 className="mt-2.5 text-base font-bold text-[#0E1012]">
                                {person.name}
                              </h3>
                              <p className="text-xs font-medium text-[#3B49DF]">
                                {person.organization}
                              </p>
                              <p className="mt-2 text-xs font-semibold text-[#0E1012]">
                                {person.expertise}
                              </p>
                              <p className="mt-1 text-sm text-[#4E5258]">
                                {person.bio || person.availability}
                              </p>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#ECECE6] pt-4">
                              <button
                                type="button"
                                onClick={() => setSelectedPerson(person)}
                                className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold"
                              >
                                View Profile
                              </button>
                              <button
                                type="button"
                                onClick={() => setRequestTarget(person)}
                                className="rounded-lg bg-[#2F3CC8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                              >
                                Request Mentorship
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {requestTarget && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!getStoredToken()) {
                              setWorkspace((prev) => ({
                                ...(prev || {}),
                                mentorshipRequests: [
                                  {
                                    id: `demo-mreq-${Date.now()}`,
                                    target_name: requestTarget.name,
                                    target_type: requestTarget._type,
                                    topic: reqTopic,
                                    status: 'Requested (Demo)',
                                    created_at: new Date().toISOString(),
                                  },
                                  ...(prev?.mentorshipRequests || []),
                                ],
                              }));
                              setRequestTarget(null);
                              setReqTopic('');
                              setReqDetails('');
                              notifyUser('Mentorship request submitted.');
                              return;
                            }
                            await api.requestNetworkSession({
                              targetType: requestTarget._type,
                              targetId: requestTarget.id,
                              topic: reqTopic,
                              requirements: reqDetails,
                              preferredTime: reqTime,
                            });
                            setRequestTarget(null);
                            setReqTopic('');
                            setReqDetails('');
                            await loadWorkspace();
                            notifyUser('Session request submitted.');
                          }}
                          className="space-y-3 rounded-2xl border border-[#2F3CC8] bg-white p-6"
                        >
                          <h3 className="font-serif text-xl text-[#0E1012]">
                            Request {requestTarget._type} session with {requestTarget.name}
                          </h3>
                          <input
                            type="text"
                            required
                            value={reqTopic}
                            onChange={(e) => setReqTopic(e.target.value)}
                            placeholder="Topic *"
                            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                          />
                          <textarea
                            rows={2}
                            value={reqDetails}
                            onChange={(e) => setReqDetails(e.target.value)}
                            placeholder="Specific questions or context..."
                            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                          />
                          <input
                            type="text"
                            value={reqTime}
                            onChange={(e) => setReqTime(e.target.value)}
                            placeholder="Preferred time slot"
                            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="rounded-lg bg-[#0E1012] px-4 py-2 text-xs font-semibold text-white"
                            >
                              Send Request
                            </button>
                            <button
                              type="button"
                              onClick={() => setRequestTarget(null)}
                              className="text-xs text-[#4E5258]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* 07. ASSIGNMENTS */}
                  {activeTab === 'assignments' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Diligence & Milestones"
                        title="Assignments"
                        description="Complete due-diligence tasks and milestone submissions requested by investors."
                      />

                      <StatGrid
                        stats={[
                          { label: 'Total Assignments', value: assignments.length, icon: ClipboardList },
                          {
                            label: 'Pending',
                            value: assignments.filter((a) => a.status === 'Pending').length,
                            icon: Clock,
                          },
                          {
                            label: 'In Progress',
                            value: assignments.filter((a) => a.status === 'In Progress').length,
                            icon: Sparkles,
                          },
                          {
                            label: 'Completed',
                            value: assignments.filter((a) =>
                              ['Submitted', 'Completed', 'Approved'].includes(a.status)
                            ).length,
                            icon: CheckCircle2,
                          },
                        ]}
                      />

                      {assignments.length === 0 ? (
                        <div className="rounded-2xl border border-[#DCDCD4] bg-white p-8 text-center text-sm text-[#4E5258]">
                          No assignments received yet.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {assignments.map((asg) => (
                            <div
                              key={asg.id}
                              className="rounded-2xl border border-[#DCDCD4] bg-white p-6"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-base font-bold text-[#0E1012]">{asg.title}</h3>
                                  <p className="text-xs text-[#4E5258]">
                                    From {asg.investor_org || asg.investor_name} · Priority:{' '}
                                    {asg.priority} · Due {asg.due_date}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <StatusBadge status={asg.status} />
                                  <button
                                    type="button"
                                    onClick={() => setSelectedAssignment(asg)}
                                    className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold"
                                  >
                                    View Assignment
                                  </button>
                                </div>
                              </div>

                              <p className="mt-2.5 text-sm text-[#4E5258]">{asg.description}</p>
                              {asg.instructions && (
                                <p className="mt-1.5 text-xs text-[#4E5258]">
                                  <strong>Instructions:</strong> {asg.instructions}
                                </p>
                              )}

                              <div className="mt-4 space-y-2.5 border-t border-[#ECECE6] pt-4">
                                <textarea
                                  rows={2}
                                  value={asgNotesMap[asg.id] ?? (asg.submission_notes || '')}
                                  onChange={(e) =>
                                    setAsgNotesMap((prev) => ({
                                      ...prev,
                                      [asg.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Write your submission notes..."
                                  className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] p-3 text-xs"
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <input
                                    type="file"
                                    onChange={async (e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      const up = await handleUploadDoc(
                                        f,
                                        'assignment_submission',
                                        false
                                      );
                                      if (up) setAsgDocMap((prev) => ({ ...prev, [asg.id]: up.id }));
                                    }}
                                    className="text-xs text-[#4E5258]"
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!getStoredToken()) {
                                        setWorkspace((prev) => ({
                                          ...(prev || {}),
                                          assignments: (prev?.assignments || []).map((item) =>
                                            item.id === asg.id
                                              ? {
                                                  ...item,
                                                  status: 'Submitted',
                                                  submission_notes:
                                                    asgNotesMap[asg.id] ||
                                                    item.submission_notes ||
                                                    'Submitted',
                                                }
                                              : item
                                          ),
                                        }));
                                        notifyUser('Assignment submitted.');
                                        return;
                                      }
                                      await api.submitAssignment(asg.id, {
                                        submissionNotes: asgNotesMap[asg.id] || '',
                                        submissionDocId: asgDocMap[asg.id] || null,
                                      });
                                      await loadWorkspace();
                                      notifyUser('Assignment submitted.');
                                    }}
                                    className="rounded-lg bg-[#0E1012] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                                  >
                                    Submit Work
                                  </button>
                                </div>
                              </div>

                              <div className="mt-3 border-t border-[#ECECE6] pt-3">
                                {(asg.comments || []).map((c) => (
                                  <p key={c.id} className="mb-1 text-xs text-[#4E5258]">
                                    <strong className="text-[#0E1012]">{c.author_name}:</strong>{' '}
                                    {c.comment}
                                  </p>
                                ))}
                                <form
                                  onSubmit={async (e) => {
                                    e.preventDefault();
                                    const txt = asgCommentMap[asg.id];
                                    if (!txt?.trim()) return;
                                    if (!getStoredToken()) {
                                      setWorkspace((prev) => ({
                                        ...(prev || {}),
                                        assignments: (prev?.assignments || []).map((item) =>
                                          item.id === asg.id
                                            ? {
                                                ...item,
                                                comments: [
                                                  ...(item.comments || []),
                                                  {
                                                    id: `c-${Date.now()}`,
                                                    author_name: user?.full_name || 'Founder',
                                                    comment: txt.trim(),
                                                  },
                                                ],
                                              }
                                            : item
                                        ),
                                      }));
                                      setAsgCommentMap((p) => ({ ...p, [asg.id]: '' }));
                                      return;
                                    }
                                    await api.addAssignmentComment(asg.id, txt.trim());
                                    setAsgCommentMap((p) => ({ ...p, [asg.id]: '' }));
                                    await loadWorkspace();
                                  }}
                                  className="mt-2 flex gap-2"
                                >
                                  <input
                                    type="text"
                                    value={asgCommentMap[asg.id] || ''}
                                    onChange={(e) =>
                                      setAsgCommentMap((p) => ({ ...p, [asg.id]: e.target.value }))
                                    }
                                    placeholder="Ask investor a question..."
                                    className="flex-1 rounded-lg border border-[#DCDCD4] bg-[#F8F8FA] px-3 py-1.5 text-xs"
                                  />
                                  <button
                                    type="submit"
                                    className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold"
                                  >
                                    Comment
                                  </button>
                                </form>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 08. MEETINGS */}
                  {activeTab === 'meetings' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Schedule & Calls"
                        title="Meetings"
                        description="Manage investor pitch meetings, mentor sessions, and upcoming calendar invites."
                        actions={
                          <button
                            type="button"
                            onClick={() => setScheduleMeetingOpen(true)}
                            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2F3CC8] px-4 text-xs font-semibold text-white hover:bg-[#3B49DF]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Schedule Meeting</span>
                          </button>
                        }
                      />

                      <StatGrid
                        stats={[
                          { label: 'Total Meetings', value: meetings.length, icon: Calendar },
                          {
                            label: 'Upcoming',
                            value: meetings.filter((m) => m.status === 'Accepted').length,
                            icon: CheckCircle2,
                          },
                          {
                            label: 'Pending Requests',
                            value: meetings.filter((m) => m.status === 'Pending').length,
                            icon: Clock,
                          },
                          {
                            label: 'Completed',
                            value: meetings.filter((m) => m.status === 'Completed').length,
                            icon: Award,
                          },
                        ]}
                      />

                      <div className="space-y-4">
                        {meetings.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-2xl border border-[#DCDCD4] bg-white p-6"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <h3 className="text-base font-bold text-[#0E1012]">{m.title}</h3>
                                <p className="mt-0.5 text-xs text-[#4E5258]">
                                  Organizer: {m.organizer_name} ·{' '}
                                  {new Date(m.scheduled_at).toLocaleString()} ({m.duration_minutes}{' '}
                                  min · {m.timezone})
                                </p>
                                {m.agenda && (
                                  <p className="mt-2 text-sm text-[#4E5258]">{m.agenda}</p>
                                )}
                              </div>
                              <StatusBadge status={m.status} />
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#ECECE6] pt-4">
                              <button
                                type="button"
                                onClick={() => setSelectedMeeting(m)}
                                className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold"
                              >
                                View Details
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!getStoredToken()) {
                                    setWorkspace((prev) => ({
                                      ...(prev || {}),
                                      meetings: (prev?.meetings || []).map((item) =>
                                        item.id === m.id ? { ...item, status: 'Accepted' } : item
                                      ),
                                    }));
                                    notifyUser('Meeting accepted.');
                                    return;
                                  }
                                  await api.respondMeetingFounder(m.id, { status: 'Accepted' });
                                  await loadWorkspace();
                                }}
                                className="rounded-lg bg-[#2F3CC8] px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!getStoredToken()) {
                                    setWorkspace((prev) => ({
                                      ...(prev || {}),
                                      meetings: (prev?.meetings || []).map((item) =>
                                        item.id === m.id
                                          ? { ...item, status: 'Reschedule Requested' }
                                          : item
                                      ),
                                    }));
                                    notifyUser('Reschedule requested.');
                                    return;
                                  }
                                  await api.respondMeetingFounder(m.id, {
                                    status: 'Reschedule Requested',
                                    rescheduleNote: 'Requested alternate slot',
                                  });
                                  await loadWorkspace();
                                }}
                                className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!getStoredToken()) {
                                    setWorkspace((prev) => ({
                                      ...(prev || {}),
                                      meetings: (prev?.meetings || []).map((item) =>
                                        item.id === m.id ? { ...item, status: 'Declined' } : item
                                      ),
                                    }));
                                    notifyUser('Meeting declined.');
                                    return;
                                  }
                                  await api.respondMeetingFounder(m.id, { status: 'Declined' });
                                  await loadWorkspace();
                                }}
                                className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold text-[#4E5258]"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 09. OFFER LETTERS */}
                  {activeTab === 'offers' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Term Sheets & Proposals"
                        title="Offer Letters"
                        description="Review investment proposals, inspect terms, and download offer summaries."
                      />

                      <StatGrid
                        stats={[
                          { label: 'Received Offers', value: offers.length, icon: FileText },
                          {
                            label: 'Pending Review',
                            value: offers.filter((o) => o.status === 'Sent').length,
                            icon: Clock,
                          },
                          {
                            label: 'Accepted',
                            value: offers.filter((o) => o.status === 'Accepted').length,
                            icon: CheckCircle2,
                          },
                          {
                            label: 'Declined / Expired',
                            value: offers.filter((o) =>
                              ['Declined', 'Expired'].includes(o.status)
                            ).length,
                            icon: AlertTriangle,
                          },
                        ]}
                      />

                      <div className="space-y-4">
                        {offers.map((o) => (
                          <div
                            key={o.id}
                            className="rounded-2xl border border-[#DCDCD4] bg-white p-6"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <h3 className="text-base font-bold text-[#0E1012]">
                                  {o.investor_org || o.investor_name} — {o.currency}{' '}
                                  {o.proposed_amount} ({o.instrument_type})
                                </h3>
                                <p className="mt-0.5 text-xs text-[#4E5258]">
                                  Received {o.offer_date} · Expires {o.expiry_date} ·{' '}
                                  {o.investor_email}
                                </p>
                                <p className="mt-2.5 text-sm text-[#4E5258]">
                                  {o.terms_and_conditions}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={o.status} />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewOfferId((p) => (p === o.id ? null : o.id))
                                  }
                                  className="rounded-lg border border-[#DCDCD4] bg-[#F8F8FA] px-3 py-1.5 text-xs font-semibold"
                                >
                                  {previewOfferId === o.id ? 'Hide Preview' : 'Preview'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const text = `TERM SHEET SUMMARY\n\nInvestor: ${o.investor_org || o.investor_name}\nAmount: ${o.currency} ${o.proposed_amount}\nInstrument: ${o.instrument_type}\nStatus: ${o.status}\nTerms:\n${o.terms_and_conditions}`;
                                    const blob = new Blob([text], {
                                      type: 'text/plain;charset=utf-8',
                                    });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${o.id}-offer.txt`;
                                    document.body.appendChild(a);
                                    a.click();
                                    a.remove();
                                    URL.revokeObjectURL(url);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] bg-white px-3 py-1.5 text-xs font-semibold"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Download</span>
                                </button>
                              </div>
                            </div>

                            {previewOfferId === o.id && (
                              <div className="mt-4 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] p-5 text-xs leading-relaxed">
                                <p className="font-mono text-[10.5px] font-semibold text-[#3B49DF] uppercase">
                                  Term Sheet Preview
                                </p>
                                <p className="mt-1.5 font-semibold text-[#0E1012]">
                                  {o.valuation || 'Valuation TBD'} · {o.equity_terms}
                                </p>
                                <p className="mt-1.5 text-[#4E5258]">{o.terms_and_conditions}</p>
                              </div>
                            )}

                            {!['Accepted', 'Declined', 'Withdrawn', 'Expired'].includes(o.status) && (
                              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#ECECE6] pt-4">
                                {acceptingOfferId === o.id ? (
                                  <form
                                    onSubmit={async (e) => {
                                      e.preventDefault();
                                      if (!getStoredToken()) {
                                        setWorkspace((prev) => ({
                                          ...(prev || {}),
                                          offers: (prev?.offers || []).map((item) =>
                                            item.id === o.id
                                              ? { ...item, status: 'Accepted' }
                                              : item
                                          ),
                                        }));
                                        setAcceptingOfferId(null);
                                        notifyUser('Offer proposal accepted.');
                                        return;
                                      }
                                      await api.respondOfferFounder(o.id, {
                                        action: 'accept',
                                        founderSignatureName: founderSignature,
                                        responseNote: offerResponseNote,
                                      });
                                      setAcceptingOfferId(null);
                                      await loadWorkspace();
                                    }}
                                    className="flex w-full flex-wrap gap-2"
                                  >
                                    <input
                                      type="text"
                                      required
                                      value={founderSignature}
                                      onChange={(e) => setFounderSignature(e.target.value)}
                                      placeholder="Your full name to confirm"
                                      className="flex-1 rounded-lg border border-[#DCDCD4] bg-[#F8F8FA] px-3 py-1.5 text-xs"
                                    />
                                    <button
                                      type="submit"
                                      className="rounded-lg bg-[#2F3CC8] px-4 py-1.5 text-xs font-semibold text-white"
                                    >
                                      Confirm Accept
                                    </button>
                                  </form>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setAcceptingOfferId(o.id)}
                                      className="rounded-lg bg-[#2F3CC8] px-3.5 py-1.5 text-xs font-semibold text-white"
                                    >
                                      Accept Proposal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setWorkspace((prev) => ({
                                          ...(prev || {}),
                                          offers: (prev?.offers || []).map((item) =>
                                            item.id === o.id
                                              ? { ...item, status: 'Declined' }
                                              : item
                                          ),
                                        }));
                                        notifyUser('Offer declined.');
                                      }}
                                      className="rounded-lg border border-[#DCDCD4] px-3.5 py-1.5 text-xs font-semibold text-[#4E5258]"
                                    >
                                      Decline
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 10. DOCUMENTS */}
                  {activeTab === 'documents' && (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Data Room"
                        title="Documents"
                        description="Upload and organize pitch decks, financials, incorporation filings, and certificates."
                      />

                      <StatGrid
                        stats={[
                          { label: 'Total Documents', value: documents.length, icon: FolderOpen },
                          {
                            label: 'Pitch Decks',
                            value: documents.filter((d) => d.category === 'pitch_deck').length,
                            icon: FileText,
                          },
                          {
                            label: 'Compliance & DPIIT',
                            value: documents.filter((d) =>
                              ['dpiit_certificate', 'incorporation'].includes(d.category)
                            ).length,
                            icon: CheckCircle2,
                          },
                          {
                            label: 'Financials',
                            value: documents.filter((d) => d.category === 'financials').length,
                            icon: Briefcase,
                          },
                        ]}
                      />

                      <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                        <h2 className="font-serif text-xl text-[#0E1012]">Upload Document</h2>
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <select
                            value={uploadCat}
                            onChange={(e) => setUploadCat(e.target.value)}
                            className="h-10 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3 text-xs font-semibold"
                          >
                            {DOCUMENT_CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#2F3CC8] px-4 text-xs font-semibold text-white hover:bg-[#3B49DF]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Select &amp; Upload File</span>
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadDoc(f, uploadCat);
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#DCDCD4] bg-white p-6">
                        <h2 className="font-serif text-xl text-[#0E1012]">Document Vault</h2>
                        {documents.length === 0 ? (
                          <p className="mt-3 text-sm text-[#4E5258]">No documents uploaded yet.</p>
                        ) : (
                          <ul className="mt-3 divide-y divide-[#ECECE6]">
                            {documents.map((d) => (
                              <li
                                key={d.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                              >
                                <div>
                                  <p className="font-semibold text-[#0E1012]">
                                    {d.original_name || d.originalName || 'Document'}
                                  </p>
                                  <p className="text-xs text-[#4E5258]">
                                    {d.category} ·{' '}
                                    {Math.round((d.size_bytes || d.sizeBytes || 0) / 1024)} KB ·
                                    Uploaded {(d.uploaded_at || '').slice(0, 10) || 'Recent'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      notifyUser(
                                        `${d.original_name || d.originalName} (${d.category}) ready.`
                                      )
                                    }
                                    className="rounded-lg border border-[#DCDCD4] px-3 py-1.5 text-xs font-semibold text-[#2F3CC8]"
                                  >
                                    View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteDocTarget(d)}
                                    aria-label={`Delete ${d.original_name || d.originalName}`}
                                    className="rounded-lg border border-[#DCDCD4] p-1.5 text-[#4E5258] hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 11. STUDYLF AI */}
                  {activeTab === 'ai' && (
                    <StudylfAiPanel
                      userRole="founder"
                      startups={startup ? [startup] : []}
                      applications={applications}
                      initialStartupId={startup?.id || ''}
                      onRefreshWorkspace={loadWorkspace}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Modals for Details & Actions */}
      <DetailModal
        open={publicProfileOpen}
        onClose={() => setPublicProfileOpen(false)}
        subtitle="Public Startup Preview"
        title={startup?.name || 'Kinetix AI Labs'}
      >
        <div className="space-y-4 text-sm text-[#4E5258]">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[#EEF0FC] px-3 py-1 text-xs font-semibold text-[#2F3CC8]">
              {startup?.industry}
            </span>
            <span className="rounded-full bg-[#F4F4F0] px-3 py-1 text-xs font-semibold text-[#0E1012]">
              {startup?.fundingStage} · {startup?.headquarters}
            </span>
          </div>
          <p>{startup?.description}</p>
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#ECECE6] bg-[#F8F8FA] p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase">Founders</p>
              <p className="font-semibold text-[#0E1012]">{startup?.founders}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase">Funding Target</p>
              <p className="font-semibold text-[#0E1012]">{startup?.fundingRequirements}</p>
            </div>
          </div>
        </div>
      </DetailModal>

      <DetailModal
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        subtitle="Application Details"
        title={selectedApp?.investor_org || selectedApp?.investor_name || 'Application'}
      >
        {selectedApp && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <StatusBadge status={selectedApp.status} />
            <p>
              <strong>Partner:</strong> {selectedApp.investor_name}
            </p>
            <p>
              <strong>Submitted:</strong> {(selectedApp.created_at || '').slice(0, 10) || 'Recent'}
            </p>
            <p>
              <strong>Pitch Note:</strong> {selectedApp.pitch_note || 'Standard founder pitch.'}
            </p>
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(selectedInvestor)}
        onClose={() => setSelectedInvestor(null)}
        subtitle="Investor Profile"
        title={selectedInvestor?.name || 'Investor'}
      >
        {selectedInvestor && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <p className="font-semibold text-[#3B49DF]">
              {selectedInvestor.organization} · {selectedInvestor.investorType}
            </p>
            <p>{selectedInvestor.bio}</p>
            <p>
              <strong>Ticket Size:</strong> {selectedInvestor.investmentRange}
            </p>
            <p>
              <strong>Stages:</strong> {(selectedInvestor.investmentStages || []).join(', ')}
            </p>
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(selectedGrant)}
        onClose={() => setSelectedGrant(null)}
        subtitle="Grant & Scheme Details"
        title={selectedGrant?.title || 'Grant'}
      >
        {selectedGrant && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <p className="font-semibold text-[#0E1012]">{selectedGrant.provider}</p>
            <p>{selectedGrant.description}</p>
            <p>
              <strong>Eligibility:</strong> {selectedGrant.eligibility}
            </p>
            {selectedGrant.official_website && (
              <a
                href={selectedGrant.official_website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#2F3CC8] hover:underline"
              >
                <span>Visit Official Portal</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(selectedPerson)}
        onClose={() => setSelectedPerson(null)}
        subtitle="Advisor Profile"
        title={selectedPerson?.name || 'Advisor'}
      >
        {selectedPerson && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <p className="font-semibold text-[#3B49DF]">{selectedPerson.organization}</p>
            <p>
              <strong>Expertise:</strong> {selectedPerson.expertise}
            </p>
            <p>{selectedPerson.bio || selectedPerson.availability}</p>
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(selectedAssignment)}
        onClose={() => setSelectedAssignment(null)}
        subtitle="Assignment Details"
        title={selectedAssignment?.title || 'Assignment'}
      >
        {selectedAssignment && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <StatusBadge status={selectedAssignment.status} />
            <p>{selectedAssignment.description}</p>
            <p>
              <strong>Instructions:</strong> {selectedAssignment.instructions}
            </p>
            <p>
              <strong>Due Date:</strong> {selectedAssignment.due_date}
            </p>
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(selectedMeeting)}
        onClose={() => setSelectedMeeting(null)}
        subtitle="Meeting Details"
        title={selectedMeeting?.title || 'Meeting'}
      >
        {selectedMeeting && (
          <div className="space-y-3 text-sm text-[#4E5258]">
            <StatusBadge status={selectedMeeting.status} />
            <p>
              <strong>Organizer:</strong> {selectedMeeting.organizer_name}
            </p>
            <p>
              <strong>Time:</strong> {new Date(selectedMeeting.scheduled_at).toLocaleString()}
            </p>
            <p>{selectedMeeting.agenda}</p>
          </div>
        )}
      </DetailModal>

      <DetailModal
        open={scheduleMeetingOpen}
        onClose={() => setScheduleMeetingOpen(false)}
        subtitle="Calendar"
        title="Schedule Meeting"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const scheduledIso = meetingDraft.date
              ? new Date(`${meetingDraft.date}T${meetingDraft.time || '11:00'}`).toISOString()
              : new Date(Date.now() + 86400000).toISOString();
            const newMtg = {
              id: `demo-mtg-${Date.now()}`,
              title: meetingDraft.title || 'Founder Sync',
              organizer_name: meetingDraft.organizer_name || 'Investor Partner',
              scheduled_at: scheduledIso,
              duration_minutes: 30,
              timezone: 'Asia/Kolkata (IST)',
              agenda: meetingDraft.agenda,
              status: 'Accepted',
              isDemo: true,
            };
            setWorkspace((prev) => ({
              ...(prev || {}),
              meetings: [newMtg, ...(prev?.meetings || [])],
            }));
            setScheduleMeetingOpen(false);
            setMeetingDraft({ title: '', organizer_name: '', date: '', time: '11:00', agenda: '' });
            notifyUser('Meeting scheduled in workspace.');
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={meetingDraft.title}
            onChange={(e) => setMeetingDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="Meeting title *"
            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            value={meetingDraft.organizer_name}
            onChange={(e) => setMeetingDraft((d) => ({ ...d, organizer_name: e.target.value }))}
            placeholder="Participant / Investor name"
            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={meetingDraft.date}
              onChange={(e) => setMeetingDraft((d) => ({ ...d, date: e.target.value }))}
              className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              type="time"
              value={meetingDraft.time}
              onChange={(e) => setMeetingDraft((d) => ({ ...d, time: e.target.value }))}
              className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
            />
          </div>
          <textarea
            rows={2}
            value={meetingDraft.agenda}
            onChange={(e) => setMeetingDraft((d) => ({ ...d, agenda: e.target.value }))}
            placeholder="Meeting agenda..."
            className="w-full rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#2F3CC8] py-2.5 text-sm font-semibold text-white hover:bg-[#3B49DF]"
          >
            Confirm Meeting
          </button>
        </form>
      </DetailModal>

      <DetailModal
        open={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        subtitle="Confirm Action"
        title="Delete Document"
      >
        {deleteDocTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#4E5258]">
              Are you sure you want to remove{' '}
              <strong className="text-[#0E1012]">
                {deleteDocTarget.original_name || deleteDocTarget.originalName}
              </strong>{' '}
              from your workspace?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDocTarget(null)}
                className="rounded-lg border border-[#DCDCD4] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspace((prev) => ({
                    ...(prev || {}),
                    documents: (prev?.documents || []).filter((d) => d.id !== deleteDocTarget.id),
                  }));
                  setDeleteDocTarget(null);
                  notifyUser('Document removed from workspace.');
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </DetailModal>
    </div>
  );
}
