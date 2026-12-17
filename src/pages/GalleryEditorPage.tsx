import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Minimize2,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { SafeImage } from '../components/SafeImage';
import { BrandLoadingIndicator } from '../components/PiclayaLogo';
import { StudioToolbar, type StudioViewport } from '../components/editor/StudioToolbar';
import { StudioSidebar, type StudioAccordionId } from '../components/editor/StudioSidebar';
import type { MotionReplayScope } from '../components/editor/MotionEffectsPanel';
import { ThemeGalleryModal } from '../components/editor/ThemeGalleryModal';
import type {
  GalleryDesignConfig,
  GalleryMediaItem,
  GalleryThemeId,
  PublicGalleryMediaItem,
} from '../types/gallery';
import { createDefaultDesignConfig } from '../utils/galleryUtils';
import { isStudioDesignActive } from '../utils/galleryDesignStudio';
import {
  buildThemeConfigPatch,
  getGalleryThemeById,
  type ThemeApplyScope,
} from '../utils/galleryThemes';

function mapTabQueryToSection(tabParam: string | null): StudioAccordionId {
  switch (tabParam) {
    case 'themes':
      return 'themes';
    case 'cover':
      return 'cover';
    case 'motion':
      return 'motion';
    case 'typography':
      return 'typography';
    case 'appearance':
    case 'colors':
      return 'colors';
    case 'layout':
      return 'layout';
    case 'storytelling':
      return 'storytelling';
    case 'privacy':
    case 'navigation':
      return 'navigation';
    case 'branding':
      return 'branding';
    case 'footer':
      return 'footer';
    default:
      return 'themes';
  }
}

export function GalleryEditorPage() {
  const { galleryId } = useParams<{ galleryId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    loading: workspaceLoading,
    galleries,
    collections,
    media,
    settings,
    billing,
    entitlements,
    isPublicBetaMode,
    getAuthHeaders,
    updateGallery,
    publishGallery,
    syncGalleryNow,
    pushToast,
  } = useApp();

  const gallery = useMemo(
    () => galleries.find((g) => g.id === galleryId) || null,
    [galleries, galleryId],
  );

  const galleryMedia = useMemo(
    () =>
      media
        .filter((m) => m.galleryId === galleryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [media, galleryId],
  );

  const galleryCollections = useMemo(
    () =>
      collections
        .filter((c) => c.galleryId === galleryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [collections, galleryId],
  );

  const [draftConfig, setDraftConfig] = useState<GalleryDesignConfig | null>(null);
  const [history, setHistory] = useState<GalleryDesignConfig[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [viewport, setViewport] = useState<StudioViewport>('desktop');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [guestPreview, setGuestPreview] = useState(false);
  const [guestFavorites, setGuestFavorites] = useState<string[]>([]);
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
  const [autosaveState, setAutosaveState] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [visibleStripCount, setVisibleStripCount] = useState(30);
  const [pendingThemePreview, setPendingThemePreview] = useState<{
    themeId: GalleryThemeId;
    scope: ThemeApplyScope;
  } | null>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [motionReplayTokens, setMotionReplayTokens] = useState({
    cover: 0,
    text: 0,
    gallery: 0,
  });
  const [viewerPreviewRequest, setViewerPreviewRequest] = useState<{
    type: 'lightbox' | 'slideshow';
    nonce: number;
  } | null>(null);
  const [editingStoryBlockId, setEditingStoryBlockId] = useState<string | null>(null);
  const [storyScrollRequest, setStoryScrollRequest] = useState<{
    blockId: string;
    nonce: number;
  } | null>(null);
  const [footerScrollRequest, setFooterScrollRequest] = useState(0);
  const [sidebarSectionRequest, setSidebarSectionRequest] = useState<{
    id: StudioAccordionId;
    nonce: number;
  } | null>(null);

  const initialSection = mapTabQueryToSection(searchParams.get('tab'));
  const resumePublishRequested = searchParams.get('resumePublish') === '1';
  const activeEventPassForGallery = useMemo(
    () => (billing?.activeEventPasses || []).find((p) => p.galleryId === galleryId) || null,
    [billing, galleryId],
  );
  const canRemoveAttributionForGallery = Boolean(
    billing?.canRemoveAttribution || activeEventPassForGallery,
  );

  const initializedIdRef = useRef<string | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const saveSeqRef = useRef(0);
  const pendingSaveRef = useRef<{ galleryId: string; config: GalleryDesignConfig } | null>(null);
  const updateGalleryRef = useRef(updateGallery);
  updateGalleryRef.current = updateGallery;

  const flushPendingSaveForPreviousGallery = useCallback(() => {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (pending) {
      void updateGalleryRef.current(pending.galleryId, { draftConfig: pending.config }).catch(() => {
        // Background flush on switch/unmount; avoid unhandled rejection
      });
    }
  }, []);

  useEffect(() => {
    if (gallery && initializedIdRef.current !== gallery.id) {
      if (initializedIdRef.current !== null) {
        saveSeqRef.current += 1;
        flushPendingSaveForPreviousGallery();
      }
      initializedIdRef.current = gallery.id;
      const baseDefaults = createDefaultDesignConfig(settings);
      const rawDraft = gallery.draftConfig
        ? structuredClone(gallery.draftConfig)
        : ({} as Partial<GalleryDesignConfig>);
      const hydrated: GalleryDesignConfig = {
        ...baseDefaults,
        ...rawDraft,
        // Preserve original presentation version (v1 Classic stays v1; never auto-convert)
        designVersion: rawDraft.designVersion,
      };
      setDraftConfig(hydrated);
      setHistory([hydrated]);
      setHistoryIndex(0);
      setAutosaveState('saved');
      setAutosaveError(null);
      setPendingThemePreview(null);
      setEditingStoryBlockId(null);
    }
  }, [gallery, settings, flushPendingSaveForPreviousGallery]);

  const executeAutosave = useCallback(
    async (targetGalleryId: string, nextConfig: GalleryDesignConfig, seq: number) => {
      if (seq !== saveSeqRef.current) return;
      setAutosaveState('saving');
      setAutosaveError(null);
      try {
        await updateGallery(targetGalleryId, { draftConfig: nextConfig });
        if (seq === saveSeqRef.current) {
          pendingSaveRef.current = null;
          setAutosaveState('saved');
          setAutosaveError(null);
        }
      } catch (err) {
        if (seq === saveSeqRef.current) {
          const message =
            err instanceof Error ? err.message : 'Unable to save draft changes. Check your connection.';
          setAutosaveState('error');
          setAutosaveError(message);
          pushToast(`Autosave failed: ${message}`, 'error');
        }
      }
    },
    [updateGallery, pushToast],
  );

  const scheduleAutosave = useCallback(
    (nextConfig: GalleryDesignConfig) => {
      if (!gallery) return;
      const targetGalleryId = gallery.id;
      const seq = ++saveSeqRef.current;
      pendingSaveRef.current = { galleryId: targetGalleryId, config: nextConfig };
      setAutosaveState('unsaved');
      setAutosaveError(null);
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        autosaveTimerRef.current = null;
        void executeAutosave(targetGalleryId, nextConfig, seq);
      }, 650);
    },
    [gallery, executeAutosave],
  );

  const handleRetryAutosave = useCallback(() => {
    if (!gallery || !draftConfig) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const seq = ++saveSeqRef.current;
    pendingSaveRef.current = { galleryId: gallery.id, config: draftConfig };
    void executeAutosave(gallery.id, draftConfig, seq);
  }, [gallery, draftConfig, executeAutosave]);

  useEffect(() => {
    return () => {
      saveSeqRef.current += 1;
      flushPendingSaveForPreviousGallery();
    };
  }, [flushPendingSaveForPreviousGallery]);

  // Warn before accidentally closing or reloading the tab with unsaved edits
  useEffect(() => {
    if (autosaveState === 'saved') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [autosaveState]);

  const applyConfigPatch = useCallback(
    (patch: Partial<GalleryDesignConfig>) => {
      if (!draftConfig) return;
      setPendingThemePreview(null);
      const next = { ...draftConfig, ...patch };
      const nextHistory = [...history.slice(0, historyIndex + 1), next].slice(-30);
      setDraftConfig(next);
      setHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      scheduleAutosave(next);
    },
    [draftConfig, history, historyIndex, scheduleAutosave],
  );

  // Replay animation locally without touching draftConfig, history, or autosave
  const handleReplayMotion = useCallback((scope: MotionReplayScope) => {
    setMotionReplayTokens((prev) => ({
      cover: scope === 'all' || scope === 'cover' ? prev.cover + 1 : prev.cover,
      text: scope === 'all' || scope === 'text' ? prev.text + 1 : prev.text,
      gallery: scope === 'all' || scope === 'gallery' ? prev.gallery + 1 : prev.gallery,
    }));
  }, []);

  // Launch live Lightbox or Slideshow preview without altering draftConfig or autosave
  const handlePreviewViewer = useCallback((target: 'lightbox' | 'slideshow') => {
    setMobileDrawerOpen(false);
    setViewerPreviewRequest((prev) => ({
      type: target,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const handleScrollToStoryBlock = useCallback((blockId: string) => {
    setStoryScrollRequest((prev) => ({
      blockId,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const handleScrollToFooter = useCallback(() => {
    setFooterScrollRequest((prev) => prev + 1);
  }, []);

  const handleEditorPreviewLinkClick = useCallback(
    (label: string) => {
      pushToast(
        `"${label}" is paused while editing — use Test Link in Footer settings or Preview as Guest.`,
        'info',
      );
    },
    [pushToast],
  );

  const handleSelectStoryBlockFromPreview = useCallback((blockId: string) => {
    setEditingStoryBlockId(blockId);
    setSidebarSectionRequest((prev) => ({
      id: 'storytelling',
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileDrawerOpen(true);
    } else {
      setSidebarOpen(true);
    }
  }, []);

  const handleStartThemePreview = useCallback(
    (themeId: GalleryThemeId, scope: ThemeApplyScope) => {
      setPendingThemePreview({ themeId, scope });
    },
    [],
  );

  const handleCancelThemePreview = useCallback(() => {
    setPendingThemePreview(null);
  }, []);

  const handleApplyThemeDirect = useCallback(
    (themeId: GalleryThemeId, scope: ThemeApplyScope) => {
      if (!draftConfig) return;
      const themeDef = getGalleryThemeById(themeId);
      const res = buildThemeConfigPatch(draftConfig, themeId, scope, entitlements?.allowedLayouts);
      applyConfigPatch(res.patch);
      if (themeDef) {
        const scopeLabel =
          scope === 'colors' ? 'colors' : scope === 'typography' ? 'typography' : 'theme';
        pushToast(`Applied ${themeDef.name} ${scopeLabel}.`, 'success');
      }
    },
    [draftConfig, entitlements?.allowedLayouts, applyConfigPatch, pushToast],
  );

  const handleConfirmThemePreview = useCallback(() => {
    if (!pendingThemePreview) return;
    handleApplyThemeDirect(pendingThemePreview.themeId, pendingThemePreview.scope);
  }, [pendingThemePreview, handleApplyThemeDirect]);

  const handleRestoreThemeDefaults = useCallback(() => {
    if (!draftConfig?.themePresetId) return;
    const themeDef = getGalleryThemeById(draftConfig.themePresetId);
    const res = buildThemeConfigPatch(
      draftConfig,
      draftConfig.themePresetId,
      'full',
      entitlements?.allowedLayouts,
    );
    applyConfigPatch(res.patch);
    if (themeDef) {
      pushToast(`Restored ${themeDef.name} theme defaults.`, 'info');
    }
  }, [draftConfig, entitlements?.allowedLayouts, applyConfigPatch, pushToast]);

  const handleCoverFocalDrag = useCallback(
    (x: number, y: number, target: 'desktop' | 'mobile') => {
      if (!draftConfig) return;
      const isMobileTarget = target === 'mobile' || viewport === 'mobile';
      const next: GalleryDesignConfig = isMobileTarget
        ? { ...draftConfig, coverMobileFocalX: x, coverMobileFocalY: y }
        : { ...draftConfig, coverFocalX: x, coverFocalY: y };
      setDraftConfig(next);
      scheduleAutosave(next);
    },
    [draftConfig, viewport, scheduleAutosave],
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const target = history[prevIdx];
    setHistoryIndex(prevIdx);
    setDraftConfig(target);
    scheduleAutosave(target);
  }, [history, historyIndex, scheduleAutosave]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const target = history[nextIdx];
    setHistoryIndex(nextIdx);
    setDraftConfig(target);
    scheduleAutosave(target);
  }, [history, historyIndex, scheduleAutosave]);

  // Keyboard shortcuts: Cmd/Ctrl+Z (Undo), Cmd/Ctrl+Shift+Z or Ctrl+Y (Redo), Esc (exit fullscreen/drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (themeModalOpen) {
          return;
        }
        if (pendingThemePreview) {
          setPendingThemePreview(null);
          return;
        }
        if (fullscreenPreview) {
          setFullscreenPreview(false);
          return;
        }
        if (mobileDrawerOpen) {
          setMobileDrawerOpen(false);
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditingInput) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreenPreview, mobileDrawerOpen, pendingThemePreview, themeModalOpen, handleUndo, handleRedo]);

  const handleResetDefaults = () => {
    if (!draftConfig) return;
    const fresh = createDefaultDesignConfig(settings, draftConfig.coverMediaId);
    // Preserve current presentation version when resetting defaults
    applyConfigPatch({
      ...fresh,
      designVersion: draftConfig.designVersion,
    });
    pushToast('Draft styling reset to studio defaults.', 'info');
  };

  const handlePublish = async () => {
    if (!gallery || !draftConfig || publishing) return;
    // Cancel any pending debounced autosave so it cannot race or overwrite right after publish
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const publishSeq = ++saveSeqRef.current;
    pendingSaveRef.current = { galleryId: gallery.id, config: draftConfig };
    setPublishing(true);
    setAutosaveState('saving');
    setAutosaveError(null);
    try {
      await updateGallery(gallery.id, { draftConfig });
      pendingSaveRef.current = null;
      await publishGallery(gallery.id);
      if (publishSeq === saveSeqRef.current) {
        setAutosaveState('saved');
        setAutosaveError(null);
      }
      if (resumePublishRequested) {
        const next = new URLSearchParams(searchParams);
        next.delete('resumePublish');
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to publish gallery.';
      if (publishSeq === saveSeqRef.current) {
        setAutosaveState(pendingSaveRef.current ? 'error' : 'saved');
        setAutosaveError(pendingSaveRef.current ? message : null);
      }
      if (err instanceof WorkspaceApiError && err.code === 'ACTIVE_GALLERY_LIMIT_REACHED') {
        setShowLimitModal(true);
      } else {
        pushToast(message, 'error');
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleSyncDriveNow = async () => {
    if (!gallery || !gallery.driveFolderId || gallery.isSampleDemo) return;
    setSyncingDrive(true);
    try {
      await syncGalleryNow(gallery.id);
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleToggleHidePhoto = async (item: GalleryMediaItem) => {
    if (!gallery) return;
    const nextMedia = galleryMedia.map((m) =>
      m.id === item.id ? { ...m, hidden: !m.hidden } : m,
    );
    try {
      await updateGallery(gallery.id, { media: nextMedia });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update photo visibility.', 'error');
    }
  };

  const handleReorderDrop = async (targetId: string) => {
    if (!gallery || !draggedId || draggedId === targetId) return;
    const list = [...galleryMedia];
    const fromIdx = list.findIndex((m) => m.id === draggedId);
    const toIdx = list.findIndex((m) => m.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setDraggedId(null);
    try {
      await updateGallery(gallery.id, { media: list });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reorder photographs.', 'error');
    }
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gallery || !newCollectionName.trim()) return;
    const nextCol = {
      id: `col-${Date.now()}`,
      galleryId: gallery.id,
      name: newCollectionName.trim(),
      sortOrder: galleryCollections.length,
      createdAt: new Date().toISOString(),
    };
    try {
      await updateGallery(gallery.id, {
        collections: [...galleryCollections, nextCol],
      });
      setNewCollectionName('');
      pushToast(`Added chapter "${nextCol.name}".`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add chapter.', 'error');
    }
  };

  const handleToggleGuestFavorite = useCallback((mediaId: string) => {
    setGuestFavorites((prev) =>
      prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId],
    );
  }, []);

  const gallerySlug = gallery?.slug ?? '';
  const publicPreviewMedia: PublicGalleryMediaItem[] = useMemo(
    () =>
      galleryMedia
        .filter((m) => !m.hidden)
        .map((m) => ({
          id: m.id,
          filename: m.filename,
          mimeType: m.mimeType,
          width: m.width,
          height: m.height,
          sizeBytes: m.sizeBytes,
          collectionId: m.collectionId,
          sortOrder: m.sortOrder,
          isPhotostrip: m.isPhotostrip,
          takenAt: m.takenAt,
          thumbUrl: m.thumbUrl,
          previewUrl: m.previewUrl,
          downloadUrl: `/api/media/${encodeURIComponent(gallerySlug)}/${encodeURIComponent(m.id)}/download`,
          stripFrames: m.stripFrames,
          stripCaption: m.stripCaption,
        })),
    [galleryMedia, gallerySlug],
  );

  const samplePhotoUrls = useMemo(
    () =>
      publicPreviewMedia
        .slice(0, 5)
        .map((m) => m.thumbUrl || m.previewUrl)
        .filter(Boolean),
    [publicPreviewMedia],
  );

  if (workspaceLoading && !gallery) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <BrandLoadingIndicator label="Opening Gallery Studio…" />
      </div>
    );
  }

  if (!gallery || !draftConfig) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="font-editorial text-3xl">Gallery not found</h1>
        <Link to="/galleries" className="text-xs underline underline-offset-4">
          Return to Galleries
        </Link>
      </div>
    );
  }

  const activeCoverItem =
    publicPreviewMedia.find((m) => m.id === draftConfig.coverMediaId) ||
    publicPreviewMedia[0] ||
    null;

  const previewThemeDef = pendingThemePreview
    ? getGalleryThemeById(pendingThemePreview.themeId)
    : null;

  const previewThemeResolution =
    pendingThemePreview && previewThemeDef
      ? buildThemeConfigPatch(
          draftConfig,
          pendingThemePreview.themeId,
          pendingThemePreview.scope,
          entitlements?.allowedLayouts,
        )
      : null;

  const effectiveConfig: GalleryDesignConfig =
    pendingThemePreview && previewThemeResolution
      ? { ...draftConfig, ...previewThemeResolution.patch }
      : draftConfig;

  const previewWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full';

  const showPlatformAttribution = !(
    canRemoveAttributionForGallery &&
    Boolean(settings.hidePlatformAttribution || effectiveConfig.hidePlatformAttribution)
  );

  const renderLiveGallery = () => (
    <GalleryRenderer
      eventName={gallery.eventName}
      eventDate={gallery.eventDate}
      description={gallery.description}
      accessMode={gallery.accessMode}
      isSampleDemo={gallery.isSampleDemo}
      config={effectiveConfig}
      collections={galleryCollections}
      media={publicPreviewMedia}
      allowIndividualDownload={gallery.allowIndividualDownload}
      allowBulkDownload={gallery.allowBulkDownload}
      showPlatformAttribution={showPlatformAttribution}
      isPreview={!guestPreview}
      interactiveCoverDrag={
        !guestPreview && !pendingThemePreview && isStudioDesignActive(effectiveConfig)
      }
      onCoverFocalDrag={handleCoverFocalDrag}
      motionReplayTokens={motionReplayTokens}
      viewerPreviewRequest={viewerPreviewRequest}
      selectedStoryBlockId={!guestPreview ? editingStoryBlockId : null}
      storyScrollRequest={storyScrollRequest}
      footerScrollRequest={footerScrollRequest}
      onEditorPreviewLinkClick={!guestPreview ? handleEditorPreviewLinkClick : undefined}
      onSelectStoryBlock={!guestPreview ? handleSelectStoryBlockFromPreview : undefined}
      favoriteIds={guestPreview ? guestFavorites : []}
      onToggleFavorite={guestPreview ? handleToggleGuestFavorite : undefined}
      onCopyLink={
        guestPreview
          ? () => pushToast('Guest preview: share links are copied on the live gallery.', 'info')
          : undefined
      }
    />
  );

  return (
    <div
      data-testid="gallery-design-studio"
      data-focus-mode={focusMode ? 'true' : 'false'}
      className={`${
        focusMode
          ? 'fixed inset-0 z-40 h-[100dvh]'
          : 'h-[calc(100dvh-68px)] md:h-[calc(100dvh-74px)]'
      } flex flex-col bg-[#F3F3F7] dark:bg-[#0D0E12] text-[#111114] dark:text-[#F4F4F8] overflow-hidden`}
    >
      {/* Top Studio Toolbar */}
      <StudioToolbar
        gallery={gallery}
        autosaveState={autosaveState}
        autosaveError={autosaveError}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        viewport={viewport}
        sidebarOpen={sidebarOpen}
        focusMode={focusMode}
        fullscreenPreview={fullscreenPreview}
        guestPreview={guestPreview}
        publishing={publishing}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRetrySave={handleRetryAutosave}
        onResetDefaults={handleResetDefaults}
        onChangeViewport={setViewport}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        onToggleFocusMode={() => setFocusMode((f) => !f)}
        onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
        onToggleFullscreen={() => setFullscreenPreview((fs) => !fs)}
        onToggleGuestPreview={() => setGuestPreview((gp) => !gp)}
        onOpenQr={() => setShowQrModal(true)}
        onPublish={() => void handlePublish()}
      />

      {/* Resume Publish Notice (preserves existing upgrade return flow) */}
      {resumePublishRequested && gallery.status !== 'published' && (
        <div className="px-4 py-2 bg-[#F4EFFF] dark:bg-[#221A3B] border-b border-[#7020F8]/20 text-[12.5px] text-[#111114] dark:text-[#F4F4F8] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span>
            {activeEventPassForGallery
              ? 'Your 60-day Event Pass is active for this gallery. Click Publish gallery to make it live.'
              : 'Your upgrade is active. Click Publish gallery to make this draft live.'}
          </span>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="h-7 px-3 rounded-[7px] bg-[#7020F8] text-white text-[12px] font-semibold hover:bg-[#5B15D6] disabled:opacity-50 cursor-pointer"
          >
            {publishing ? 'Publishing…' : 'Publish gallery now'}
          </button>
        </div>
      )}

      {/* Preview as Guest Indicator Strip */}
      {guestPreview && !fullscreenPreview && (
        <div
          data-testid="guest-preview-banner"
          className="px-4 py-2 bg-[#111114] text-white border-b border-white/10 text-[12px] flex items-center justify-between gap-3 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="w-3.5 h-3.5 text-[#B388FF] shrink-0" />
            <span className="truncate">
              <strong>Guest Preview</strong> — experiencing this gallery as a visitor (favorites,
              lightbox, chapters &amp; responsive layout are interactive).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setGuestPreview(false)}
            className="h-7 px-2.5 rounded-[6px] bg-white/12 hover:bg-white/20 text-white text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
          >
            Back to Studio
          </button>
        </div>
      )}

      {/* Main Studio Body: Left Collapsible Sidebar + Live Preview Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Collapsible Left Sidebar (312px) */}
        {sidebarOpen && !guestPreview && (
          <div className="hidden lg:flex h-full shrink-0">
            <StudioSidebar
              gallery={gallery}
              draftConfig={draftConfig}
              activeCoverItem={activeCoverItem}
              galleryMedia={publicPreviewMedia}
              initialSection={initialSection}
              sectionOpenRequest={sidebarSectionRequest}
              editingStoryBlockId={editingStoryBlockId}
              onChangeEditingStoryBlockId={setEditingStoryBlockId}
              onScrollToStoryBlock={handleScrollToStoryBlock}
              onScrollToFooter={handleScrollToFooter}
              allowedLayouts={entitlements?.allowedLayouts}
              previewThemeId={pendingThemePreview?.themeId ?? null}
              previewScope={pendingThemePreview?.scope}
              canRemoveAttributionForGallery={canRemoveAttributionForGallery}
              isPublicBetaMode={isPublicBetaMode}
              accountBrandKit={settings.brandKit}
              getAuthHeaders={getAuthHeaders}
              syncingDrive={syncingDrive}
              canUndo={historyIndex > 0}
              canRedo={historyIndex < history.length - 1}
              onPatchConfig={applyConfigPatch}
              onReplayMotion={handleReplayMotion}
              onPreviewViewer={handlePreviewViewer}
              onPreviewTheme={handleStartThemePreview}
              onRestoreThemeDefaults={handleRestoreThemeDefaults}
              onOpenThemeModal={() => setThemeModalOpen(true)}
              onUpdateGallery={(patch) => updateGallery(gallery.id, patch)}
              onSyncDriveNow={handleSyncDriveNow}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onResetDefaults={handleResetDefaults}
              onNotify={(msg, tone) => pushToast(msg, tone)}
            />
          </div>
        )}

        {/* Mobile Settings Drawer (< lg) */}
        {mobileDrawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              aria-hidden="true"
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            />
            <div className="relative z-10 h-full">
              <StudioSidebar
                gallery={gallery}
                draftConfig={draftConfig}
                activeCoverItem={activeCoverItem}
                galleryMedia={publicPreviewMedia}
                initialSection={initialSection}
                sectionOpenRequest={sidebarSectionRequest}
                editingStoryBlockId={editingStoryBlockId}
                onChangeEditingStoryBlockId={setEditingStoryBlockId}
                onScrollToStoryBlock={(id) => {
                  setMobileDrawerOpen(false);
                  handleScrollToStoryBlock(id);
                }}
                onScrollToFooter={() => {
                  setMobileDrawerOpen(false);
                  handleScrollToFooter();
                }}
                allowedLayouts={entitlements?.allowedLayouts}
                previewThemeId={pendingThemePreview?.themeId ?? null}
                previewScope={pendingThemePreview?.scope}
                canRemoveAttributionForGallery={canRemoveAttributionForGallery}
                isPublicBetaMode={isPublicBetaMode}
                accountBrandKit={settings.brandKit}
                getAuthHeaders={getAuthHeaders}
                syncingDrive={syncingDrive}
                canUndo={historyIndex > 0}
                canRedo={historyIndex < history.length - 1}
                isMobileDrawer
                onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
                onPatchConfig={applyConfigPatch}
                onReplayMotion={handleReplayMotion}
                onPreviewViewer={handlePreviewViewer}
                onPreviewTheme={(themeId, scope) => {
                  handleStartThemePreview(themeId, scope);
                  setMobileDrawerOpen(false);
                }}
                onRestoreThemeDefaults={handleRestoreThemeDefaults}
                onOpenThemeModal={() => {
                  setMobileDrawerOpen(false);
                  setThemeModalOpen(true);
                }}
                onUpdateGallery={(patch) => updateGallery(gallery.id, patch)}
                onSyncDriveNow={handleSyncDriveNow}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onResetDefaults={handleResetDefaults}
                onNotify={(msg, tone) => pushToast(msg, tone)}
              />
            </div>
          </div>
        )}

        {/* Main Workspace Canvas + Collapsible Bottom Photo Strip */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Temporary Theme Preview Banner (non-destructive; zero autosave until Apply) */}
          {pendingThemePreview && previewThemeDef && !fullscreenPreview && (
            <div
              data-testid="theme-preview-banner"
              className="px-4 py-2.5 bg-[#111114] text-white border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-[6px] bg-[#7020F8]/25 text-[#C8A8FF] flex items-center justify-center shrink-0">
                  <Palette className="w-3.5 h-3.5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[12.5px] font-semibold">
                      Previewing {previewThemeDef.name}
                    </span>
                    <span className="text-[11px] text-white/65">
                      Not saved yet
                    </span>
                  </div>
                  {previewThemeResolution?.layoutFallbackReason && (
                    <p className="text-[11px] text-amber-300 mt-0.5">
                      {previewThemeResolution.layoutFallbackReason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Preview theme scope"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-[7px] bg-white/10"
                >
                  {(
                    [
                      { id: 'full', label: 'Full theme' },
                      { id: 'colors', label: 'Colors only' },
                      { id: 'typography', label: 'Typography only' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={pendingThemePreview.scope === opt.id}
                      onClick={() =>
                        setPendingThemePreview({ themeId: pendingThemePreview.themeId, scope: opt.id })
                      }
                      className={`h-6.5 px-2.5 rounded-[5px] text-[11px] font-medium transition-colors cursor-pointer ${
                        pendingThemePreview.scope === opt.id
                          ? 'bg-white text-[#111114]'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="theme-preview-cancel-btn"
                  onClick={handleCancelThemePreview}
                  className="h-7.5 px-3 rounded-[7px] border border-white/20 text-white/90 hover:bg-white/10 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  data-testid="theme-preview-apply-btn"
                  onClick={handleConfirmThemePreview}
                  className="h-7.5 px-3.5 rounded-[7px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply</span>
                </button>
              </div>
            </div>
          )}

          {/* Soft Neutral Preview Stage */}
          <div
            data-testid="studio-preview-stage"
            className={`flex-1 overflow-y-auto flex justify-center items-start ${
              guestPreview && viewport === 'desktop'
                ? 'p-0'
                : viewport === 'desktop'
                  ? 'p-3 sm:p-5'
                  : 'p-4 sm:p-7'
            }`}
          >
            <div
              data-testid="studio-preview-frame"
              data-viewport={viewport}
              className={`${previewWidthClass} transition-[width] duration-200 ease-out overflow-hidden ${
                guestPreview && viewport === 'desktop'
                  ? 'min-h-full'
                  : 'rounded-[10px] border border-[#E2E2EC] dark:border-[#262732] shadow-[0_8px_30px_rgba(17,17,20,0.06)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.35)]'
              }`}
            >
              {renderLiveGallery()}
            </div>
          </div>

          {/* Collapsible Bottom Photo Strip (hidden in Guest Preview for distraction-free viewing) */}
          {!guestPreview && (
            <div className="bg-white dark:bg-[#15161C] border-t border-[#E5E5EC] dark:border-[#24252E] pb-[env(safe-area-inset-bottom,0px)] shrink-0">
              <div className="px-4 h-10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setBottomPanelOpen((v) => !v)}
                  aria-expanded={bottomPanelOpen}
                  className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                >
                  {bottomPanelOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#646474]" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-[#646474]" />
                  )}
                  <span>
                    Photos &amp; Cover (<span className="tabular-nums">{galleryMedia.length}</span>)
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  {gallery.driveFolderId && !gallery.isSampleDemo && (
                    <button
                      type="button"
                      disabled={syncingDrive}
                      onClick={() => void handleSyncDriveNow()}
                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B36] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${syncingDrive ? 'animate-spin' : ''}`} />
                      <span>{syncingDrive ? 'Syncing…' : 'Sync Drive'}</span>
                    </button>
                  )}

                  <form
                    onSubmit={handleAddCollection}
                    className="hidden sm:flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={newCollectionName}
                      onChange={(e) => setNewCollectionName(e.target.value)}
                      placeholder="New chapter…"
                      aria-label="New collection chapter name"
                      className="h-7 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B36] w-36 focus:outline-none focus:border-[#7020F8]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B36] hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add chapter</span>
                    </button>
                  </form>
                </div>
              </div>

              {bottomPanelOpen && (
                <div className="px-4 pb-3 pt-1 flex items-center gap-2.5 overflow-x-auto">
                  {galleryMedia.slice(0, visibleStripCount).map((item) => {
                    const isCover = draftConfig.coverMediaId === item.id;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => setDraggedId(item.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => void handleReorderDrop(item.id)}
                        className={`relative shrink-0 w-24 rounded-[7px] overflow-hidden border transition-opacity ${
                          item.hidden ? 'opacity-40' : 'opacity-100'
                        } ${
                          isCover
                            ? 'border-[#7020F8] ring-1 ring-[#7020F8]'
                            : 'border-[#E5E5EC] dark:border-[#2A2B36]'
                        }`}
                      >
                        <div className="aspect-[4/3] overflow-hidden bg-[#F2F2F7] dark:bg-[#22232D]">
                          <SafeImage
                            src={item.thumbUrl}
                            alt={item.filename}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="px-1.5 py-1 flex items-center justify-between gap-1 bg-white dark:bg-[#17181E]">
                          <button
                            type="button"
                            onClick={() => applyConfigPatch({ coverMediaId: item.id })}
                            className={`text-[10.5px] font-medium truncate cursor-pointer ${
                              isCover
                                ? 'text-[#7020F8] dark:text-[#B388FF]'
                                : 'text-[#4C4C5A] dark:text-[#A1A1B2] hover:text-[#7020F8]'
                            }`}
                          >
                            {isCover ? 'Cover' : 'Set cover'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleHidePhoto(item)}
                            aria-label={
                              item.hidden ? `Show ${item.filename}` : `Hide ${item.filename}`
                            }
                            className="text-[#646474] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                          >
                            {item.hidden ? (
                              <EyeOff className="w-3 h-3" />
                            ) : (
                              <Eye className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {visibleStripCount < galleryMedia.length && (
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleStripCount((prev) => Math.min(galleryMedia.length, prev + 30))
                      }
                      className="shrink-0 h-20 px-3.5 rounded-[7px] border border-dashed border-[#D4D4E0] dark:border-[#343642] text-[11.5px] text-[#646474] dark:text-[#A1A1B2] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
                    >
                      + Load {Math.min(30, galleryMedia.length - visibleStripCount)} more
                      <span className="block text-[10px] opacity-75">
                        ({galleryMedia.length - visibleStripCount} left)
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Preview Overlay */}
      {fullscreenPreview && (
        <div
          data-testid="studio-fullscreen-preview"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen gallery preview"
          className="fixed inset-0 z-50 flex flex-col bg-[#F3F3F7] dark:bg-[#0D0E12]"
        >
          <div className="h-12 px-4 bg-[#111114] text-white border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[12.5px] font-semibold truncate">{gallery.eventName}</span>
              <span className="text-[11px] text-white/60 hidden sm:inline">
                {guestPreview ? 'Guest fullscreen preview' : 'Fullscreen preview'}
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-[7px] bg-white/10">
              {(
                [
                  { id: 'desktop', icon: Monitor, label: 'Desktop preview' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet preview' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile preview' },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    aria-label={vp.label}
                    aria-pressed={viewport === vp.id}
                    className={`h-7 w-8 rounded-[5px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                      viewport === vp.id
                        ? 'bg-white text-[#111114]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setFullscreenPreview(false)}
              className="h-8 px-3 rounded-[7px] bg-white/12 hover:bg-white/20 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit fullscreen</span>
            </button>
          </div>

          <div
            className={`flex-1 overflow-y-auto flex justify-center items-start ${
              viewport === 'desktop' ? 'p-0' : 'p-4 sm:p-6'
            }`}
          >
            <div
              className={`${previewWidthClass} ${
                viewport === 'desktop'
                  ? 'min-h-full'
                  : 'rounded-[10px] border border-[#E2E2EC] dark:border-[#262732] shadow-2xl overflow-hidden'
              }`}
            >
              {renderLiveGallery()}
            </div>
          </div>
        </div>
      )}

      <ThemeGalleryModal
        open={themeModalOpen}
        config={draftConfig}
        galleryTitle={draftConfig.coverDisplayTitle || gallery.eventName}
        coverPhotoUrl={activeCoverItem?.thumbUrl || activeCoverItem?.previewUrl}
        samplePhotoUrls={samplePhotoUrls}
        allowedLayouts={entitlements?.allowedLayouts}
        previewThemeId={pendingThemePreview?.themeId ?? null}
        initialScope={pendingThemePreview?.scope || 'full'}
        onClose={() => setThemeModalOpen(false)}
        onPreviewTheme={handleStartThemePreview}
        onApplyThemeDirect={handleApplyThemeDirect}
      />

      {showQrModal && (
        <QrShareModal
          gallery={gallery}
          settings={settings}
          onClose={() => setShowQrModal(false)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}

      <UpgradeLimitModal
        open={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        targetGalleryId={gallery.id}
        targetGalleryName={gallery.eventName}
        returnPath={`/editor/${encodeURIComponent(gallery.id)}?resumePublish=1`}
        onRetryPublish={handlePublish}
      />
    </div>
  );
}
