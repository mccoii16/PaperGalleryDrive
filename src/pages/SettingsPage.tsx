import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import type { AccessMode, AppSettings } from '../types/gallery';
import { formatAccessEndDate } from '../../shared/planCatalog';
import {
  formatFirebaseAuthError,
  sendPasswordReset,
  updateCurrentUserDisplayName,
} from '../lib/firebase';

type SettingsSectionId = 'studio' | 'defaults' | 'drive' | 'appearance' | 'account' | 'billing';

const SECTIONS: Array<{ id: SettingsSectionId; label: string }> = [
  { id: 'studio', label: 'Studio profile' },
  { id: 'defaults', label: 'Gallery defaults' },
  { id: 'drive', label: 'Google Drive' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'account', label: 'Account & password' },
  { id: 'billing', label: 'Billing & plan' },
];

function parseSectionParam(raw: string | null): SettingsSectionId {
  if (
    raw === 'studio' ||
    raw === 'defaults' ||
    raw === 'drive' ||
    raw === 'appearance' ||
    raw === 'account' ||
    raw === 'billing'
  ) {
    return raw;
  }
  return 'studio';
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    settings,
    updateSettings,
    galleries,
    media,
    driveStatus,
    driveAuthorizations,
    currentUser,
    userProfile,
    plan,
    billing,
    isSuperAdmin,
    isPublicBetaMode,
    uiTheme,
    toggleUiTheme,
    getAuthHeaders,
    syncUserSession,
    signOutAccount,
    pushToast,
  } = useApp();

  const visibleSections = useMemo(
    () =>
      isPublicBetaMode && !isSuperAdmin
        ? SECTIONS.filter((sec) => sec.id !== 'billing')
        : SECTIONS,
    [isPublicBetaMode, isSuperAdmin],
  );

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(() =>
    parseSectionParam(searchParams.get('section')),
  );
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);

  // Collapsible sub-groups in Studio profile (matches Settings.png)
  const [socialOpen, setSocialOpen] = useState(false);
  const [footerOpen, setFooterOpen] = useState(false);

  // Account section local state
  const [fullName, setFullName] = useState(userProfile?.fullName || currentUser?.displayName || '');
  const [savingAccount, setSavingAccount] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // Unsaved-changes guard modal when switching sections
  const [pendingSection, setPendingSection] = useState<SettingsSectionId | null>(null);

  useEffect(() => {
    document.title = 'Settings · Piclaya';
  }, []);

  useEffect(() => {
    const paramSection = parseSectionParam(searchParams.get('section'));
    if (isPublicBetaMode && !isSuperAdmin && paramSection === 'billing') {
      setActiveSection('studio');
      setSearchParams({}, { replace: true });
      return;
    }
    setActiveSection(paramSection);
  }, [searchParams, isPublicBetaMode, isSuperAdmin, setSearchParams]);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    setFullName(userProfile?.fullName || currentUser?.displayName || '');
  }, [userProfile, currentUser]);

  const settingsDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(settings),
    [form, settings],
  );
  const accountNameDirty = useMemo(
    () => fullName.trim() !== (userProfile?.fullName || currentUser?.displayName || '').trim(),
    [fullName, userProfile, currentUser],
  );
  const hasUnsavedChanges = settingsDirty || accountNameDirty;

  // Browser tab / reload unsaved-changes guard
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Real latest gallery cover for the Brand preview card (never hardcoded sample photos)
  const previewCoverUrl = useMemo(() => {
    const latest = [...galleries].sort(
      (a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''),
    )[0];
    if (!latest) return '';
    const items = media.filter((m) => m.galleryId === latest.id && !m.hidden);
    const cover = items.find((m) => m.id === latest.draftConfig.coverMediaId) || items[0];
    return cover?.previewUrl || cover?.thumbUrl || '';
  }, [galleries, media]);

  const verifiedFolders = useMemo(
    () => driveAuthorizations.filter((a) => a.status === 'verified'),
    [driveAuthorizations],
  );

  const handleSelectSection = (next: SettingsSectionId) => {
    if (next === activeSection) return;
    if (hasUnsavedChanges) {
      setPendingSection(next);
      return;
    }
    setActiveSection(next);
    setSearchParams({ section: next }, { replace: true });
  };

  const handleSaveSettings = async () => {
    if (!settingsDirty) return;
    setSaving(true);
    try {
      const payload: Partial<AppSettings> = billing?.canRemoveAttribution
        ? form
        : { ...form, hidePlatformAttribution: false };
      await updateSettings(payload);
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.code === 'FREELANCER_FEATURE_REQUIRED') {
        pushToast(err.message, 'error');
      } else {
        pushToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccountName = async () => {
    setAccountError(null);
    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setAccountError('Enter your full name (at least 2 characters).');
      return;
    }
    setSavingAccount(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ fullName: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountError(data.error || 'Unable to update your profile name.');
        return;
      }
      await updateCurrentUserDisplayName(cleaned).catch(() => {});
      await syncUserSession(cleaned);
      pushToast('Profile name updated.', 'success');
    } catch {
      setAccountError('Unable to save changes right now.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handlePrimarySave = async () => {
    if (activeSection === 'account') {
      await handleSaveAccountName();
    } else {
      await handleSaveSettings();
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUser?.email) return;
    setSendingReset(true);
    setAccountError(null);
    try {
      await sendPasswordReset(currentUser.email);
      setResetSent(true);
      pushToast('Password reset email sent.', 'success');
    } catch (err) {
      setAccountError(formatFirebaseAuthError(err));
    } finally {
      setSendingReset(false);
    }
  };

  const canSaveInCurrentSection =
    activeSection === 'studio' ||
    activeSection === 'defaults' ||
    activeSection === 'appearance' ||
    activeSection === 'account';

  const isCurrentSectionDirty =
    activeSection === 'account' ? accountNameDirty : settingsDirty;
  const isSavingAny = saving || savingAccount;

  const isEmailVerified = Boolean(currentUser?.emailVerified || userProfile?.emailVerified);

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12 space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          Settings
        </h1>

        {canSaveInCurrentSection && (
          <button
            type="button"
            disabled={!isCurrentSectionDirty || isSavingAny}
            onClick={() => void handlePrimarySave()}
            data-testid="settings-save-btn"
            className="h-[46px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-45 disabled:hover:bg-[#7020F8] text-white text-[14.5px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            {isSavingAny && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{isSavingAny ? 'Saving…' : 'Save changes'}</span>
          </button>
        )}
      </div>

      {/* Mobile Horizontal Section Nav */}
      <nav
        aria-label="Settings sections"
        className="lg:hidden flex items-center gap-1.5 overflow-x-auto pc-no-scrollbar pb-1 border-b border-[#E5E5EC] dark:border-[#262730]"
      >
        {visibleSections.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectSection(sec.id)}
              className={`min-h-[42px] px-3.5 rounded-[10px] text-[14px] whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                  : 'text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white font-medium'
              }`}
            >
              {sec.label}
            </button>
          );
        })}
      </nav>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
        {/* Desktop Vertical Section Nav */}
        <nav aria-label="Settings sections" className="hidden lg:flex flex-col gap-1 sticky top-[98px]">
          {visibleSections.map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectSection(sec.id)}
                className={`w-full text-left px-4 py-3 rounded-[10px] text-[15px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                    : 'text-[#111114]/85 dark:text-[#D4D4E0] hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] font-medium'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </nav>

        {/* Active Section Body */}
        <div className="min-w-0 pc-panel-enter" key={activeSection}>
          {/* 1. STUDIO PROFILE */}
          {activeSection === 'studio' && (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-8 xl:gap-10 items-start">
              <div className="space-y-6 max-w-[580px]">
                <div className="space-y-1">
                  <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Studio profile</h2>
                  <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Choose how clients see your studio in new galleries. Existing published galleries keep their own settings.
                  </p>
                </div>

                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Studio name</span>
                    <input
                      type="text"
                      value={form.businessName}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      placeholder="Your studio name"
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">
                      Logo URL <span className="font-normal text-[#626270] dark:text-[#A1A1B2]">(optional)</span>
                    </span>
                    <input
                      type="url"
                      value={form.logoUrl || ''}
                      onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                      placeholder="https://yourwebsite.com/logo.png"
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Contact email</span>
                    <input
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                      placeholder="hello@yourstudio.com"
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Website</span>
                    <input
                      type="url"
                      value={form.websiteUrl}
                      onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                      placeholder="https://yourstudio.com"
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                    />
                  </label>
                </div>

                {/* Expandable: Social and booking links */}
                <div className="border-t border-[#E5E5EC] dark:border-[#262730]">
                  <button
                    type="button"
                    aria-expanded={socialOpen}
                    onClick={() => setSocialOpen((v) => !v)}
                    className="w-full py-4 flex items-center justify-between text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                  >
                    <span>Social and booking links</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#626270] transition-transform duration-200 ${
                        socialOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {socialOpen && (
                    <div className="pc-panel-enter pb-5 space-y-4">
                      <label className="block space-y-1.5">
                        <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                          Facebook or social page URL
                        </span>
                        <input
                          type="url"
                          value={form.facebookUrl}
                          onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                          placeholder="https://facebook.com/yourstudio"
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                          Messenger or inquiry link
                        </span>
                        <input
                          type="url"
                          value={form.messengerUrl}
                          onChange={(e) => setForm({ ...form, messengerUrl: e.target.value })}
                          placeholder="https://m.me/yourstudio"
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Expandable: Gallery footer and credits */}
                <div className="border-t border-b border-[#E5E5EC] dark:border-[#262730]">
                  <button
                    type="button"
                    aria-expanded={footerOpen}
                    onClick={() => setFooterOpen((v) => !v)}
                    className="w-full py-4 flex items-center justify-between text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                  >
                    <span>Gallery footer and credits</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#626270] transition-transform duration-200 ${
                        footerOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {footerOpen && (
                    <div className="pc-panel-enter pb-5 space-y-4">
                      <label className="block space-y-1.5">
                        <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                          Logo wordmark
                        </span>
                        <input
                          type="text"
                          value={form.logoText}
                          onChange={(e) => setForm({ ...form, logoText: e.target.value })}
                          placeholder="Displayed in gallery headers"
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                          Default gallery footer message
                        </span>
                        <textarea
                          rows={2}
                          value={form.footerMessage}
                          onChange={(e) => setForm({ ...form, footerMessage: e.target.value })}
                          placeholder="Moments captured by your studio."
                          className="w-full px-3.5 py-2.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] resize-none"
                        />
                      </label>
                      <label className="flex items-start justify-between gap-4 pt-1 cursor-pointer">
                        <div className="space-y-0.5">
                          <span className="block text-[14px] font-medium">
                            Hide “Powered by Piclaya” attribution
                          </span>
                          <span className="block text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                            {billing?.canRemoveAttribution
                              ? 'Included with your current access.'
                              : isPublicBetaMode
                                ? 'Standard Piclaya attribution is displayed on galleries during Public Beta.'
                                : 'Available on Freelancer, Studio, and Event Pass galleries.'}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          disabled={!billing?.canRemoveAttribution}
                          checked={Boolean(billing?.canRemoveAttribution && form.hidePlatformAttribution)}
                          onChange={(e) =>
                            setForm({ ...form, hidePlatformAttribution: e.target.checked })
                          }
                          className="mt-1 w-4 h-4 accent-[#7020F8] cursor-pointer disabled:opacity-40"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Live Brand Preview Card */}
              <div className="space-y-3">
                <h3 className="text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  Brand preview
                </h3>
                <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] overflow-hidden shadow-[0_6px_24px_rgba(17,17,20,0.05)]">
                  <div className="px-5 py-4 flex items-center gap-2.5">
                    {form.logoUrl && (
                      <img
                        src={form.logoUrl}
                        alt=""
                        className="h-6 w-auto max-w-[90px] object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <p className="text-[15px] font-semibold tracking-[-0.015em] truncate">
                      {form.businessName || form.logoText || 'Your Studio'}
                    </p>
                  </div>

                  <div className="h-[132px] w-full bg-[#F3F2F8] dark:bg-[#22232D] overflow-hidden">
                    {previewCoverUrl ? (
                      <SafeImage
                        src={previewCoverUrl}
                        alt="Latest gallery cover preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                        Your latest gallery cover appears here
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-4 space-y-1">
                    <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                      {form.footerMessage ||
                        `Moments captured by ${form.businessName || 'your studio'}.`}
                    </p>
                    {form.websiteUrl && (
                      <p className="text-[12px] text-[#7020F8] dark:text-[#A78BFA] truncate">
                        {form.websiteUrl}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. GALLERY DEFAULTS */}
          {activeSection === 'defaults' && (
            <div className="max-w-[620px] space-y-6">
              <div className="space-y-1">
                <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Gallery defaults</h2>
                <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                  These defaults pre-fill new galleries only. They never overwrite galleries you have already published.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold">Default sharing mode</span>
                  <select
                    value={form.defaultAccessMode || ''}
                    onChange={(e) =>
                      setForm({ ...form, defaultAccessMode: e.target.value as AccessMode | '' })
                    }
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                  >
                    <option value="">Ask each time before publishing</option>
                    <option value="unlisted">Anyone with the gallery link</option>
                    <option value="password">Password protected</option>
                    <option value="private">Private (only you)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold">Default expiration</span>
                  <select
                    value={form.defaultExpirationDays || 90}
                    onChange={(e) =>
                      setForm({ ...form, defaultExpirationDays: Number(e.target.value) })
                    }
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                  >
                    <option value={14}>14 days</option>
                    <option value={30}>30 days</option>
                    <option value={60}>60 days</option>
                    <option value={90}>90 days</option>
                    <option value={180}>180 days</option>
                    <option value={365}>365 days</option>
                  </select>
                </label>

                <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] divide-y divide-[#EFEFF5] dark:divide-[#262730] bg-white dark:bg-[#17181E]">
                  <label className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer">
                    <div>
                      <span className="block text-[14.5px] font-medium">Individual photo downloads</span>
                      <span className="block text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                        Allow guests to download original full-resolution photos one by one.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.defaultAllowIndividualDownload}
                      onChange={(e) =>
                        setForm({ ...form, defaultAllowIndividualDownload: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer">
                    <div>
                      <span className="block text-[14.5px] font-medium">ZIP album downloads</span>
                      <span className="block text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                        Allow guests to download full galleries or chapters in bounded ZIP batches.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.defaultAllowBulkDownload}
                      onChange={(e) =>
                        setForm({ ...form, defaultAllowBulkDownload: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer">
                    <div>
                      <span className="block text-[14.5px] font-medium">Auto-sync Drive folders</span>
                      <span className="block text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                        Automatically check for newly added photos when guests open live galleries.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.defaultAutoSync !== false}
                      onChange={(e) => setForm({ ...form, defaultAutoSync: e.target.checked })}
                      className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 pt-2">
                  <span className="text-[14px] font-semibold">
                    Public gallery base URL <span className="font-normal text-[#626270] dark:text-[#A1A1B2]">(optional)</span>
                  </span>
                  <input
                    type="url"
                    value={form.publicBaseUrl}
                    onChange={(e) => setForm({ ...form, publicBaseUrl: e.target.value })}
                    placeholder="https://galleries.yourstudio.com"
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                  />
                  <span className="block text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Used when copying share links and generating printable QR cards.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* 3. GOOGLE DRIVE */}
          {activeSection === 'drive' && (
            <div className="max-w-[660px] space-y-6">
              <div className="space-y-1">
                <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Google Drive</h2>
                <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                  Your original photos stay safely in Google Drive. Piclaya never changes your Google Drive sharing settings.
                </p>
              </div>

              <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        driveStatus.configured ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                      }`}
                    />
                    <span className="text-[15.5px] font-semibold">
                      {driveStatus.configured ? 'Google Drive ready' : 'Google Drive temporarily unavailable'}
                    </span>
                  </div>
                  <Link
                    to="/galleries/new"
                    className="text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline"
                  >
                    Connect folder →
                  </Link>
                </div>

                <div className="space-y-3 pt-1">
                  <p className="text-[14.5px] text-[#4A4A5A] dark:text-[#CFCFE0] leading-relaxed">
                    To connect a photo folder from Google Drive, set its sharing settings to:
                  </p>

                  <div className="rounded-[12px] bg-[#F4EFFF] dark:bg-[#221A3B] border border-[#DDD0FE] dark:border-[#43307A] p-4 space-y-2.5">
                    <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      <Globe className="w-4 h-4 text-[#7020F8] dark:text-[#C4B5FD] shrink-0" aria-hidden="true" />
                      <span>General access: Anyone with the link</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      <Eye className="w-4 h-4 text-[#7020F8] dark:text-[#C4B5FD] shrink-0" aria-hidden="true" />
                      <span>Role: Viewer</span>
                    </div>
                  </div>

                  <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                    Anyone with your Google Drive link can view those photos. Only include photos you&apos;re comfortable sharing.
                  </p>

                  <div className="pt-1">
                    <a
                      href="https://drive.google.com/drive/my-drive"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] transition-colors"
                    >
                      <span>Open Google Drive</span>
                      <ExternalLink className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-[16px] font-semibold">
                  Connected folders ({verifiedFolders.length})
                </h3>
                {verifiedFolders.length === 0 ? (
                  <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                    No connected Google Drive folders yet. Connect your first folder from New gallery.
                  </p>
                ) : (
                  <ul className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] divide-y divide-[#EFEFF5] dark:divide-[#262730] bg-white dark:bg-[#17181E]">
                    {verifiedFolders.map((auth) => (
                      <li
                        key={auth.folderId}
                        className="px-4 py-3.5 flex items-center justify-between gap-3 text-[14.5px]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {auth.folderName || 'Connected Google Drive folder'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#16A34A] shrink-0">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Connected
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* 4. APPEARANCE (Clearly separates Client Gallery Defaults from Dashboard Theme) */}
          {activeSection === 'appearance' && (
            <div className="max-w-[620px] space-y-8">
              <div className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Studio workspace theme</h2>
                  <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Controls only your photographer dashboard. It does not change how clients see your galleries.
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {uiTheme === 'dark' ? (
                      <Moon className="w-5 h-5 text-[#A78BFA]" />
                    ) : (
                      <Sun className="w-5 h-5 text-[#7020F8]" />
                    )}
                    <div>
                      <p className="text-[15px] font-semibold">
                        {uiTheme === 'dark' ? 'Dark mode' : 'Light mode'}
                      </p>
                      <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                        Saved locally on this browser.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleUiTheme}
                    className="h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-semibold hover:border-[#7020F8] cursor-pointer"
                  >
                    Switch to {uiTheme === 'dark' ? 'light' : 'dark'}
                  </button>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E5E5EC] dark:border-[#262730] space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[22px] font-semibold tracking-[-0.025em]">
                    Default client gallery appearance
                  </h2>
                  <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Starting visual style for newly created galleries. Existing published galleries remain unchanged.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Default gallery theme</span>
                    <select
                      value={form.defaultTheme}
                      onChange={(e) => {
                        const nextTheme = e.target.value as 'light' | 'dark';
                        setForm({
                          ...form,
                          defaultTheme: nextTheme,
                          defaultBackgroundColor: nextTheme === 'dark' ? '#101014' : '#FFFFFF',
                        });
                      }}
                      className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Heading typography</span>
                    <select
                      value={form.defaultHeadingFont}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          defaultHeadingFont: e.target.value as AppSettings['defaultHeadingFont'],
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                    >
                      <option value="Manrope">Modern sans (Manrope)</option>
                      <option value="Cormorant Garamond">Editorial serif (Cormorant Garamond)</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Background color</span>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        value={form.defaultBackgroundColor || '#FFFFFF'}
                        onChange={(e) => setForm({ ...form, defaultBackgroundColor: e.target.value })}
                        className="w-11 h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-transparent p-1 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={form.defaultBackgroundColor}
                        onChange={(e) => setForm({ ...form, defaultBackgroundColor: e.target.value })}
                        className="flex-1 h-11 px-3.5 rounded-[10px] text-[14px] font-mono bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                      />
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold">Accent color</span>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        value={form.defaultAccentColor || '#7020F8'}
                        onChange={(e) => setForm({ ...form, defaultAccentColor: e.target.value })}
                        className="w-11 h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-transparent p-1 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={form.defaultAccentColor}
                        onChange={(e) => setForm({ ...form, defaultAccentColor: e.target.value })}
                        className="flex-1 h-11 px-3.5 rounded-[10px] text-[14px] font-mono bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                      />
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 5. ACCOUNT & PASSWORD */}
          {activeSection === 'account' && (
            <div className="max-w-[580px] space-y-6">
              <div className="space-y-1">
                <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Account &amp; password</h2>
                <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                  Manage your photographer login details and session security.
                </p>
              </div>

              {accountError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  {accountError}
                </div>
              )}

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold">Full name</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                  />
                </label>

                <div className="space-y-1">
                  <span className="block text-[14px] font-semibold">Email address</span>
                  <div className="flex flex-wrap items-center gap-3 text-[15px]">
                    <span>{currentUser?.email}</span>
                    {isEmailVerified ? (
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#16A34A]">
                        <MailCheck className="w-4 h-4" /> Verified
                      </span>
                    ) : (
                      <Link
                        to="/verify-email?next=%2Fsettings%3Fsection%3Daccount"
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#7020F8] hover:underline"
                      >
                        <ShieldAlert className="w-4 h-4" /> Verify email
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[#E5E5EC] dark:border-[#262730] space-y-3">
                <h3 className="text-[16px] font-semibold">Password reset</h3>
                <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2]">
                  Send a secure password reset link to <strong className="text-[#111114] dark:text-white">{currentUser?.email}</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={() => void handleSendPasswordReset()}
                    className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-semibold hover:border-[#7020F8] disabled:opacity-50 cursor-pointer"
                  >
                    {sendingReset ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4 text-[#626270]" />
                    )}
                    <span>Send password reset email</span>
                  </button>
                  {resetSent && (
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                      <CheckCircle2 className="w-4 h-4" /> Reset email sent
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-5 border-t border-[#E5E5EC] dark:border-[#262730] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-[15px] font-semibold">Sign out</h3>
                  <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2]">
                    Sign out of Piclaya on this browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutAccount();
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] text-[14px] font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}

          {/* 6. BILLING & PLAN */}
          {activeSection === 'billing' && (
            <div className="max-w-[620px] space-y-6">
              <div className="space-y-1">
                <h2 className="text-[24px] font-semibold tracking-[-0.025em]">Billing &amp; plan</h2>
                <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                  View your active package, gallery allowance, and prepaid renewal dates.
                </p>
              </div>

              <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-[#7020F8] dark:text-[#A78BFA]">
                      Current package
                    </p>
                    <h3 className="text-[24px] font-semibold tracking-[-0.025em]">
                      {billing?.effectivePlanName || plan?.name || 'Free'}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] text-[13px] font-semibold tabular-nums">
                    {billing?.activeGalleriesLimit === null
                      ? `${billing?.activeGalleriesCount ?? galleries.length} active galleries`
                      : `${billing?.baseActiveGalleriesCount ?? 0} of ${billing?.activeGalleriesLimit ?? 3} active galleries`}
                  </span>
                </div>

                {billing?.paidThroughAt && (
                  <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2]">
                    Prepaid access active through{' '}
                    <strong className="text-[#111114] dark:text-white">
                      {formatAccessEndDate(billing.paidThroughAt)}
                    </strong>
                    . Manual renewal — no recurring auto-charges.
                  </p>
                )}

                <div className="pt-2">
                  <Link
                    to="/billing"
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14.5px] font-semibold transition-colors"
                  >
                    <span>Manage billing &amp; packages</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unsaved-Changes Confirmation Dialog */}
      {pendingSection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unsaved changes"
          className="fixed inset-0 z-50 bg-[#111114]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="pc-menu-pop max-w-md w-full rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-2xl p-6 space-y-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Unsaved changes</h2>
            <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              You have unsaved edits in this section. Save your changes first, or discard them to continue.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingSection(null)}
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] cursor-pointer"
              >
                Stay here
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingSection;
                  setForm(settings);
                  setFullName(userProfile?.fullName || currentUser?.displayName || '');
                  setPendingSection(null);
                  setActiveSection(target);
                  setSearchParams({ section: target }, { replace: true });
                }}
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] cursor-pointer"
              >
                Discard &amp; switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
