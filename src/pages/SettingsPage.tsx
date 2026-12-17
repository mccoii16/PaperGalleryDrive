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
  Plus,
  ShieldAlert,
  Sun,
  Trash2,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { BrandingLogoUploader } from '../components/editor/BrandingLogoUploader';
import type {
  AccessMode,
  AccountBrandKit,
  AccountFooterDefaults,
  AppSettings,
  FooterActionType,
  FooterSocialPlatform,
} from '../types/gallery';
import {
  BRAND_CREDIT_PLACEMENT_OPTIONS,
  BRAND_CREDIT_PREFIX_OPTIONS,
  normalizeAccountBrandKit,
  validateSafeBrandWebsiteUrl,
} from '../utils/brandingEngine';
import {
  FOOTER_ACTION_TYPES,
  FOOTER_SOCIAL_PLATFORMS,
  normalizeAccountFooterDefaults,
} from '../utils/footerEngine';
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
  const [creditOpen, setCreditOpen] = useState(false);
  const [footerDefaultsOpen, setFooterDefaultsOpen] = useState(false);
  const [newKitSocialPlatform, setNewKitSocialPlatform] =
    useState<FooterSocialPlatform>('instagram');
  const [previewSurfaceDark, setPreviewSurfaceDark] = useState(false);

  const brandKit = useMemo(
    () => normalizeAccountBrandKit(form.brandKit, form),
    [form],
  );
  const kitFooterDefaults = useMemo(
    () => normalizeAccountFooterDefaults(brandKit.footerDefaults),
    [brandKit.footerDefaults],
  );

  const updateKitFooterDefaults = (updates: Partial<AccountFooterDefaults>) => {
    updateBrandKit({
      footerDefaults: {
        ...kitFooterDefaults,
        ...updates,
      },
    });
  };

  const updateBrandKit = (
    updates: Partial<AccountBrandKit>,
    extraForm?: Partial<AppSettings>,
  ) => {
    const nextKit: AccountBrandKit = {
      ...brandKit,
      ...updates,
    };
    const nextForm: AppSettings = {
      ...form,
      ...extraForm,
      brandKit: nextKit,
    };
    if (updates.businessName !== undefined) {
      nextForm.businessName = updates.businessName;
      nextForm.logoText = updates.businessName;
    }
    if (updates.websiteUrl !== undefined) {
      nextForm.websiteUrl = updates.websiteUrl;
    }
    if (updates.lightLogo !== undefined || updates.darkLogo !== undefined) {
      nextForm.logoUrl = nextKit.lightLogo?.url || nextKit.darkLogo?.url || '';
    }
    setForm(nextForm);
  };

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
          {/* 1. STUDIO PROFILE & ACCOUNT BRAND KIT */}
          {activeSection === 'studio' && (() => {
            const kitWebsiteCheck = validateSafeBrandWebsiteUrl(brandKit.websiteUrl);
            const activePreviewLogo = previewSurfaceDark
              ? brandKit.darkLogo?.url || brandKit.lightLogo?.url || form.logoUrl
              : brandKit.lightLogo?.url || brandKit.darkLogo?.url || form.logoUrl;
            const previewCreditName = (brandKit.creditName || brandKit.businessName || form.businessName || '').trim();
            const previewCreditPrefix =
              brandKit.creditPrefixPreset === 'custom'
                ? (brandKit.creditCustomPrefix || '').trim()
                : brandKit.creditPrefixPreset;
            const previewCreditText =
              brandKit.creditEnabled && previewCreditName
                ? previewCreditPrefix
                  ? `${previewCreditPrefix} ${previewCreditName}`
                  : previewCreditName
                : '';

            return (
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-8 xl:gap-10 items-start">
                <div className="space-y-6 max-w-[600px]">
                  <div className="space-y-1">
                    <h2 className="text-[24px] font-semibold tracking-[-0.025em]">
                      Studio profile &amp; Brand Kit
                    </h2>
                    <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
                      Configure your reusable photographer brand identity once, then apply it to any
                      gallery inside Gallery Studio. Existing published galleries remain unchanged.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <label className="block space-y-1.5">
                      <span className="text-[14px] font-semibold">Studio / business name</span>
                      <input
                        type="text"
                        value={brandKit.businessName}
                        maxLength={100}
                        onChange={(e) => updateBrandKit({ businessName: e.target.value })}
                        placeholder="Your studio name"
                        className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-[14px] font-semibold">
                        Tagline{' '}
                        <span className="font-normal text-[#626270] dark:text-[#A1A1B2]">
                          (optional)
                        </span>
                      </span>
                      <input
                        type="text"
                        value={brandKit.tagline}
                        maxLength={140}
                        onChange={(e) => updateBrandKit({ tagline: e.target.value })}
                        placeholder="Editorial wedding & portrait photography"
                        className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                      />
                    </label>

                    {/* Light & Dark Logo Variants */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <BrandingLogoUploader
                        label="Light background logo"
                        description="Dark-ink logo for bright themes & light covers."
                        variantHint="light"
                        value={brandKit.lightLogo}
                        getAuthHeaders={getAuthHeaders}
                        onChange={(lightLogo) => updateBrandKit({ lightLogo })}
                        onNotify={(msg, tone) => pushToast(msg, tone)}
                      />
                      <BrandingLogoUploader
                        label="Dark background logo"
                        description="White or light-ink logo for dark themes & dark covers."
                        variantHint="dark"
                        value={brandKit.darkLogo}
                        getAuthHeaders={getAuthHeaders}
                        onChange={(darkLogo) => updateBrandKit({ darkLogo })}
                        onNotify={(msg, tone) => pushToast(msg, tone)}
                      />
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-[14px] font-semibold">Website</span>
                      <input
                        type="url"
                        value={brandKit.websiteUrl}
                        onChange={(e) => updateBrandKit({ websiteUrl: e.target.value })}
                        placeholder="https://yourstudio.com"
                        className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                      />
                      {!kitWebsiteCheck.valid && (
                        <span className="block text-[12px] text-red-600 dark:text-red-400">
                          {kitWebsiteCheck.error}
                        </span>
                      )}
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-[14px] font-semibold">
                        Private contact email{' '}
                        <span className="font-normal text-[#626270] dark:text-[#A1A1B2]">
                          (account only, never shown to gallery guests)
                        </span>
                      </span>
                      <input
                        type="email"
                        value={form.contactEmail}
                        onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                        placeholder="hello@yourstudio.com"
                        className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] focus:border-[#7020F8]"
                      />
                    </label>

                    {/* Brand Accent Color */}
                    <div className="rounded-[12px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-4 space-y-3">
                      <label className="flex items-start justify-between gap-4 cursor-pointer">
                        <div className="space-y-0.5">
                          <span className="block text-[14px] font-semibold">
                            Custom brand accent color
                          </span>
                          <span className="block text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                            Optional accent applied when you use your Brand Kit on a gallery.
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={brandKit.useBrandAccentColor}
                          onChange={(e) =>
                            updateBrandKit({ useBrandAccentColor: e.target.checked })
                          }
                          className="mt-1 w-4 h-4 accent-[#7020F8] cursor-pointer"
                        />
                      </label>

                      {brandKit.useBrandAccentColor && (
                        <div className="flex items-center gap-3 pt-1">
                          <input
                            type="color"
                            value={brandKit.brandAccentColor || '#7020F8'}
                            onChange={(e) =>
                              updateBrandKit({ brandAccentColor: e.target.value })
                            }
                            aria-label="Brand accent color picker"
                            className="w-10 h-10 rounded-[8px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-transparent cursor-pointer"
                          />
                          <input
                            type="text"
                            value={brandKit.brandAccentColor || '#7020F8'}
                            maxLength={7}
                            onChange={(e) =>
                              updateBrandKit({ brandAccentColor: e.target.value })
                            }
                            placeholder="#7020F8"
                            className="w-32 h-10 px-3 rounded-[8px] font-mono text-[13.5px] uppercase bg-[#FAFAFD] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
                          />
                        </div>
                      )}
                    </div>

                    {/* Auto-apply toggle for newly created galleries */}
                    <div className="rounded-[12px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAF9FF] dark:bg-[#1A1626] p-4">
                      <label className="flex items-start justify-between gap-4 cursor-pointer">
                        <div className="space-y-0.5">
                          <span className="block text-[14px] font-semibold">
                            Apply branding to newly created galleries
                          </span>
                          <span className="block text-[12.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                            Copies this Brand Kit into new galleries automatically. Existing
                            galleries are never modified.
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          data-testid="brand-kit-auto-apply-toggle"
                          checked={brandKit.applyToNewGalleries}
                          onChange={(e) =>
                            updateBrandKit({ applyToNewGalleries: e.target.checked })
                          }
                          className="mt-1 w-4 h-4 accent-[#7020F8] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Expandable: Default photographer credit */}
                  <div className="border-t border-[#E5E5EC] dark:border-[#262730]">
                    <button
                      type="button"
                      aria-expanded={creditOpen}
                      onClick={() => setCreditOpen((v) => !v)}
                      className="w-full py-4 flex items-center justify-between text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                    >
                      <span>Default photographer credit</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#626270] transition-transform duration-200 ${
                          creditOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {creditOpen && (
                      <div className="pc-panel-enter pb-5 space-y-4">
                        <label className="flex items-start justify-between gap-4 cursor-pointer">
                          <div className="space-y-0.5">
                            <span className="block text-[14px] font-medium">
                              Include photographer credit in Brand Kit
                            </span>
                            <span className="block text-[12.5px] text-[#626270] dark:text-[#A1A1B2]">
                              Adds an understated credit line when your Brand Kit is applied.
                            </span>
                          </div>
                          <input
                            type="checkbox"
                            checked={brandKit.creditEnabled}
                            onChange={(e) =>
                              updateBrandKit({ creditEnabled: e.target.checked })
                            }
                            className="mt-1 w-4 h-4 accent-[#7020F8] cursor-pointer"
                          />
                        </label>

                        {brandKit.creditEnabled && (
                          <div className="space-y-3.5">
                            <label className="block space-y-1.5">
                              <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                                Prefix
                              </span>
                              <select
                                value={brandKit.creditPrefixPreset}
                                onChange={(e) =>
                                  updateBrandKit({
                                    creditPrefixPreset: e.target.value as AccountBrandKit['creditPrefixPreset'],
                                  })
                                }
                                className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                              >
                                {BRAND_CREDIT_PREFIX_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            {brandKit.creditPrefixPreset === 'custom' && (
                              <label className="block space-y-1.5">
                                <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                                  Custom prefix
                                </span>
                                <input
                                  type="text"
                                  value={brandKit.creditCustomPrefix || ''}
                                  maxLength={48}
                                  onChange={(e) =>
                                    updateBrandKit({ creditCustomPrefix: e.target.value })
                                  }
                                  placeholder="e.g. Photographed by"
                                  className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                                />
                              </label>
                            )}

                            <label className="block space-y-1.5">
                              <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                                Photographer / business name
                              </span>
                              <input
                                type="text"
                                value={brandKit.creditName || ''}
                                maxLength={100}
                                onChange={(e) =>
                                  updateBrandKit({ creditName: e.target.value })
                                }
                                placeholder={brandKit.businessName || 'Defaults to studio name'}
                                className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                              />
                            </label>

                            <label className="block space-y-1.5">
                              <span className="text-[13.5px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                                Default placement
                              </span>
                              <select
                                value={brandKit.creditPlacement}
                                onChange={(e) =>
                                  updateBrandKit({
                                    creditPlacement: e.target.value as AccountBrandKit['creditPlacement'],
                                  })
                                }
                                className="w-full h-11 px-3.5 rounded-[10px] text-[14.5px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                              >
                                {BRAND_CREDIT_PLACEMENT_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Expandable: Reusable footer defaults (Phase 5B Brand Kit extension) */}
                  <div className="border-t border-[#E5E5EC] dark:border-[#262730]">
                    <button
                      type="button"
                      data-testid="brand-kit-footer-defaults-toggle"
                      aria-expanded={footerDefaultsOpen}
                      onClick={() => setFooterDefaultsOpen((v) => !v)}
                      className="w-full py-4 flex items-center justify-between gap-2 text-left text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 flex-wrap min-w-0">
                        <span>Reusable footer defaults</span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A1FF]">
                          Studio Design
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#626270] transition-transform duration-200 shrink-0 ${
                          footerDefaultsOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {footerDefaultsOpen && (
                      <div
                        data-testid="brand-kit-footer-defaults-panel"
                        className="pc-panel-enter pb-5 space-y-4"
                      >
                        <p className="text-[12.5px] leading-relaxed text-[#626270] dark:text-[#A1A1B2]">
                          Save reusable social profiles, booking destinations, and a closing note
                          for new galleries or one-click import inside Gallery Studio. Your private
                          account email above is never exposed here unless you enter a public
                          inquiry email below.
                        </p>

                        {/* Social links list */}
                        <div className="space-y-2.5">
                          <span className="block text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                            Social links
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Select social platform"
                              value={newKitSocialPlatform}
                              onChange={(e) =>
                                setNewKitSocialPlatform(e.target.value as FooterSocialPlatform)
                              }
                              className="h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] flex-1 min-w-0"
                            >
                              {FOOTER_SOCIAL_PLATFORMS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              data-testid="brand-kit-add-social-btn"
                              onClick={() =>
                                updateKitFooterDefaults({
                                  socialLinks: [
                                    ...kitFooterDefaults.socialLinks,
                                    {
                                      id: `kit-social-${newKitSocialPlatform}-${Date.now().toString(36)}`,
                                      platform: newKitSocialPlatform,
                                      url: '',
                                      visible: true,
                                    },
                                  ],
                                })
                              }
                              className="h-10 px-3.5 rounded-[9px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Add</span>
                            </button>
                          </div>

                          {kitFooterDefaults.socialLinks.map((item) => {
                            const meta = FOOTER_SOCIAL_PLATFORMS.find(
                              (p) => p.id === item.platform,
                            );
                            return (
                              <div key={item.id} className="flex items-center gap-2">
                                <span className="w-20 sm:w-24 text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] shrink-0 truncate">
                                  {meta?.label || item.platform}
                                </span>
                                <input
                                  type="url"
                                  value={item.url}
                                  onChange={(e) =>
                                    updateKitFooterDefaults({
                                      socialLinks: kitFooterDefaults.socialLinks.map((s) =>
                                        s.id === item.id ? { ...s, url: e.target.value } : s,
                                      ),
                                    })
                                  }
                                  placeholder={meta?.placeholder || 'https://...'}
                                  className="h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] flex-1 min-w-0"
                                />
                                <button
                                  type="button"
                                  aria-label={`Remove ${meta?.label || item.platform}`}
                                  onClick={() =>
                                    updateKitFooterDefaults({
                                      socialLinks: kitFooterDefaults.socialLinks.filter(
                                        (s) => s.id !== item.id,
                                      ),
                                    })
                                  }
                                  className="w-9 h-9 rounded-[8px] inline-flex items-center justify-center text-[#626270] hover:text-red-600 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Booking, Portfolio & Public Contact Destinations */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Booking URL
                            </span>
                            <input
                              type="url"
                              value={kitFooterDefaults.bookingUrl}
                              onChange={(e) =>
                                updateKitFooterDefaults({ bookingUrl: e.target.value })
                              }
                              placeholder="https://yourstudio.com/book"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Portfolio URL
                            </span>
                            <input
                              type="url"
                              value={kitFooterDefaults.portfolioUrl}
                              onChange={(e) =>
                                updateKitFooterDefaults({ portfolioUrl: e.target.value })
                              }
                              placeholder="https://yourstudio.com/portfolio"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Public inquiry email
                            </span>
                            <input
                              type="email"
                              value={kitFooterDefaults.publicContactEmail}
                              onChange={(e) =>
                                updateKitFooterDefaults({ publicContactEmail: e.target.value })
                              }
                              placeholder="bookings@yourstudio.com"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Public studio phone
                            </span>
                            <input
                              type="tel"
                              value={kitFooterDefaults.publicPhone}
                              onChange={(e) =>
                                updateKitFooterDefaults({ publicPhone: e.target.value })
                              }
                              placeholder="+63 917 555 0148"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              WhatsApp number
                            </span>
                            <input
                              type="text"
                              value={kitFooterDefaults.whatsappNumber}
                              onChange={(e) =>
                                updateKitFooterDefaults({ whatsappNumber: e.target.value })
                              }
                              placeholder="+63 917 555 0148"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Messenger username or link
                            </span>
                            <input
                              type="text"
                              value={kitFooterDefaults.messengerTarget}
                              onChange={(e) =>
                                updateKitFooterDefaults({ messengerTarget: e.target.value })
                              }
                              placeholder="yourstudiopage"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                        </div>

                        {/* Default Primary & Secondary Button Labels */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Default primary button
                            </span>
                            <input
                              type="text"
                              maxLength={48}
                              value={kitFooterDefaults.primaryActionLabel}
                              onChange={(e) =>
                                updateKitFooterDefaults({ primaryActionLabel: e.target.value })
                              }
                              placeholder="Book a Session"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Primary button action
                            </span>
                            <select
                              value={kitFooterDefaults.primaryActionType}
                              onChange={(e) =>
                                updateKitFooterDefaults({
                                  primaryActionType: e.target.value as FooterActionType,
                                })
                              }
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            >
                              {FOOTER_ACTION_TYPES.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Default secondary button
                            </span>
                            <input
                              type="text"
                              maxLength={48}
                              value={kitFooterDefaults.secondaryActionLabel}
                              onChange={(e) =>
                                updateKitFooterDefaults({ secondaryActionLabel: e.target.value })
                              }
                              placeholder="View Portfolio"
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                              Secondary button action
                            </span>
                            <select
                              value={kitFooterDefaults.secondaryActionType}
                              onChange={(e) =>
                                updateKitFooterDefaults({
                                  secondaryActionType: e.target.value as FooterActionType,
                                })
                              }
                              className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                            >
                              {FOOTER_ACTION_TYPES.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        {/* Default Closing Note */}
                        <label className="block space-y-1">
                          <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                            Default closing heading
                          </span>
                          <input
                            type="text"
                            maxLength={100}
                            value={kitFooterDefaults.closingHeading}
                            onChange={(e) =>
                              updateKitFooterDefaults({ closingHeading: e.target.value })
                            }
                            placeholder="Thank you for viewing"
                            className="w-full h-10 px-3 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                            Default closing message
                          </span>
                          <textarea
                            rows={3}
                            maxLength={600}
                            value={kitFooterDefaults.closingMessage}
                            onChange={(e) =>
                              updateKitFooterDefaults({ closingMessage: e.target.value })
                            }
                            placeholder="It was an honor capturing these memories for you…"
                            className="w-full px-3 py-2.5 rounded-[9px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] resize-y"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Expandable: Social and booking links (preserved for Classic v1 galleries) */}
                  <div className="border-t border-[#E5E5EC] dark:border-[#262730]">
                  <button
                    type="button"
                    aria-expanded={socialOpen}
                    onClick={() => setSocialOpen((v) => !v)}
                    className="w-full py-4 flex items-center justify-between gap-2 text-left text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                  >
                    <span className="flex items-center gap-2 flex-wrap min-w-0">
                      <span>Classic social and booking links</span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-[#F1F1F6] dark:bg-[#23242E] text-[#626270] dark:text-[#A1A1B2]">
                        Classic v1
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#626270] transition-transform duration-200 shrink-0 ${
                        socialOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {socialOpen && (
                    <div className="pc-panel-enter pb-5 space-y-4">
                      <p className="text-[12.5px] leading-relaxed text-[#626270] dark:text-[#A1A1B2]">
                        Preserved for Classic v1 galleries. For Studio Design galleries, configure
                        social links and inquiry destinations in Reusable footer defaults above.
                      </p>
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

                {/* Expandable: Gallery footer and credits (Classic v1 fields + account-wide attribution) */}
                <div className="border-t border-b border-[#E5E5EC] dark:border-[#262730]">
                  <button
                    type="button"
                    aria-expanded={footerOpen}
                    onClick={() => setFooterOpen((v) => !v)}
                    className="w-full py-4 flex items-center justify-between gap-2 text-left text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                  >
                    <span className="flex items-center gap-2 flex-wrap min-w-0">
                      <span>Classic footer and attribution</span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-[#F1F1F6] dark:bg-[#23242E] text-[#626270] dark:text-[#A1A1B2]">
                        Classic v1 &amp; Account
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#626270] transition-transform duration-200 shrink-0 ${
                        footerOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {footerOpen && (
                    <div className="pc-panel-enter pb-5 space-y-4">
                      <p className="text-[12.5px] leading-relaxed text-[#626270] dark:text-[#A1A1B2]">
                        Logo wordmark and default footer message apply to Classic v1 galleries.
                        The Piclaya attribution preference below applies across all galleries on
                        your account.
                      </p>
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

                {/* Right Column: Live Light / Dark Brand Kit Preview Card */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[16px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Brand Kit preview
                    </h3>
                    <div className="inline-flex items-center p-0.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#F5F5F9] dark:bg-[#17181E]">
                      <button
                        type="button"
                        onClick={() => setPreviewSurfaceDark(false)}
                        className={`h-6.5 px-2.5 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${
                          !previewSurfaceDark
                            ? 'bg-white dark:bg-[#262734] text-[#111114] dark:text-white shadow-xs'
                            : 'text-[#626270] dark:text-[#A1A1B2]'
                        }`}
                      >
                        Light
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewSurfaceDark(true)}
                        className={`h-6.5 px-2.5 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${
                          previewSurfaceDark
                            ? 'bg-[#14151A] text-white shadow-xs'
                            : 'text-[#626270] dark:text-[#A1A1B2]'
                        }`}
                      >
                        Dark
                      </button>
                    </div>
                  </div>

                  <div
                    data-testid="brand-kit-preview-card"
                    style={{
                      backgroundColor: previewSurfaceDark ? '#14151A' : '#FFFFFF',
                      color: previewSurfaceDark ? '#F4F4F8' : '#111114',
                      borderColor: previewSurfaceDark ? '#2B2C38' : '#E5E5EC',
                    }}
                    className="rounded-[14px] border overflow-hidden shadow-[0_6px_24px_rgba(17,17,20,0.06)] transition-colors"
                  >
                    <div className="px-5 py-4 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {activePreviewLogo && (
                          <img
                            src={activePreviewLogo}
                            alt=""
                            className="h-6 w-auto max-w-[96px] object-contain shrink-0"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        <p className="text-[15px] font-semibold tracking-[-0.015em] truncate">
                          {brandKit.businessName || form.logoText || 'Your Studio'}
                        </p>
                      </div>
                      <span
                        style={{
                          backgroundColor: brandKit.useBrandAccentColor
                            ? brandKit.brandAccentColor || '#7020F8'
                            : previewSurfaceDark
                              ? '#FFFFFF'
                              : '#111114',
                          color: brandKit.useBrandAccentColor
                            ? '#FFFFFF'
                            : previewSurfaceDark
                              ? '#111114'
                              : '#FFFFFF',
                        }}
                        className="px-2.5 py-1 rounded-[6px] text-[10.5px] font-semibold shrink-0"
                      >
                        Download
                      </span>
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

                    <div className="px-5 py-4 space-y-1.5">
                      {brandKit.tagline && (
                        <p className="text-[12.5px] opacity-80 leading-relaxed">
                          {brandKit.tagline}
                        </p>
                      )}
                      {previewCreditText && (
                        <p className="text-[12px] opacity-70">{previewCreditText}</p>
                      )}
                      {brandKit.websiteUrl && kitWebsiteCheck.valid && (
                        <p
                          style={{
                            color: brandKit.useBrandAccentColor
                              ? brandKit.brandAccentColor || '#7020F8'
                              : previewSurfaceDark
                                ? '#B48BFF'
                                : '#7020F8',
                          }}
                          className="text-[12px] truncate pt-0.5"
                        >
                          {brandKit.websiteUrl}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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
                    placeholder="https://piclaya.com"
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
