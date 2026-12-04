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
      <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-xs text-[#6E6A67]">
          <Loader2 className="w-5 h-5 animate-spin text-[#B5A89B]" />
          <span>Loading your workspace…</span>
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
      <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E0DA] p-8 sm:p-10 text-center space-y-5">
          <div className="w-11 h-11 mx-auto rounded-full bg-[#F7F6F2] border border-[#E4E0DA] flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#7A3E48]" />
          </div>
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
              Account Suspended
            </p>
            <h1 className="font-editorial text-3xl font-medium">Workspace Paused</h1>
            <p className="text-sm text-[#4E4842] leading-relaxed">
              Your account ({userProfile.email}) has been suspended by a platform administrator.
              Please contact{' '}
              <a
                href={`mailto:${publicSiteInfo.supportEmail}`}
                className="underline underline-offset-4 text-[#171717]"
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
              className="px-5 py-2.5 text-xs font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#121211] text-[#191919] dark:text-[#F5F3EF] flex flex-col">
      {/* Compact 3-zone Creator Workspace Header */}
      {!isEditorRoute && (
        <header className="sticky top-0 z-30 bg-[#F9F8F5]/90 dark:bg-[#121211]/90 backdrop-blur-md border-b border-[#191919]/8 dark:border-white/8">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
            {/* Zone 1: Wordmark */}
            <Link
              to="/dashboard"
              className="font-editorial text-2xl font-medium tracking-tight text-[#191919] dark:text-[#F5F3EF] whitespace-nowrap shrink-0"
            >
              {publicSiteInfo.appName || 'PaperGallery'}
            </Link>

            {/* Zone 2: Clean Desktop Navigation (5 items) */}
            <nav
              aria-label="Primary studio navigation"
              className="hidden md:flex items-center gap-1 px-2 py-1.5 rounded-full bg-white dark:bg-[#1C1B1A] border border-[#191919]/10 dark:border-white/10 shadow-[0_2px_12px_rgba(25,25,25,0.04)]"
            >
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-3.5 lg:px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                        : 'text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-[#F5F3EF]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Zone 3: Super Admin (if authorized), Site Link, Sign Out, Create Gallery */}
            <div className="flex items-center gap-2 shrink-0">
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#B98094]/50 text-[#191919] dark:text-[#F5F3EF] hover:bg-[#B98094]/10 transition-colors whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 text-[#B98094]" />
                  Super Admin
                </Link>
              )}
              <Link
                to="/"
                title="View public homepage"
                aria-label="View public homepage"
                className="hidden sm:inline-flex items-center justify-center w-9 h-9 border border-[#191919]/12 dark:border-white/12 text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-[#F5F3EF] transition-colors"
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
                className="inline-flex items-center justify-center w-9 h-9 border border-[#191919]/12 dark:border-white/12 text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-[#F5F3EF] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <Link
                to="/galleries/new"
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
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
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#F9F8F5]/95 dark:bg-[#121211]/95 backdrop-blur-md border-t border-[#191919]/10 dark:border-white/10 grid grid-cols-5"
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
                    isActive
                      ? 'text-[#191919] dark:text-[#F5F3EF]'
                      : 'text-[#6E6A67] dark:text-[#8E8985]'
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
          className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start justify-between gap-3 px-4 py-3 text-xs border shadow-sm ${
                toast.tone === 'error'
                  ? 'bg-[#2B161A] text-[#F9F8F5] border-[#B98094]'
                  : 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]/15'
              }`}
            >
              <span className="leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100 shrink-0 mt-0.5"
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
