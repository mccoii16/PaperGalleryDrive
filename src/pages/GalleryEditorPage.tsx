import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  Monitor,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  QrCode,
  Redo2,
  RefreshCw,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  Undo2,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { SafeImage } from '../components/SafeImage';
import type {
  CoverStyle,
  GalleryDesignConfig,
  GalleryMediaItem,
  PublicGalleryMediaItem,
} from '../types/gallery';
import { createDefaultDesignConfig } from '../utils/galleryUtils';

type InspectorTab = 'cover' | 'typography' | 'appearance' | 'branding' | 'privacy';

export function GalleryEditorPage() {
  const { galleryId } = useParams<{ galleryId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    galleries,
    collections,
    media,
    settings,
    billing,
    isPublicBetaMode,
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
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [bottomPanelOpen, setBottomPanelOpen] = useState(true);
  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<InspectorTab>(
    initialTabParam === 'branding' ||
      initialTabParam === 'cover' ||
      initialTabParam === 'typography' ||
      initialTabParam === 'appearance' ||
      initialTabParam === 'privacy'
      ? initialTabParam
      : 'cover',
  );
  const [autosaveState, setAutosaveState] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [publishing, setPublishing] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [visibleStripCount, setVisibleStripCount] = useState(30);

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

  useEffect(() => {
    if (gallery && initializedIdRef.current !== gallery.id) {
      initializedIdRef.current = gallery.id;
      const cloned = structuredClone(gallery.draftConfig);
      setDraftConfig(cloned);
      setHistory([cloned]);
      setHistoryIndex(0);
      setAutosaveState('saved');
    }
  }, [gallery]);

  const scheduleAutosave = useCallback(
    (nextConfig: GalleryDesignConfig) => {
      if (!gallery) return;
      setAutosaveState('unsaved');
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(async () => {
        setAutosaveState('saving');
        try {
          await updateGallery(gallery.id, { draftConfig: nextConfig });
          setAutosaveState('saved');
        } catch {
          setAutosaveState('unsaved');
        }
      }, 650);
    },
    [gallery, updateGallery],
  );

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const applyConfigPatch = (patch: Partial<GalleryDesignConfig>) => {
    if (!draftConfig) return;
    const next = { ...draftConfig, ...patch };
    const nextHistory = [...history.slice(0, historyIndex + 1), next].slice(-30);
    setDraftConfig(next);
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
    scheduleAutosave(next);
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const target = history[prevIdx];
    setHistoryIndex(prevIdx);
    setDraftConfig(target);
    scheduleAutosave(target);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const target = history[nextIdx];
    setHistoryIndex(nextIdx);
    setDraftConfig(target);
    scheduleAutosave(target);
  };

  const handleResetDefaults = () => {
    if (!draftConfig) return;
    const fresh = createDefaultDesignConfig(settings, draftConfig.coverMediaId);
    applyConfigPatch(fresh);
    pushToast('Draft styling reset to studio defaults.', 'info');
  };

  const handlePublish = async () => {
    if (!gallery || !draftConfig) return;
    setPublishing(true);
    try {
      await updateGallery(gallery.id, { draftConfig });
      await publishGallery(gallery.id);
      setAutosaveState('saved');
      if (resumePublishRequested) {
        const next = new URLSearchParams(searchParams);
        next.delete('resumePublish');
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.code === 'ACTIVE_GALLERY_LIMIT_REACHED') {
        setShowLimitModal(true);
      } else {
        pushToast(err instanceof Error ? err.message : 'Unable to publish gallery.', 'error');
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
    await updateGallery(gallery.id, { media: nextMedia });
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
    await updateGallery(gallery.id, { media: list });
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
    await updateGallery(gallery.id, {
      collections: [...galleryCollections, nextCol],
    });
    setNewCollectionName('');
    pushToast(`Added collection "${nextCol.name}".`, 'success');
  };

  if (!gallery || !draftConfig) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="font-editorial text-3xl">Gallery not found</h1>
        <Link to="/galleries" className="text-xs underline underline-offset-4">
          Return to Galleries
        </Link>
      </div>
    );
  }

  const publicPreviewMedia: PublicGalleryMediaItem[] = galleryMedia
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
      downloadUrl: `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/download`,
      stripFrames: m.stripFrames,
      stripCaption: m.stripCaption,
    }));

  const previewWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full';

  return (
    <div className="h-[calc(100vh-68px)] md:h-[calc(100vh-74px)] flex flex-col bg-[#F4F4F8] dark:bg-[#0D0E12] text-[#111114] dark:text-[#F4F4F8] overflow-hidden">
      {/* Editor Sub-Toolbar */}
      <div className="h-14 px-3 sm:px-[4.5vw] bg-white dark:bg-[#17181E] border-b border-[#E5E5EC] dark:border-[#262730] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/galleries"
            aria-label="Back to galleries"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-[14.5px] font-semibold truncate text-[#111114] dark:text-[#F4F4F8]">
              {gallery.eventName}
            </h1>
            <p className="text-[11.5px] text-[#626270] dark:text-[#A1A1B2] truncate">
              {autosaveState === 'saving'
                ? 'Saving draft…'
                : autosaveState === 'unsaved'
                  ? 'Unsaved edits'
                  : 'Draft autosaved'}{' '}
              ·{' '}
              {gallery.status === 'published'
                ? gallery.hasUnpublishedChanges
                  ? 'Unpublished draft revision'
                  : 'Published live'
                : 'Draft only'}
            </p>
          </div>
        </div>

        {/* Center: Viewport Preview Controls */}
        <div className="hidden md:flex items-center gap-1 p-0.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#111216]">
          {[
            { id: 'desktop' as const, icon: Monitor, label: 'Desktop preview' },
            { id: 'tablet' as const, icon: Tablet, label: 'Tablet preview' },
            { id: 'mobile' as const, icon: Smartphone, label: 'Mobile preview' },
          ].map((vp) => {
            const Icon = vp.icon;
            return (
              <button
                key={vp.id}
                type="button"
                onClick={() => setViewport(vp.id)}
                aria-label={vp.label}
                aria-pressed={viewport === vp.id}
                className={`px-2.5 py-1.5 rounded-[8px] text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                  viewport === vp.id
                    ? 'bg-[#7020F8] text-white'
                    : 'text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Right: Undo/Redo, Reset, Inspector Toggle, Share, Publish */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            aria-label="Undo change"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B35] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            aria-label="Redo change"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B35] disabled:opacity-35 hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            aria-label="Reset design settings"
            className="hidden sm:flex w-9 h-9 rounded-[10px] items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {gallery.status === 'published' && (
            <>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                aria-label="Share QR code"
                className="w-9 h-9 rounded-[10px] flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
              </button>
              <a
                href={`/g/${encodeURIComponent(gallery.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open published gallery"
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Live
              </a>
            </>
          )}

          <button
            type="button"
            onClick={() => setInspectorOpen((o) => !o)}
            aria-label={inspectorOpen ? 'Collapse inspector' : 'Expand inspector'}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] whitespace-nowrap cursor-pointer"
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            <span className="hidden lg:inline">Inspector</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[10px] text-[13px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            {publishing
              ? 'Publishing…'
              : gallery.status === 'published'
                ? 'Publish revision'
                : 'Publish gallery'}
          </button>
        </div>
      </div>

      {resumePublishRequested && gallery.status !== 'published' && (
        <div className="px-4 sm:px-[4.5vw] py-2.5 bg-[#F4EFFF] dark:bg-[#221A3B] border-b border-[#7020F8]/20 text-[13px] text-[#111114] dark:text-[#F4F4F8] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span>
            {activeEventPassForGallery
              ? 'Your 60-day Event Pass is active for this gallery. Click Publish gallery to make it live.'
              : 'Your upgrade is active. Click Publish gallery to make this draft live.'}
          </span>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="h-8 px-3.5 rounded-[8px] bg-[#7020F8] text-white text-[12.5px] font-semibold hover:bg-[#5814D4] disabled:opacity-50 cursor-pointer"
          >
            {publishing ? 'Publishing…' : 'Publish gallery now'}
          </button>
        </div>
      )}

      {/* Main Editor Body: Live Preview Canvas + Collapsible Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Central Live Preview Stage (Canvas stays faithful to client branding) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 flex justify-center items-start">
            <div
              className={`${previewWidthClass} rounded-[12px] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-lg overflow-hidden transition-all duration-300`}
            >
              <GalleryRenderer
                eventName={gallery.eventName}
                eventDate={gallery.eventDate}
                description={gallery.description}
                accessMode={gallery.accessMode}
                isSampleDemo={gallery.isSampleDemo}
                config={draftConfig}
                collections={galleryCollections}
                media={publicPreviewMedia}
                allowIndividualDownload={gallery.allowIndividualDownload}
                allowBulkDownload={gallery.allowBulkDownload}
                showPlatformAttribution={
                  !(
                    canRemoveAttributionForGallery &&
                    Boolean(settings.hidePlatformAttribution || draftConfig.hidePlatformAttribution)
                  )
                }
                isPreview
              />
            </div>
          </div>

          {/* Collapsible Bottom Photo Collection Panel */}
          <div className="bg-white dark:bg-[#17181E] border-t border-[#E5E5EC] dark:border-[#262730] shrink-0">
            <div className="px-4 h-11 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setBottomPanelOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-[13px] font-semibold cursor-pointer"
              >
                {bottomPanelOpen ? (
                  <ChevronDown className="w-4 h-4 text-[#626270]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#626270]" />
                )}
                <span>
                  Photo strip (<span className="tabular-nums">{galleryMedia.length}</span>)
                </span>
              </button>

              <div className="flex items-center gap-2">
                {gallery.driveFolderId && !gallery.isSampleDemo && (
                  <button
                    type="button"
                    disabled={syncingDrive}
                    onClick={() => void handleSyncDriveNow()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] text-[12.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncingDrive ? 'animate-spin' : ''}`} />
                    {syncingDrive ? 'Syncing…' : 'Sync Drive'}
                  </button>
                )}

                <form onSubmit={handleAddCollection} className="hidden sm:flex items-center gap-2">
                  <input
                    type="text"
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(e.target.value)}
                    placeholder="New chapter name…"
                    aria-label="New collection chapter name"
                    className="h-8 px-2.5 rounded-[8px] text-[12.5px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] w-40"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-[8px] text-[12.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add chapter
                  </button>
                </form>
              </div>
            </div>

            {bottomPanelOpen && (
              <div className="px-4 pb-3 flex items-center gap-3 overflow-x-auto">
                {galleryMedia.slice(0, visibleStripCount).map((item) => {
                  const isCover = draftConfig.coverMediaId === item.id;
                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDraggedId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => void handleReorderDrop(item.id)}
                      className={`relative shrink-0 w-24 rounded-[8px] overflow-hidden border transition-opacity ${
                        item.hidden ? 'opacity-40' : 'opacity-100'
                      } ${
                        isCover
                          ? 'border-[#7020F8] ring-1 ring-[#7020F8]'
                          : 'border-[#E5E5EC] dark:border-[#2A2B35]'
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
                      <div className="p-1 flex items-center justify-between gap-1 bg-white dark:bg-[#17181E]">
                        <button
                          type="button"
                          onClick={() => applyConfigPatch({ coverMediaId: item.id })}
                          className={`text-[10.5px] font-medium truncate cursor-pointer ${
                            isCover ? 'text-[#7020F8] dark:text-[#A78BFA]' : 'hover:text-[#7020F8]'
                          }`}
                        >
                          {isCover ? 'Cover' : 'Set cover'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleHidePhoto(item)}
                          aria-label={item.hidden ? `Show ${item.filename}` : `Hide ${item.filename}`}
                          className="text-[#626270] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                        >
                          {item.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {visibleStripCount < galleryMedia.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleStripCount((prev) => Math.min(galleryMedia.length, prev + 30))}
                    className="shrink-0 h-24 px-4 rounded-[8px] border border-dashed border-[#D4D4E0] dark:border-[#343642] text-xs text-[#626270] dark:text-[#A1A1B2] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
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
        </div>

        {/* Collapsible Right Customization Inspector */}
        {inspectorOpen && (
          <aside
            aria-label="Gallery customization inspector"
            className="w-[336px] max-w-[90vw] bg-white dark:bg-[#17181E] border-l border-[#E5E5EC] dark:border-[#262730] flex flex-col shrink-0"
          >
            {/* Inspector Section Tabs */}
            <div className="grid grid-cols-5 border-b border-[#E5E5EC] dark:border-[#262730]">
              {[
                { id: 'cover' as InspectorTab, icon: ImageIcon, label: 'Cover' },
                { id: 'typography' as InspectorTab, icon: Type, label: 'Type' },
                { id: 'appearance' as InspectorTab, icon: Palette, label: 'Style' },
                { id: 'branding' as InspectorTab, icon: Sparkles, label: 'Brand' },
                { id: 'privacy' as InspectorTab, icon: Lock, label: 'Access' },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-label={tab.label}
                    className={`py-3 flex flex-col items-center justify-center gap-1 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#7020F8] text-[#7020F8] dark:text-[#A78BFA]'
                        : 'border-transparent text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Inspector Controls Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {activeTab === 'cover' && (
                <div className="space-y-4">
                  <p className="font-semibold text-sm">Cover Presentation</p>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Cover style</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'fullscreen', label: 'Fullscreen' },
                          { id: 'split', label: 'Split' },
                          { id: 'minimal', label: 'Minimal' },
                        ] as Array<{ id: CoverStyle; label: string }>
                      ).map((styleOpt) => (
                        <button
                          key={styleOpt.id}
                          type="button"
                          onClick={() => applyConfigPatch({ coverStyle: styleOpt.id })}
                          className={`py-2 border font-medium ${
                            draftConfig.coverStyle === styleOpt.id
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {styleOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Cover height</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['compact', 'standard', 'cinema'] as const).map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => applyConfigPatch({ coverHeight: h })}
                          className={`py-2 border capitalize ${
                            draftConfig.coverHeight === h
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Title alignment</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => applyConfigPatch({ titleAlignment: align })}
                          className={`py-2 border capitalize ${
                            draftConfig.titleAlignment === align
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Overlay scrim opacity</span>
                      <span className="tabular-nums font-mono">{draftConfig.overlayOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={75}
                      value={draftConfig.overlayOpacity}
                      onChange={(e) => applyConfigPatch({ overlayOpacity: Number(e.target.value) })}
                      className="w-full accent-[#B98094]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Focal point X</span>
                      <span className="tabular-nums font-mono">{draftConfig.coverFocalX}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={draftConfig.coverFocalX}
                      onChange={(e) => applyConfigPatch({ coverFocalX: Number(e.target.value) })}
                      className="w-full accent-[#B98094]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Focal point Y</span>
                      <span className="tabular-nums font-mono">{draftConfig.coverFocalY}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={draftConfig.coverFocalY}
                      onChange={(e) => applyConfigPatch({ coverFocalY: Number(e.target.value) })}
                      className="w-full accent-[#B98094]"
                    />
                  </label>
                </div>
              )}

              {activeTab === 'typography' && (
                <div className="space-y-4">
                  <p className="font-semibold text-sm">Typography</p>

                  <label className="block space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Heading font</span>
                    <select
                      value={draftConfig.headingFont}
                      onChange={(e) =>
                        applyConfigPatch({
                          headingFont: e.target.value as GalleryDesignConfig['headingFont'],
                        })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    >
                      <option value="Cormorant Garamond">Cormorant Garamond (Editorial Serif)</option>
                      <option value="Manrope">Manrope (Contemporary Sans)</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Body font</span>
                    <select
                      value={draftConfig.bodyFont}
                      onChange={(e) =>
                        applyConfigPatch({
                          bodyFont: e.target.value as GalleryDesignConfig['bodyFont'],
                        })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    >
                      <option value="Manrope">Manrope</option>
                      <option value="Cormorant Garamond">Cormorant Garamond</option>
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Heading size</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => applyConfigPatch({ headingSize: sz })}
                          className={`py-2 border uppercase ${
                            draftConfig.headingSize === sz
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Heading weight</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([400, 500, 600] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => applyConfigPatch({ headingWeight: w })}
                          className={`py-2 border tabular-nums ${
                            draftConfig.headingWeight === w
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Heading color</span>
                      <input
                        type="color"
                        value={draftConfig.headingColor}
                        onChange={(e) => applyConfigPatch({ headingColor: e.target.value })}
                        className="w-full h-9 border border-[#191919]/12 cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Body color</span>
                      <input
                        type="color"
                        value={draftConfig.bodyColor}
                        onChange={(e) => applyConfigPatch({ bodyColor: e.target.value })}
                        className="w-full h-9 border border-[#191919]/12 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'appearance' && (
                <div className="space-y-4">
                  <p className="font-semibold text-sm">Appearance &amp; Spacing</p>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Theme preset</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          applyConfigPatch({
                            theme: 'light',
                            backgroundColor: '#F9F8F5',
                            headingColor: '#191919',
                            bodyColor: '#57534E',
                          })
                        }
                        className={`py-2 border ${
                          draftConfig.theme === 'light'
                            ? 'bg-[#191919] text-[#F9F8F5] border-[#191919]'
                            : 'border-[#191919]/12 dark:border-white/12'
                        }`}
                      >
                        Warm Paper Light
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyConfigPatch({
                            theme: 'dark',
                            backgroundColor: '#141413',
                            headingColor: '#F9F8F5',
                            bodyColor: '#B5B0AC',
                          })
                        }
                        className={`py-2 border ${
                          draftConfig.theme === 'dark'
                            ? 'bg-[#F5F3EF] text-[#191919] border-[#F5F3EF]'
                            : 'border-[#191919]/12 dark:border-white/12'
                        }`}
                      >
                        Editorial Charcoal
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Canvas color</span>
                      <input
                        type="color"
                        value={draftConfig.backgroundColor}
                        onChange={(e) => applyConfigPatch({ backgroundColor: e.target.value })}
                        className="w-full h-9 border border-[#191919]/12 cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Accent color</span>
                      <input
                        type="color"
                        value={draftConfig.accentColor}
                        onChange={(e) => applyConfigPatch({ accentColor: e.target.value })}
                        className="w-full h-9 border border-[#191919]/12 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Image spacing</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['tight', 'balanced', 'airy'] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => applyConfigPatch({ imageSpacing: sp })}
                          className={`py-2 border capitalize ${
                            draftConfig.imageSpacing === sp
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Content width</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['narrow', 'standard', 'wide'] as const).map((cw) => (
                        <button
                          key={cw}
                          type="button"
                          onClick={() => applyConfigPatch({ contentWidth: cw })}
                          className={`py-2 border capitalize ${
                            draftConfig.contentWidth === cw
                              ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] border-[#191919]'
                              : 'border-[#191919]/12 dark:border-white/12'
                          }`}
                        >
                          {cw}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    {[
                      { key: 'showHeader' as const, label: 'Show gallery header bar' },
                      { key: 'showBranding' as const, label: 'Show studio branding' },
                      { key: 'showFooter' as const, label: 'Show branded footer' },
                    ].map((toggle) => (
                      <label key={toggle.key} className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftConfig[toggle.key]}
                          onChange={(e) => applyConfigPatch({ [toggle.key]: e.target.checked })}
                          className="accent-[#191919]"
                        />
                        <span>{toggle.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'branding' && (
                <div className="space-y-4">
                  <p className="font-semibold text-sm">Branding &amp; Welcome Copy</p>

                  <label className="block space-y-1">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Welcome message</span>
                    <textarea
                      rows={3}
                      value={draftConfig.welcomeMessage}
                      onChange={(e) => applyConfigPatch({ welcomeMessage: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Business name</span>
                    <input
                      type="text"
                      value={draftConfig.businessName}
                      onChange={(e) => applyConfigPatch({ businessName: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Messenger booking link</span>
                    <input
                      type="url"
                      value={draftConfig.messengerUrl}
                      onChange={(e) => applyConfigPatch({ messengerUrl: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    />
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftConfig.bookingCtaEnabled}
                      onChange={(e) => applyConfigPatch({ bookingCtaEnabled: e.target.checked })}
                      className="accent-[#191919]"
                    />
                    <span>Show Messenger booking inquiry CTA</span>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0]">Footer signature</span>
                    <input
                      type="text"
                      value={draftConfig.footerMessage}
                      onChange={(e) => applyConfigPatch({ footerMessage: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12"
                    />
                  </label>

                  {/* Studio White-Label Branding: Remove Piclaya Attribution */}
                  {(!isPublicBetaMode || canRemoveAttributionForGallery) && (
                    <div className="pt-4 mt-2 border-t border-[#191919]/10 dark:border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs">Studio white-label branding</span>
                        <span className="text-[10px] font-medium px-2 py-0.5 bg-[#195451]/12 text-[#195451] dark:text-[#9FD1CD]">
                          {canRemoveAttributionForGallery ? 'Unlocked' : 'Freelancer · ₱299/mo'}
                        </span>
                      </div>

                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftConfig.hidePlatformAttribution)}
                          onChange={(e) =>
                            applyConfigPatch({ hidePlatformAttribution: e.target.checked })
                          }
                          className="mt-0.5 accent-[#195451]"
                        />
                        <span className="leading-relaxed">
                          Remove &ldquo;Powered by Piclaya&rdquo; attribution on this live gallery
                        </span>
                      </label>

                      {!canRemoveAttributionForGallery && (
                        <div className="p-3 border border-[#195451]/25 bg-[#FAF6EE] dark:bg-[#1E1D1B] text-[#142D2B] dark:text-[#F5F3EF] space-y-2">
                          <p className="text-[11px] leading-relaxed">
                            Your draft setting is saved automatically. Upgrade to{' '}
                            <strong>Freelancer (Pay ₱299 for one month)</strong> or add a{' '}
                            <strong>₱149 Event Pass</strong> to remove Piclaya attribution on the
                            live guest page—then return right here to publish.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Link
                              to={`/billing?package=freelancer&period=monthly&returnTo=${encodeURIComponent(
                                `/editor/${gallery.id}?tab=branding`,
                              )}`}
                              className="inline-flex items-center px-3 py-1.5 text-[11px] font-medium rounded-full bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929]"
                            >
                              Pay ₱299 for one month
                            </Link>
                            <Link
                              to={`/billing?package=event-pass&galleryId=${encodeURIComponent(
                                gallery.id,
                              )}&returnTo=${encodeURIComponent(
                                `/editor/${gallery.id}?tab=branding`,
                              )}`}
                              className="inline-flex items-center px-3 py-1.5 text-[11px] font-medium rounded-full border border-[#195451]/35 text-[#195451] dark:text-[#9FD1CD]"
                            >
                              ₱149 Event Pass
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-4">
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" /> Access &amp; Downloads
                  </p>

                  <div className="space-y-1.5">
                    <span className="text-[#6E6A67] dark:text-[#A9A4A0] block">Access mode</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => void updateGallery(gallery.id, { accessMode: 'unlisted' })}
                        className={`py-2 border text-[11px] ${
                          gallery.accessMode === 'unlisted'
                            ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                            : 'border-[#191919]/12 dark:border-white/12'
                        }`}
                      >
                        Unlisted
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateGallery(gallery.id, { accessMode: 'password' })}
                        className={`py-2 border text-[11px] ${
                          gallery.accessMode === 'password'
                            ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                            : 'border-[#191919]/12 dark:border-white/12'
                        }`}
                      >
                        Password
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateGallery(gallery.id, { accessMode: 'private' })}
                        className={`py-2 border text-[11px] ${
                          gallery.accessMode === 'private'
                            ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                            : 'border-[#191919]/12 dark:border-white/12'
                        }`}
                      >
                        Private
                      </button>
                    </div>
                    <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
                      {gallery.accessMode === 'unlisted'
                        ? 'Anyone with the unique link or QR code can view without logging in.'
                        : gallery.accessMode === 'password'
                          ? 'Visitors unlock with the gallery password—no Piclaya account needed.'
                          : 'Private: only your signed-in account can view this gallery.'}
                    </p>
                  </div>

                  {gallery.accessMode === 'password' && (
                    <div className="space-y-2 p-3 border border-[#191919]/12 dark:border-white/12 bg-white dark:bg-[#1E1D1B]">
                      <label className="block space-y-1">
                        <span className="text-[#6E6A67] dark:text-[#A9A4A0]">
                          {gallery.hasPassword ? 'Update gallery password' : 'Set gallery password'}
                        </span>
                        <input
                          type="password"
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="Enter new password"
                          className="w-full px-3 py-2 bg-transparent border border-[#191919]/15 dark:border-white/15"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newPasswordInput.trim()) return;
                          await updateGallery(gallery.id, {
                            accessMode: 'password',
                            newPassword: newPasswordInput.trim(),
                          });
                          setNewPasswordInput('');
                          pushToast('Gallery password updated (hashed on server).', 'success');
                        }}
                        className="w-full py-2 font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]"
                      >
                        Save Password
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5 pt-2">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gallery.allowIndividualDownload}
                        onChange={(e) =>
                          void updateGallery(gallery.id, {
                            allowIndividualDownload: e.target.checked,
                          })
                        }
                        className="accent-[#191919]"
                      />
                      <span>Allow original photo downloads</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gallery.allowBulkDownload}
                        onChange={(e) =>
                          void updateGallery(gallery.id, {
                            allowBulkDownload: e.target.checked,
                          })
                        }
                        className="accent-[#191919]"
                      />
                      <span>Allow bulk ZIP downloads</span>
                    </label>
                    <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
                      Note: Disabling downloads removes download controls and blocks server download endpoints, though no web app can prevent device screenshots.
                    </p>
                  </div>

                  {gallery.driveFolderId && !gallery.isSampleDemo && (
                    <div className="pt-4 mt-2 border-t border-[#191919]/10 dark:border-white/10 space-y-2.5">
                      <p className="font-semibold text-xs">Google Drive Live Auto-Sync</p>
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={gallery.autoSyncEnabled !== false}
                          onChange={(e) =>
                            void updateGallery(gallery.id, {
                              autoSyncEnabled: e.target.checked,
                            })
                          }
                          className="mt-0.5 accent-[#191919]"
                        />
                        <span className="leading-relaxed">
                          Automatically sync new photos uploaded to this Google Drive folder when published
                        </span>
                      </label>
                      <button
                        type="button"
                        disabled={syncingDrive}
                        onClick={() => void handleSyncDriveNow()}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 border border-[#191919]/20 dark:border-white/20 hover:bg-[#191919]/5 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingDrive ? 'animate-spin' : ''}`} />
                        {syncingDrive ? 'Syncing with Google Drive…' : 'Sync New Drive Uploads Now'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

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
