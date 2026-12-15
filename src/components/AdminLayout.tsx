import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChevronDown,
  CreditCard,
  FolderHeart,
  Globe,
  Images,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  MessageSquarePlus,
  Moon,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLoadingIndicator, PiclayaLogo } from './PiclayaLogo';
import { FeedbackModal } from './FeedbackModal';
import { getUserInitials } from '../utils/masonryLayout';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { to: '/galleries', label: 'Galleries', icon: Images },
  { to: '/collections', label: 'Collections', icon: FolderHeart },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

function isNavItemActive(itemPath: string, pathname: string): boolean {
  if (itemPath === '/dashboard') {
    return pathname === '/dashboard' || pathname === '/dashboard/';
  }
  if (itemPath === '/galleries') {
    return pathname.startsWith('/galleries') || pathname.startsWith('/editor/');
  }
  if (itemPath === '/settings') {
    return pathname.startsWith('/settings') || pathname.startsWith('/account');
  }
  return pathname.startsWith(itemPath);
}

export function AdminLayout() {
  const {
    authReady,
    currentUser,
    isSuperAdmin,
    isPublicBetaMode,
    publicSiteInfo,
    userProfile,
    billing,
    signOutAccount,
    toasts,
    dismissToast,
    feedbackModalOpen,
    feedbackModalCategory,
    openFeedbackModal,
    closeFeedbackModal,
    uiTheme,
    toggleUiTheme,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const isEditorRoute = location.pathname.startsWith('/editor/');
  const isDark = uiTheme === 'dark';

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const updateNavIndicator = () => {
    const navEl = desktopNavRef.current;
    if (!navEl) return;
    const activeLink = navEl.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeLink) {
      setIndicator((prev) => ({ ...prev, width: 0 }));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    setIndicator({
      left: linkRect.left - navRect.left,
      width: linkRect.width,
      ready: true,
    });
  };

  const isAuthenticatedActive = Boolean(
    authReady && currentUser && userProfile?.status !== 'suspended',
  );

  useLayoutEffect(() => {
    if (!isAuthenticatedActive) return;
    updateNavIndicator();
    const handleResize = () => updateNavIndicator();
    window.addEventListener('resize', handleResize);
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) updateNavIndicator();
      });
    }
    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
    };
  }, [location.pathname, isAuthenticatedActive]);

  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountMenuOpen && !mobileDrawerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuOpen && accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen, mobileDrawerOpen]);

  if (!authReady) {
    return (
      <BrandLoadingIndicator
        label="Loading your workspace…"
        tone={isDark ? 'dark' : 'light'}
        fullScreen
      />
    );
  }

  if (!currentUser) {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  if (!currentUser.emailVerified && !userProfile?.emailVerified) {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/verify-email?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  if (userProfile && userProfile.status === 'suspended') {
    return (
      <div className="min-h-screen bg-white dark:bg-[#111216] text-[#111114] dark:text-[#F4F4F8] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] rounded-[14px] p-8 sm:p-10 text-center space-y-5 shadow-[0_12px_36px_rgba(17,17,20,0.06)]">
          <div className="w-11 h-11 mx-auto rounded-full bg-[#FEF2F2] dark:bg-[#3A161A] border border-[#FECACA] dark:border-[#7F1D1D] flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#DC2626] dark:text-[#F87171]" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#626270] dark:text-[#A1A1B2]">
              Account Suspended
            </p>
            <h1 className="text-2xl font-semibold tracking-[-0.03em]">
              Workspace paused
            </h1>
            <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              Your account ({userProfile.email}) has been suspended by a platform administrator.
              Contact{' '}
              <a
                href={`mailto:${publicSiteInfo.supportEmail}`}
                className="underline underline-offset-4 text-[#111114] dark:text-white hover:text-[#7020F8]"
              >
                {publicSiteInfo.supportEmail}
              </a>{' '}
              for assistance.
            </p>
          </div>
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={async () => {
                await signOutAccount();
                navigate('/', { replace: true });
              }}
              className="h-11 px-5 text-[14px] font-medium bg-[#111114] dark:bg-white text-white dark:text-[#111114] rounded-[10px] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayName = userProfile?.fullName || currentUser.displayName || 'Photographer';
  const displayEmail = userProfile?.email || currentUser.email || '';
  const userInitials = getUserInitials(displayName, displayEmail);
  const roleLabel = isSuperAdmin ? 'Super Admin' : 'Photographer';

  const showBillingLinks = !isPublicBetaMode || isSuperAdmin;

  const planIndicatorText = isPublicBetaMode
    ? 'Public Beta'
    : billing
      ? billing.isGrandfatheredEarlyAccess
        ? 'Early access'
        : billing.activeGalleriesLimit === null
          ? billing.effectivePlanName
          : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount}/${billing.activeGalleriesLimit}`
      : 'Free';

  const planIndicatorTitle = isPublicBetaMode
    ? 'You are using Piclaya Public Beta — free access while we improve the platform'
    : billing
      ? billing.activeGalleriesLimit === null
        ? `${billing.effectivePlanName} · ${billing.activeGalleriesCount} active galleries`
        : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries`
      : 'View billing & plan';

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileDrawerOpen(false);
    await signOutAccount();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#111216] text-[#111114] dark:text-[#F4F4F8] flex flex-col">
      {/* Shared Authenticated Workspace Header */}
      <header
        data-testid="dashboard-navbar"
        className="sticky top-0 z-30 bg-white/96 dark:bg-[#111216]/96 backdrop-blur-md border-b border-[#E5E5EC] dark:border-[#262730]"
      >
        <div className="w-full px-4 sm:px-[4.5vw] h-[68px] md:h-[74px] flex items-center justify-between gap-4">
          {/* Left: Piclaya Logo */}
          <Link
            to="/dashboard"
            aria-label="Piclaya Overview"
            className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <PiclayaLogo variant="full" tone={isDark ? 'dark' : 'light'} size="md" />
          </Link>

          {/* Center: Horizontal Navigation Links with 180ms Sliding Purple Underline */}
          <nav
            ref={desktopNavRef}
            aria-label="Primary studio navigation"
            className="relative hidden md:flex items-center h-full gap-1 lg:gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.to, location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-full px-3.5 lg:px-4 inline-flex items-center text-[14.5px] tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#7020F8] dark:text-[#A78BFA] font-semibold'
                      : 'text-[#111114]/78 dark:text-[#D4D4E0] font-medium hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0)`,
                width: `${indicator.width}px`,
                opacity: indicator.width > 0 ? 1 : 0,
                transition: indicator.ready
                  ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease'
                  : 'none',
              }}
              className="pointer-events-none absolute left-0 bottom-[-1px] h-[2px] bg-[#7020F8] dark:bg-[#A78BFA] rounded-t-full"
            />
          </nav>

          {/* Right: Beta/Plan status, feedback action, website shortcut, account menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isPublicBetaMode ? (
              <span
                title={planIndicatorTitle}
                data-testid="header-beta-badge"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] text-[12px] font-semibold tracking-[0.01em] whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#7020F8] dark:bg-[#C4B5FD]" aria-hidden="true" />
                <span>Public Beta</span>
              </span>
            ) : (
              <Link
                to="/billing"
                title={planIndicatorTitle}
                data-testid="header-plan-usage"
                className="hidden sm:inline-flex items-center text-[13.5px] font-medium text-[#111114]/80 dark:text-[#D4D4E0] hover:text-[#7020F8] dark:hover:text-[#A78BFA] transition-colors whitespace-nowrap"
              >
                {planIndicatorText}
              </Link>
            )}

            <button
              type="button"
              onClick={() => openFeedbackModal('feedback')}
              data-testid="header-give-feedback-btn"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8]/50 hover:text-[#7020F8] dark:hover:text-[#C4B5FD] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Give Feedback</span>
            </button>

            <span
              aria-hidden="true"
              className="hidden sm:block h-4 w-px bg-[#E5E5EC] dark:bg-[#262730]"
            />

            <Link
              to="/"
              title="Open public website"
              aria-label="Open public website"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-[#111114]/78 dark:text-[#D4D4E0] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors"
            >
              <Globe className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </Link>

            {/* Account Dropdown */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                data-testid="account-menu-trigger"
                className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] justify-center pl-1 pr-1.5 py-1 rounded-full hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#ECE3FF] dark:bg-[#2C1F52] text-[#5B21B6] dark:text-[#D8C4FF] text-[13px] font-semibold tracking-[0.01em] flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#626270] dark:text-[#A1A1B2] transition-transform duration-150 ${
                    accountMenuOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  data-testid="account-menu-dropdown"
                  className="pc-menu-pop absolute right-0 mt-2 w-64 rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_16px_44px_rgba(17,17,20,0.14)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] py-2 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#E5E5EC] dark:border-[#262730]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                        {displayName}
                      </p>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] shrink-0">
                        {roleLabel}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#626270] dark:text-[#A1A1B2] truncate mt-0.5">
                      {displayEmail}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      role="menuitem"
                      to="/settings?section=account"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors"
                    >
                      <User className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Account settings</span>
                    </Link>
                    {showBillingLinks && (
                      <Link
                        role="menuitem"
                        to="/billing"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Billing &amp; plan</span>
                      </Link>
                    )}
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        openFeedbackModal('feedback');
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Give Feedback</span>
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        toggleUiTheme();
                        setAccountMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {isDark ? (
                          <Sun className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
                      </span>
                      <span className="text-[11px] text-[#626270] dark:text-[#A1A1B2]">
                        {isDark ? 'On' : 'Off'}
                      </span>
                    </button>
                    {isSuperAdmin && (
                      <Link
                        role="menuitem"
                        to="/super-admin"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#7020F8] dark:text-[#A78BFA] hover:bg-[#F4EFFF]/70 dark:hover:bg-[#2C1F52]/50 transition-colors"
                      >
                        <Shield className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>Super Admin</span>
                      </Link>
                    )}
                  </div>

                  <div className="pt-1 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Drawer Trigger (>=44px tap target) */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileDrawerOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#262730] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex justify-end bg-[#111114]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-[300px] max-w-[85vw] h-full bg-white dark:bg-[#17181E] border-l border-[#E5E5EC] dark:border-[#262730] shadow-2xl flex flex-col justify-between p-5">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#E5E5EC] dark:border-[#262730]">
                <PiclayaLogo variant="full" tone={isDark ? 'dark' : 'light'} size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-11 h-11 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <nav aria-label="Mobile studio navigation" className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item.to, location.pathname);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-[15px] transition-colors ${
                        active
                          ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                          : 'text-[#111114]/85 dark:text-[#E2E2EC] font-medium hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E5E5EC] dark:border-[#262730] space-y-1.5">
              <div className="px-2 pb-2">
                <p className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                  {displayName}
                </p>
                <p className="text-[12px] text-[#626270] dark:text-[#A1A1B2] truncate">
                  {displayEmail}
                </p>
              </div>
              {showBillingLinks ? (
                <Link
                  to="/billing"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]"
                >
                  <CreditCard className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                  <span>{planIndicatorText}</span>
                </Link>
              ) : (
                <div className="px-3 py-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] text-[12px] font-semibold">
                    Public Beta
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  openFeedbackModal('feedback');
                }}
                className="w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                <span>Give Feedback</span>
              </button>
              <button
                type="button"
                onClick={toggleUiTheme}
                className="w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                ) : (
                  <Moon className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                )}
                <span>{isDark ? 'Switch to light mode' : 'Switch to dark mode'}</span>
              </button>
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]"
              >
                <Globe className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                <span>Public website</span>
              </Link>
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#7020F8] dark:text-[#A78BFA] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50"
                >
                  <Shield className="w-4 h-4" strokeWidth={1.75} />
                  <span>Super Admin</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 bg-white dark:bg-[#111216] ${isEditorRoute ? '' : 'pb-16'}`}>
        <Outlet />
      </main>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pc-menu-pop flex items-start justify-between gap-3 px-4 py-3 rounded-[12px] text-[13.5px] border shadow-[0_12px_32px_rgba(17,17,20,0.18)] ${
                toast.tone === 'error'
                  ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                  : 'bg-[#111114] dark:bg-[#22232D] text-white border-white/10'
              }`}
            >
              <span className="leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="opacity-75 hover:opacity-100 shrink-0 mt-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      <FeedbackModal
        open={feedbackModalOpen}
        onClose={closeFeedbackModal}
        defaultCategory={feedbackModalCategory}
      />
    </div>
  );
}
