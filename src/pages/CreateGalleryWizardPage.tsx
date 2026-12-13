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
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Folder,
  Globe,
  Link2,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { NewGalleryLivePreview } from '../components/new-gallery/NewGalleryLivePreview';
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
  findExistingGalleriesForFolder,
  getAccessModeOption,
  resolveGalleryNameOnFolderConnect,
  shouldAutoExpandAccessHelp,
  validateNewGallerySubmission,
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
  const {
    settings,
    galleries,
    media: workspaceMedia,
    collections: workspaceCollections,
    driveStatus,
    driveAuthorizations,
    syncDriveFolder,
    createGallery,
    updateGallery,
    publishGallery,
    pushToast,
  } = useApp();

  const draftIdParam = searchParams.get('draftId') || '';
  const hydratedDraftRef = useRef<string | null>(null);

  // Flow stage
  const [stage, setStage] = useState<FlowStage>('start');

  // Drive connection state
  const [driveUrl, setDriveUrl] = useState('');
  const [driveFolderId, setDriveFolderId] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('');
  const [isDemoImport, setIsDemoImport] = useState(false);
  const [checkingFolder, setCheckingFolder] = useState(false);
  const [checkingLabel, setCheckingLabel] = useState('Checking folder…');
  const [connectError, setConnectError] = useState<string | null>(null);
  const [unsupportedFiles, setUnsupportedFiles] = useState<string[]>([]);
  const [accessHelpOpen, setAccessHelpOpen] = useState(false);

  // Guard against stale async folder checks
  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);

  // Connected media & design state
  const [mediaItems, setMediaItems] = useState<GalleryMediaItem[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const [designConfig, setDesignConfig] = useState<GalleryDesignConfig>(() =>
    createDefaultDesignConfig(settings),
  );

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
  const [copiedReaderEmail, setCopiedReaderEmail] = useState(false);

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
    setStage('connected');
  }, [draftIdParam, galleries, workspaceMedia, workspaceCollections, settings.defaultExpirationDays]);

  // Abort any in-flight Drive check on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const recentConnectedFolders = useMemo(
    () => buildRecentConnectedFolders(driveAuthorizations, galleries, workspaceMedia),
    [driveAuthorizations, galleries, workspaceMedia],
  );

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

  const readerEmail = driveStatus.serviceAccountShareEmail || driveStatus.serviceAccountEmailMasked || '';

  const handleCopyText = async (value: string, label: string, onCopiedFlag?: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      onCopiedFlag?.(true);
      pushToast(`${label} copied.`, 'success');
      if (onCopiedFlag) {
        window.setTimeout(() => onCopiedFlag(false), 2000);
      }
    } catch {
      pushToast(`Copy failed — select the ${label.toLowerCase()} manually.`, 'info');
    }
  };

  const handleConnectFolder = async (options?: {
    folderOverride?: string;
    useDemoSample?: boolean;
    label?: string;
  }) => {
    const rawTarget = (options?.folderOverride ?? driveUrl).trim();
    const useDemoSample = Boolean(options?.useDemoSample);

    if (!useDemoSample) {
      const extraction = extractDriveFolderId(rawTarget);
      if (!extraction.valid) {
        setConnectError(extraction.error || 'Enter a valid Google Drive folder link.');
        setAccessHelpOpen(false);
        return;
      }
    }

    // Cancel any earlier request and advance sequence token
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;

    if (options?.folderOverride) {
      setDriveUrl(options.folderOverride);
    }

    setCheckingFolder(true);
    setCheckingLabel(options?.label || 'Checking folder…');
    setConnectError(null);
    setUnsupportedFiles([]);
    setFormError(null);

    try {
      const res = await syncDriveFolder(rawTarget, {
        useDemoSample,
        signal: controller.signal,
      });

      // Ignore stale responses if the user triggered another connect or changed folder
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        const message = res.message || 'Could not access this Google Drive folder.';
        setConnectError(message);
        setUnsupportedFiles(res.unsupportedFiles || []);
        if (shouldAutoExpandAccessHelp(message)) {
          setAccessHelpOpen(true);
        }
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
        coverMediaId:
          res.media.some((m) => m.id === prev.coverMediaId)
            ? prev.coverMediaId
            : res.media[0]?.id || '',
      }));
      setAccessHelpOpen(false);
      setFieldErrors({});
      setDraftSavedHint(null);
      setStage('connected');
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg =
        err instanceof Error ? err.message : 'Unable to reach Google Drive right now. Try again.';
      setConnectError(msg);
      if (shouldAutoExpandAccessHelp(msg)) {
        setAccessHelpOpen(true);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setCheckingFolder(false);
      }
    }
  };

  const handleChangeFolder = () => {
    // Cancel any active check and return to State 1 while preserving input & edited gallery name
    activeAbortRef.current?.abort();
    requestSeqRef.current += 1;
    setCheckingFolder(false);
    setConnectError(null);
    setFormError(null);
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

  const handleSaveOrPublish = async (intent: 'draft' | 'publish') => {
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
      setFormError(validation.message || 'Check the highlighted fields before continuing.');
      if (validation.fieldErrors.slug) {
        setMoreOptionsOpen(true);
      }
      return;
    }

    setFieldErrors({});
    setSubmittingAction(intent);

    try {
      const payload = buildGalleryPayload(intent === 'publish' ? 'published' : 'draft');

      // If a draft already exists for this creation session, update it in place instead of duplicating!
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

        // Update draft fields first, then explicitly publish via publishGallery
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

      // First save in this session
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
        // Ensure a single private draft exists so Event Pass or post-archive retry binds cleanly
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
              : 'Active gallery limit reached and draft could not be saved.',
          );
        }
      } else {
        setFormError(err instanceof Error ? err.message : 'Unable to save gallery.');
      }
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleRetryPublishAfterLimit = async () => {
    if (!savedDraftRecord) return;
    const published = await publishGallery(savedDraftRecord.id);
    setSavedDraftRecord(published);
    setPublishedRecord(published);
    setStage('published');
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
      <Lock className="w-[18px] h-[18px] text-[#626270] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    ) : accessMode === 'private' ? (
      <Shield className="w-[18px] h-[18px] text-[#626270] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    ) : (
      <Link2 className="w-[18px] h-[18px] text-[#626270] dark:text-[#A1A1B2] shrink-0" aria-hidden="true" />
    );

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12">
      {/* STATE 1: START (Single focused column matching Start.png) */}
      {stage === 'start' && (
        <div className="max-w-[680px] mx-auto pc-panel-enter space-y-8">
          <div className="space-y-4">
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Galleries</span>
            </Link>

            <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#111114] dark:text-[#F4F4F8]">
              New gallery
            </h1>
          </div>

          <section className="space-y-5" aria-labelledby="connect-folder-heading">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <Folder
                  className="w-6 h-6 text-[#7020F8] dark:text-[#A78BFA] fill-[#7020F8] dark:fill-[#A78BFA]"
                  aria-hidden="true"
                />
                <h2
                  id="connect-folder-heading"
                  className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
                >
                  Connect a Google Drive folder
                </h2>
              </div>
              <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                Your photos stay in Drive. Piclaya uses the folder name to start your gallery.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!checkingFolder) {
                  void handleConnectFolder();
                }
              }}
              className="space-y-3"
              noValidate
            >
              <label
                htmlFor="drive-folder-link"
                className="block text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
              >
                Google Drive folder link
              </label>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="drive-folder-link"
                  type="text"
                  value={driveUrl}
                  onChange={(e) => {
                    setDriveUrl(e.target.value);
                    if (connectError) setConnectError(null);
                  }}
                  placeholder="Paste your folder link here"
                  disabled={checkingFolder}
                  autoComplete="off"
                  spellCheck={false}
                  className={`flex-1 h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8E9E] border transition-colors ${
                    connectError
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={checkingFolder}
                  className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[10px] text-[15px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white disabled:opacity-65 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {checkingFolder ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{checkingLabel}</span>
                    </>
                  ) : (
                    <>
                      <span>Connect folder</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              {connectError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p>{connectError}</p>
                    {unsupportedFiles.length > 0 && (
                      <p className="text-[12.5px] opacity-85">
                        Skipped unsupported files: {unsupportedFiles.slice(0, 4).join(', ')}
                        {unsupportedFiles.length > 4 ? ` (+${unsupportedFiles.length - 4} more)` : ''}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </form>

            {/* Collapsed Access Help Disclosure (auto-expands on Drive access failure) */}
            <div>
              <button
                type="button"
                aria-expanded={accessHelpOpen}
                onClick={() => setAccessHelpOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline cursor-pointer"
              >
                <span>How do I give Piclaya access?</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${accessHelpOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {accessHelpOpen && (
                <div className="pc-panel-enter mt-3 p-4 sm:p-5 rounded-[14px] bg-[#FAFAFC] dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] space-y-4 text-[14px] text-[#3F3F4E] dark:text-[#D4D4E0]">
                  {driveStatus.configured && readerEmail ? (
                    <div className="space-y-2.5">
                      <p className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                        Recommended: share privately with Piclaya’s reader address
                      </p>
                      <ol className="list-decimal list-inside space-y-1.5 text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                        <li>Open your folder in Google Drive and click <strong>Share</strong>.</li>
                        <li>Add Piclaya’s read-only address below as a <strong>Viewer</strong>.</li>
                        <li>Return here and click <strong>Try again</strong>.</li>
                      </ol>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="px-3 py-2 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[12.5px] font-mono text-[#111114] dark:text-[#F4F4F8] break-all">
                          {readerEmail}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(readerEmail, 'Reader address', setCopiedReaderEmail)
                          }
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#1E1F27] text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8] cursor-pointer"
                        >
                          {copiedReaderEmail ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedReaderEmail ? 'Copied' : 'Copy address'}</span>
                        </button>
                        {driveUrl.trim() && (
                          <button
                            type="button"
                            disabled={checkingFolder}
                            onClick={() => void handleConnectFolder()}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-[#7020F8] text-white text-[13px] font-semibold hover:bg-[#5814D4] disabled:opacity-60 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Try again</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                        Google Drive server credentials are not configured yet
                      </p>
                      <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                        Configure <code className="font-mono text-[12px]">GOOGLE_SERVICE_ACCOUNT_EMAIL</code> and{' '}
                        <code className="font-mono text-[12px]">GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY</code> on the server to connect live Google Drive folders.
                      </p>
                      <button
                        type="button"
                        disabled={checkingFolder}
                        onClick={() =>
                          void handleConnectFolder({
                            folderOverride: 'demo-sample',
                            useDemoSample: true,
                            label: 'Loading demo photos…',
                          })
                        }
                        className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#1E1F27] text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8] cursor-pointer"
                      >
                        <span>Preview workflow with demo sample photos</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#E5E5EC] dark:border-[#262730] space-y-1.5 text-[13px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                    <p>
                      <strong className="text-[#111114] dark:text-[#F4F4F8]">Alternative:</strong> You can also set the folder’s Drive sharing to <em>Anyone with the link · Viewer</em> without changing your Piclaya gallery settings. Piclaya never modifies your Google Drive permissions.
                    </p>
                    <p>
                      Note: gallery privacy settings in Piclaya (such as a password or Private mode) do not restrict an independently shared Google Drive link.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Previously Connected Folders (hidden cleanly when empty) */}
          {recentConnectedFolders.length > 0 && (
            <section className="pt-6 border-t border-[#E5E5EC] dark:border-[#262730] space-y-4">
              <h2 className="text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                Or use a connected folder
              </h2>
              <ul className="divide-y divide-[#EFEFF5] dark:divide-[#22232D]">
                {recentConnectedFolders.map((folder) => (
                  <li
                    key={folder.folderId}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-9 rounded-[8px] overflow-hidden bg-[#F5F5F9] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] flex items-center justify-center shrink-0">
                        {folder.coverThumbUrl ? (
                          <SafeImage
                            src={folder.coverThumbUrl}
                            alt={folder.folderName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Folder className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[#111114] dark:text-[#F4F4F8] truncate">
                          {folder.folderName}
                        </p>
                        {folder.galleryCount > 0 && (
                          <p className="text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                            Used in {folder.galleryCount} {folder.galleryCount === 1 ? 'gallery' : 'galleries'}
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
                          label: 'Checking folder…',
                        })
                      }
                      className="inline-flex items-center gap-1 min-h-[44px] px-2 text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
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

      {/* STATE 2: CONNECTED (Desktop 2-col split matching Connected.png; stacked with collapsible preview on mobile) */}
      {stage === 'connected' && (
        <div className="max-w-[1260px] mx-auto pc-panel-enter space-y-6">
          <div className="space-y-3">
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Galleries</span>
            </Link>
            <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#111114] dark:text-[#F4F4F8]">
              New gallery
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,450px)_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
            {/* Left Column: Compact Form */}
            <div className="space-y-6">
              {/* Verified Google Drive Folder Card */}
              <div className="space-y-2">
                <span className="block text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  Google Drive folder
                </span>
                <div className="p-3.5 sm:p-4 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[10px] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#EFEFF5] dark:border-[#2A2B35] flex items-center justify-center shrink-0">
                      <GoogleDriveMark />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {driveFolderName || 'Connected folder'}
                        </p>
                        <CheckCircle2
                          className="w-4 h-4 text-[#16A34A] shrink-0"
                          aria-label="Folder verified"
                        />
                      </div>
                      <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
                        {isDemoImport
                          ? `${mediaItems.length} demo sample photos`
                          : `${mediaItems.length} ${mediaItems.length === 1 ? 'photo' : 'photos'}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleChangeFolder}
                    className="h-9 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>

                {/* Existing gallery using same folder notice */}
                {existingFolderGalleries.length > 0 && (
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] bg-[#F4EFFF]/70 dark:bg-[#221A3B] border border-[#7020F8]/20 text-[13px] text-[#3F3F4E] dark:text-[#D4D4E0]">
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
                  <p className="text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Skipped {unsupportedFiles.length} unsupported file{unsupportedFiles.length === 1 ? '' : 's'} (non-image format).
                  </p>
                )}
              </div>

              {/* Gallery Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-gallery-name"
                  className="block text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
                >
                  Gallery name
                </label>
                <input
                  id="new-gallery-name"
                  type="text"
                  value={eventName}
                  onChange={(e) => handleEventNameChange(e.target.value)}
                  placeholder="Enter a gallery name"
                  className={`w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border transition-colors ${
                    fieldErrors.eventName
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]'
                  }`}
                />
                {fieldErrors.eventName && (
                  <p className="text-[13px] text-[#DC2626] dark:text-[#F87171]">{fieldErrors.eventName}</p>
                )}
              </div>

              {/* Who Can View This Gallery? (Always visible) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-gallery-access"
                  className="block text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
                >
                  Who can view this gallery?
                </label>
                <div
                  className={`relative flex items-center h-12 rounded-[10px] border bg-white dark:bg-[#17181E] transition-colors ${
                    fieldErrors.accessMode
                      ? 'border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#E5E5EC] dark:border-[#2A2B35] focus-within:border-[#7020F8]'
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
                      setFieldErrors((prev) => ({ ...prev, accessMode: undefined, password: undefined }));
                    }}
                    className="flex-1 h-full pl-3 pr-9 bg-transparent text-[15px] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none cursor-pointer"
                  >
                    <option value="">Choose who can view this gallery…</option>
                    {ACCESS_MODE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#17181E]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2] pointer-events-none absolute right-3.5"
                    aria-hidden="true"
                  />
                </div>

                {selectedAccessOption ? (
                  <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                    {selectedAccessOption.description}
                  </p>
                ) : (
                  <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                    Pick a sharing mode before publishing.
                  </p>
                )}
                {fieldErrors.accessMode && (
                  <p className="text-[13px] text-[#DC2626] dark:text-[#F87171]">
                    {fieldErrors.accessMode}
                  </p>
                )}

                {/* Password field shown ONLY when Password protected is selected */}
                {accessMode === 'password' && (
                  <div className="pt-2 space-y-1.5 pc-panel-enter">
                    <label
                      htmlFor="new-gallery-password"
                      className="block text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8]"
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
                        className={`w-full h-11 pl-3.5 pr-11 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border ${
                          fieldErrors.password
                            ? 'border-[#DC2626] dark:border-[#F87171]'
                            : 'border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[13px] text-[#DC2626] dark:text-[#F87171]">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Collapsible More Options + Always-Visible 1-Line Summary */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  aria-expanded={moreOptionsOpen}
                  onClick={() => setMoreOptionsOpen((v) => !v)}
                  className="w-full h-12 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#FAFAFC] dark:hover:bg-[#1E1F27] flex items-center justify-between gap-3 text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal className="w-[18px] h-[18px] text-[#626270] dark:text-[#A1A1B2]" aria-hidden="true" />
                    <span>More options</span>
                  </span>
                  <ChevronRight
                    className={`w-4 h-4 text-[#626270] dark:text-[#A1A1B2] transition-transform duration-200 ${
                      moreOptionsOpen ? 'rotate-90' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* Active 1-line summary visible even when collapsed */}
                <p
                  data-testid="more-options-summary"
                  className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2]"
                >
                  {moreOptionsSummary}
                </p>

                {moreOptionsOpen && (
                  <div className="pc-panel-enter p-4 sm:p-5 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="more-client-name"
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                        >
                          Client name <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <input
                          id="more-client-name"
                          type="text"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="e.g., Andrea & Miguel"
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="more-event-date"
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                        >
                          Event date <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <input
                          id="more-event-date"
                          type="date"
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="more-category"
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                        >
                          Category <span className="font-normal opacity-70">(optional)</span>
                        </label>
                        <select
                          id="more-category"
                          value={category}
                          onChange={(e) => setCategory(e.target.value as EventCategory | '')}
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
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
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                        >
                          Expiration
                        </label>
                        <select
                          id="more-expiration"
                          value={expirationDays}
                          onChange={(e) => setExpirationDays(Number(e.target.value))}
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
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
                        className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                      >
                        Custom gallery link
                      </label>
                      <div className="flex items-center h-10 rounded-[10px] overflow-hidden border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#111216]">
                        <span className="px-3 text-[13px] text-[#626270] dark:text-[#A1A1B2] bg-[#F5F5F9] dark:bg-[#1E1F27] h-full flex items-center border-r border-[#E5E5EC] dark:border-[#2A2B35] shrink-0">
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
                          className="flex-1 min-w-0 px-3 text-[13.5px] font-mono bg-transparent focus:outline-none"
                        />
                      </div>
                      {fieldErrors.slug && (
                        <p className="text-[12.5px] text-[#DC2626] dark:text-[#F87171] mt-1">
                          {fieldErrors.slug}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="more-description"
                        className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
                      >
                        Description <span className="font-normal opacity-70">(optional)</span>
                      </label>
                      <textarea
                        id="more-description"
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Short note for guests"
                        className="w-full px-3 py-2 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] resize-none"
                      />
                    </div>

                    {/* Cover style & Theme */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <label
                          htmlFor="more-cover-style"
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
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
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value="split">Banner</option>
                          <option value="fullscreen">Large hero</option>
                          <option value="minimal">Minimal header</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="more-theme"
                          className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1"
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
                          className="w-full h-10 px-3 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                        </select>
                      </div>
                    </div>

                    {/* Downloads & Auto-sync Toggles */}
                    <div className="pt-2 border-t border-[#E5E5EC] dark:border-[#262730] space-y-2.5">
                      <label className="flex items-center justify-between gap-3 text-[14px] cursor-pointer">
                        <span>Allow individual photo downloads</span>
                        <input
                          type="checkbox"
                          checked={allowIndividualDownload}
                          onChange={(e) => setAllowIndividualDownload(e.target.checked)}
                          className="w-4 h-4 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-[14px] cursor-pointer">
                        <span>Allow ZIP album downloads</span>
                        <input
                          type="checkbox"
                          checked={allowBulkDownload}
                          onChange={(e) => setAllowBulkDownload(e.target.checked)}
                          className="w-4 h-4 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-[14px] cursor-pointer">
                        <span>Auto-sync new photos from Drive</span>
                        <input
                          type="checkbox"
                          checked={autoSyncEnabled}
                          onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                          className="w-4 h-4 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Collapsible Preview */}
              <div className="lg:hidden">
                <button
                  type="button"
                  aria-expanded={mobilePreviewOpen}
                  onClick={() => setMobilePreviewOpen((v) => !v)}
                  className="w-full h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] flex items-center justify-between text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                >
                  <span>Client preview · Draft</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#626270] transition-transform duration-200 ${
                      mobilePreviewOpen ? 'rotate-180' : ''
                    }`}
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
                  className="flex items-start gap-2.5 p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {draftSavedHint && savedDraftRecord && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-[10px] border border-[#A7F3D0] dark:border-[#166534] bg-[#ECFDF5] dark:bg-[#0F2E22] text-[13.5px] text-[#065F46] dark:text-[#6EE7B7]">
                  <span>{draftSavedHint}</span>
                  <Link
                    to={`/editor/${savedDraftRecord.id}`}
                    className="font-semibold underline underline-offset-4 whitespace-nowrap"
                  >
                    Open in editor
                  </Link>
                </div>
              )}

              {/* Primary & Secondary Action Buttons */}
              <div className="pt-4 border-t border-[#E5E5EC] dark:border-[#262730] grid grid-cols-1 sm:grid-cols-[minmax(130px,0.75fr)_minmax(180px,1.25fr)] gap-3">
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void handleSaveOrPublish('draft')}
                  className="h-12 px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {submittingAction === 'draft' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save draft</span>
                </button>
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void handleSaveOrPublish('publish')}
                  className="h-12 px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[15px] font-semibold disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {submittingAction === 'publish' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Publishing…</span>
                    </>
                  ) : (
                    <>
                      <span>Publish gallery</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: Live Client Preview (Desktop) */}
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

      {/* STATE 3: LIVE / PRIVATE CONFIRMATION */}
      {stage === 'published' && publishedRecord && (
        <div className="max-w-[680px] mx-auto pc-panel-enter space-y-8">
          <Link
            to="/galleries"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to galleries</span>
          </Link>

          <div className="p-6 sm:p-8 rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {publishedRecord.accessMode === 'private' ? 'Published privately' : 'Published'}
                </span>
              </div>
              <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-[-0.03em] leading-tight text-[#111114] dark:text-[#F4F4F8]">
                {publishedRecord.accessMode === 'private'
                  ? 'Your private gallery is ready'
                  : 'Your gallery is live'}
              </h1>
              <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                {publishedRecord.accessMode === 'private'
                  ? `"${publishedRecord.eventName}" is set to Private (only you). Only you can open it while signed in to Piclaya. Change sharing in the editor whenever you are ready to invite guests.`
                  : publishedRecord.accessMode === 'password'
                    ? `"${publishedRecord.eventName}" is live and protected by your password. Share the link or QR code with your guests.`
                    : `"${publishedRecord.eventName}" is live. Anyone with the link or QR code below can browse and download photos.`}
              </p>
            </div>

            {publishedRecord.accessMode !== 'private' ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                    Gallery link
                  </label>
                  <div className="flex items-stretch rounded-[10px] overflow-hidden border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#111216]">
                    <input
                      type="text"
                      readOnly
                      value={publishedPublicUrl}
                      className="flex-1 min-w-0 px-3.5 h-12 text-[14px] font-mono bg-transparent text-[#111114] dark:text-[#F4F4F8] focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyText(publishedPublicUrl, 'Gallery link', setCopiedUrl)}
                      className="px-4 h-12 text-[14px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                    >
                      {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedUrl ? 'Copied' : 'Copy link'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>Download QR</span>
                  </button>
                  <a
                    href={`/g/${encodeURIComponent(publishedRecord.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>View gallery</span>
                  </a>
                  <Link
                    to={`/editor/${publishedRecord.id}`}
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] bg-[#111114] dark:bg-white text-white dark:text-[#111114] text-[14px] font-semibold hover:opacity-90 transition-opacity"
                  >
                    <span>Edit gallery</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 p-4 rounded-[10px] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] text-[#626270] dark:text-[#A1A1B2]">
                  <Shield className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Guest sharing is currently disabled. Switch to <strong>Anyone with the gallery link</strong> or <strong>Password protected</strong> in the editor when you want to share it.
                  </span>
                </div>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={`/g/${encodeURIComponent(publishedRecord.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14px] font-semibold transition-colors"
                  >
                    <Globe className="w-4 h-4" aria-hidden="true" />
                    <span>Open private gallery</span>
                  </a>
                  <Link
                    to={`/editor/${publishedRecord.id}`}
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors"
                  >
                    <span>Edit access &amp; design</span>
                  </Link>
                </div>
              </div>
            )}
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
