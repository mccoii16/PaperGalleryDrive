import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  FolderHeart,
  Images,
  LayoutGrid,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/galleries', label: 'Galleries', icon: Images, end: false },
  { to: '/collections', label: 'Collections', icon: FolderHeart, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

export function AdminLayout() {
  const { toasts, dismissToast, settings } = useApp();
  const location = useLocation();
  const isEditorRoute = location.pathname.startsWith('/editor/');

  return (
    <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#121211] text-[#191919] dark:text-[#F5F3EF] flex flex-col">
      {/* Compact 3-zone header with floating pill nav on desktop */}
      {!isEditorRoute && (
        <header className="sticky top-0 z-30 bg-[#F9F8F5]/90 dark:bg-[#121211]/90 backdrop-blur-md border-b border-[#191919]/8 dark:border-white/8">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Wordmark */}
            <Link
              to="/"
              className="font-editorial text-2xl font-medium tracking-tight text-[#191919] dark:text-[#F5F3EF] whitespace-nowrap shrink-0"
            >
              {settings.logoText || 'PaperGallery'}
            </Link>

            {/* Zone 2: Floating pill-shaped desktop navigation */}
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
                    `px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center shrink-0">
              <Link
                to="/galleries/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Gallery
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${isEditorRoute ? '' : 'pb-20 md:pb-12'}`}>
        <Outlet />
      </main>

      {/* Compact Mobile Bottom Navigation (<= 56px to respect 15% mobile sticky cap) */}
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

      {/* Restrained Toast Notifications */}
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
