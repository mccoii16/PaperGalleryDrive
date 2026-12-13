import React from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FolderHeart,
  Globe,
  Images,
  LayoutGrid,
  Loader2,
  LogOut,
  Plus,
  Settings,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PiclayaLogo } from './PiclayaLogo';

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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9FF] text-[#111114] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-xs text-[#53535F]">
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
      <div className="min-h-screen bg-[#F7F1E7] text-[#201D1A] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FCF8F2] border border-[#201D1A]/14 rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-11 h-11 mx-auto rounded-full bg-[#F7F1E7] border border-[#201D1A]/14 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#A33F30]" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#554F47]">
              Account Suspended
            </p>
            <h1 className="font-editorial text-3xl font-normal">Workspace Paused</h1>
            <p className="text-sm text-[#554F47] leading-relaxed">
              Your account ({userProfile.email}) has been suspended by a platform administrator.
              Please contact{' '}
              <a
                href={`mailto:${publicSiteInfo.supportEmail}`}
                className="underline underline-offset-4 text-[#201D1A]"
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
              className="px-5 py-2.5 text-xs font-medium bg-[#172820] text-[#FFFBF5] rounded-full hover:bg-[#101D17] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F1E7] text-[#201D1A] flex flex-col">
      {/* Compact 3-zone Creator Workspace Header */}
      {!isEditorRoute && (
        <header className="sticky top-0 z-30 bg-[#F7F1E7]/94 backdrop-blur-md border-b border-[#201D1A]/12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
            {/* Zone 1: Brand Logo */}
            <Link
              to="/dashboard"
              aria-label="Piclaya Dashboard"
              className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <PiclayaLogo variant="full" tone="light" size="sm" />
            </Link>

            {/* Zone 2: Clean Desktop Navigation (5 items) */}
            <nav
              aria-label="Primary studio navigation"
              className="hidden md:flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#FCF8F2] border border-[#201D1A]/12"
            >
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-3.5 lg:px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#172820] text-[#FFFBF5]'
                        : 'text-[#554F47] hover:text-[#201D1A]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Zone 3: Plan Usage / Billing, Super Admin (if authorized), Site Link, Sign Out, Create Gallery */}
            <div className="flex items-center gap-2 shrink-0">
              {billing && (
                <Link
                  to="/billing"
                  data-testid="header-plan-usage"
                  className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[#201D1A]/18 bg-[#FCF8F2] text-[#201D1A] hover:border-[#A33F30] transition-colors whitespace-nowrap"
                >
                  <span className="tabular-nums">
                    {billing.activeGalleriesLimit === null
                      ? `${billing.effectivePlanName} · ${billing.activeGalleriesCount} active`
                      : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries`}
                  </span>
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border border-[#A33F30]/35 text-[#201D1A] hover:bg-[#A33F30]/8 transition-colors whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 text-[#A33F30]" aria-hidden="true" />
                  Super Admin
                </Link>
              )}
              <Link
                to="/"
                title="View public homepage"
                aria-label="View public homepage"
                className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#201D1A]/16 text-[#554F47] hover:text-[#201D1A] hover:border-[#201D1A]/35 transition-colors"
              >
                <Globe className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await signOutAccount();
                  navigate('/', { replace: true });
                }}
                title="Sign out"
                aria-label="Sign out of workspace"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#201D1A]/16 text-[#554F47] hover:text-[#201D1A] hover:border-[#201D1A]/35 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <Link
                to="/galleries/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#A33F30] text-[#FFFBF5] hover:bg-[#8A3326] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xs:inline">Create Gallery</span>
                <span className="xs:hidden">New</span>
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${isEditorRoute ? '' : 'pb-20 md:pb-12'}`}>
        <Outlet />
      </main>

      {/* Compact Mobile Bottom Navigation (5 items) */}
      {!isEditorRoute && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#F7F1E7]/96 backdrop-blur-md border-t border-[#201D1A]/12 grid grid-cols-5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                    isActive ? 'text-[#A33F30]' : 'text-[#554F47]'
                  }`
                }
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pg-surface-forest fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl text-xs border shadow-md ${
                toast.tone === 'error'
                  ? 'bg-[#8A3326] text-[#FFFBF5] border-[#F3AE93]/40'
                  : 'bg-[#172820] text-[#FFFBF5] border-[#FFFBF5]/15'
              }`}
            >
              <span className="leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="opacity-75 hover:opacity-100 shrink-0 mt-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
