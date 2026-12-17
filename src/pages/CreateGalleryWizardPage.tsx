import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Folder,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { NewGalleryLivePreview } from '../components/new-gallery/NewGalleryLivePreview';
import {
  DriveConnectionGuide,
  GOOGLE_DRIVE_MY_DRIVE_URL,
} from '../components/new-gallery/DriveConnectionGuide';
import { PublishSuccessScreen } from '../components/new-gallery/PublishSuccessScreen';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import type {
  AccessMode,
  CoverStyle,
  EventCategory,
  GalleryCollection,
  GalleryDesignConfig,
  GalleryMediaItem,
  GalleryRecord,
} from '../types/gallery';
import {
  addDaysIso,
  buildPublicGalleryUrl,
  createDefaultDesignConfig,
  daysUntilExpiration,
  extractDriveFolderId,
  formatEventDate,
  generateShareableSlug,
  slugifyEventName,
} from '../utils/galleryUtils';
import {
  ACCESS_MODE_OPTIONS,
  buildMoreOptionsSummary,
  buildRecentConnectedFolders,
  classifyDriveConnectionError,
  detectPhonePlatform,
  detectPreferredDriveGuideDevice,
  findExistingGalleriesForFolder,
  getAccessModeOption,
  getManualPasteHint,
  resolveGalleryNameOnFolderConnect,
  shouldShowGuideInitially,
  validateNewGallerySubmission,
  type DriveGuideDevice,
  type FriendlyDriveError,
} from '../utils/newGalleryHelpers';

const CATEGORIES: EventCategory[] = [
  'Wedding',
  'Birthday',
  'Corporate event',
  'Photobooth',
  'Studio session',
  'Other',
];

function GoogleDriveMark() {
  return (
    <svg viewBox="0 0 87.3 78" className="w-6 h-6 shrink-0" aria-hidden="true">
      <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5l5.4 9.35z" fill="#0066DA" />
      <path d="M43.65 25L29.9 1.2C28.55 2 27.4 3.1 26.6 4.5L1.2 48.5C.4 49.9 0 51.45 0 53h27.5l16.15-28z" fill="#00AC47" />
      <path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.4 7.9 12.4z" fill="#EA4335" />
      <path d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2L43.65 25z" fill="#00832D" />
      <path d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2L59.8 53z" fill="#2684FC" />
      <path d="M73.4 26.5L60.7 4.5c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5L73.4 26.5z" fill="#FFBA00" />
    </svg>
  );
}

type FlowStage = 'start' | 'connected' | 'published';

export function CreateGalleryWizardPage() {
  const [searchParams] = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();
  const {
    settings,
    galleries,
    media: workspaceMedia,
    collections: workspaceCollections,
    driveAuthorizations,
    syncDriveFolder,
    createGallery,
    updateGallery,
    publishGallery,
    pushToast,
  } = useApp();

  const draftIdParam = searchParams.get('draftId') || '';
  const hydratedDraftRef = useRef<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const step2Ref = useRef<HTMLLIElement | null>(null);
  const coverPickerCloseRef = useRef<HTMLButtonElement | null>(null);

  // Flow stage
  const [stage, setStage] = useState<FlowStage>('start');

  // Device guide detection (never resets form state when switched)
  const [guideDevice, setGuideDevice] = useState<DriveGuideDevice>(() => {
    if (typeof window === 'undefined') return 'computer';
    return detectPreferredDriveGuideDevice({
      userAgent: window.navigator?.userAgent,
      viewportWidth: window.innerWidth,
      hasCoarsePointer: window.matchMedia?.('(pointer: coarse)').matches,
    });
  });
  const initialPhonePlatform = useMemo(() => {
    if (typeof window === 'undefined') return 'iphone' as const;
    return detectPhonePlatform(window.navigator?.userAgent);
  }, []);

  // Previously connected folders
  const recentConnectedFolders = useMemo(
    () => buildRecentConnectedFolders(driveAuthorizations, galleries, workspaceMedia),
    [driveAuthorizations, galleries, workspaceMedia],
  );

  const isFirstTimeUser = useMemo(
    () =>
      shouldShowGuideInitially({
        hasConnectedFolders: recentConnectedFolders.length > 0,
        hasExistingGalleries: galleries.some((g) => !g.isSampleDemo),
      }),
    [recentConnectedFolders.length, galleries],
  );

  // Show instructions immediately for first-time users; allow returning users to toggle
  const [guideOpen, setGuideOpen] = useState<boolean>(isFirstTimeUser);
  const guideUserToggledRef = useRef(false);
  const [highlightStep2, setHighlightStep2] = useState(false);

  useEffect(() => {
    if (!guideUserToggledRef.current && !highlightStep2) {
      setGuideOpen(isFirstTimeUser);
    }
  }, [isFirstTimeUser, highlightStep2]);

  useEffect(() => {
    document.title = 'New gallery · Piclaya';
  }, []);

  // Drive connection state
  const [driveUrl, setDriveUrl] = useState('');
  const [driveFolderId, setDriveFolderId] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('');
  const [isDemoImport, setIsDemoImport] = useState(false);
  const [checkingFolder, setCheckingFolder] = useState(false);
  const [checkingLabel, setCheckingLabel] = useState('Checking your folder…');
  const [connectError, setConnectError] = useState<FriendlyDriveError | null>(null);
  const [unsupportedFiles, setUnsupportedFiles] = useState<string[]>([]);
  const [justConnectedBanner, setJustConnectedBanner] = useState(false);

  // Paste button feedback
  const [pastedFeedback, setPastedFeedback] = useState(false);
  const [manualPasteHint, setManualPasteHint] = useState<string | null>(null);

  // Guard against stale async folder checks
  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const phaseTimerRef = useRef<number | null>(null);

  // Connected media & design state
  const [mediaItems, setMediaItems] = useState<GalleryMediaItem[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const [designConfig, setDesignConfig] = useState<GalleryDesignConfig>(() =>
    createDefaultDesignConfig(settings),
  );
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);

  useAccessibleDialog(coverPickerOpen, () => setCoverPickerOpen(false), coverPickerCloseRef);

  // Gallery fields (minimal defaults — never fabricate Wedding or today's date)
  const [eventName, setEventName] = useState('');
  const [userEditedName, setUserEditedName] = useState(false);
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);

  // Privacy: honor saved defaultAccessMode if configured; otherwise require deliberate choice
  const [accessMode, setAccessMode] = useState<AccessMode | ''>(() =>
    settings.defaultAccessMode === 'unlisted' ||
    settings.defaultAccessMode === 'password' ||
    settings.defaultAccessMode === 'private'
      ? settings.defaultAccessMode
      : '',
  );
  const [galleryPassword, setGalleryPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Collapsible More options fields (optional fields stay blank)
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [description, setDescription] = useState('');
  const [expirationDays, setExpirationDays] = useState<number>(settings.defaultExpirationDays || 90);
  const [allowIndividualDownload, setAllowIndividualDownload] = useState<boolean>(
    settings.defaultAllowIndividualDownload,
  );
  const [allowBulkDownload, setAllowBulkDownload] = useState<boolean>(
    settings.defaultAllowBulkDownload,
  );
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(
    settings.defaultAutoSync !== false,
  );

  // Mobile collapsible preview toggle
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  // Draft / publish persistence state (prevents duplicate records)
  const [savedDraftRecord, setSavedDraftRecord] = useState<GalleryRecord | null>(null);
  const [publishedRecord, setPublishedRecord] = useState<GalleryRecord | null>(null);
  const [submittingAction, setSubmittingAction] = useState<'draft' | 'publish' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    folder?: string;
    eventName?: string;
    slug?: string;
    accessMode?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSavedHint, setDraftSavedHint] = useState<string | null>(null);

  // Modals
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Hydrate an existing draft if ?draftId=... is passed
  useEffect(() => {
    if (!draftIdParam || hydratedDraftRef.current === draftIdParam) return;
    const target = galleries.find((g) => g.id === draftIdParam);
    if (!target) return;
    hydratedDraftRef.current = draftIdParam;

    const existingMedia = workspaceMedia.filter((m) => m.galleryId === target.id);
    const existingCollections = workspaceCollections.filter((c) => c.galleryId === target.id);

    setSavedDraftRecord(target);
    setDriveFolderId(target.driveFolderId);
    setDriveFolderName(target.driveFolderName || target.eventName);
    setDriveUrl(target.driveFolderId);
    setIsDemoImport(target.isSampleDemo);
    setMediaItems(existingMedia);
    setCollections(existingCollections);
    setDesignConfig(target.draftConfig);
    setEventName(target.eventName);
    setUserEditedName(true);
    setSlug(target.slug);
    setSlugTouched(true);
    setAccessMode(target.accessMode);
    setClientName(target.clientName || '');
    setEventDate(target.eventDate || '');
    setCategory(target.category || '');
    setDescription(target.description || '');
    setExpirationDays(Math.max(1, daysUntilExpiration(target.expiresAt) || settings.defaultExpirationDays || 90));
    setAllowIndividualDownload(target.allowIndividualDownload);
    setAllowBulkDownload(target.allowBulkDownload);
    setAutoSyncEnabled(target.autoSyncEnabled !== false);
    setJustConnectedBanner(false);
    setStage('connected');
  }, [draftIdParam, galleries, workspaceMedia, workspaceCollections, settings.defaultExpirationDays]);

  // Cleanup active network requests & timers on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current);
      }
    };
  }, []);

  const existingFolderGalleries = useMemo(
    () =>
      findExistingGalleriesForFolder(galleries, driveFolderId).filter(
        (g) => g.id !== savedDraftRecord?.id,
      ),
    [galleries, driveFolderId, savedDraftRecord?.id],
  );

  const moreOptionsSummary = useMemo(
    () =>
      buildMoreOptionsSummary({
        allowIndividualDownload,
        allowBulkDownload,
        expirationDays,
        autoSyncEnabled,
      }),
    [allowIndividualDownload, allowBulkDownload, expirationDays, autoSyncEnabled],
  );

  const selectedAccessOption = useMemo(() => getAccessModeOption(accessMode), [accessMode]);

  const visibleMedia = useMemo(() => mediaItems.filter((m) => !m.hidden), [mediaItems]);
  const selectedCoverPhoto = useMemo(
    () => visibleMedia.find((m) => m.id === designConfig.coverMediaId) || visibleMedia[0] || null,
    [visibleMedia, designConfig.coverMediaId],
  );

  const applyFriendlyError = (friendly: FriendlyDriveError) => {
    setConnectError(friendly);
    if (friendly.highlightStep2) {
      setGuideOpen(true);
      setHighlightStep2(true);
      window.setTimeout(() => {
        step2Ref.current?.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }, 80);
    } else {
      setHighlightStep2(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    setManualPasteHint(null);
    const isMobile = guideDevice === 'phone';
    const userAgent = typeof window !== 'undefined' ? window.navigator?.userAgent : '';

    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      folderInputRef.current?.focus();
      setManualPasteHint(getManualPasteHint({ userAgent, isMobile }));
      return;
    }

    try {
      const clipboardText = await navigator.clipboard.readText();
      const trimmed = clipboardText.trim();
      if (!trimmed) {
        folderInputRef.current?.focus();
        setManualPasteHint('Your clipboard is empty. Copy your folder link in Google Drive first.');
        return;
      }
      setDriveUrl(trimmed);
      setConnectError(null);
      setHighlightStep2(false);
      setPastedFeedback(true);
      window.setTimeout(() => setPastedFeedback(false), 1800);
    } catch {
      folderInputRef.current?.focus();
      setManualPasteHint(getManualPasteHint({ userAgent, isMobile }));
    }
  };

  const handleCopyGalleryUrl = async () => {
    if (!publishedPublicUrl) return;
    try {
      await navigator.clipboard.writeText(publishedPublicUrl);
      setCopiedUrl(true);
      pushToast('Gallery link copied.', 'success');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      pushToast('Select and copy the gallery link from the box.', 'info');
    }
  };

  const handleConnectFolder = async (options?: {
    folderOverride?: string;
    useDemoSample?: boolean;
  }) => {
    const rawTarget = (options?.folderOverride ?? driveUrl).trim();
    const useDemoSample = Boolean(options?.useDemoSample);

    if (!useDemoSample) {
      const extraction = extractDriveFolderId(rawTarget);
      if (!extraction.valid) {
        applyFriendlyError(
          classifyDriveConnectionError({
            rawMessage: extraction.error || 'Please paste your Google Drive folder link.',
          }),
        );
        return;
      }
    }

    // Cancel any earlier request and advance sequence token
    activeAbortRef.current?.abort();
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;

    if (options?.folderOverride) {
      setDriveUrl(options.folderOverride);
    }

    setCheckingFolder(true);
    setCheckingLabel('Checking your folder…');
    setConnectError(null);
    setHighlightStep2(false);
    setManualPasteHint(null);
    setUnsupportedFiles([]);
    setFormError(null);

    // Real phase transition while folder contents are retrieved
    phaseTimerRef.current = window.setTimeout(() => {
      if (seq === requestSeqRef.current) {
        setCheckingLabel('Finding your photos…');
      }
    }, 650);

    try {
      const res = await syncDriveFolder(rawTarget, {
        useDemoSample,
        signal: controller.signal,
      });

      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        setUnsupportedFiles(res.unsupportedFiles || []);
        applyFriendlyError(
          classifyDriveConnectionError({
            rawMessage: res.message,
            code: res.code,
          }),
        );
        return;
      }

      if (!useDemoSample && res.media.length === 0) {
        setUnsupportedFiles(res.unsupportedFiles || []);
        applyFriendlyError(classifyDriveConnectionError({ photoCount: 0 }));
        return;
      }

      const resolvedFolderName = res.folderName || 'Connected folder';
      const suggestedName = resolveGalleryNameOnFolderConnect({
        folderName: resolvedFolderName,
        currentName: eventName,
        userEditedName,
      });

      setDriveFolderId(res.folderId);
      setDriveFolderName(resolvedFolderName);
      setIsDemoImport(res.mode === 'demo_sample');
      setMediaItems(res.media);
      setUnsupportedFiles(res.unsupportedFiles || []);
      setEventName(suggestedName);
      if (!slugTouched) {
        setSlug(suggestedName ? generateShareableSlug(suggestedName) : '');
      }
      setDesignConfig((prev) => ({
        ...prev,
        layout: 'masonry',
        coverMediaId: res.media.some((m) => m.id === prev.coverMediaId)
          ? prev.coverMediaId
          : res.media[0]?.id || '',
      }));
      setGuideOpen(false);
      setHighlightStep2(false);
      setFieldErrors({});
      setDraftSavedHint(null);
      setJustConnectedBanner(true);
      setStage('connected');
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const isNetwork =
        err instanceof TypeError ||
        (typeof navigator !== 'undefined' && navigator.onLine === false);
      applyFriendlyError(
        classifyDriveConnectionError({
          rawMessage: err instanceof Error ? err.message : '',
          isNetworkError: isNetwork,
        }),
      );
    } finally {
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current);
        phaseTimerRef.current = null;
      }
      if (seq === requestSeqRef.current) {
        setCheckingFolder(false);
      }
    }
  };

  const handleChangeFolder = () => {
    activeAbortRef.current?.abort();
    requestSeqRef.current += 1;
    setCheckingFolder(false);
    setConnectError(null);
    setHighlightStep2(false);
    setFormError(null);
    setJustConnectedBanner(false);
    setStage('start');
  };

  const handleEventNameChange = (val: string) => {
    setEventName(val);
    setUserEditedName(val.trim().length > 0);
    setFieldErrors((prev) => ({ ...prev, eventName: undefined }));
    if (!slugTouched) {
      setSlug(val.trim() ? generateShareableSlug(val) : '');
    }
  };

  const buildGalleryPayload = (targetStatus: 'draft' | 'published') => {
    const cleanName = eventName.trim();
    const finalSlug = slugifyEventName(slug.trim() || cleanName) || generateShareableSlug(cleanName);
    const resolvedAccessMode: AccessMode = accessMode || 'private';
    const nextConfig: GalleryDesignConfig = {
      ...designConfig,
      layout: 'masonry',
      coverMediaId: designConfig.coverMediaId || mediaItems[0]?.id || '',
    };

    const normalizedMedia = mediaItems.map((m, idx) => ({
      ...m,
      sortOrder: idx,
    }));

    return {
      gallery: {
        slug: finalSlug,
        eventName: cleanName,
        clientName: clientName.trim(),
        eventDate: eventDate.trim(),
        category,
        description: description.trim(),
        status: targetStatus,
        accessMode: resolvedAccessMode,
        hasPassword: resolvedAccessMode === 'password' && galleryPassword.trim().length >= 4,
        allowIndividualDownload,
        allowBulkDownload,
        expiresAt: addDaysIso(Math.max(1, Math.min(365, expirationDays || 90))),
        photoCount: normalizedMedia.filter((m) => !m.hidden).length,
        driveFolderId,
        driveFolderName,
        driveLastSyncedAt: new Date().toISOString(),
        autoSyncEnabled,
        isSampleDemo: isDemoImport,
        draftConfig: nextConfig,
        publishedConfig: targetStatus === 'published' ? nextConfig : null,
        hasUnpublishedChanges: targetStatus !== 'published',
      },
      password: resolvedAccessMode === 'password' ? galleryPassword.trim() : undefined,
      collections,
      media: normalizedMedia,
    };
  };

  const submittingRef = useRef(false);

  const handleSaveOrPublish = async (intent: 'draft' | 'publish') => {
    if (submittingRef.current) return;
    setFormError(null);
    setDraftSavedHint(null);

    const validation = validateNewGallerySubmission({
      intent,
      eventName,
      slug,
      accessMode,
      password: galleryPassword,
      driveFolderId,
      isSampleDemo: isDemoImport,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message || 'Please check the highlighted fields before continuing.');
      if (validation.fieldErrors.slug) {
        setMoreOptionsOpen(true);
      }
      return;
    }

    submittingRef.current = true;
    setFieldErrors({});
    setSubmittingAction(intent);

    try {
      const payload = buildGalleryPayload(intent === 'publish' ? 'published' : 'draft');

      // Update existing draft in place instead of creating duplicates
      if (savedDraftRecord) {
        if (intent === 'draft') {
          const updated = await updateGallery(savedDraftRecord.id, {
            ...payload.gallery,
            status: 'draft',
            publishedConfig: null,
            hasUnpublishedChanges: true,
            newPassword: payload.password,
            collections: payload.collections,
            media: payload.media,
          });
          setSavedDraftRecord(updated);
          setSlug(updated.slug);
          setDraftSavedHint('Draft updated. Only you can see it until you publish.');
          return;
        }

        await updateGallery(savedDraftRecord.id, {
          ...payload.gallery,
          status: 'draft',
          newPassword: payload.password,
          collections: payload.collections,
          media: payload.media,
        });
        const published = await publishGallery(savedDraftRecord.id);
        setSavedDraftRecord(published);
        setPublishedRecord(published);
        setStage('published');
        return;
      }

      const created = await createGallery(payload);
      setSavedDraftRecord(created);
      setSlug(created.slug);

      if (intent === 'publish') {
        setPublishedRecord(created);
        setStage('published');
      } else {
        setDraftSavedHint('Saved as a private draft. Publish whenever you are ready.');
      }
    } catch (err) {
      if (
        intent === 'publish' &&
        err instanceof WorkspaceApiError &&
        err.code === 'ACTIVE_GALLERY_LIMIT_REACHED'
      ) {
        try {
          if (!savedDraftRecord) {
            const draftPayload = buildGalleryPayload('draft');
            const draft = await createGallery(draftPayload);
            setSavedDraftRecord(draft);
          }
          setShowLimitModal(true);
        } catch (draftErr) {
          setFormError(
            draftErr instanceof Error
              ? draftErr.message
              : 'Active gallery limit reached and your draft could not be saved.',
          );
        }
      } else {
        setFormError(err instanceof Error ? err.message : 'Unable to save your gallery right now.');
      }
    } finally {
      submittingRef.current = false;
      setSubmittingAction(null);
    }
  };

  const handleRetryPublishAfterLimit = async () => {
    if (!savedDraftRecord || submittingRef.current) return;
    submittingRef.current = true;
    try {
      const published = await publishGallery(savedDraftRecord.id);
      setSavedDraftRecord(published);
      setPublishedRecord(published);
      setStage('published');
    } finally {
      submittingRef.current = false;
    }
  };

  const publishedPublicUrl = publishedRecord
    ? buildPublicGalleryUrl(
        settings.publicBaseUrl,
        publishedRecord.slug,
        typeof window !== 'undefined' ? window.location.origin : '',
      )
    : '';

  const accessIcon =
    accessMode === 'password' ? (
      <Lock className="w-[18px] h-[18px] text-[#60606F] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    ) : accessMode === 'private' ? (
      <Shield className="w-[18px] h-[18px] text-[#60606F] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    ) : (
      <Link2 className="w-[18px] h-[18px] text-[#60606F] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    );

  const canConnect = driveUrl.trim().length > 0 && !checkingFolder;

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-16">
      {/* STATE 1: START — Guided, ultra-clear 3-step Google Drive connection */}
      {stage === 'start' && (
        <div className="max-w-[840px] mx-auto pc-panel-enter space-y-8">
          {/* Page Header */}
          <div className="space-y-4">
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-[15px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Galleries</span>
            </Link>

            <h1 className="text-[40px] sm:text-[46px] font-bold tracking-[-0.045em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
              New gallery
            </h1>
          </div>

          {/* Section Heading + Instructions Toggle for Returning Users */}
          <section className="space-y-6" aria-labelledby="add-drive-photos-heading">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <h2
                  id="add-drive-photos-heading"
                  className="text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#111114] dark:text-[#F4F4F8]"
                >
                  Add photos from Google Drive
                </h2>
                <p className="text-[16px] sm:text-[17px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                  Connect your photo folder in three easy steps.
                </p>
              </div>

              {!isFirstTimeUser && (
                <button
                  type="button"
                  aria-expanded={guideOpen}
                  data-testid="toggle-drive-instructions-btn"
                  onClick={() => {
                    guideUserToggledRef.current = true;
                    setGuideOpen((v) => !v);
                  }}
                  className="min-h-[44px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[14.5px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto shrink-0"
                >
                  <span>{guideOpen ? 'Hide instructions' : 'Show instructions'}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      reducedMotion ? 'duration-0' : 'duration-200'
                    } ${guideOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {/* 3-Step Visual Guide (Immediately Visible for First-Time Users) */}
            {guideOpen && (
              <DriveConnectionGuide
                device={guideDevice}
                onDeviceChange={setGuideDevice}
                highlightStep2={highlightStep2}
                step2Ref={step2Ref}
                initialPhonePlatform={initialPhonePlatform}
                reducedMotion={reducedMotion}
              />
            )}

            {/* Folder Link Input & Connect Folder Action */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (canConnect) {
                  void handleConnectFolder();
                }
              }}
              className="rounded-[16px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-7 space-y-4"
              noValidate
            >
              <label
                htmlFor="drive-folder-link"
                className="block text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
              >
                Google Drive folder link
              </label>

              <div className="flex flex-col sm:flex-row gap-3">
                {/* Input with Left Link Icon, Clear Button, and Right Paste Button */}
                <div
                  className={`flex-1 flex items-center min-h-[52px] pl-3.5 pr-1.5 rounded-[10px] bg-white dark:bg-[#111216] border transition-colors ${
                    connectError
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#D9D9E4] dark:border-[#343544] focus-within:border-[#7020F8] focus-within:ring-2 focus-within:ring-[#7020F8]/15'
                  }`}
                >
                  <Link2
                    className="w-5 h-5 text-[#858591] dark:text-[#8E8E9E] shrink-0 mr-2.5"
                    aria-hidden="true"
                  />
                  <input
                    ref={folderInputRef}
                    id="drive-folder-link"
                    type="url"
                    inputMode="url"
                    value={driveUrl}
                    onChange={(e) => {
                      setDriveUrl(e.target.value);
                      if (connectError) {
                        setConnectError(null);
                        setHighlightStep2(false);
                      }
                      if (manualPasteHint) {
                        setManualPasteHint(null);
                      }
                    }}
                    placeholder="Paste your folder link here"
                    disabled={checkingFolder}
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 min-w-0 h-[50px] bg-transparent text-[16px] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#858591] focus:outline-none"
                  />

                  {driveUrl.length > 0 && !checkingFolder && (
                    <button
                      type="button"
                      onClick={() => {
                        setDriveUrl('');
                        setConnectError(null);
                        setHighlightStep2(false);
                        setManualPasteHint(null);
                        folderInputRef.current?.focus();
                      }}
                      aria-label="Clear folder link"
                      className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:bg-[#F4F4F9] dark:hover:bg-[#22232D] hover:text-[#111114] dark:hover:text-white transition-colors cursor-pointer shrink-0 mr-1"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={checkingFolder}
                    onClick={() => void handlePasteFromClipboard()}
                    data-testid="paste-drive-link-btn"
                    className={`min-h-[40px] px-3.5 rounded-[8px] text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      pastedFeedback
                        ? 'bg-[#DCFCE7] dark:bg-[#0F2E22] text-[#15803D] dark:text-[#4ADE80]'
                        : 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] hover:bg-[#EAE0FF] dark:hover:bg-[#3A296B]'
                    }`}
                  >
                    {pastedFeedback ? (
                      <>
                        <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                        <span>Pasted</span>
                      </>
                    ) : (
                      <>
                        <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
                        <span>Paste</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Primary Connect Folder Button (52px tall, disabled when empty) */}
                <button
                  type="submit"
                  disabled={!canConnect}
                  data-testid="connect-folder-btn"
                  className="min-h-[52px] px-6 rounded-[10px] text-[16px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white disabled:bg-[#E5E5EC] disabled:text-[#858591] dark:disabled:bg-[#262730] dark:disabled:text-[#6E6E7D] disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  {checkingFolder ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>{checkingLabel}</span>
                    </>
                  ) : (
                    <>
                      <span>Connect folder</span>
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              {/* Screen-reader live region for connection progress */}
              <div className="sr-only" role="status" aria-live="polite">
                {checkingFolder ? checkingLabel : ''}
              </div>

              {/* Manual Paste Fallback Hint (only shown if clipboard permission denied / unavailable / empty) */}
              {manualPasteHint && !connectError && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-[14.5px] text-[#5814D4] dark:text-[#C4B5FD] bg-[#F4EFFF] dark:bg-[#221A3B] px-4 py-3 rounded-[10px]"
                >
                  {manualPasteHint}
                </p>
              )}

              {/* Friendly Plain-English Error Display (never shown on initial load) */}
              {connectError && (
                <div
                  role="alert"
                  data-testid="drive-connect-error"
                  className="rounded-[12px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 p-4 sm:p-5 space-y-3.5 text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626] dark:text-[#F87171]" aria-hidden="true" />
                    <div className="space-y-1.5 text-[15.5px] leading-[1.55]">
                      <p className="font-medium">{connectError.message}</p>
                      {unsupportedFiles.length > 0 && (
                        <p className="text-[14px] opacity-85">
                          Non-photo files found in this folder were skipped ({unsupportedFiles.length}).
                        </p>
                      )}
                    </div>
                  </div>

                  {(connectError.showOpenDriveAction || connectError.showRetryAction) && (
                    <div className="flex flex-wrap items-center gap-2.5 pl-8">
                      {connectError.showOpenDriveAction && (
                        <a
                          href={GOOGLE_DRIVE_MY_DRIVE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-4 rounded-[10px] border border-[#FCA5A5] dark:border-[#7F1D1D] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <span>Open Google Drive</span>
                          <ExternalLink className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" aria-hidden="true" />
                        </a>
                      )}

                      {connectError.showRetryAction && driveUrl.trim().length > 0 && (
                        <button
                          type="button"
                          disabled={checkingFolder}
                          onClick={() => void handleConnectFolder()}
                          className="min-h-[44px] px-4 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className="w-4 h-4" aria-hidden="true" />
                          <span>Try again</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </form>
          </section>

          {/* Previously Connected Folders (for returning users) */}
          {recentConnectedFolders.length > 0 && (
            <section className="pt-6 border-t border-[#E5E5EC] dark:border-[#262730] space-y-4">
              <h2 className="text-[18px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                Or choose a folder you connected before
              </h2>
              <ul className="divide-y divide-[#EFEFF5] dark:divide-[#22232D] rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] overflow-hidden">
                {recentConnectedFolders.map((folder) => (
                  <li
                    key={folder.folderId}
                    className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-10 rounded-[8px] overflow-hidden bg-[#F5F5F9] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] flex items-center justify-center shrink-0">
                        {folder.coverThumbUrl ? (
                          <SafeImage
                            src={folder.coverThumbUrl}
                            alt={folder.folderName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Folder className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {folder.folderName}
                        </p>
                        {folder.galleryCount > 0 && (
                          <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                            Used in {folder.galleryCount}{' '}
                            {folder.galleryCount === 1 ? 'gallery' : 'galleries'}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={checkingFolder}
                      onClick={() =>
                        void handleConnectFolder({
                          folderOverride: folder.folderId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[10px] text-[15px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Use folder</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* STATE 2: CONNECTED — Simplified gallery configuration + Live Masonry preview */}
      {stage === 'connected' && (
        <div className="max-w-[1260px] mx-auto pc-panel-enter space-y-6">
          <div className="space-y-3">
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-[15px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Galleries</span>
            </Link>
            <h1 className="text-[38px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.08] text-[#111114] dark:text-[#F4F4F8]">
              New gallery
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(380px,470px)_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
            {/* Left Column: Prioritized Form Controls */}
            <div className="space-y-6">
              {/* Brief Celebratory Folder Connected Confirmation */}
              {justConnectedBanner && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="folder-connected-banner"
                  className={`flex items-center gap-3.5 p-4 rounded-[14px] border border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#0F2E22] ${
                    reducedMotion ? '' : 'pg-preview-swap'
                  }`}
                >
                  <span className="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                    <Check className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[16px] font-bold text-[#14532D] dark:text-[#DCFCE7] leading-snug">
                      Folder connected!
                    </p>
                    <p className="text-[14.5px] text-[#166534] dark:text-[#86EFAC] tabular-nums">
                      We found {visibleMedia.length}{' '}
                      {visibleMedia.length === 1 ? 'photo' : 'photos'}.
                    </p>
                  </div>
                </div>
              )}

              {/* Connected Google Drive Folder Card */}
              <div className="space-y-2">
                <span className="block text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  Connected Google Drive folder
                </span>
                <div className="p-4 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[10px] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#EFEFF5] dark:border-[#2A2B35] flex items-center justify-center shrink-0">
                      <GoogleDriveMark />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {driveFolderName || 'Connected folder'}
                        </p>
                        <CheckCircle2
                          className="w-4 h-4 text-[#16A34A] shrink-0"
                          aria-label="Folder connected"
                        />
                      </div>
                      <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] tabular-nums">
                        {isDemoImport
                          ? `${visibleMedia.length} demo sample photos`
                          : `${visibleMedia.length} ${visibleMedia.length === 1 ? 'photo' : 'photos'}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleChangeFolder}
                    className="min-h-[44px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer shrink-0"
                  >
                    Change folder
                  </button>
                </div>

                {existingFolderGalleries.length > 0 && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-[10px] bg-[#F4EFFF]/80 dark:bg-[#221A3B] border border-[#7020F8]/20 text-[14px] text-[#3F3F4E] dark:text-[#D4D4E0]">
                    <span>
                      You already have a gallery for this folder ({existingFolderGalleries[0].eventName}).
                    </span>
                    <Link
                      to={`/editor/${existingFolderGalleries[0].id}`}
                      className="font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
                    >
                      Open existing
                    </Link>
                  </div>
                )}

                {unsupportedFiles.length > 0 && (
                  <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                    Skipped {unsupportedFiles.length} non-photo{' '}
                    {unsupportedFiles.length === 1 ? 'file' : 'files'}.
                  </p>
                )}
              </div>

              {/* 1. Gallery Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-gallery-name"
                  className="block text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
                >
                  Gallery name
                </label>
                <input
                  id="new-gallery-name"
                  type="text"
                  value={eventName}
                  onChange={(e) => handleEventNameChange(e.target.value)}
                  placeholder="Enter a gallery name"
                  className={`w-full min-h-[52px] px-4 rounded-[10px] text-[16px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border transition-colors ${
                    fieldErrors.eventName
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#D9D9E4] dark:border-[#343544] focus:border-[#7020F8]'
                  }`}
                />
                {fieldErrors.eventName && (
                  <p className="text-[14px] text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.eventName}
                  </p>
                )}
              </div>

              {/* 2. Cover Photo Selector (Visibly Prioritized) */}
              {visibleMedia.length > 0 && (
                <div className="space-y-2">
                  <span className="block text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Cover photo
                  </span>
                  <div className="p-3 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-12 rounded-[8px] overflow-hidden bg-[#F5F5F9] dark:bg-[#1E1F27] shrink-0">
                        {selectedCoverPhoto ? (
                          <SafeImage
                            src={selectedCoverPhoto.thumbUrl || selectedCoverPhoto.previewUrl}
                            fallbackSrc={selectedCoverPhoto.previewUrl}
                            alt={selectedCoverPhoto.filename}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#858591]">
                            <ImageIcon className="w-5 h-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-medium text-[#111114] dark:text-[#F4F4F8] truncate">
                          {selectedCoverPhoto?.filename || 'First photo selected'}
                        </p>
                        <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                          Shown at the top of your gallery
                        </p>
                      </div>
                    </div>
                    {visibleMedia.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCoverPickerOpen(true)}
                        className="min-h-[44px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Choose cover
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Gallery Privacy (Always Visible Before Publishing) */}
              <div className="space-y-2">
                <label
                  htmlFor="new-gallery-access"
                  className="block text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
                >
                  Gallery privacy
                </label>
                <div
                  className={`relative flex items-center min-h-[52px] rounded-[10px] border bg-white dark:bg-[#17181E] transition-colors ${
                    fieldErrors.accessMode
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#D9D9E4] dark:border-[#343544] focus-within:border-[#7020F8]'
                  }`}
                >
                  <span className="pl-3.5 pr-2.5 flex items-center pointer-events-none">
                    {accessIcon}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-5 w-px bg-[#EFEFF5] dark:bg-[#2A2B35] shrink-0"
                  />
                  <select
                    id="new-gallery-access"
                    value={accessMode}
                    onChange={(e) => {
                      setAccessMode(e.target.value as AccessMode | '');
                      setFieldErrors((prev) => ({
                        ...prev,
                        accessMode: undefined,
                        password: undefined,
                      }));
                    }}
                    className="flex-1 h-[50px] pl-3 pr-9 bg-transparent text-[16px] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none cursor-pointer"
                  >
                    <option value="">Choose who can view this gallery…</option>
                    {ACCESS_MODE_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        className="bg-white dark:bg-[#17181E]"
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2] pointer-events-none absolute right-3.5"
                    aria-hidden="true"
                  />
                </div>

                {selectedAccessOption ? (
                  <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                    {selectedAccessOption.description}
                  </p>
                ) : (
                  <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                    Choose who can open your gallery before publishing.
                  </p>
                )}

                {fieldErrors.accessMode && (
                  <p className="text-[14px] text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.accessMode}
                  </p>
                )}

                {/* Password field + clear privacy reminder when Password protected is selected */}
                {accessMode === 'password' && (
                  <div className="pt-2 space-y-2.5 pc-panel-enter">
                    <label
                      htmlFor="new-gallery-password"
                      className="block text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
                    >
                      Gallery password
                    </label>
                    <div className="relative">
                      <input
                        id="new-gallery-password"
                        type={showPassword ? 'text' : 'password'}
                        value={galleryPassword}
                        onChange={(e) => {
                          setGalleryPassword(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }}
                        placeholder="At least 4 characters"
                        autoComplete="new-password"
                        className={`w-full min-h-[48px] pl-4 pr-12 rounded-[10px] text-[15.5px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border ${
                          fieldErrors.password
                            ? 'border-[#DC2626] dark:border-[#F87171]'
                            : 'border-[#D9D9E4] dark:border-[#343544] focus:border-[#7020F8]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[14px] text-[#DC2626] dark:text-[#F87171]">
                        {fieldErrors.password}
                      </p>
                    )}
                    <p
                      data-testid="password-drive-reminder"
                      className="text-[13.5px] leading-relaxed text-[#60606F] dark:text-[#A1A1B2] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[10px] px-3.5 py-2.5"
                    >
                      This password protects your Piclaya gallery. Anyone who has your original
                      Google Drive link can still view the Drive folder directly.
                    </p>
                  </div>
                )}
              </div>

              {/* 4. Collapsed More Options Section */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  aria-expanded={moreOptionsOpen}
                  onClick={() => setMoreOptionsOpen((v) => !v)}
                  className="w-full min-h-[50px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#FAFAFC] dark:hover:bg-[#1E1F27] flex items-center justify-between gap-3 text-[15.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal
                      className="w-[18px] h-[18px] text-[#60606F] dark:text-[#A1A1B2]"
                      aria-hidden="true"
                    />
                    <span>More options</span>
                  </span>
                  <ChevronRight
                    className={`w-4 h-4 text-[#60606F] dark:text-[#A1A1B2] transition-transform ${
                      reducedMotion ? 'duration-0' : 'duration-200'
                    } ${moreOptionsOpen ? 'rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <p
                  data-testid="more-options-summary"
                  className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]"
                >
                  {moreOptionsSummary}
                </p>

                {moreOptionsOpen && (
                  <div className="pc-panel-enter p-4 sm:p-5 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="more-client-name"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Client name <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <input
                          id="more-client-name"
                          type="text"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="e.g., Andrea & Miguel"
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="more-event-date"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Event date <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <input
                          id="more-event-date"
                          type="date"
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="more-category"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Category <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <select
                          id="more-category"
                          value={category}
                          onChange={(e) => setCategory(e.target.value as EventCategory | '')}
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value="">None</option>
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="more-expiration"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Expiration date
                        </label>
                        <select
                          id="more-expiration"
                          value={expirationDays}
                          onChange={(e) => setExpirationDays(Number(e.target.value))}
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value={14}>14 days</option>
                          <option value={30}>30 days</option>
                          <option value={60}>60 days</option>
                          <option value={90}>90 days</option>
                          <option value={180}>180 days</option>
                          <option value={365}>365 days</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="more-slug"
                        className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                      >
                        Custom gallery link
                      </label>
                      <div className="flex items-center min-h-[44px] rounded-[10px] overflow-hidden border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#111216]">
                        <span className="px-3 text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] bg-[#F5F5F9] dark:bg-[#1E1F27] self-stretch flex items-center border-r border-[#E5E5EC] dark:border-[#2A2B35] shrink-0">
                          /g/
                        </span>
                        <input
                          id="more-slug"
                          type="text"
                          value={slug}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                            setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                          }}
                          placeholder="auto-generated-from-name"
                          className="flex-1 min-w-0 px-3 py-2 text-[14px] font-mono bg-transparent focus:outline-none"
                        />
                      </div>
                      {fieldErrors.slug && (
                        <p className="text-[13px] text-[#DC2626] dark:text-[#F87171] mt-1">
                          {fieldErrors.slug}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="more-description"
                        className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                      >
                        Description <span className="font-normal opacity-70">(optional)</span>
                      </label>
                      <textarea
                        id="more-description"
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Short note for your guests"
                        className="w-full px-3 py-2.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <label
                          htmlFor="more-cover-style"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Cover style
                        </label>
                        <select
                          id="more-cover-style"
                          value={designConfig.coverStyle}
                          onChange={(e) =>
                            setDesignConfig((prev) => ({
                              ...prev,
                              coverStyle: e.target.value as CoverStyle,
                            }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value="split">Banner</option>
                          <option value="fullscreen">Large hero</option>
                          <option value="minimal">Minimal header</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="more-theme"
                          className="block text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] mb-1"
                        >
                          Gallery theme
                        </label>
                        <select
                          id="more-theme"
                          value={designConfig.theme}
                          onChange={(e) => {
                            const nextTheme = e.target.value as 'light' | 'dark';
                            setDesignConfig((prev) => ({
                              ...prev,
                              theme: nextTheme,
                              backgroundColor: nextTheme === 'dark' ? '#101014' : '#FFFFFF',
                              headingColor: nextTheme === 'dark' ? '#FFFFFF' : '#111114',
                              bodyColor: nextTheme === 'dark' ? '#D4D4E0' : '#53535F',
                            }));
                          }}
                          className="w-full min-h-[44px] px-3 rounded-[10px] text-[14.5px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                        </select>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E5E5EC] dark:border-[#262730] space-y-3">
                      <label className="flex items-center justify-between gap-3 text-[14.5px] cursor-pointer">
                        <span>Allow individual photo downloads</span>
                        <input
                          type="checkbox"
                          checked={allowIndividualDownload}
                          onChange={(e) => setAllowIndividualDownload(e.target.checked)}
                          className="w-5 h-5 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-[14.5px] cursor-pointer">
                        <span>Allow ZIP album downloads</span>
                        <input
                          type="checkbox"
                          checked={allowBulkDownload}
                          onChange={(e) => setAllowBulkDownload(e.target.checked)}
                          className="w-5 h-5 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-[14.5px] cursor-pointer">
                        <span>Auto-sync new photos from Google Drive</span>
                        <input
                          type="checkbox"
                          checked={autoSyncEnabled}
                          onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                          className="w-5 h-5 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Collapsible Live Preview */}
              <div className="lg:hidden">
                <button
                  type="button"
                  aria-expanded={mobilePreviewOpen}
                  onClick={() => setMobilePreviewOpen((v) => !v)}
                  className="w-full min-h-[48px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] flex items-center justify-between text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                >
                  <span>Live gallery preview</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#60606F] transition-transform ${
                      reducedMotion ? 'duration-0' : 'duration-200'
                    } ${mobilePreviewOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {mobilePreviewOpen && (
                  <div className="mt-4 pc-panel-enter">
                    <NewGalleryLivePreview
                      title={eventName || driveFolderName}
                      studioName={designConfig.businessName || settings.businessName}
                      eventDate={eventDate ? formatEventDate(eventDate) : ''}
                      media={mediaItems}
                      coverMediaId={designConfig.coverMediaId}
                      coverStyle={designConfig.coverStyle}
                      theme={designConfig.theme}
                      allowDownloads={allowIndividualDownload || allowBulkDownload}
                      statusLabel="Draft"
                      onSelectCover={(mediaId) =>
                        setDesignConfig((prev) => ({ ...prev, coverMediaId: mediaId }))
                      }
                    />
                  </div>
                )}
              </div>

              {/* Form Error / Draft Saved Notice */}
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-4 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[14.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {draftSavedHint && savedDraftRecord && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-[10px] border border-[#A7F3D0] dark:border-[#166534] bg-[#ECFDF5] dark:bg-[#0F2E22] text-[14.5px] text-[#065F46] dark:text-[#6EE7B7]">
                  <span>{draftSavedHint}</span>
                  <Link
                    to={`/editor/${savedDraftRecord.id}`}
                    className="font-semibold underline underline-offset-4 whitespace-nowrap"
                  >
                    Open in editor
                  </Link>
                </div>
              )}

              {/* Primary & Secondary Actions: Save draft / Publish gallery → */}
              <div className="pt-4 border-t border-[#E5E5EC] dark:border-[#262730] grid grid-cols-1 sm:grid-cols-[minmax(140px,0.75fr)_minmax(190px,1.25fr)] gap-3">
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void handleSaveOrPublish('draft')}
                  className="min-h-[52px] px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {submittingAction === 'draft' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save draft</span>
                </button>
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void handleSaveOrPublish('publish')}
                  className="min-h-[52px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[16px] font-semibold disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {submittingAction === 'publish' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Publishing…</span>
                    </>
                  ) : (
                    <>
                      <span>Publish gallery</span>
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: Live Masonry Preview (Desktop) */}
            <div className="hidden lg:block sticky top-[98px]">
              <NewGalleryLivePreview
                title={eventName || driveFolderName}
                studioName={designConfig.businessName || settings.businessName}
                eventDate={eventDate ? formatEventDate(eventDate) : ''}
                media={mediaItems}
                coverMediaId={designConfig.coverMediaId}
                coverStyle={designConfig.coverStyle}
                theme={designConfig.theme}
                allowDownloads={allowIndividualDownload || allowBulkDownload}
                statusLabel="Draft"
                onSelectCover={(mediaId) =>
                  setDesignConfig((prev) => ({ ...prev, coverMediaId: mediaId }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* STATE 3: PUBLISHING SUCCESS SCREEN */}
      {stage === 'published' && publishedRecord && (
        <PublishSuccessScreen
          gallery={publishedRecord}
          publicUrl={publishedPublicUrl}
          copiedUrl={copiedUrl}
          onCopyLink={handleCopyGalleryUrl}
          onOpenQrModal={() => setShowQrModal(true)}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Cover Photo Picker Dialog (triggered from prioritized Cover photo row) */}
      {coverPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose cover photo"
          className="fixed inset-0 z-50 bg-[#111114]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCoverPickerOpen(false);
          }}
        >
          <div className="pc-panel-enter w-full max-w-2xl bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[16px] shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5E5EC] dark:border-[#262730] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold">Choose cover photo</h3>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Tap any photo from your connected folder.
                </p>
              </div>
              <button
                ref={coverPickerCloseRef}
                type="button"
                onClick={() => setCoverPickerOpen(false)}
                aria-label="Close cover picker"
                className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {visibleMedia.slice(0, 48).map((photo) => {
                const selected = (selectedCoverPhoto?.id || '') === photo.id;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      setDesignConfig((prev) => ({ ...prev, coverMediaId: photo.id }));
                      setCoverPickerOpen(false);
                    }}
                    className={`pc-tile relative aspect-[4/3] rounded-[10px] overflow-hidden border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#7020F8] ring-2 ring-[#7020F8]/30'
                        : 'border-transparent hover:border-[#7020F8]/60'
                    }`}
                  >
                    <SafeImage
                      src={photo.thumbUrl || photo.previewUrl}
                      fallbackSrc={photo.previewUrl}
                      alt={photo.filename}
                      loading="lazy"
                      className="pc-tile-img block w-full h-full object-cover"
                    />
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-[#7020F8] text-white flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Limit Modal */}
      <UpgradeLimitModal
        open={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        targetGalleryId={savedDraftRecord?.id || null}
        targetGalleryName={eventName || driveFolderName}
        returnPath={
          savedDraftRecord
            ? `/editor/${encodeURIComponent(savedDraftRecord.id)}?resumePublish=1`
            : '/galleries/new'
        }
        onRetryPublish={handleRetryPublishAfterLimit}
      />

      {/* QR Share Modal */}
      {showQrModal && publishedRecord && (
        <QrShareModal
          gallery={publishedRecord}
          settings={settings}
          onClose={() => setShowQrModal(false)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}
    </div>
  );
}
