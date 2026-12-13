import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  Settings,
  Shield,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PiclayaLogo } from './PiclayaLogo';
import { getUserInitials } from '../utils/masonryLayout';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/galleries', label: 'Galleries', icon: Images, end: false },
  { to: '/collections', label: 'Collections', icon: FolderHeart, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

export function AdminLayout() {
  const {
    authReady,
    currentUser,
    isSuperAdmin,
    userProfile,
    billing,
    signOutAccount,
    toasts,
    dismissToast,
    publicSiteInfo,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const isEditorRoute = location.pathname.startsWith('/editor/');

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  // Measure active desktop nav link to glide the thin purple underline smoothly along the bottom border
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

  useLayoutEffect(() => {
    if (isEditorRoute) return;
    updateNavIndicator();
    const handleResize = () => updateNavIndicator();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [location.pathname, isEditorRoute]);

  // Close menus on route change
  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Close account menu / mobile drawer on outside click or Escape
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
      <div className="min-h-screen bg-white text-[#111114] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-xs text-[#60606F]">
          <PiclayaLogo variant="full" tone="light" size="sm" />
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#7020F8]" />
            <span>Loading your workspace…</span>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  if (userProfile && userProfile.status === 'suspended') {
    return (
      <div className="min-h-screen bg-white text-[#111114] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E5EC] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-[0_12px_36px_rgba(17,17,20,0.06)]">
          <div className="w-11 h-11 mx-auto rounded-full bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#858591]">
              Account Suspended
            </p>
            <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#111114]">
              Workspace Paused
            </h1>
            <p className="text-sm text-[#60606F] leading-relaxed">
              Your account ({userProfile.email}) has been suspended by a platform administrator.
              Please contact{' '}
              <a
                href={`mailto:${publicSiteInfo.supportEmail}`}
                className="underline underline-offset-4 text-[#111114] hover:text-[#7020F8]"
              >
                {publicSiteInfo.supportEmail}
              </a>{' '}
              for assistance.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                await signOutAccount();
                navigate('/', { replace: true });
              }}
              className="px-5 py-2.5 text-xs font-semibold bg-[#111114] text-white rounded-[10px] hover:bg-[#27272E] transition-colors cursor-pointer"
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

  const planIndicatorText = billing
    ? billing.isGrandfatheredEarlyAccess || publicSiteInfo.earlyAccessEnabled
      ? 'Early access'
      : billing.activeGalleriesLimit === null
        ? billing.effectivePlanName
        : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount}/${billing.activeGalleriesLimit}`
    : publicSiteInfo.earlyAccessEnabled
      ? 'Early access'
      : 'Free';

  const planIndicatorTitle = billing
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
    <div className="min-h-screen bg-white text-[#111114] flex flex-col">
      {/* Unified Piclaya Authenticated Top Navigation Bar */}
      {!isEditorRoute && (
        <header
          data-testid="dashboard-navbar"
          className="sticky top-0 z-30 bg-white/96 backdrop-blur-md border-b border-[#E5E5EC]"
        >
          <div className="w-full px-4 sm:px-[3.5vw] h-[66px] md:h-[74px] flex items-center justify-between gap-4">
            {/* Left: Piclaya Brand Logo */}
            <Link
              to="/dashboard"
              aria-label="Piclaya Dashboard"
              className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <PiclayaLogo variant="full" tone="light" size="md" />
            </Link>

            {/* Center: Clean Horizontal Unboxed Navigation Links with Sliding Purple Underline */}
            <nav
              ref={desktopNavRef}
              aria-label="Primary studio navigation"
              className="relative hidden md:flex items-center h-full gap-1 lg:gap-2"
            >
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative h-full px-3.5 lg:px-4 inline-flex items-center text-[14.5px] tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-[#7020F8] font-semibold'
                        : 'text-[#111114]/80 font-medium hover:text-[#111114]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {/* Sliding animated bottom underline flush with header border */}
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${indicator.left}px, 0, 0)`,
                  width: `${indicator.width}px`,
                  opacity: indicator.width > 0 ? 1 : 0,
                  transition: indicator.ready
                    ? 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease'
                    : 'none',
                }}
                className="pointer-events-none absolute left-0 bottom-[-1px] h-[2.5px] bg-[#7020F8] rounded-t-full"
              />
            </nav>

            {/* Right: Early Access / Plan Label, Divider, Website Icon, User Avatar Dropdown */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
              <Link
                to="/billing"
                title={planIndicatorTitle}
                data-testid="header-plan-usage"
                className="hidden sm:inline-flex items-center text-[13.5px] font-medium text-[#111114]/80 hover:text-[#7020F8] transition-colors whitespace-nowrap"
              >
                {planIndicatorText}
              </Link>

              <span
                aria-hidden="true"
                className="hidden sm:block h-5 w-px bg-[#E5E5EC]"
              />

              <Link
                to="/"
                title="View public website"
                aria-label="View public website"
                className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#111114]/80 hover:text-[#111114] hover:bg-[#F7F7FA] transition-colors"
              >
                <Globe className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </Link>

              {/* Profile Avatar Dropdown */}
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  aria-label="Open account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  data-testid="account-menu-trigger"
                  className="inline-flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full hover:bg-[#F7F7FA] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-[#ECE3FF] text-[#5B21B6] text-[13px] font-semibold tracking-[0.01em] flex items-center justify-center shrink-0">
                    {userInitials}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#60606F] transition-transform duration-150 ${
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
                    className="pc-menu-pop absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E5E5EC] shadow-[0_16px_44px_rgba(17,17,20,0.12)] py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-[#E5E5EC]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-[#111114] truncate">
                          {displayName}
                        </p>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F4EFFF] text-[#7020F8] shrink-0">
                          {roleLabel}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#60606F] truncate mt-0.5">{displayEmail}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        role="menuitem"
                        to="/account"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors"
                      >
                        <User className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Account settings</span>
                      </Link>
                      <Link
                        role="menuitem"
                        to="/billing"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Plan &amp; billing</span>
                      </Link>
                      {isSuperAdmin && (
                        <Link
                          role="menuitem"
                          to="/super-admin"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#7020F8] hover:bg-[#F4EFFF]/65 transition-colors"
                        >
                          <Shield className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Super Admin</span>
                        </Link>
                      )}
                    </div>

                    <div className="pt-1 border-t border-[#E5E5EC]">
                      <button
                        role="menuitem"
                        type="button"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Hamburger Drawer Button */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileDrawerOpen}
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E5E5EC] text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Mobile Slide-Over Navigation Drawer */}
      {!isEditorRoute && mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex justify-end bg-[#111114]/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-[300px] max-w-[85vw] h-full bg-white border-l border-[#E5E5EC] shadow-2xl flex flex-col justify-between p-5">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#E5E5EC]">
                <PiclayaLogo variant="full" tone="light" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#60606F] hover:text-[#111114] hover:bg-[#F7F7FA] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <nav aria-label="Mobile studio navigation" className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-[14.5px] transition-colors ${
                          isActive
                            ? 'bg-[#F4EFFF] text-[#7020F8] font-semibold'
                            : 'text-[#111114]/85 font-medium hover:bg-[#F7F7FA]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E5E5EC] space-y-2">
              <div className="px-2 pb-2">
                <p className="text-[13px] font-semibold text-[#111114] truncate">{displayName}</p>
                <p className="text-[12px] text-[#60606F] truncate">{displayEmail}</p>
              </div>
              <Link
                to="/billing"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111114] hover:bg-[#F7F7FA]"
              >
                <CreditCard className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} />
                <span>{planIndicatorText}</span>
              </Link>
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111114] hover:bg-[#F7F7FA]"
              >
                <Globe className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} />
                <span>Public website</span>
              </Link>
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#7020F8] hover:bg-[#F4EFFF]"
                >
                  <Shield className="w-4 h-4" strokeWidth={1.75} />
                  <span>Super Admin</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 bg-white ${isEditorRoute ? '' : 'pb-14'}`}>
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
              className={`pc-menu-pop flex items-start justify-between gap-3 px-4 py-3 rounded-xl text-[13px] border shadow-[0_12px_32px_rgba(17,17,20,0.16)] ${
                toast.tone === 'error'
                  ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                  : 'bg-[#111114] text-white border-white/10'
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
    </div>
  );
}
