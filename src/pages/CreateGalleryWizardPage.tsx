import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderSync,
  HardDrive,
  Link2,
  Lock,
  Palette,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import type {
  AccessMode,
  EventCategory,
  GalleryCollection,
  GalleryDesignConfig,
  GalleryLayoutMode,
  GalleryMediaItem,
  GalleryRecord,
} from '../types/gallery';
import {
  addDaysIso,
  createDefaultDesignConfig,
  extractDriveFolderId,
  generateShareableSlug,
  isValidSlug,
  slugifyEventName,
} from '../utils/galleryUtils';

const CATEGORIES: EventCategory[] = [
  'Wedding',
  'Birthday',
  'Corporate event',
  'Photobooth',
  'Studio session',
  'Other',
];

const STEPS = [
  { num: 1, title: 'Event Info' },
  { num: 2, title: 'Google Drive' },
  { num: 3, title: 'Organize' },
  { num: 4, title: 'Appearance' },
  { num: 5, title: 'Privacy' },
  { num: 6, title: 'Publish' },
];

export function CreateGalleryWizardPage() {
  const navigate = useNavigate();
  const {
    settings,
    driveStatus,
    driveAuthorizations,
    verifyDriveFolder,
    syncDriveFolder,
    createGallery,
    pushToast,
  } = useApp();

  const [step, setStep] = useState(1);

  // Step 1: Event information
  const [eventName, setEventName] = useState('');
  const [clientName, setClientName] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<EventCategory>('Wedding');
  const [description, setDescription] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Step 2: Google Drive
  const [driveUrl, setDriveUrl] = useState('');
  const [driveFolderId, setDriveFolderId] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('');
  const [isDemoImport, setIsDemoImport] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [pendingVerificationToken, setPendingVerificationToken] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<{
    tone: 'error' | 'info' | 'success';
    text: string;
    unsupported?: string[];
  } | null>(null);

  // Step 3: Organize media & collections
  const [mediaItems, setMediaItems] = useState<GalleryMediaItem[]>([]);
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([
    {
      id: 'default-col',
      galleryId: 'pending',
      name: 'Highlights',
      sortOrder: 0,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [newColName, setNewColName] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<GalleryMediaItem | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [visibleStep3Count, setVisibleStep3Count] = useState(24);

  // Step 4: Appearance
  const [designConfig, setDesignConfig] = useState<GalleryDesignConfig>(() =>
    createDefaultDesignConfig(settings),
  );

  // Step 5: Privacy
  const [accessMode, setAccessMode] = useState<AccessMode>('unlisted');
  const [galleryPassword, setGalleryPassword] = useState('');
  const [expirationDays, setExpirationDays] = useState(settings.defaultExpirationDays || 90);
  const [allowIndividualDownload, setAllowIndividualDownload] = useState(
    settings.defaultAllowIndividualDownload,
  );
  const [allowBulkDownload, setAllowBulkDownload] = useState(settings.defaultAllowBulkDownload);

  // Step 6: Published record
  const [creating, setCreating] = useState(false);
  const [createdGallery, setCreatedGallery] = useState<GalleryRecord | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);

  const driveExtraction = useMemo(() => extractDriveFolderId(driveUrl), [driveUrl]);
  const verifiedFolders = useMemo(
    () => driveAuthorizations.filter((a) => a.status === 'verified'),
    [driveAuthorizations],
  );

  const handleEventNameChange = (val: string) => {
    setEventName(val);
    if (!slugTouched) {
      setSlug(val.trim() ? generateShareableSlug(val) : '');
    }
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      pushToast(`${label} copied to clipboard.`, 'success');
    } catch {
      pushToast(`Copy failed — please select and copy the ${label.toLowerCase()} manually.`, 'info');
    }
  };

  const handleDriveSync = async (useDemoSample: boolean, folderOverride?: string) => {
    const targetUrl = folderOverride ?? driveUrl;
    setSyncing(true);
    setSyncNotice(null);
    setStepError(null);
    setPendingVerificationToken(null);
    try {
      const res = await syncDriveFolder(targetUrl, { useDemoSample });
      if (!res.ok) {
        if (res.code === 'FOLDER_VERIFICATION_REQUIRED' && res.verificationToken) {
          setPendingVerificationToken(res.verificationToken);
          setSyncNotice({
            tone: 'info',
            text: res.message,
          });
          return;
        }
        setSyncNotice({
          tone: 'error',
          text: res.message,
          unsupported: res.unsupportedFiles,
        });
        return;
      }

      setDriveFolderId(res.folderId);
      setDriveFolderName(res.folderName || 'Connected Folder');
      setIsDemoImport(res.mode === 'demo_sample');
      setMediaItems(res.media);
      if (res.media[0]) {
        setDesignConfig((prev) => ({ ...prev, coverMediaId: res.media[0].id }));
      }
      setSyncNotice({
        tone: res.mode === 'demo_sample' ? 'info' : 'success',
        text: res.message,
        unsupported: res.unsupportedFiles,
      });
    } catch (err) {
      setSyncNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to reach Google Drive sync endpoint.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleVerifyAndSync = async () => {
    setVerifying(true);
    setSyncNotice(null);
    try {
      const result = await verifyDriveFolder(driveUrl);
      if (!result.verified) {
        setSyncNotice({
          tone: 'error',
          text:
            result.error ||
            'Verification token not found yet. Paste the token into the Google Drive folder Description, wait a few seconds, and try again.',
        });
        return;
      }
      setPendingVerificationToken(null);
      await handleDriveSync(false);
    } finally {
      setVerifying(false);
    }
  };

  const handleSortPhotos = (mode: 'filename' | 'date') => {
    setMediaItems((prev) =>
      [...prev].sort((a, b) =>
        mode === 'filename'
          ? a.filename.localeCompare(b.filename)
          : a.takenAt.localeCompare(b.takenAt),
      ),
    );
  };

  const handleReorderDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    setMediaItems((prev) => {
      const next = [...prev];
      const from = next.findIndex((i) => i.id === draggedId);
      const to = next.findIndex((i) => i.id === targetId);
      if (from < 0 || to < 0) return prev;
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDraggedId(null);
  };

  const handleAddCollection = () => {
    if (!newColName.trim()) return;
    setCollections((prev) => [
      ...prev,
      {
        id: `col-${Date.now()}`,
        galleryId: 'pending',
        name: newColName.trim(),
        sortOrder: prev.length,
        createdAt: new Date().toISOString(),
      },
    ]);
    setNewColName('');
  };

  const handleBulkHide = (hide: boolean) => {
    if (selectedMediaIds.length === 0) return;
    const set = new Set(selectedMediaIds);
    setMediaItems((prev) => prev.map((m) => (set.has(m.id) ? { ...m, hidden: hide } : m)));
    setSelectedMediaIds([]);
  };

  const handleAssignCollection = (colId: string) => {
    if (selectedMediaIds.length === 0) return;
    const set = new Set(selectedMediaIds);
    setMediaItems((prev) => prev.map((m) => (set.has(m.id) ? { ...m, collectionId: colId } : m)));
    setSelectedMediaIds([]);
  };

  const validateAndNext = () => {
    setStepError(null);
    if (step === 1) {
      if (!eventName.trim()) {
        setStepError('Please enter an event name.');
        return;
      }
      if (!clientName.trim()) {
        setStepError('Please enter the client name.');
        return;
      }
      const normalizedSlug = slugifyEventName(slug || eventName);
      if (!isValidSlug(normalizedSlug)) {
        setStepError('URL slug must contain lowercase letters, numbers, and hyphens only.');
        return;
      }
      setSlug(normalizedSlug);
    }

    if (step === 2 && mediaItems.length === 0) {
      setStepError(
        'Import photographs from Google Drive (or load the explicit Demo Sample Set if Drive is not configured yet) before continuing.',
      );
      return;
    }

    if (step === 5 && accessMode === 'password' && galleryPassword.trim().length < 4) {
      setStepError('Please enter a gallery password of at least 4 characters.');
      return;
    }

    setStep((s) => Math.min(6, s + 1));
  };

  const handleCreateAndPublish = async (status: 'published' | 'draft') => {
    setStepError(null);
    if (accessMode === 'password' && galleryPassword.trim().length < 4) {
      setStepError('Please enter a gallery password of at least 4 characters.');
      return;
    }
    setCreating(true);
    try {
      const saved = await createGallery({
        gallery: {
          slug: slugifyEventName(slug || eventName),
          eventName: eventName.trim(),
          clientName: clientName.trim(),
          eventDate,
          category,
          description: description.trim(),
          status,
          accessMode,
          hasPassword: accessMode === 'password',
          allowIndividualDownload,
          allowBulkDownload,
          expiresAt: addDaysIso(expirationDays),
          photoCount: mediaItems.filter((m) => !m.hidden).length,
          driveFolderId: isDemoImport ? '' : driveFolderId,
          driveFolderName,
          driveLastSyncedAt: new Date().toISOString(),
          isSampleDemo: isDemoImport,
          draftConfig: designConfig,
          publishedConfig: status === 'published' ? structuredClone(designConfig) : null,
          hasUnpublishedChanges: status !== 'published',
        },
        password: accessMode === 'password' ? galleryPassword.trim() : undefined,
        collections,
        media: mediaItems,
      });
      setCreatedGallery(saved);
      setStep(6);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Unable to create gallery.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-[1080px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header & Stepper */}
      <div className="space-y-6 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 text-xs text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Galleries
            </Link>
            <h1 className="font-editorial text-4xl font-medium">Create Gallery</h1>
          </div>
          <span className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums">
            Step {step} of 6
          </span>
        </div>

        <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {STEPS.map((s) => {
            const active = step === s.num;
            const done = step > s.num || Boolean(createdGallery);
            return (
              <li
                key={s.num}
                className={`py-2 px-3 border text-xs transition-colors ${
                  active
                    ? 'border-[#191919] dark:border-[#F5F3EF] bg-white dark:bg-[#1A1918] font-medium'
                    : done
                      ? 'border-[#B98094]/40 text-[#191919] dark:text-[#F5F3EF]'
                      : 'border-[#191919]/10 dark:border-white/10 text-[#6E6A67] dark:text-[#A9A4A0]'
                }`}
              >
                <span className="tabular-nums mr-1.5 opacity-60">0{s.num}</span>
                <span className="truncate">{s.title}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {stepError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 border border-red-600/35 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{stepError}</span>
        </div>
      )}

      {/* STEP 1: Event Information */}
      {step === 1 && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl">Event information</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Set the client title, event date, category, and custom public gallery link.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Event name *</span>
              <input
                type="text"
                required
                value={eventName}
                onChange={(e) => handleEventNameChange(e.target.value)}
                placeholder="e.g., Sofia & Miguel — Resort Wedding"
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Client name *</span>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Sofia & Miguel Santos"
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Event date</span>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Event category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] dark:bg-[#161514] border border-[#191919]/15 dark:border-white/15"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2 space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
                Custom URL slug (a short unique suffix is added automatically for privacy)
              </span>
              <div className="flex items-stretch border border-[#191919]/15 dark:border-white/15">
                <span className="px-3 py-2.5 text-xs font-mono bg-[#191919]/[0.04] dark:bg-white/[0.04] text-[#6E6A67] dark:text-[#A9A4A0] border-r border-[#191919]/10 dark:border-white/10">
                  /g/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  placeholder="sofia-miguel-wedding-4a8b"
                  className="flex-1 px-3 py-2.5 text-sm font-mono bg-transparent focus:outline-none"
                />
              </div>
            </label>

            <label className="block sm:col-span-2 space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Gallery description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief editorial note shown inside the gallery."
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>
          </div>
        </div>
      )}

      {/* STEP 2: Connect Google Drive */}
      {step === 2 && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-editorial text-3xl">Connect Google Drive folder</h2>
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                Original photographs stay in your own Google Drive — never duplicated or re-uploaded. Folder ownership is verified to your account before syncing.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              <HardDrive className="w-3.5 h-3.5 text-[#B98094]" />
              {driveStatus.configured ? 'Drive API ready' : 'Drive setup required'}
            </span>
          </div>

          {/* Clear 5-Step Guided Drive Connection Instructions */}
          <div className="p-4 sm:p-5 border border-[#191919]/10 dark:border-white/10 bg-[#F9F8F5] dark:bg-[#141413] space-y-3">
            <p className="text-[11px] uppercase tracking-[0.18em] font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
              How to connect your Google Drive folder
            </p>
            <ol className="space-y-1.5 text-xs text-[#4E4842] dark:text-[#C8C1B8] list-decimal list-inside leading-relaxed">
              <li>Create or open the folder containing your event photographs in Google Drive.</li>
              <li>
                Share the folder with <strong>Viewer (read-only)</strong> access to the PaperGallery connector email
                {driveStatus.serviceAccountShareEmail ? (
                  <span className="inline-flex items-center gap-1.5 ml-1.5 align-middle">
                    <code className="px-2 py-0.5 font-mono text-[11px] bg-white dark:bg-[#1E1D1B] border border-[#191919]/12 dark:border-white/12 text-[#191919] dark:text-white">
                      {driveStatus.serviceAccountShareEmail}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          driveStatus.serviceAccountShareEmail || '',
                          'Connector email',
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] border border-[#191919]/15 dark:border-white/15 hover:border-[#191919] dark:hover:border-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </span>
                ) : (
                  ' configured on your server'
                )}
                .
              </li>
              <li>Copy your Google Drive folder link and paste it below.</li>
              <li>
                Click <strong>Sync Drive Folder</strong>. If your Drive account email matches your verified PaperGallery email, ownership verifies automatically; otherwise we&apos;ll give you a quick one-time verification code for the folder description.
              </li>
              <li>Organize chapters, customize the presentation, and publish your client link.</li>
            </ol>
          </div>

          {/* Previously Verified Folders */}
          {verifiedFolders.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#6E6A67] dark:text-[#A9A4A0]">
                Your verified folders
              </p>
              <div className="flex flex-wrap gap-2">
                {verifiedFolders.map((auth) => (
                  <button
                    key={auth.folderId}
                    type="button"
                    onClick={() => {
                      const url = `https://drive.google.com/drive/folders/${auth.folderId}`;
                      setDriveUrl(url);
                      void handleDriveSync(false, url);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#191919]/15 dark:border-white/15 hover:border-[#B98094] cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B98094]" />
                    <span>{auth.folderName || auth.folderId}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
              Google Drive folder URL or ID
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => {
                  setDriveUrl(e.target.value);
                  setPendingVerificationToken(null);
                }}
                placeholder="https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz"
                aria-label="Google Drive folder URL"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleDriveSync(false)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <FolderSync className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Synchronizing…' : 'Sync Drive Folder'}
              </button>
            </div>

            {driveUrl.trim().length > 0 && (
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                {driveExtraction.valid ? (
                  <>
                    Validated folder identifier:{' '}
                    <code className="font-mono text-[#191919] dark:text-[#F5F3EF]">
                      {driveExtraction.folderId}
                    </code>
                  </>
                ) : (
                  <span className="text-red-700 dark:text-red-300">{driveExtraction.error}</span>
                )}
              </p>
            )}
          </div>

          {/* Ownership Challenge-Response Box */}
          {pendingVerificationToken && (
            <div className="p-5 border border-[#B98094] bg-[#F3D5DE]/20 dark:bg-[#B98094]/10 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#9E5E73] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold">One-time folder ownership verification</p>
                  <p className="text-xs text-[#4E4842] dark:text-[#C8C1B8] leading-relaxed">
                    To protect every creator&apos;s folders from unauthorized imports, paste this
                    verification code into your Google Drive folder&apos;s <strong>Description</strong>{' '}
                    (Folder details &rarr; Description), then click <strong>Verify &amp; Sync</strong>.
                    You can remove it once verified.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <code className="px-3 py-2 text-xs font-mono bg-white dark:bg-[#1E1D1B] border border-[#191919]/15 dark:border-white/15">
                  {pendingVerificationToken}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText(pendingVerificationToken, 'Verification token')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#191919]/20 dark:border-white/20 hover:bg-white/60 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </button>
                <button
                  type="button"
                  disabled={verifying || syncing}
                  onClick={() => void handleVerifyAndSync()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifying ? 'Verifying…' : 'Verify & Sync'}
                </button>
              </div>
            </div>
          )}

          {syncNotice && (
            <div
              className={`p-4 border text-xs space-y-1.5 ${
                syncNotice.tone === 'error'
                  ? 'border-red-600/35 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200'
                  : 'border-[#B98094]/40 bg-[#F3D5DE]/20 dark:bg-[#B98094]/10'
              }`}
            >
              <p className="font-medium">{syncNotice.text}</p>
              {syncNotice.unsupported && syncNotice.unsupported.length > 0 && (
                <p className="opacity-80">
                  Skipped unsupported files: {syncNotice.unsupported.join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Honest Demo Fallback when Google Drive Service Account is not configured */}
          {!driveStatus.configured && (
            <div className="p-5 border border-[#191919]/12 dark:border-white/12 bg-[#F9F8F5] dark:bg-[#141413] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">Google Drive credentials not configured yet</p>
                <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
                  You can configure a read-only service account on the server, or load 6 sample photographs in Demo Mode to test creating and publishing a gallery right now.
                </p>
              </div>
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleDriveSync(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#191919]/20 dark:border-white/20 hover:bg-[#191919]/5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Load Demo Sample Photos
              </button>
            </div>
          )}

          {mediaItems.length > 0 && (
            <div className="pt-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0] flex items-center justify-between">
              <span>
                Ready to organize: <strong className="text-[#191919] dark:text-[#F5F3EF] tabular-nums">{mediaItems.length}</strong> photographs ({driveFolderName})
              </span>
              <button
                type="button"
                onClick={() => void handleDriveSync(isDemoImport)}
                className="underline underline-offset-4 hover:text-[#B98094] cursor-pointer"
              >
                Refresh sync
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Organize Photographs */}
      {step === 3 && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-editorial text-3xl">Organize photographs</h2>
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                Drag cards to reorder, select a cover photo, create collections, or hide selects.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSortPhotos('filename')}
                className="px-3 py-1.5 text-xs border border-[#191919]/15 dark:border-white/15"
              >
                Sort by filename
              </button>
              <button
                type="button"
                onClick={() => handleSortPhotos('date')}
                className="px-3 py-1.5 text-xs border border-[#191919]/15 dark:border-white/15"
              >
                Sort by date
              </button>
            </div>
          </div>

          {/* Create Collection & Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#191919]/8 dark:border-white/8">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="Add collection (e.g., Reception)…"
                aria-label="New collection name"
                className="px-3 py-1.5 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15 w-52"
              />
              <button
                type="button"
                onClick={handleAddCollection}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#191919]/15 dark:border-white/15"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            {selectedMediaIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="tabular-nums font-medium">{selectedMediaIds.length} selected:</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleAssignCollection(e.target.value);
                  }}
                  aria-label="Assign selected photos to collection"
                  className="px-2.5 py-1.5 bg-transparent border border-[#191919]/15 dark:border-white/15"
                >
                  <option value="" disabled>
                    Move to collection…
                  </option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleBulkHide(true)}
                  className="px-2.5 py-1.5 border border-[#191919]/15 dark:border-white/15"
                >
                  Hide
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkHide(false)}
                  className="px-2.5 py-1.5 border border-[#191919]/15 dark:border-white/15"
                >
                  Unhide
                </button>
              </div>
            )}
          </div>

          {/* Draggable Photo Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {mediaItems.slice(0, visibleStep3Count).map((item) => {
              const isSelected = selectedMediaIds.includes(item.id);
              const isCover = designConfig.coverMediaId === item.id;
              const colName = collections.find((c) => c.id === item.collectionId)?.name || 'Highlights';

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggedId(item.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleReorderDrop(item.id)}
                  className={`border transition-opacity ${
                    item.hidden ? 'opacity-45' : 'opacity-100'
                  } ${
                    isSelected
                      ? 'border-[#B98094] ring-1 ring-[#B98094]'
                      : 'border-[#191919]/12 dark:border-white/12'
                  }`}
                >
                  <div className="aspect-[4/3] relative bg-[#EFECE6] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto(item)}
                      className="w-full h-full block"
                      aria-label={`Preview ${item.filename}`}
                    >
                      <SafeImage
                        src={item.thumbUrl}
                        alt={item.filename}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMediaIds((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((id) => id !== item.id)
                            : [...prev, item.id],
                        )
                      }
                      aria-label={`Select ${item.filename}`}
                      className={`absolute top-2 left-2 w-6 h-6 rounded-full border flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#B98094] border-[#B98094] text-white'
                          : 'bg-black/45 border-white/80 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 space-y-1.5 text-[11px]">
                    <p className="font-mono truncate">{item.filename}</p>
                    <p className="text-[#6E6A67] dark:text-[#A9A4A0] truncate">{colName}</p>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setDesignConfig((prev) => ({ ...prev, coverMediaId: item.id }))}
                        className={`inline-flex items-center gap-1 ${
                          isCover ? 'text-[#B98094] font-medium' : 'text-[#6E6A67] hover:text-[#191919]'
                        }`}
                      >
                        <Star className="w-3 h-3" fill={isCover ? 'currentColor' : 'none'} />
                        {isCover ? 'Cover' : 'Set cover'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMediaItems((prev) =>
                            prev.map((m) => (m.id === item.id ? { ...m, hidden: !m.hidden } : m)),
                          )
                        }
                        aria-label={item.hidden ? `Show ${item.filename}` : `Hide ${item.filename}`}
                        className="text-[#6E6A67] hover:text-[#191919]"
                      >
                        {item.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleStep3Count < mediaItems.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleStep3Count((prev) => Math.min(mediaItems.length, prev + 24))}
                className="px-5 py-2 text-xs font-medium border border-[#191919]/20 dark:border-white/20 hover:border-[#B98094] hover:text-[#B98094] transition-colors"
              >
                Load more photographs ({mediaItems.length - visibleStep3Count} remaining)
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 4: Customize Appearance */}
      {step === 4 && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl">Customize appearance</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Select your starting layout and theme. You can fine-tune every visual control inside the full Live Gallery Editor right after creating.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                { id: 'editorial', title: 'Editorial', desc: 'Cinematic spreads & magazine chapters' },
                { id: 'mosaic', title: 'Mosaic', desc: 'Natural-aspect responsive masonry' },
                { id: 'classic', title: 'Classic', desc: 'Balanced uniform grid' },
                { id: 'photostrip', title: 'Photostrip', desc: 'Uncut vertical 2×6 strips' },
              ] as Array<{ id: GalleryLayoutMode; title: string; desc: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDesignConfig((prev) => ({ ...prev, layout: opt.id }))}
                className={`p-4 text-left border transition-colors ${
                  designConfig.layout === opt.id
                    ? 'border-[#191919] dark:border-[#F5F3EF] bg-[#F9F8F5] dark:bg-[#22201E]'
                    : 'border-[#191919]/12 dark:border-white/12'
                }`}
              >
                <p className="font-semibold text-sm">{opt.title}</p>
                <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-3 gap-5 pt-2">
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] block">Cover style</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['fullscreen', 'split', 'minimal'] as const).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => setDesignConfig((prev) => ({ ...prev, coverStyle: cs }))}
                    className={`py-2 text-xs border capitalize ${
                      designConfig.coverStyle === cs
                        ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                        : 'border-[#191919]/12 dark:border-white/12'
                    }`}
                  >
                    {cs}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] block">Color theme</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setDesignConfig((prev) => ({
                      ...prev,
                      theme: 'light',
                      backgroundColor: '#F9F8F5',
                      headingColor: '#191919',
                      bodyColor: '#57534E',
                    }))
                  }
                  className={`py-2 text-xs border ${
                    designConfig.theme === 'light'
                      ? 'bg-[#191919] text-[#F9F8F5]'
                      : 'border-[#191919]/12 dark:border-white/12'
                  }`}
                >
                  Warm Light
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDesignConfig((prev) => ({
                      ...prev,
                      theme: 'dark',
                      backgroundColor: '#141413',
                      headingColor: '#F9F8F5',
                      bodyColor: '#B5B0AC',
                    }))
                  }
                  className={`py-2 text-xs border ${
                    designConfig.theme === 'dark'
                      ? 'bg-[#F5F3EF] text-[#191919]'
                      : 'border-[#191919]/12 dark:border-white/12'
                  }`}
                >
                  Dark Editorial
                </button>
              </div>
            </div>

            <label className="block space-y-2">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Welcome message</span>
              <input
                type="text"
                value={designConfig.welcomeMessage}
                onChange={(e) =>
                  setDesignConfig((prev) => ({ ...prev, welcomeMessage: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>
          </div>
        </div>
      )}

      {/* STEP 5: Privacy & Availability */}
      {step === 5 && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl">Privacy &amp; availability</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Choose how your clients and event guests open this gallery. Visitors never need to create a PaperGallery account for Unlisted or Password-Protected galleries.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setAccessMode('unlisted')}
              className={`p-4 text-left border ${
                accessMode === 'unlisted'
                  ? 'border-[#191919] dark:border-[#F5F3EF] bg-[#F9F8F5] dark:bg-[#22201E]'
                  : 'border-[#191919]/12 dark:border-white/12'
              }`}
            >
              <p className="font-semibold text-sm flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#B98094]" /> Unlisted link
              </p>
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1 leading-relaxed">
                Anyone with the unique link or QR code can view without signing in. Ideal for weddings and photobooths.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAccessMode('password')}
              className={`p-4 text-left border ${
                accessMode === 'password'
                  ? 'border-[#191919] dark:border-[#F5F3EF] bg-[#F9F8F5] dark:bg-[#22201E]'
                  : 'border-[#191919]/12 dark:border-white/12'
              }`}
            >
              <p className="font-semibold text-sm flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#B98094]" /> Password-protected
              </p>
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1 leading-relaxed">
                Guests enter a gallery password (scrypt-hashed on the server) without creating an account.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAccessMode('private')}
              className={`p-4 text-left border ${
                accessMode === 'private'
                  ? 'border-[#191919] dark:border-[#F5F3EF] bg-[#F9F8F5] dark:bg-[#22201E]'
                  : 'border-[#191919]/12 dark:border-white/12'
              }`}
            >
              <p className="font-semibold text-sm flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5 text-[#B98094]" /> Private (Owner only)
              </p>
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1 leading-relaxed">
                Only your signed-in account can open this gallery while you review or archive it.
              </p>
            </button>
          </div>

          {accessMode === 'unlisted' && (
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] bg-[#F9F8F5] dark:bg-[#141413] border border-[#191919]/10 dark:border-white/10 px-4 py-3 leading-relaxed">
              Note: Unlisted galleries are never indexed or listed publicly, but anyone who receives
              the forwarded link or QR code can open them. Use Password-Protected mode if you want
              an extra access check.
            </p>
          )}

          {accessMode === 'password' && (
            <label className="block max-w-sm space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Gallery password *</span>
              <input
                type="password"
                value={galleryPassword}
                onChange={(e) => setGalleryPassword(e.target.value)}
                placeholder="Minimum 4 characters"
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>
          )}

          <div className="grid sm:grid-cols-2 gap-6 pt-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
                Gallery availability (days)
              </span>
              <input
                type="number"
                min={7}
                max={3650}
                value={expirationDays}
                onChange={(e) => setExpirationDays(Number(e.target.value) || 90)}
                className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-transparent border border-[#191919]/15 dark:border-white/15"
              />
            </label>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowIndividualDownload}
                  onChange={(e) => setAllowIndividualDownload(e.target.checked)}
                  className="accent-[#191919]"
                />
                <span>Allow original single-photo downloads</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowBulkDownload}
                  onChange={(e) => setAllowBulkDownload(e.target.checked)}
                  className="accent-[#191919]"
                />
                <span>Allow bulk ZIP downloads</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#191919]/8 dark:border-white/8">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateAndPublish('draft')}
              className="px-5 py-2.5 text-xs font-medium border border-[#191919]/20 dark:border-white/20 cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateAndPublish('published')}
              className="px-6 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] disabled:opacity-50 cursor-pointer"
            >
              {creating ? 'Publishing…' : 'Publish Gallery Now'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 6: Published Summary & QR Delivery */}
      {step === 6 && createdGallery && (
        <div className="bg-white dark:bg-[#1A1918] border border-[#191919]/10 dark:border-white/10 p-6 sm:p-10 text-center space-y-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B98094]">
            {createdGallery.status === 'published' ? 'Published Live' : 'Saved as Draft'}
          </p>
          <h2 className="font-editorial text-4xl font-medium">{createdGallery.eventName}</h2>
          <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] max-w-lg mx-auto">
            {createdGallery.status === 'published'
              ? 'Your client gallery is live and ready to share via direct link or printable photobooth QR card.'
              : 'Your gallery draft is saved. Open the Live Visual Editor to customize every detail before publishing.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/editor/${createdGallery.id}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" /> Open Live Visual Editor
            </button>

            {createdGallery.status === 'published' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium border border-[#191919]/20 dark:border-white/20 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" /> QR Code &amp; Print Card
                </button>
                <Link
                  to={`/g/${encodeURIComponent(createdGallery.slug)}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium border border-[#191919]/20 dark:border-white/20"
                >
                  Open Public Gallery
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {/* Wizard Step Navigation Footer */}
      {step < 5 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setStepError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </button>

          <button
            type="button"
            onClick={validateAndNext}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] cursor-pointer"
          >
            Continue <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Fullscreen Photo Preview Modal in Step 3 */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-6"
          onClick={() => setPreviewPhoto(null)}
        >
          <img
            src={previewPhoto.previewUrl}
            alt={previewPhoto.filename}
            className="max-h-[82vh] max-w-full object-contain"
          />
          <p className="text-xs font-mono text-white/80 mt-4">{previewPhoto.filename}</p>
        </div>
      )}

      {showQrModal && createdGallery && (
        <QrShareModal
          gallery={createdGallery}
          settings={settings}
          onClose={() => setShowQrModal(false)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}
    </div>
  );
}
