import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, getStoredToken, setStoredToken } from './services/api';
import {
  clearLocalSession,
  getLocalSession,
  setLocalSession,
} from './services/localAuth';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { EcosystemAudienceSection } from './components/EcosystemAudienceSection';
import { OpportunitiesNetwork } from './components/OpportunitiesNetwork';
import { AboutSection } from './components/AboutSection';
import { Footer } from './components/Footer';
import { LegalInfoModal, StartupDetailModal } from './components/Modals';
import { ReelsSection } from './components/ReelsSection';
import { StartupNewsSection } from './components/StartupNewsSection';
import { StartupJourney } from './components/StartupJourney';
import { EcosystemVideoSection } from './components/EcosystemVideoSection';
import { EcosystemSection } from './components/EcosystemSection';
import { EditorialBanner } from './components/EditorialBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteAnnouncements } from './components/SiteAnnouncements';
import { RolePortalHeader } from './components/RolePortalHeader';
import { AuthGate, destinationFor, useAuth } from './components/AuthGate';
import { startupMapDemoData } from './data/startupMapDemoData';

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
const InstitutionWorkspace = lazy(() =>
  import('./components/workspaces/InstitutionWorkspace').then((m) => ({
    default: m.InstitutionWorkspace,
  }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const AdminPortalPage = lazy(() =>
  import('./pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage }))
);
const RoleSelectionPage = lazy(() =>
  import('./pages/RoleSelectionPage').then((m) => ({ default: m.RoleSelectionPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const MyProfilePage = lazy(() =>
  import('./pages/MyProfilePage').then((m) => ({ default: m.MyProfilePage }))
);

const NAV_SECTION_IDS = ['ecosystem', 'investors', 'founders', 'opportunities', 'reels', 'about'];

function DashboardRedirect() {
  const auth = useAuth();
  return <Navigate to={destinationFor(auth)} replace />;
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const isHomeRoute = location.pathname === '/';
  const isInvestorsRoute = location.pathname === '/investors';
  const isFoundersRoute = location.pathname === '/founders';
  const isMentorsRoute = location.pathname === '/mentors';
  const isOpportunitiesRoute = location.pathname === '/opportunities';
  const isTemplatesRoute = location.pathname === '/templates';
  const isAboutRoute = location.pathname === '/about';
  const isAdminRoute = location.pathname.startsWith('/adminportal');
  // Focused contexts: authentication (login/Google/OTP), onboarding (role
  // selection + profile setup) and the admin portal render without the
  // marketing chrome and without the large interactive drawing footer.
  const isAuthRoute =
    location.pathname.startsWith('/auth') || location.pathname.startsWith('/onboarding');
  // Authenticated workspace-level contexts: the footer renders BELOW the
  // dashboard content, never over navigation, tables or modals.
  const isWorkspaceRoute =
    location.pathname.startsWith('/workspace') ||
    location.pathname.startsWith('/dashboard') ||
    location.pathname === '/profile';
  const showPublicChrome = !isAdminRoute && !isAuthRoute && !isWorkspaceRoute;
  const showFooter = !isAdminRoute && !isAuthRoute;

  const [startups, setStartups] = useState([]);

  /**
   * LANDING-PAGE DEMONSTRATION LAYER (frontend presentation only).
   *
   * Real, API-backed startups always take part in this list. The static demo
   * entries in `startupMapDemoData` keep the public landing-page map, hover
   * cards and discovery drawer visually rich even when the database is empty,
   * and they are never removed when real profiles are later published.
   *
   * These entries are plain frontend constants: they are NOT users, accounts,
   * applications, grants, opportunities or platform activity. They are never
   * sent to the API/MongoDB, never counted in dashboard or public statistics,
   * and are scoped to the landing page only. All other pages keep using the
   * real `startups` array from the backend.
   */
  const landingStartups = useMemo(() => {
    const realStartups = Array.isArray(startups) ? startups : [];
    if (realStartups.length === 0) return startupMapDemoData;
    return [...startupMapDemoData, ...realStartups];
  }, [startups]);

  const [loadingStartups, setLoadingStartups] = useState(true);
  const [opportunities, setOpportunities] = useState({
    grants: [],
    investors: [],
    mentors: [],
    experts: [],
  });
  const [savedIds, setSavedIds] = useState([]);
  const [stats, setStats] = useState(null);
  const [viewCounts, setViewCounts] = useState({});
  const [selectedStartup, setSelectedStartup] = useState(null);
  const [legalModalType, setLegalModalType] = useState(null);
  const [userSession, setUserSession] = useState(() => getLocalSession());
  const [onboarding, setOnboarding] = useState(null);
  const [authChecking, setAuthChecking] = useState(Boolean(getStoredToken()));
  const [workspaceOpen, setWorkspaceOpenState] = useState(false);

  const setWorkspaceOpen = useCallback((open) => {
    try {
      localStorage.setItem('studylf_workspace_open', open ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
    setWorkspaceOpenState(open);
  }, []);

  // Scroll-triggered navigation: hidden at top while India Map Hero fills 100svh, and hidden inside fullscreen drawing footer
  const heroRef = useRef(null);
  const cleanupScrollCorrectionRef = useRef(null);
  const [navVisible, setNavVisible] = useState(false);
  const [footerActive, setFooterActive] = useState(false);
  const [activeSection, setActiveSection] = useState('about');

  const savedStartups = useMemo(
    () => startups.filter((s) => savedIds.includes(s.id)),
    [startups, savedIds]
  );

  // Hydrate startups, opportunities, and existing JWT session from backend
  const refreshPublicData = useCallback(async () => {
    try {
      const [stpRes, oppRes, statsRes] = await Promise.all([
        api.getStartups({ limit: 100 }),
        api.getOpportunities(),
        api.getPublicStats().catch(() => null),
      ]);
      setStartups(Array.isArray(stpRes?.startups) ? stpRes.startups : []);
      setOpportunities(oppRes || {});
      setStats(statsRes || null);
    } catch {
      // API unavailable: keep intentional empty states, never fabricate records.
      setStartups([]);
      setOpportunities({});
      setStats(null);
    } finally {
      setLoadingStartups(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
    const existing = getLocalSession();
    if (existing && !getStoredToken()) {
      clearLocalSession();
      setAuthChecking(false);
      return;
    }
    // The backend is the source of truth for the session, role and onboarding state.
    if (getStoredToken()) {
      api
        .me()
        .then((data) => {
          setUserSession(data.user);
          setOnboarding(data.onboarding);
          setLocalSession(data.user, true);
          if (localStorage.getItem('studylf_workspace_open') === '1' && data.onboarding?.completed) {
            setWorkspaceOpenState(true);
          }
        })
        .catch(() => {
          clearLocalSession();
          setStoredToken('');
          setUserSession(null);
          setOnboarding(null);
          setWorkspaceOpen(false);
        })
        .finally(() => setAuthChecking(false));
    } else {
      setAuthChecking(false);
    }
  }, [refreshPublicData, setWorkspaceOpen]);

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
  }, [workspaceOpen]);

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
    setSavedIds((prev) =>
      prev.includes(startupId) ? prev.filter((id) => id !== startupId) : [...prev, startupId]
    );
  };

  const openAuth = useCallback(
    (mode = 'login') => {
      navigate(`/auth?mode=${encodeURIComponent(mode)}`);
    },
    [navigate]
  );

  const refreshSession = useCallback((user, nextOnboarding) => {
    setUserSession(user);
    setLocalSession(user, true);
    if (nextOnboarding) setOnboarding(nextOnboarding);
  }, []);

  const handleAuthSuccess = (token, user, nextOnboarding, remember = true) => {
    setStoredToken(token || '', remember);
    setLocalSession(user, remember);
    setUserSession(user);
    setOnboarding(nextOnboarding || null);
    refreshPublicData();
    const destination = destinationFor({ user, onboarding: nextOnboarding });
    if (nextOnboarding?.completed) {
      setWorkspaceOpen(true);
      navigate(destination);
    } else {
      setWorkspaceOpen(false);
      navigate(destination, { replace: true });
    }
  };

  const openProfile = useCallback(() => {
    setWorkspaceOpen(false);
    navigate('/profile');
  }, [navigate]);

  const handleSignOut = () => {
    api.logout().catch(() => {});
    clearLocalSession();
    setStoredToken('');
    setUserSession(null);
    setOnboarding(null);
    setWorkspaceOpen(false);
    navigate('/auth', { replace: true });
  };

  // Central footer element: rendered only where `showFooter` is true, and
  // mirrored below authenticated dashboard content when a workspace is open.
  const footerEl = (
    <Footer
      onOpenInfo={(type) => setLegalModalType(type)}
      onNavigateSection={handleNavigateSection}
      onActiveChange={setFooterActive}
    />
  );

  // Render dedicated SaaS Workspace when open
  if (workspaceOpen && userSession?.role === 'investor') {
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
          onOpenProfile={openProfile}
          onViewStartup={handleViewDetails}
        />
        {footerEl}
      </Suspense>
    );
  }

  if (workspaceOpen && userSession?.role === 'founder') {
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
          onOpenProfile={openProfile}
          onStartupUpdated={refreshPublicData}
        />
        {footerEl}
      </Suspense>
    );
  }

  if (workspaceOpen && (userSession?.role === 'mentor' || userSession?.role === 'expert')) {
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
          onOpenProfile={openProfile}
        />
        {footerEl}
      </Suspense>
    );
  }

  if (workspaceOpen && userSession?.role === 'institution') {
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
        {footerEl}
      </Suspense>
    );
  }

  if (
    workspaceOpen &&
    ['admin', 'super_admin', 'content_manager', 'moderator'].includes(userSession?.role)
  ) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-sm text-[#4E5258]">
            Loading Admin Portal...
          </div>
        }
      >
        <AdminPortalPage userSession={userSession} onSignOut={handleSignOut} authChecking={authChecking} />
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
              : activeSection;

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
      {!isHomeRoute && showPublicChrome && (
        <RolePortalHeader
          hidden={footerActive}
          userSession={userSession}
          onOpenAuth={(mode) => openAuth(mode)}
          onOpenWorkspace={() => setWorkspaceOpen(true)}
        />
      )}
      {!isHomeRoute && showPublicChrome && navbarEl}

      <main>
        <ErrorBoundary>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  {/* Admin-published announcements (renders nothing when empty) */}
                  <SiteAnnouncements />

                  {/* 1. Initial Viewport: Split-screen Brand Narrative + Interactive Animated Map of India */}
                  <Hero
                    ref={heroRef}
                    startups={landingStartups}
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

                  {/* Interactive 7-Stage Startup Journey */}
                  <StartupJourney onNavigateSection={handleNavigateSection} />

                  {/* 1b. Full-width editorial image banner */}
                  <EditorialBanner />

                  {/* 2. Who We Are / What We Do Cinematic Video */}
                  <EcosystemVideoSection stats={stats} />

                  {/* 4. Everything Around Your Startup – Ecosystem Section */}
                  <EcosystemSection stats={stats} onNavigateSection={handleNavigateSection} />

                  {/* 4. Unified Funding & Ecosystem Hub (For Investors / For Founders / For Mentors) */}
                  <EcosystemAudienceSection
                    opportunities={opportunities}
                    onJoinMentor={() =>
                      userSession?.role === 'mentor'
                        ? setWorkspaceOpen(true)
                        : openAuth('mentor')
                    }
                  />

                  {/* 5. Unified Opportunities & Network (Grants, Investors, Mentors, Experts) */}
                  <OpportunitiesNetwork
                    opportunities={opportunities}
                    userSession={userSession}
                    onOpenAuth={(mode) => openAuth(mode)}
                    onOpenWorkspace={() => setWorkspaceOpen(true)}
                    onApplyGrant={() => {
                      if (userSession?.role === 'founder') setWorkspaceOpen(true);
                      else openAuth('founder');
                    }}
                    onApplyInvestor={() => {
                      if (userSession?.role === 'founder') setWorkspaceOpen(true);
                      else openAuth('founder');
                    }}
                    onRequestNetwork={() => {
                      if (userSession) setWorkspaceOpen(true);
                      else openAuth('founder');
                    }}
                  />

                  {/* 6. Curated 9:16 Reels */}
                  <ReelsSection />

                  {/* 6b. Startup News & Insights Editorial Hub */}
                  <StartupNewsSection />

                  {/* 7. About STUDYLF */}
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
                      Loading About STUDYLF...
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
                ) : userSession?.role === 'founder' && getStoredToken() ? (
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Founder Workspace...</div>}>
                    <FounderWorkspace
                      user={userSession}
                      opportunities={opportunities}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onOpenProfile={openProfile}
                      onStartupUpdated={refreshPublicData}
                    />
                  </Suspense>
                ) : (
                  <Navigate to="/founders" replace />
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
                      onOpenProfile={openProfile}
                      onViewStartup={handleViewDetails}
                    />
                  </Suspense>
                ) : (
                  <Navigate to="/investors" replace />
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
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/workspace/admin" element={<Navigate to="/adminportal" replace />} />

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

            {/* Simplified authentication, role selection and onboarding */}
            <Route
              path="/adminportal/*"
              element={
                <AdminPortalPage
                  userSession={userSession}
                  onSignOut={handleSignOut}
                  authChecking={authChecking}
                />
              }
            />
            <Route
              path="/auth"
              element={
                <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading sign in...</div>}>
                  <AuthPage onAuthSuccess={handleAuthSuccess} />
                </Suspense>
              }
            />
            <Route
              path="/onboarding/role"
              element={
                <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading role selection...</div>}>
                  <RoleSelectionPage onSessionRefresh={refreshSession} />
                </Suspense>
              }
            />
            {['founder', 'investor', 'mentor', 'expert'].map((role) => (
              <Route
                key={role}
                path={`/onboarding/${role}`}
                element={
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading onboarding...</div>}>
                    <OnboardingPage role={role} onSessionRefresh={refreshSession} />
                  </Suspense>
                }
              />
            ))}
            <Route
              path="/profile"
              element={
                <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading profile...</div>}>
                  <MyProfilePage />
                </Suspense>
              }
            />

            {/* Protected dashboards — role is verified on the server, not from the URL */}
            <Route
              path="/dashboard/founder"
              element={
                <AuthGate roles={['founder']}>
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Founder Dashboard...</div>}>
                    <FounderWorkspace
                      user={userSession}
                      opportunities={opportunities}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onOpenProfile={openProfile}
                      onStartupUpdated={refreshPublicData}
                    />
                  </Suspense>
                </AuthGate>
              }
            />
            <Route
              path="/dashboard/investor"
              element={
                <AuthGate roles={['investor']}>
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Investor Dashboard...</div>}>
                    <InvestorWorkspace
                      user={userSession}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onOpenProfile={openProfile}
                      onViewStartup={handleViewDetails}
                    />
                  </Suspense>
                </AuthGate>
              }
            />
            <Route
              path="/dashboard/mentor"
              element={
                <AuthGate roles={['mentor', 'expert']}>
                  <Suspense fallback={<div className="p-8 text-sm text-[#4E5258]">Loading Mentor Dashboard...</div>}>
                    <MentorExpertWorkspace
                      user={userSession}
                      onCloseWorkspace={() => navigate('/')}
                      onSignOut={handleSignOut}
                      onOpenProfile={openProfile}
                    />
                  </Suspense>
                </AuthGate>
              }
            />
            <Route path="/dashboard/expert" element={<Navigate to="/dashboard/mentor" replace />} />
            <Route
              path="/dashboard"
              element={
                <AuthGate>
                  <DashboardRedirect />
                </AuthGate>
              }
            />
            <Route path="/settings" element={<Navigate to="/profile" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>

      {showFooter && !workspaceOpen && footerEl}

      {/* Modals */}
      <StartupDetailModal
        startup={selectedStartup}
        isSaved={selectedStartup ? savedIds.includes(selectedStartup.id) : false}
        onToggleSave={handleToggleSave}
        onClose={() => setSelectedStartup(null)}
        userSession={userSession}
        onOpenAuth={(mode) => openAuth(mode)}
      />

      <LegalInfoModal infoType={legalModalType} onClose={() => setLegalModalType(null)} />
    </div>
  );
}
