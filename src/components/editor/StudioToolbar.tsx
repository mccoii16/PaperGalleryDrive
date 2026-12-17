import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTopClose,
  PanelTopOpen,
  QrCode,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Undo2,
} from 'lucide-react';
import type { GalleryRecord } from '../../types/gallery';

export type StudioViewport = 'desktop' | 'tablet' | 'mobile';

interface StudioToolbarProps {
  gallery: GalleryRecord;
  autosaveState: 'saved' | 'saving' | 'unsaved' | 'error';
  autosaveError?: string | null;
  canUndo: boolean;
  canRedo: boolean;
  viewport: StudioViewport;
  sidebarOpen: boolean;
  focusMode: boolean;
  fullscreenPreview: boolean;
  guestPreview: boolean;
  publishing: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRetrySave?: () => void;
  onResetDefaults: () => void;
  onChangeViewport: (viewport: StudioViewport) => void;
  onToggleSidebar: () => void;
  onToggleFocusMode: () => void;
  onOpenMobileDrawer: () => void;
  onToggleFullscreen: () => void;
  onToggleGuestPreview: () => void;
  onOpenQr: () => void;
  onPublish: () => void;
}

export function StudioToolbar({
  gallery,
  autosaveState,
  autosaveError,
  canUndo,
  canRedo,
  viewport,
  sidebarOpen,
  focusMode,
  fullscreenPreview,
  guestPreview,
  publishing,
  onUndo,
  onRedo,
  onRetrySave,
  onResetDefaults,
  onChangeViewport,
  onToggleSidebar,
  onToggleFocusMode,
  onOpenMobileDrawer,
  onToggleFullscreen,
  onToggleGuestPreview,
  onOpenQr,
  onPublish,
}: StudioToolbarProps) {
  const autosaveLabel =
    autosaveState === 'saving'
      ? 'Saving…'
      : autosaveState === 'error'
        ? 'Save failed'
        : autosaveState === 'unsaved'
          ? 'Unsaved edits'
          : 'Saved';

  const statusLabel =
    gallery.status === 'published'
      ? gallery.hasUnpublishedChanges
        ? 'Unpublished edits'
        : 'Published'
      : 'Draft';

  return (
    <header
      data-testid="studio-toolbar"
      className="h-14 px-3 sm:px-4 bg-white dark:bg-[#15161C] border-b border-[#E5E5EC] dark:border-[#24252E] flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30"
    >
      {/* Left: Back to Galleries, Sidebar toggle, Gallery title & Autosave status */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <Link
          to="/galleries"
          aria-label="Back to Galleries"
          title="Back to Galleries"
          className="h-9 w-9 md:h-8 md:w-auto md:px-2.5 rounded-[8px] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
          <span className="hidden xl:inline">Galleries</span>
        </Link>

        {/* Desktop collapsible left sidebar button */}
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Collapse design sidebar' : 'Expand design sidebar'}
          title={sidebarOpen ? 'Collapse design sidebar' : 'Expand design sidebar'}
          aria-pressed={sidebarOpen}
          className={`hidden lg:inline-flex w-8 h-8 rounded-[8px] items-center justify-center border transition-colors cursor-pointer shrink-0 ${
            sidebarOpen
              ? 'border-[#7020F8]/35 bg-[#7020F8]/8 text-[#7020F8] dark:text-[#B388FF]'
              : 'border-[#E5E5EC] dark:border-[#2A2B36] text-[#5C5C6B] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B]'
          }`}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
        </button>

        {/* Mobile settings drawer trigger */}
        <button
          type="button"
          onClick={onOpenMobileDrawer}
          aria-label="Open design settings"
          className="lg:hidden h-9 md:h-8 px-2.5 rounded-[8px] inline-flex items-center gap-1.5 text-[12px] font-medium border border-[#E5E5EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Design</span>
        </button>

        <div className="h-5 w-px bg-[#E6E6EE] dark:bg-[#262732] hidden sm:block shrink-0" />

        <div className="min-w-0">
          <h1 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[#111114] dark:text-[#F4F4F8] truncate">
            {gallery.eventName}
          </h1>
          <p
            data-testid="studio-autosave-status"
            title={autosaveState === 'error' && autosaveError ? autosaveError : undefined}
            className="text-[11px] text-[#6A6A7A] dark:text-[#9898A8] truncate flex items-center gap-1.5"
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                autosaveState === 'saving'
                  ? 'bg-[#7020F8] animate-pulse'
                  : autosaveState === 'error'
                    ? 'bg-red-500'
                    : autosaveState === 'unsaved'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
              }`}
            />
            <span className={autosaveState === 'error' ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
              {autosaveLabel}
            </span>
            {autosaveState === 'error' && onRetrySave ? (
              <button
                type="button"
                onClick={onRetrySave}
                className="underline underline-offset-2 text-[#7020F8] dark:text-[#B388FF] font-semibold hover:opacity-80 cursor-pointer"
              >
                Retry
              </button>
            ) : (
              <>
                <span className="hidden sm:inline opacity-60">·</span>
                <span className="hidden sm:inline">{statusLabel}</span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Center: Responsive Device Preview Switcher + Undo/Redo */}
      <div className="hidden md:flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label="Preview device viewport"
          className="flex items-center gap-0.5 p-0.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#F4F4F8] dark:bg-[#101116]"
        >
          {(
            [
              { id: 'desktop', icon: Monitor, label: 'Desktop preview' },
              { id: 'tablet', icon: Tablet, label: 'Tablet preview' },
              { id: 'mobile', icon: Smartphone, label: 'Mobile preview' },
            ] as const
          ).map((vp) => {
            const Icon = vp.icon;
            const active = viewport === vp.id;
            return (
              <button
                key={vp.id}
                type="button"
                onClick={() => onChangeViewport(vp.id)}
                aria-label={vp.label}
                title={vp.label}
                aria-pressed={active}
                className={`h-7 w-8 rounded-[6px] inline-flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#242530] text-[#7020F8] dark:text-[#B388FF] shadow-[0_1px_2px_rgba(17,17,20,0.08)]'
                    : 'text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo change"
            title="Undo (Ctrl+Z)"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo change"
            title="Redo (Ctrl+Shift+Z)"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Mobile Undo/Redo, Preview as Guest, Fullscreen Preview, Reset, Share, Publish */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden min-[375px]:flex md:hidden items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo change"
            title="Undo"
            className="w-9 h-9 rounded-[8px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo change"
            title="Redo"
            className="w-9 h-9 rounded-[8px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleGuestPreview}
          aria-pressed={guestPreview}
          aria-label="Preview as Guest"
          title="Preview gallery as a guest"
          className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] text-[12px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
            guestPreview
              ? 'border-[#7020F8] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A3FF]'
              : 'border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{guestPreview ? 'Exit Guest View' : 'Preview as Guest'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleFocusMode}
          aria-pressed={focusMode}
          data-testid="studio-focus-mode-btn"
          aria-label={focusMode ? 'Show app navigation' : 'Hide app navigation (Focus mode)'}
          title={focusMode ? 'Show app navigation' : 'Hide app navigation (Focus mode)'}
          className={`hidden sm:inline-flex w-8 h-8 rounded-[8px] items-center justify-center border transition-colors cursor-pointer ${
            focusMode
              ? 'border-[#7020F8] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A3FF]'
              : 'border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B]'
          }`}
        >
          {focusMode ? (
            <PanelTopOpen className="w-3.5 h-3.5" />
          ) : (
            <PanelTopClose className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={fullscreenPreview}
          aria-label={fullscreenPreview ? 'Exit fullscreen preview' : 'Fullscreen preview'}
          title={fullscreenPreview ? 'Exit fullscreen preview (Esc)' : 'Fullscreen preview'}
          className={`hidden sm:inline-flex w-8 h-8 rounded-[8px] items-center justify-center border transition-colors cursor-pointer ${
            fullscreenPreview
              ? 'border-[#7020F8] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A3FF]'
              : 'border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B]'
          }`}
        >
          {fullscreenPreview ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onResetDefaults}
          aria-label="Reset design defaults"
          title="Reset design defaults"
          className="hidden xl:inline-flex w-8 h-8 rounded-[8px] items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#5C5C6B] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {gallery.status === 'published' && (
          <>
            <button
              type="button"
              onClick={onOpenQr}
              aria-label="Share QR code"
              title="Share link & QR code"
              className="w-9 h-9 md:w-8 md:h-8 rounded-[8px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
            </button>
            <a
              href={`/g/${encodeURIComponent(gallery.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open published gallery"
              title="Open published gallery"
              className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] text-[12px] font-medium border border-[#E5E5EC] dark:border-[#2A2B36] text-[#343440] dark:text-[#D2D2DF] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Live</span>
            </a>
          </>
        )}

        <button
          type="button"
          disabled={publishing}
          onClick={onPublish}
          className="inline-flex items-center gap-1.5 h-9 md:h-8 px-3 md:px-3.5 rounded-[8px] text-[12.5px] font-semibold bg-[#7020F8] text-white hover:bg-[#5B15D6] disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>
            {publishing ? (
              'Publishing…'
            ) : gallery.status === 'published' ? (
              'Publish'
            ) : (
              <>
                Publish<span className="hidden sm:inline"> gallery</span>
              </>
            )}
          </span>
        </button>
      </div>
    </header>
  );
}
