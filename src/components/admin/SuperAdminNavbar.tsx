import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  CreditCard,
  Images,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { PiclayaLogo } from '../PiclayaLogo';
import { getUserInitials } from '../../utils/masonryLayout';

export type SuperAdminSection = 'overview' | 'samples' | 'feedback' | 'users' | 'plans' | 'settings';

interface SuperAdminNavbarProps {
  activeSection: SuperAdminSection;
  onSelectSection: (section: SuperAdminSection) => void;
  counts: {
    samples: number;
    feedback: number;
    users: number;
    plans: number;
  };
  loading: boolean;
  onRefresh: () => void;
  displayName: string;
  displayEmail: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

const NAV_TABS: Array<{
  id: SuperAdminSection;
  label: string;
  icon: LucideIcon;
}> = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'samples', label: 'Sample Galleries', icon: Images },
  { id: 'feedback', label: 'Feedback', icon: MessageSquare },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'plans', label: 'Plans', icon: Layers },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SuperAdminNavbar({
  activeSection,
  onSelectSection,
  counts,
  loading,
  onRefresh,
  displayName,
  displayEmail,
  isDark,
  onToggleTheme,
  onSignOut,
}: SuperAdminNavbarProps) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const userInitials = getUserInitials(displayName, displayEmail);

  const getTabCount = (id: SuperAdminSection): number | null => {
    if (id === 'samples') return counts.samples;
    if (id === 'feedback') return counts.feedback;
    if (id === 'users') return counts.users;
    if (id === 'plans') return counts.plans;
    return null;
  };

  const updateNavIndicator = () => {
    const navEl = desktopNavRef.current;
    if (!navEl) return;
    const activeBtn = navEl.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeBtn) {
      setIndicator((prev) => ({ ...prev, width: 0 }));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setIndicator({
      left: btnRect.left - navRect.left,
      width: btnRect.width,
      ready: true,
    });
  };

  useLayoutEffect(() => {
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
  }, [activeSection, counts.samples, counts.feedback, counts.users, counts.plans]);

  useEffect(() => {
    if (!accountMenuOpen && !mobileDrawerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        accountMenuOpen &&
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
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

  return (
    <>
      <header
        data-testid="super-admin-navbar"
        className="sticky top-0 z-30 bg-white/96 dark:bg-[#111216]/96 backdrop-blur-md border-b border-[#E5E5EC] dark:border-[#262730]"
      >
        <div className="w-full px-4 sm:px-[4.5vw] h-[68px] md:h-[74px] flex items-center justify-between gap-4">
          {/* Left: Piclaya Logo + Super Admin badge */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onSelectSection('overview')}
              aria-label="Piclaya Super Admin Overview"
              className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <PiclayaLogo variant="full" tone={isDark ? 'dark' : 'light'} size="md" />
            </button>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] whitespace-nowrap">
              Super Admin
            </span>
          </div>

          {/* Center: Single-row Horizontal Navigation with Sliding Purple Underline */}
          <nav
            ref={desktopNavRef}
            aria-label="Super Admin sections"
            className="relative hidden lg:flex items-center h-full gap-1 xl:gap-2"
          >
            {NAV_TABS.map((tab) => {
              const active = activeSection === tab.id;
              const count = getTabCount(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectSection(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  data-testid={`super-admin-tab-${tab.id}`}
                  className={`relative h-full px-3 xl:px-3.5 inline-flex items-center gap-1.5 text-[14.5px] tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#7020F8] dark:text-[#A78BFA] font-semibold'
                      : 'text-[#111114]/78 dark:text-[#D4D4E0] font-medium hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={`text-[11.5px] tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                        active
                          ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]'
                          : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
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

          {/* Right: Refresh icon, Back to workspace link, Account dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh platform data"
              aria-label="Refresh platform data"
              className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-[17px] h-[17px] ${loading ? 'animate-spin text-[#7020F8]' : ''}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13.5px] font-medium text-[#111114]/82 dark:text-[#D4D4E0] hover:text-[#7020F8] dark:hover:text-[#A78BFA] hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Back to workspace</span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden sm:block h-4 w-px bg-[#E5E5EC] dark:bg-[#262730]"
            />

            {/* Account Dropdown */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                data-testid="super-admin-account-trigger"
                className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] justify-center pl-1 pr-1.5 py-1 rounded-full hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#ECE3FF] dark:bg-[#2C1F52] text-[#5B21B6] dark:text-[#D8C4FF] text-[13px] font-semibold tracking-[0.01em] flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#60606F] dark:text-[#A1A1B2] transition-transform duration-150 ${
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
                  className="pc-menu-pop absolute right-0 mt-2 w-64 rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_16px_44px_rgba(17,17,20,0.14)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] py-2 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#E5E5EC] dark:border-[#262730]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                        {displayName}
                      </p>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] shrink-0">
                        Super Admin
                      </span>
                    </div>
                    <p className="text-[12px] text-[#60606F] dark:text-[#A1A1B2] truncate mt-0.5">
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
                      <User className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Account settings</span>
                    </Link>
                    <Link
                      role="menuitem"
                      to="/billing"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors"
                    >
                      <CreditCard className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Billing &amp; plans</span>
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        onToggleTheme();
                        setAccountMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {isDark ? (
                          <Sun className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
                      </span>
                      <span className="text-[11px] text-[#60606F] dark:text-[#A1A1B2]">
                        {isDark ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open Super Admin navigation"
              aria-expanded={mobileDrawerOpen}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#262730] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex justify-end bg-[#111114]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Super Admin navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-[310px] max-w-[86vw] h-full bg-white dark:bg-[#17181E] border-l border-[#E5E5EC] dark:border-[#262730] shadow-2xl flex flex-col justify-between p-5">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#E5E5EC] dark:border-[#262730]">
                <div className="flex items-center gap-2">
                  <PiclayaLogo variant="full" tone={isDark ? 'dark' : 'light'} size="sm" />
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                    Admin
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-11 h-11 rounded-[10px] flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <nav aria-label="Super Admin mobile sections" className="flex flex-col gap-1">
                {NAV_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeSection === tab.id;
                  const count = getTabCount(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        onSelectSection(tab.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-[15px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                          : 'text-[#111114]/85 dark:text-[#E2E2EC] font-medium hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>{tab.label}</span>
                      </span>
                      {count !== null && (
                        <span className="text-[12px] tabular-nums opacity-80">{count}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E5E5EC] dark:border-[#262730] space-y-1.5">
              <div className="px-2 pb-2">
                <p className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                  {displayName}
                </p>
                <p className="text-[12px] text-[#60606F] dark:text-[#A1A1B2] truncate">
                  {displayEmail}
                </p>
              </div>
              <Link
                to="/dashboard"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]"
              >
                <ArrowLeft className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                <span>Back to workspace</span>
              </Link>
              <button
                type="button"
                onClick={onToggleTheme}
                className="w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                ) : (
                  <Moon className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" strokeWidth={1.75} />
                )}
                <span>{isDark ? 'Switch to light mode' : 'Switch to dark mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-[10px] text-[14px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
