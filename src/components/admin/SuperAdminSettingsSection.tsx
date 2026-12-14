import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  CreditCard,
  Database,
  HardDrive,
  Loader2,
  Save,
} from 'lucide-react';
import type {
  DriveProviderStatus,
  PersistenceStatus,
  PlatformSettings,
  SuperAdminPaymentGatewayStatus,
} from '../../types/gallery';

type PlatformSettingsSubSection =
  | 'general'
  | 'registration'
  | 'defaults'
  | 'billing'
  | 'integrations'
  | 'advanced';

const SUB_SECTIONS: Array<{ id: PlatformSettingsSubSection; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'registration', label: 'Registration & access' },
  { id: 'defaults', label: 'Gallery defaults' },
  { id: 'billing', label: 'Billing & payments' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'advanced', label: 'Advanced settings' },
];

interface SuperAdminSettingsSectionProps {
  savedSettings: PlatformSettings;
  driveStatus: DriveProviderStatus | null;
  persistence: PersistenceStatus | null;
  paymentGateway: SuperAdminPaymentGatewayStatus | null;
  saving: boolean;
  onSave: (next: PlatformSettings) => Promise<boolean>;
}

export function SuperAdminSettingsSection({
  savedSettings,
  driveStatus,
  persistence,
  paymentGateway,
  saving,
  onSave,
}: SuperAdminSettingsSectionProps) {
  const [activeSub, setActiveSub] = useState<PlatformSettingsSubSection>('general');
  const [form, setForm] = useState<PlatformSettings>(savedSettings);
  const [techOpen, setTechOpen] = useState(false);
  const [pendingSub, setPendingSub] = useState<PlatformSettingsSubSection | null>(null);

  useEffect(() => {
    setForm(savedSettings);
  }, [savedSettings]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(savedSettings),
    [form, savedSettings],
  );

  // Unsaved changes browser navigation guard
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const canSaveInSub =
    activeSub === 'general' || activeSub === 'registration' || activeSub === 'defaults';

  const handleSelectSub = (next: PlatformSettingsSubSection) => {
    if (next === activeSub) return;
    if (isDirty) {
      setPendingSub(next);
      return;
    }
    setActiveSub(next);
  };

  const handleDiscardAndSwitch = () => {
    if (!pendingSub) return;
    setForm(savedSettings);
    setActiveSub(pendingSub);
    setPendingSub(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isDirty || saving) return;
    await onSave(form);
  };

  return (
    <div data-testid="super-admin-settings-section" className="space-y-8 pc-panel-enter">
      {/* Header Row matching Workspace SettingsPage */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
            Platform settings
          </h1>
          <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
            Configure global branding, access policies, and default gallery limits.
          </p>
        </div>

        {canSaveInSub && (
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => void handleSubmit()}
            data-testid="platform-settings-save-btn"
            className="h-[46px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-45 disabled:hover:bg-[#7020F8] text-white text-[14.5px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{saving ? 'Saving…' : 'Save changes'}</span>
          </button>
        )}
      </div>

      {/* Mobile Horizontal Sub-nav */}
      <nav
        aria-label="Platform settings sections"
        className="lg:hidden flex items-center gap-1.5 overflow-x-auto pc-no-scrollbar pb-1 border-b border-[#E5E5EC] dark:border-[#262730]"
      >
        {SUB_SECTIONS.map((sec) => {
          const active = activeSub === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectSub(sec.id)}
              className={`min-h-[42px] px-3.5 rounded-[10px] text-[14px] whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                  : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white font-medium'
              }`}
            >
              {sec.label}
            </button>
          );
        })}
      </nav>

      {/* Main Split Layout (matches SettingsPage.tsx) */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
        {/* Desktop Vertical Section Nav */}
        <nav
          aria-label="Platform settings sections"
          className="hidden lg:flex flex-col gap-1 sticky top-[98px]"
        >
          {SUB_SECTIONS.map((sec) => {
            const active = activeSub === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectSub(sec.id)}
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

        {/* Active Sub-Section Form / Info */}
        <form onSubmit={handleSubmit} className="min-w-0 max-w-[660px] pc-panel-enter" key={activeSub}>
          {/* 1. GENERAL */}
          {activeSub === 'general' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  General
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Platform identity and public contact details shown across Piclaya.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Application name
                  </span>
                  <input
                    type="text"
                    value={form.appName}
                    onChange={(e) => setForm({ ...form, appName: e.target.value })}
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Homepage tagline
                  </span>
                  <input
                    type="text"
                    value={form.brandingTagline}
                    onChange={(e) => setForm({ ...form, brandingTagline: e.target.value })}
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Support email
                  </span>
                  <input
                    type="email"
                    value={form.supportEmail}
                    onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Public base URL
                  </span>
                  <input
                    type="url"
                    value={form.publicBaseUrl}
                    onChange={(e) => setForm({ ...form, publicBaseUrl: e.target.value })}
                    placeholder="https://piclaya.com"
                    className="w-full h-12 px-4 rounded-[10px] text-[14.5px] font-mono bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* 2. REGISTRATION AND ACCESS */}
          {activeSub === 'registration' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  Registration &amp; access
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Control self-service account creation and the platform-wide Public Beta Mode switch.
                </p>
              </div>

              <div className="rounded-[12px] border border-[#E5E5EC] dark:border-[#2A2B35] divide-y divide-[#EFEFF5] dark:divide-[#262730] bg-[#FAFAFC] dark:bg-[#111216]">
                <label className="flex items-center justify-between gap-4 px-4 py-4 cursor-pointer">
                  <div>
                    <span className="block text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Allow public self-service registration
                    </span>
                    <span className="block text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                      New photographers can create an account without an administrator invite.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.registrationOpen}
                    onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
                    className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 px-4 py-4 cursor-pointer">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                        Public Beta Mode
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          form.earlyAccessEnabled
                            ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]'
                            : 'bg-[#EFEFF5] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                        }`}
                      >
                        {form.earlyAccessEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <span className="block text-[13px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                      Single source of truth for the beta experience: hides customer-facing pricing and
                      billing navigation, pauses new PayMongo checkouts, and displays Public Beta
                      messaging across the homepage and dashboards. Turning this off restores pricing
                      and checkout eligibility without charging users or modifying existing galleries or
                      feedback.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="public-beta-mode-toggle"
                    checked={form.earlyAccessEnabled}
                    onChange={(e) => setForm({ ...form, earlyAccessEnabled: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  Public Beta announcement banner text
                </span>
                <input
                  type="text"
                  maxLength={220}
                  value={form.earlyAccessBannerText}
                  onChange={(e) => setForm({ ...form, earlyAccessBannerText: e.target.value })}
                  className="w-full h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                />
                <span className="block text-[12px] text-[#60606F] dark:text-[#A1A1B2]">
                  Displayed on the public homepage while Public Beta Mode is enabled.
                </span>
              </label>
            </div>
          )}

          {/* 3. GALLERY DEFAULTS */}
          {activeSub === 'defaults' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  Gallery defaults
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Platform-wide defaults for gallery expiration windows and bulk ZIP download safety caps.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Default expiration (days)
                  </span>
                  <input
                    type="number"
                    min={7}
                    max={3650}
                    value={form.defaultExpirationDays}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        defaultExpirationDays: Number(e.target.value) || 90,
                      })
                    }
                    className="w-full h-12 px-4 rounded-[10px] text-[15px] tabular-nums bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </label>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Maximum ZIP files
                    </span>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={form.maxZipFiles}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          maxZipFiles: Number(e.target.value) || 50,
                        })
                      }
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] tabular-nums bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Maximum ZIP size (MB)
                    </span>
                    <input
                      type="number"
                      min={20}
                      max={2000}
                      value={form.maxZipMb}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          maxZipMb: Number(e.target.value) || 250,
                        })
                      }
                      className="w-full h-12 px-4 rounded-[10px] text-[15px] tabular-nums bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 4. BILLING & PAYMENTS (Read-only status, zero secrets) */}
          {activeSub === 'billing' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  Billing &amp; payments
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Server-managed PayMongo Hosted Checkout configuration status. API credentials are stored securely in server environment variables and never exposed here.
                </p>
              </div>

              <dl className="divide-y divide-[#EFEFF5] dark:divide-[#262730] text-[14px]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="inline-flex items-center gap-2 text-[#60606F] dark:text-[#A1A1B2]">
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>Gateway status</span>
                  </dt>
                  <dd>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                        paymentGateway?.configured
                          ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                          : 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                      }`}
                    >
                      {paymentGateway?.configured ? 'Configured' : 'Keys pending'}
                    </span>
                  </dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Active mode</dt>
                  <dd className="font-semibold capitalize text-[#111114] dark:text-[#F4F4F8]">
                    {paymentGateway?.mode || 'test'} mode
                  </dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Checkout currency</dt>
                  <dd className="font-semibold text-[#111114] dark:text-[#F4F4F8]">PHP (₱)</dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Customer checkout</dt>
                  <dd>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                        savedSettings.earlyAccessEnabled
                          ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]'
                          : 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                      }`}
                    >
                      {savedSettings.earlyAccessEnabled ? 'Paused (Public Beta)' : 'Enabled'}
                    </span>
                  </dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Renewal model</dt>
                  <dd className="font-medium text-[#111114] dark:text-[#F4F4F8]">
                    Prepaid manual renewal
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* 5. INTEGRATIONS */}
          {activeSub === 'integrations' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  Integrations
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Read-only Google Drive API service account status used for syncing photographer folders.
                </p>
              </div>

              <div className="p-4 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    <HardDrive className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA]" aria-hidden="true" />
                    <span>Google Drive API</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                      driveStatus?.configured
                        ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                        : 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                    }`}
                  >
                    {driveStatus?.configured ? 'Connected' : 'Setup required'}
                  </span>
                </div>
                {driveStatus?.serviceAccountEmailMasked && (
                  <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                    Service account:{' '}
                    <span className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                      {driveStatus.serviceAccountEmailMasked}
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 6. ADVANCED SETTINGS */}
          {activeSub === 'advanced' && (
            <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
                  Advanced settings
                </h2>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                  Infrastructure runtime diagnostics without exposing server secrets or keys.
                </p>
              </div>

              <div className="rounded-[12px] border border-[#E5E5EC] dark:border-[#262730] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={techOpen}
                  onClick={() => setTechOpen((v) => !v)}
                  className="w-full px-4 py-3.5 bg-[#FAFAFC] dark:bg-[#111216] flex items-center justify-between text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#60606F]" aria-hidden="true" />
                    <span>Technical details</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#60606F] transition-transform duration-150 ${
                      techOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {techOpen && (
                  <dl className="p-4 space-y-2.5 text-[13.5px] bg-white dark:bg-[#17181E] border-t border-[#E5E5EC] dark:border-[#262730] pc-panel-enter">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-[#60606F] dark:text-[#A1A1B2]">Persistence mode</dt>
                      <dd className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                        {persistence?.mode || 'local_file'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-[#60606F] dark:text-[#A1A1B2]">Durable storage</dt>
                      <dd className="font-medium text-[#111114] dark:text-[#F4F4F8]">
                        {persistence?.persistent ? 'Persistent' : 'Local / Ephemeral'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-[#60606F] dark:text-[#A1A1B2]">Storage provider</dt>
                      <dd className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                        {persistence?.provider || 'filesystem'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Unsaved Changes Confirmation Modal */}
      {pendingSub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-settings-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111114]/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingSub(null);
          }}
        >
          <div className="pc-menu-pop w-full max-w-[400px] rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_24px_60px_rgba(17,17,20,0.22)] p-6 space-y-5">
            <div className="space-y-1.5">
              <h3
                id="unsaved-settings-title"
                className="text-[19px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
              >
                Discard unsaved changes?
              </h3>
              <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                You have unsaved edits in Platform settings. Switching sections will discard them.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingSub(null)}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={handleDiscardAndSwitch}
                className="h-11 px-4 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14px] font-semibold cursor-pointer"
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
