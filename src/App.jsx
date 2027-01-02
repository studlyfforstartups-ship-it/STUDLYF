import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SAMPLE_STARTUPS } from './data/ecosystemData';
import { api, getStoredToken, setStoredToken } from './services/api';
import { destinationAfterAuth } from './lib/authFlow';
import {
  clearLocalSession,
  getLocalSession,
  setLocalSession,
} from './services/localAuth';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { AboutSection } from './components/AboutSection';
import { Footer } from './components/Footer';
import { LegalInfoModal, StartupDetailModal } from './components/Modals';
import { EcosystemVideoSection } from './components/EcosystemVideoSection';
import { ArtifactSection } from './components/ArtifactSection';
import {
  CampusesInstitutionsSection,
  InvestorNetworkSection,
} from './components/LogoMarqueeSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RolePortalHeader } from './components/RolePortalHeader';

const InvestorPage = lazy(() =>
  import('./pages/InvestorPage').then((m) => ({
    default: m.InvestorPage,
  }))
);
const FounderPage = lazy(() =>
  import('./pages/FounderPage').then((m) => ({
    default: m.FounderPage,
  }))
);
const MentorPage = lazy(() =>
  import('./pages/MentorPage').then((m) => ({
    default: m.MentorPage,
  }))
);
const OpportunitiesPage = lazy(() =>
  import('./pages/OpportunitiesPage').then((m) => ({
    default: m.OpportunitiesPage,
  }))
);
const EcosystemDetailPage = lazy(() =>
  import('./pages/EcosystemDetailPage').then((m) => ({
    default: m.EcosystemDetailPage,
  }))
);
const EcosystemInfrastructureSection = lazy(() =>
  import('./components/EcosystemInfrastructureSection').then((m) => ({
    default: m.EcosystemInfrastructureSection,
  }))
);
const GrantsDiscoveryPage = lazy(() =>
  import('./pages/discovery/GrantsDiscoveryPage').then((m) => ({
    default: m.GrantsDiscoveryPage,
  }))
);
const SchemesDiscoveryPage = lazy(() =>
  import('./pages/discovery/SchemesDiscoveryPage').then((m) => ({
    default: m.SchemesDiscoveryPage,
  }))
);
const InvestorsDiscoveryPage = lazy(() =>
  import('./pages/discovery/InvestorsDiscoveryPage').then((m) => ({
    default: m.InvestorsDiscoveryPage,
  }))
);
const IncubatorsDiscoveryPage = lazy(() =>
  import('./pages/discovery/IncubatorsDiscoveryPage').then((m) => ({
    default: m.IncubatorsDiscoveryPage,
  }))
);
const AcceleratorsDiscoveryPage = lazy(() =>
  import('./pages/discovery/AcceleratorsDiscoveryPage').then((m) => ({
    default: m.AcceleratorsDiscoveryPage,
  }))
);
const ExpertsMentorsDiscoveryPage = lazy(() =>
  import('./pages/discovery/ExpertsMentorsDiscoveryPage').then((m) => ({
    default: m.ExpertsMentorsDiscoveryPage,
  }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({
    default: m.AboutPage,
  }))
);
const StartupProfilePage = lazy(() =>
  import('./pages/StartupProfilePage').then((m) => ({
    default: m.StartupProfilePage,
  }))
);
const NewsArticlePage = lazy(() =>
  import('./pages/NewsArticlePage').then((m) => ({
    default: m.NewsArticlePage,
  }))
);
const TemplatesPage = lazy(() =>
  import('./pages/TemplatesPage').then((m) => ({
    default: m.TemplatesPage,
  }))
);
const TemplateDetailPage = lazy(() =>
  import('./pages/TemplateDetailPage').then((m) => ({
    default: m.TemplateDetailPage,
  }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  }))
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({
    default: m.SignupPage,
  }))
);
const OnboardingWelcome = lazy(() =>
  import('./pages/onboarding/OnboardingWelcome').then((m) => ({
    default: m.OnboardingWelcome,
  }))
);
const OnboardingAbout = lazy(() =>
  import('./pages/onboarding/OnboardingAbout').then((m) => ({
    default: m.OnboardingAbout,
  }))
);
const OnboardingComplete = lazy(() =>
  import('./pages/onboarding/OnboardingComplete').then((m) => ({
    default: m.OnboardingComplete,
  }))
);
const OnboardingRole = lazy(() =>
  import('./pages/onboarding/OnboardingRole').then((m) => ({
    default: m.OnboardingRole,
  }))
);
const OnboardingProfile = lazy(() =>
  import('./pages/onboarding/OnboardingProfile').then((m) => ({
    default: m.OnboardingProfile,
  }))
);

const InvestorWorkspace = lazy(() =>
  import('./components/workspaces/InvestorWorkspace').then((m) => ({
    default: m.InvestorWorkspace,
  }))
);
const FounderWorkspace = lazy(() =>
  import('./components/workspaces/FounderWorkspace').then((m) => ({
    default: m.FounderWorkspace,
  }))
);
const MentorExpertWorkspace = lazy(() =>
  import('./components/workspaces/MentorExpertWorkspace').then((m) => ({
    default: m.MentorExpertWorkspace,
  }))
);
const AdminWorkspace = lazy(() =>
  import('./components/workspaces/AdminWorkspace').then((m) => ({
    default: m.AdminWorkspace,
  }))
);
const InstitutionWorkspace = lazy(() =>
  import('./components/workspaces/InstitutionWorkspace').then((m) => ({
    default: m.InstitutionWorkspace,
  }))
);

const NAV_SECTION_IDS = ['ecosystem', 'investors', 'founders', 'opportunities', 'reels', 'about'];

function readSavedIds() {
  try {
    const raw = localStorage.getItem('studylf_saved_ids');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function filterStartups(apiStartups = []) {
  const byId = new Map();
  for (const item of apiStartups) {
    if (!item?.id) continue;
    if (/^(TestStartup|SecStartup[AB]?)-/i.test(item.name || '')) continue;
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const isHomeRoute = location.pathname === '/';
  const isInvestorsRoute = location.pathname === '/investors';
  const isFoundersRoute = location.pathname === '/founders';
  const isMentorsRoute = location.pathname === '/mentors';
  const isOpportunitiesRoute = location.pathname === '/opportunities';
  const isTemplatesRoute =
    location.pathname === '/templates' || location.pathname.startsWith('/templates/');
  const isAboutRoute = location.pathname === '/about';
  // Auth and onboarding routes render their own full-screen layout — no shared navbar/footer
  const isAuthRoute = ['/login', '/signup', '/auth'].some((p) => location.pathname === p || location.pathname.startsWith(p + '/'));
  const isOnboardingRoute = location.pathname === '/onboarding' || location.pathname.startsWith('/onboarding/');

  const [startups, setStartups] = useState([]);
  const [loadingStartups, setLoadingStartups] = useState(true);
  const [opportunities, setOpportunities] = useState({
    grants: [],
    investors: [],
    mentors: [],
    experts: [],
  });
  const [savedIds, setSavedIds] = useState(() => readSavedIds());
  const [viewCounts, setViewCounts] = useState({});
  const [selectedStartup, setSelectedStartup] = useState(null);
  const [legalModalType, setLegalModalType] = useState(null);
  const [userSession, setUserSession] = useState(() =>
    getStoredToken() ? getLocalSession() : null
  );
  const [authChecking, setAuthChecking] = useState(
    () => Boolean(getLocalSession() && getStoredToken())
  );
  const [workspaceOpen, setWorkspaceOpenState] = useState(false);

  const setWorkspaceOpen = useCallback((open) => {
    try {
      localStorage.setItem('studylf_workspace_open', open ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
    setWorkspaceOpenState(open);
  }, []);

  // All registration CTAs open the dedicated signup page; login CTAs open /login.
  const openAuth = useCallback(
    (mode) => {
      const loginModes = ['login', 'signin', 'recovery'];
      navigate(loginModes.includes(mode) ? '/login' : '/signup');
    },
    [navigate]
  );

  // Scroll-triggered navigation: hidden at top while India Map Hero fills 100svh, and hidden inside fullscreen drawing footer
  const heroRef = useRef(null);
  const cleanupScrollCorrectionRef = useRef(null);
  const [navVisible, setNavVisible] = useState(false);
  const [footerActive, setFooterActive] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  const savedStartups = useMemo(
    () => startups.filter((s) => savedIds.includes(s.id)),
    [startups, savedIds]
  );

  // Hydrate startups, opportunities, and existing JWT session from backend
  const refreshPublicData = useCallback(async () => {
    try {
      const [stpRes, oppRes] = await Promise.all([
        api.getStartups({ limit: 250 }),
        api.getOpportunities({ includeClosed: true }),
      ]);
      if (Array.isArray(stpRes?.startups)) {
        setStartups(filterStartups(stpRes.startups));
      }
      if (oppRes) setOpportunities(oppRes);
    } catch {
      // Static build fallback when backend isn't running
      setStartups((prev) => (prev.length > 0 ? prev : SAMPLE_STARTUPS));
    } finally {
      setLoadingStartups(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
    let active = true;
    const existing = getLocalSession();
    const restoreWorkspaceFlag = () => {
      try {
        if (localStorage.getItem('studylf_workspace_open') === '1') {
          setWorkspaceOpenState(true);
        }
      } catch {
        // Ignore storage access errors
      }
    };

    const hydrateSession = async () => {
      if (!existing || !getStoredToken()) {
        clearLocalSession();
        setStoredToken('');
        if (active) {
          setUserSession(null);
          setWorkspaceOpen(false);
          setAuthChecking(false);
        }
        return;
      }
      try {
        // Revalidate against the server so an expired/invalid token cannot
        // keep a stale workspace alive after a refresh or a new tab.
        const { user } = await api.me();
        if (!active || !user) return;
        const safeUser = {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          created_at: user.created_at,
        };
        setUserSession(safeUser);
        setLocalSession(safeUser, true);
        restoreWorkspaceFlag();
      } catch (err) {
        if (!active) return;
        // Only an explicit auth rejection is a logout. Network/server errors
        // must not sign the user out on a normal refresh.
        if (err?.status === 401 || err?.status === 403) {
          clearLocalSession();
          setStoredToken('');
          setUserSession(null);
          setWorkspaceOpen(false);
        } else {
          setUserSession(existing);
          restoreWorkspaceFlag();
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    };

    hydrateSession();
    return () => {
      active = false;
    };
  }, [refreshPublicData]);

  // Scroll to top and reset footer overlay state when switching routes
  useEffect(() => {
    setFooterActive(false);
    if (!isHomeRoute) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [isHomeRoute, location.pathname]);

  // Reveal sticky navigation once visitor scrolls past Hero
  useEffect(() => {
    if (workspaceOpen || !isHomeRoute) return;
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const heroObserver = new IntersectionObserver(
      ([entry]) => {
        setNavVisible(!entry.isIntersecting);
      },
      { threshold: 0.08 }
    );
    heroObserver.observe(heroEl);

    return () => {
      heroObserver.disconnect();
    };
  }, [workspaceOpen, isHomeRoute]);

  // Active section highlight
  useEffect(() => {
    if (workspaceOpen || !isHomeRoute) return;
    const observedIds = ['ecosystem', 'investors', 'founders', 'opportunities', 'reels', 'about'];
    const sectionEls = observedIds
      .map((id) => document.querySelector(`[data-nav-section="${id}"]`))
      .filter(Boolean);
    if (sectionEls.length === 0) return;

    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((entry) => entry.isIntersecting);
        if (visibleEntries.length === 0) return;

        visibleEntries.sort(
          (a, b) => Math.abs(a.boundingClientRect.top - 105) - Math.abs(b.boundingClientRect.top - 105)
        );
        const topId = visibleEntries[0].target.getAttribute('data-nav-section');
        if (NAV_SECTION_IDS.includes(topId)) {
          setActiveSection(topId);
        }
      },
      {
        rootMargin: '-110px 0px -55% 0px',
        threshold: 0,
      }
    );

    sectionEls.forEach((el) => sectionObserver.observe(el));

    const handleBottomCheck = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        setActiveSection('about');
      }
    };
    window.addEventListener('scroll', handleBottomCheck, { passive: true });

    return () => {
      sectionObserver.disconnect();
      window.removeEventListener('scroll', handleBottomCheck);
    };
  }, [workspaceOpen, isHomeRoute]);

  const scrollToSection = useCallback((sectionId, { behavior = 'smooth', updateHistory = true } = {}) => {
    const rawId = (sectionId || 'top').replace(/^#/, '');
    const cleanId = rawId === 'map-story' ? 'ecosystem' : rawId;
    const target = document.getElementById(cleanId);
    if (!target) return;

    const targetHash = cleanId === 'top' ? '' : `#${cleanId}`;
    if (updateHistory && window.location.hash !== targetHash) {
      const nextUrl = targetHash || window.location.pathname + window.location.search;
      window.history.pushState({ sectionId: cleanId }, '', nextUrl);
    }

    if (NAV_SECTION_IDS.includes(cleanId)) {
      setActiveSection(cleanId);
    } else if (cleanId === 'opportunities') {
      setActiveSection('founders');
    }

    cleanupScrollCorrectionRef.current?.();

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const effectiveBehavior = prefersReduced ? 'auto' : behavior;
    let settled = effectiveBehavior === 'auto';
    let userInterrupted = false;

    const cancelAll = () => {
      userInterrupted = true;
      ro.disconnect();
      window.removeEventListener('wheel', cancelAll);
      window.removeEventListener('touchstart', cancelAll);
      window.removeEventListener('keydown', onKeyInterrupt);
      window.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('scroll', onScrollDebounce);
      clearTimeout(scrollDebounceTimer);
      clearTimeout(idleDisconnectTimer);
    };

    const onKeyInterrupt = (e) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
        cancelAll();
      }
    };

    let scrollDebounceTimer = null;
    let idleDisconnectTimer = null;

    const getExpectedTop = () => {
      if (cleanId === 'top') return 0;
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--navbar-height');
      const navH = Number.parseFloat(raw) || 73;
      return navH + 32;
    };

    const realignIfShifted = () => {
      if (userInterrupted || !settled) return;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const expectedTop = getExpectedTop();
      const diff = target.getBoundingClientRect().top - expectedTop;
      const currentY = window.scrollY;
      // Skip adjustment if section is near page bottom and already clamped at maxScroll
      const atBottomClamp = diff > 0 && currentY >= maxScroll - 2;
      if (Math.abs(diff) > 3 && !atBottomClamp) {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    };

    const onScrollEnd = () => {
      settled = true;
      realignIfShifted();
    };

    const onScrollDebounce = () => {
      if (settled) return;
      clearTimeout(scrollDebounceTimer);
      scrollDebounceTimer = setTimeout(() => {
        settled = true;
        realignIfShifted();
      }, 140);
    };

    const mainEl = document.querySelector('main') || document.body;
    const ro = new ResizeObserver(() => {
      if (userInterrupted) return;
      realignIfShifted();
      clearTimeout(idleDisconnectTimer);
      idleDisconnectTimer = setTimeout(cancelAll, 500);
    });
    ro.observe(mainEl);

    window.addEventListener('wheel', cancelAll, { passive: true, once: true });
    window.addEventListener('touchstart', cancelAll, { passive: true, once: true });
    window.addEventListener('keydown', onKeyInterrupt, { passive: true });
    window.addEventListener('scrollend', onScrollEnd, { passive: true });
    window.addEventListener('scroll', onScrollDebounce, { passive: true });
    idleDisconnectTimer = setTimeout(cancelAll, 1800);

    cleanupScrollCorrectionRef.current = cancelAll;

    target.scrollIntoView({ behavior: effectiveBehavior, block: 'start' });
    if (effectiveBehavior === 'auto') {
      requestAnimationFrame(() => realignIfShifted());
    }
  }, []);

  const handleNavigateSection = useCallback(
    (sectionId) => {
      if (typeof sectionId === 'string' && sectionId.startsWith('/')) {
        if (sectionId === '/') {
          if (isHomeRoute) {
            scrollToSection('top', { behavior: 'smooth', updateHistory: true });
          } else {
            navigate('/');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
          return;
        }
        if (sectionId.startsWith('/#')) {
          const hashTarget = sectionId.slice(2) || 'top';
          if (isHomeRoute) {
            scrollToSection(hashTarget, { behavior: 'smooth', updateHistory: true });
          } else {
            navigate(sectionId);
          }
          return;
        }
        navigate(sectionId);
        return;
      }
      const cleanId = (sectionId || 'top').replace(/^#/, '');
      if (cleanId === 'investors') {
        navigate('/investors');
        return;
      }
      if (cleanId === 'founders') {
        navigate('/founders');
        return;
      }
      if (cleanId === 'mentors') {
        navigate('/mentors');
        return;
      }
      if (!isHomeRoute) {
        navigate(cleanId === 'top' ? '/' : `/#${cleanId}`);
        return;
      }
      scrollToSection(cleanId, { behavior: 'smooth', updateHistory: true });
    },
    [isHomeRoute, navigate, scrollToSection]
  );

  // Sync direct #hash URL on load/refresh, workspace exit, and browser Back/Forward
  useEffect(() => {
    if (workspaceOpen || !isHomeRoute) return;

    const syncFromHash = (behavior = 'auto') => {
      const hashId = window.location.hash.replace(/^#/, '');
      if (hashId) {
        requestAnimationFrame(() => {
          scrollToSection(hashId, { behavior, updateHistory: false });
        });
      }
    };

    syncFromHash('auto');

    const onHistoryChange = () => {
      if (window.location.pathname !== '/') return;
      const hashId = window.location.hash.replace(/^#/, '') || 'top';
      scrollToSection(hashId, { behavior: 'smooth', updateHistory: false });
    };

    window.addEventListener('hashchange', onHistoryChange);
    window.addEventListener('popstate', onHistoryChange);
    return () => {
      window.removeEventListener('hashchange', onHistoryChange);
      window.removeEventListener('popstate', onHistoryChange);
      cleanupScrollCorrectionRef.current?.();
    };
  }, [workspaceOpen, isHomeRoute, location.hash, scrollToSection]);

  const handleViewDetails = useCallback((startup) => {
    setSelectedStartup(startup);
    setViewCounts((prev) => ({
      ...prev,
      [startup.id]: (prev[startup.id] || 0) + 1,
    }));
  }, []);

  const handleToggleSave = (startupId) => {
    setSavedIds((prev) => {
      const next = prev.includes(startupId)
        ? prev.filter((id) => id !== startupId)
        : [...prev, startupId];
      try {
        localStorage.setItem('studylf_saved_ids', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleAuthSuccess = (token, user, remember = true) => {
    setStoredToken(token || '', remember);
    setLocalSession(user, remember);
    setUserSession(user);
    refreshPublicData();
    // Do not swap to the workspace while onboarding is still in progress.
    if (
      !location.pathname.startsWith('/onboarding') &&
      ['investor', 'founder', 'mentor', 'expert', 'institution', 'admin'].includes(user?.role)
    ) {
      setWorkspaceOpen(true);
    }
  };

  const handleSignOut = () => {
    clearLocalSession();
    setStoredToken('');
    setUserSession(null);
    setWorkspaceOpen(false);
  };

  // Unauthenticated visitors must be sent to Login, never into a workspace.
  const loginRedirect = (
    <Navigate
      to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
      replace
    />
  );
  const renderOnboarding = (node) => {
    if (authChecking) {
      return <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>;
    }
    return getStoredToken() ? node : loginRedirect;
  };

  // Render dedicated SaaS Workspace when open (auth/onboarding pages always stay reachable).
  // Admin-only URLs must not be satisfied by a non-admin's full-screen workspace.
  const isAdminOnlyRoute =
    location.pathname === '/adminportal' || location.pathname === '/workspace/admin';
  const showWorkspace =
    workspaceOpen &&
    !isAuthRoute &&
    !isOnboardingRoute &&
    !(isAdminOnlyRoute && userSession?.role !== 'admin');

  if (showWorkspace && userSession?.role === 'investor') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-sm text-[#4E5258]">
            Loading Investor Workspace...
          </div>
        }
      >
        <InvestorWorkspace
          user={userSession}
          onCloseWorkspace={() => setWorkspaceOpen(false)}
          onSignOut={handleSignOut}
          onViewStartup={handleViewDetails}
        />
      </Suspense>
    );
  }

  if (showWorkspace && userSession?.role === 'founder') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-sm text-[#4E5258]">
            Loading Founder Workspace...
          </div>
        }
      >
        <FounderWorkspace
          user={userSession}
          opportunities={opportunities}
          onCloseWorkspace={() => setWorkspaceOpen(false)}
          onSignOut={handleSignOut}
          onStartupUpdated={refreshPublicData}
        />
      </Suspense>
    );
  }

  if (showWorkspace && (userSession?.role === 'mentor' || userSession?.role === 'expert')) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-sm text-[#4E5258]">
            Loading {userSession.role === 'mentor' ? 'Mentor' : 'Expert'} Workspace...
          </div>
        }
      >
        <MentorExpertWorkspace
          user={userSession}
          onCloseWorkspace={() => setWorkspaceOpen(false)}
          onSignOut={handleSignOut}
        />
      </Suspense>
    );
  }

  if (showWorkspace && userSession?.role === 'institution') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F4F4F0] text-sm text-[#4E5258]">
            Loading Institutional Workspace...
          </div>
        }
      >
        <InstitutionWorkspace
          userSession={userSession}
          onClose={() => setWorkspaceOpen(false)}
        />
      </Suspense>
    );
  }

  if (showWorkspace && userSession?.role === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-sm text-[#4E5258]">
            Loading Admin Operations Workspace...
          </div>
        }
      >
        <AdminWorkspace
          user={userSession}
          onCloseWorkspace={() => setWorkspaceOpen(false)}
          onSignOut={handleSignOut}
          onDataUpdated={refreshPublicData}
        />
      </Suspense>
    );
  }

  const resolvedActiveNav = isInvestorsRoute
    ? 'investors'
    : isFoundersRoute
      ? 'founders'
      : isMentorsRoute
        ? 'mentors'
        : isOpportunitiesRoute
          ? 'opportunities'
          : isTemplatesRoute
            ? 'templates'
            : isAboutRoute
              ? 'about'
              : isHomeRoute
                ? activeSection
                : '';

  const navbarEl = (
    <Navbar
      visible={(isHomeRoute ? navVisible : true) && !footerActive}
      activeSection={resolvedActiveNav}
      showBackHome={!isHomeRoute}
      onNavigateSection={handleNavigateSection}
      onNavigateRoute={(path) => navigate(path)}
      onOpenAuth={(mode) => openAuth(mode)}
      userSession={userSession}
      onOpenWorkspace={() => setWorkspaceOpen(true)}
      onSignOut={handleSignOut}
    />
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {!isHomeRoute && !isAuthRoute && !isOnboardingRoute && (
        <RolePortalHeader
          hidden={footerActive}
          userSession={userSession}
          onOpenAuth={(mode) => openAuth(mode)}
          onOpenWorkspace={() => setWorkspaceOpen(true)}
        />
      )}
      {!isHomeRoute && !isAuthRoute && !isOnboardingRoute && navbarEl}

      <main>
        <ErrorBoundary>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  {/* 1. Initial Viewport: Split-screen Brand Narrative + Interactive Animated Map of India */}
                  <Hero
                    ref={heroRef}
                    startups={startups}
                    savedIds={savedIds}
                    viewCounts={viewCounts}
                    onToggleSave={handleToggleSave}
                    onViewDetails={handleViewDetails}
                    onOpenFounderJoin={() => openAuth('founder')}
                    isDetailOpen={Boolean(selectedStartup)}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />

                  {/* White-glass pill Navbar placed in normal document flow immediately AFTER Hero */}
                  {navbarEl}

                  {/* Campuses and institutions logo marquee */}
                  <CampusesInstitutionsSection />

                  {/* Art-directed Startup Journey — 7 stages */}
                  <ArtifactSection
                    file="startup-journey.html"
                    section="startup-journey"
                    id="startup-journey"
                    title="STUDLYF Startup Journey"
                    onNavigate={handleNavigateSection}
                  />

                  {/* Art-directed Editorial Banner — India's innovation hubs */}
                  <ArtifactSection
                    file="editorial-banner.html"
                    section="editorial-banner"
                    navSurface="dark"
                    title="STUDLYF Innovation Hubs"
                    onNavigate={handleNavigateSection}
                  />

                  {/* 2. Who We Are / What We Do Cinematic Video */}
                  <EcosystemVideoSection />

                  {/* Art-directed Ecosystem — connected constellation */}
                  <ArtifactSection
                    file="ecosystem-constellation.html"
                    section="ecosystem-constellation"
                    id="ecosystem"
                    navSection="ecosystem"
                    title="STUDLYF Connected Ecosystem"
                    onNavigate={handleNavigateSection}
                  />

                  {/* Our investor network logo marquee */}
                  <InvestorNetworkSection />

                  {/* Art-directed Funding & Ecosystem Hub (Investors / Founders / Mentors) */}
                  <ArtifactSection
                    file="ecosystem-hub.html"
                    section="ecosystem-hub"
                    id="investors"
                    navSection="investors"
                    title="STUDLYF Ecosystem Hub"
                    onNavigate={handleNavigateSection}
                  />
                  <span id="founders" data-nav-section="founders" className="block h-0 w-0" />

                  {/* Art-directed Opportunities & Network directory */}
                  <ArtifactSection
                    file="opportunities-network.html"
                    section="opportunities-network"
                    id="opportunities"
                    navSection="opportunities"
                    title="STUDLYF Opportunities & Network"
                    onNavigate={handleNavigateSection}
                  />

                  {/* Art-directed Founder Reels coverflow */}
                  <ArtifactSection
                    file="founder-reels.html"
                    section="founder-reels"
                    id="reels"
                    navSection="reels"
                    navSurface="dark"
                    title="STUDLYF Founder Reels"
                    onNavigate={handleNavigateSection}
                  />

                  {/* Art-directed Startup News & Insights editorial */}
                  <ArtifactSection
                    file="startup-news.html"
                    section="startup-news"
                    id="news"
                    navSection="news"
                    title="STUDLYF Startup News & Insights"
                    onNavigate={handleNavigateSection}
                  />

                  {/* Stripe-parity STUDLYF Ecosystem Infrastructure Showcase */}
                  <Suspense fallback={null}>
                    <EcosystemInfrastructureSection
                      opportunities={opportunities}
                      userSession={userSession}
                      onOpenAuth={(mode) => openAuth(mode)}
                      onOpenWorkspace={() => setWorkspaceOpen(true)}
                    />
                  </Suspense>

                  {/* 7. About STUDLYF */}
                  <AboutSection
                    onJoinFounder={() => openAuth('founder')}
                    onJoinInvestor={() => openAuth('investor')}
                  />
                </>
              }
            />

            <Route
              path="/investors"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Investor Platform...
                    </div>
                  }
                >
                  <InvestorPage
                    startups={startups}
                    opportunities={opportunities}
                    loadingStartups={loadingStartups}
                    savedIds={savedIds}
                    viewCounts={viewCounts}
                    onToggleSave={handleToggleSave}
                    userSession={userSession}
                    onAuthSuccess={handleAuthSuccess}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/startups/:startupId"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Startup Profile...
                    </div>
                  }
                >
                  <StartupProfilePage
                    startups={startups}
                    savedIds={savedIds}
                    onToggleSave={handleToggleSave}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/founders"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Founder Platform...
                    </div>
                  }
                >
                  <FounderPage
                    opportunities={opportunities}
                    startups={startups}
                    userSession={userSession}
                    onAuthSuccess={handleAuthSuccess}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                    onStartupCreated={refreshPublicData}
                  />
                </Suspense>
              }
            />

            <Route
              path="/mentors"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Mentor Network...
                    </div>
                  }
                >
                  <MentorPage
                    startups={startups}
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/opportunities/:id"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Opportunity Details...
                    </div>
                  }
                >
                  <EcosystemDetailPage
                    mode="opportunity"
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/investors/:id"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Investor Profile...
                    </div>
                  }
                >
                  <EcosystemDetailPage
                    mode="investor"
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/mentors/:id"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Mentor Profile...
                    </div>
                  }
                >
                  <EcosystemDetailPage
                    mode="mentor"
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/grants"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Grants Discovery...
                    </div>
                  }
                >
                  <GrantsDiscoveryPage
                    opportunities={opportunities}
                    userSession={userSession}
                  />
                </Suspense>
              }
            />

            <Route
              path="/schemes"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Schemes Discovery...
                    </div>
                  }
                >
                  <SchemesDiscoveryPage opportunities={opportunities} />
                </Suspense>
              }
            />

            <Route
              path="/discover/investors"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Investor Discovery...
                    </div>
                  }
                >
                  <InvestorsDiscoveryPage
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/incubators"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Incubators Discovery...
                    </div>
                  }
                >
                  <IncubatorsDiscoveryPage opportunities={opportunities} />
                </Suspense>
              }
            />

            <Route
              path="/accelerators"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Accelerators Discovery...
                    </div>
                  }
                >
                  <AcceleratorsDiscoveryPage opportunities={opportunities} />
                </Suspense>
              }
            />

            <Route
              path="/experts"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Experts & Mentors...
                    </div>
                  }
                >
                  <ExpertsMentorsDiscoveryPage opportunities={opportunities} />
                </Suspense>
              }
            />

            <Route
              path="/experts/:id"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Expert Profile...
                    </div>
                  }
                >
                  <EcosystemDetailPage
                    mode="expert"
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/opportunities"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Opportunities Workspace...
                    </div>
                  }
                >
                  <OpportunitiesPage
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/about"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading About STUDLYF...
                    </div>
                  }
                >
                  <AboutPage
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                  />
                </Suspense>
              }
            />

            <Route
              path="/workspace/founder"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : userSession?.role === 'founder' ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Founder Workspace...</div>}>
                    <FounderWorkspace
                      user={userSession}
                      opportunities={opportunities}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onStartupUpdated={refreshPublicData}
                    />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />
            <Route
              path="/workspace/investor"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : userSession?.role === 'investor' ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Investor Workspace...</div>}>
                    <InvestorWorkspace
                      user={userSession}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onViewStartup={handleViewDetails}
                    />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />
            <Route
              path="/workspace/mentor"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : ['mentor', 'expert'].includes(userSession?.role) ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Mentor Workspace...</div>}>
                    <MentorExpertWorkspace
                      user={userSession}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                    />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />
            <Route
              path="/workspace/institution"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : userSession?.role === 'institution' ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Institutional Workspace...</div>}>
                    <InstitutionWorkspace userSession={userSession} onClose={() => navigate('/')} />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />
            <Route
              path="/workspace/admin"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : userSession?.role === 'admin' ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Admin Workspace...</div>}>
                    <AdminWorkspace user={userSession} onCloseWorkspace={() => navigate('/')} onSignOut={handleSignOut} />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />

            <Route
              path="/adminportal"
              element={
                authChecking ? (
                  <div className="p-8 text-sm text-[#4E5258]">Verifying session...</div>
                ) : userSession?.role === 'admin' ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Admin Portal...</div>}>
                    <AdminWorkspace
                      user={userSession}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                    />
                  </Suspense>
                ) : (
                  loginRedirect
                )
              }
            />

            <Route
              path="/templates"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Startup Templates...
                    </div>
                  }
                >
                  <TemplatesPage />
                </Suspense>
              }
            />

            <Route
              path="/templates/:slug"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Template...
                    </div>
                  }
                >
                  <TemplateDetailPage />
                </Suspense>
              }
            />

            <Route
              path="/news/:slug"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-[70vh] items-center justify-center pt-18 text-sm text-[#4E5258]">
                      Loading Article...
                    </div>
                  }
                >
                  <NewsArticlePage />
                </Suspense>
              }
            />

            {/* ── Auth pages (no navbar/footer) ── */}
            <Route
              path="/login"
              element={
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <LoginPage onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              }
            />
            <Route
              path="/signup"
              element={
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <SignupPage onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              }
            />
            <Route path="/auth" element={<Navigate to="/login" replace />} />

            {/* ── Onboarding pages (no navbar/footer) ── */}
            <Route
              path="/onboarding"
              element={renderOnboarding(
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <OnboardingWelcome userSession={userSession} />
                </Suspense>
              )}
            />
            <Route
              path="/onboarding/about"
              element={renderOnboarding(
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <OnboardingAbout userSession={userSession} onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              )}
            />
            <Route
              path="/onboarding/role"
              element={renderOnboarding(
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <OnboardingRole userSession={userSession} onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              )}
            />
            <Route
              path="/onboarding/profile"
              element={renderOnboarding(
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <OnboardingProfile userSession={userSession} onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              )}
            />
            <Route
              path="/onboarding/complete"
              element={renderOnboarding(
                <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#4E5258]">Loading…</div>}>
                  <OnboardingComplete
                    userSession={userSession}
                    onOpenWorkspace={() => {
                      setWorkspaceOpen(true);
                      navigate(destinationAfterAuth(userSession, false, null), { replace: true });
                    }}
                  />
                </Suspense>
              )}
            />

            <Route
              path="*"
              element={
                <section className="studylf-section min-h-[70vh] pt-24">
                  <div className="studylf-container max-w-xl text-center">
                    <span className="studylf-eyebrow">404 • Page Not Found</span>
                    <h1 className="mt-4 font-serif text-4xl text-[var(--text)]">
                      We couldn&apos;t find that page.
                    </h1>
                    <p className="mt-3 text-base text-[var(--text-muted)]">
                      The link you followed may be broken or the page may have moved.
                    </p>
                    <Link
                      to="/"
                      className="studylf-btn-primary mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
                    >
                      Back to Home
                    </Link>
                  </div>
                </section>
              }
            />
          </Routes>
        </ErrorBoundary>
      </main>

      {!isAuthRoute && !isOnboardingRoute && (
        <Footer
          onOpenInfo={(type) => setLegalModalType(type)}
          onNavigateSection={handleNavigateSection}
          onActiveChange={setFooterActive}
        />
      )}

      {/* Modals — not shown on auth/onboarding */}
      {!isAuthRoute && !isOnboardingRoute && (
        <>
          <StartupDetailModal
            startup={selectedStartup}
            isSaved={selectedStartup ? savedIds.includes(selectedStartup.id) : false}
            onToggleSave={handleToggleSave}
            onClose={() => setSelectedStartup(null)}
            userSession={userSession}
            onOpenAuth={(mode) => openAuth(mode)}
          />
          <LegalInfoModal infoType={legalModalType} onClose={() => setLegalModalType(null)} />
        </>
      )}
    </div>
  );
}
