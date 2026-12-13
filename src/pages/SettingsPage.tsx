import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Copy,
  HardDrive,
  Moon,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import type { AppSettings } from '../types/gallery';
import { formatAccessEndDate } from '../../shared/planCatalog';

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    driveStatus,
    driveAuthorizations,
    currentUser,
    userProfile,
    plan,
    entitlements,
    billing,
    uiTheme,
    toggleUiTheme,
    pushToast,
  } = useApp();

  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Settings · Piclaya';
  }, []);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleCopyShareEmail = async () => {
    if (!driveStatus.serviceAccountShareEmail) return;
    try {
      await navigator.clipboard.writeText(driveStatus.serviceAccountShareEmail);
      pushToast('Drive connector email copied.', 'success');
    } catch {
      pushToast('Copy failed — select and copy manually.', 'info');
    }
  };

  const verifiedFolders = driveAuthorizations.filter((a) => a.status === 'verified');

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Personal Studio Configuration &amp; Defaults
          </p>
          <h1 className="font-editorial text-4xl font-medium">Workspace Settings</h1>
        </div>
        <Link
          to="/account"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5"
        >
          <User className="w-3.5 h-3.5" /> Account &amp; Password
        </Link>
      </div>

      <form onSubmit={handleSave} className="space-y-10">
        {/* 1. Studio Branding & Social Links */}
        <section className="grid lg:grid-cols-12 gap-8 pb-10 border-b border-[#191919]/10 dark:border-white/10">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-editorial text-2xl font-medium">Your studio branding</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              Isolated to your workspace. Applied automatically to newly created galleries, printable QR display cards, and client footers.
            </p>
          </div>

          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Studio or business name</span>
              <input
                type="text"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                placeholder="e.g., Atelier Lumiere Photography"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Logo wordmark</span>
              <input
                type="text"
                value={form.logoText}
                onChange={(e) => setForm({ ...form, logoText: e.target.value })}
                placeholder="Displayed in gallery headers"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block sm:col-span-2 space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Studio logo image URL (optional)</span>
              <input
                type="url"
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="https://yourdomain.com/logo.png"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Contact email</span>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Website URL</span>
              <input
                type="url"
                value={form.websiteUrl}
                onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                placeholder="https://yourstudio.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Facebook / Social page</span>
              <input
                type="url"
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/yourstudio"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Messenger / Booking inquiry link</span>
              <input
                type="url"
                value={form.messengerUrl}
                onChange={(e) => setForm({ ...form, messengerUrl: e.target.value })}
                placeholder="https://m.me/yourstudio"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block sm:col-span-2 space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default branded footer message</span>
              <input
                type="text"
                value={form.footerMessage}
                onChange={(e) => setForm({ ...form, footerMessage: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <div className="sm:col-span-2 pt-2 space-y-2">
              <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.hidePlatformAttribution)}
                  disabled={!billing?.canRemoveAttribution}
                  onChange={(e) =>
                    setForm({ ...form, hidePlatformAttribution: e.target.checked })
                  }
                  className="accent-[#195451]"
                />
                <span>Remove &ldquo;Powered by Piclaya&rdquo; attribution on client galleries</span>
              </label>
              {!billing?.canRemoveAttribution && (
                <div className="p-3 border border-[#195451]/25 bg-[#FAF6EE] dark:bg-[#1A1918] text-xs text-[#142D2B] dark:text-[#F5F3EF] flex flex-wrap items-center justify-between gap-3">
                  <span>
                    Available on <strong>Freelancer (Pay ₱299 for one month)</strong> or per gallery
                    with a <strong>₱149 Event Pass</strong>.
                  </span>
                  <Link
                    to="/billing?package=freelancer&period=monthly&returnTo=%2Fsettings"
                    className="inline-flex items-center gap-1 font-medium text-[#B84634] underline underline-offset-4"
                  >
                    Upgrade to Freelancer <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. Gallery Defaults & Typography */}
        <section className="grid lg:grid-cols-12 gap-8 pb-10 border-b border-[#191919]/10 dark:border-white/10">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-editorial text-2xl font-medium">Gallery defaults &amp; appearance</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              Choose default colors, typography, expiration window, and download permissions for newly created galleries.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Public Base URL (optional custom domain)</span>
                <input
                  type="url"
                  value={form.publicBaseUrl}
                  onChange={(e) => setForm({ ...form, publicBaseUrl: e.target.value })}
                  placeholder="https://galleries.yourstudio.com"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default expiration (days)</span>
                <input
                  type="number"
                  min={7}
                  max={3650}
                  value={form.defaultExpirationDays}
                  onChange={(e) =>
                    setForm({ ...form, defaultExpirationDays: Number(e.target.value) || 90 })
                  }
                  className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default heading font</span>
                <select
                  value={form.defaultHeadingFont || 'Cormorant Garamond'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultHeadingFont: e.target.value as 'Cormorant Garamond' | 'Manrope',
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                >
                  <option value="Cormorant Garamond">Cormorant Garamond (Editorial Serif)</option>
                  <option value="Manrope">Manrope (Contemporary Sans)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default body font</span>
                <select
                  value={form.defaultBodyFont || 'Manrope'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultBodyFont: e.target.value as 'Manrope' | 'Cormorant Garamond',
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                >
                  <option value="Manrope">Manrope</option>
                  <option value="Cormorant Garamond">Cormorant Garamond</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default canvas background</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.defaultBackgroundColor || '#F9F8F5'}
                    onChange={(e) => setForm({ ...form, defaultBackgroundColor: e.target.value })}
                    className="w-12 h-10 border border-[#191919]/12 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={form.defaultBackgroundColor || '#F9F8F5'}
                    onChange={(e) => setForm({ ...form, defaultBackgroundColor: e.target.value })}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Default accent color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.defaultAccentColor || '#B98094'}
                    onChange={(e) => setForm({ ...form, defaultAccentColor: e.target.value })}
                    className="w-12 h-10 border border-[#191919]/12 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={form.defaultAccentColor || '#B98094'}
                    onChange={(e) => setForm({ ...form, defaultAccentColor: e.target.value })}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
                  />
                </div>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] block">
                  Default client gallery theme
                </span>
                <div className="inline-flex border border-[#191919]/12 dark:border-white/12 p-0.5 bg-white dark:bg-[#1A1918]">
                  {(['light', 'dark'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setForm({ ...form, defaultTheme: t })}
                      className={`px-4 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        form.defaultTheme === t
                          ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                          : 'text-[#6E6A67] dark:text-[#A9A4A0]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] block">
                  Studio dashboard interface theme
                </span>
                <div className="inline-flex border border-[#191919]/12 dark:border-white/12 p-0.5 bg-white dark:bg-[#1A1918]">
                  <button
                    type="button"
                    onClick={() => {
                      if (uiTheme !== 'light') toggleUiTheme();
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium cursor-pointer ${
                      uiTheme === 'light'
                        ? 'bg-[#191919] text-[#F9F8F5]'
                        : 'text-[#6E6A67] dark:text-[#A9A4A0]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (uiTheme !== 'dark') toggleUiTheme();
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium cursor-pointer ${
                      uiTheme === 'dark'
                        ? 'bg-[#F5F3EF] text-[#191919]'
                        : 'text-[#6E6A67] dark:text-[#A9A4A0]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" /> Dark
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.defaultAllowIndividualDownload}
                  onChange={(e) =>
                    setForm({ ...form, defaultAllowIndividualDownload: e.target.checked })
                  }
                  className="accent-[#191919]"
                />
                <span>Allow individual original downloads by default</span>
              </label>

              <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.defaultAllowBulkDownload}
                  onChange={(e) =>
                    setForm({ ...form, defaultAllowBulkDownload: e.target.checked })
                  }
                  className="accent-[#191919]"
                />
                <span>Allow bulk ZIP downloads by default</span>
              </label>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Workspace Settings'}
          </button>
        </div>
      </form>

      {/* 3. Early Access Plan & Google Drive Connection */}
      <section className="grid lg:grid-cols-2 gap-6 pt-4">
        {/* Google Drive Connection Card */}
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#B98094]" />
              <h2 className="font-editorial text-2xl font-medium">Google Drive Connection</h2>
            </div>
            <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
              {driveStatus.configured ? 'Ready' : 'Setup required'}
            </span>
          </div>

          {driveStatus.configured && driveStatus.serviceAccountShareEmail ? (
            <div className="space-y-2">
              <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
                Set any Google Drive folder to <strong>Anyone with the link → Viewer</strong> and paste its URL when creating a gallery. Prefer keeping folders restricted? Share as Viewer with this read-only connector email:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 text-xs font-mono bg-[#F9F8F5] dark:bg-[#141413] border border-[#191919]/10 dark:border-white/10 truncate">
                  {driveStatus.serviceAccountShareEmail}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyShareEmail()}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#191919]/15 dark:border-white/15 hover:border-[#191919] dark:hover:border-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              Server credentials (GOOGLE_SERVICE_ACCOUNT_EMAIL &amp; GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) are not configured yet.
            </p>
          )}

          {verifiedFolders.length > 0 && (
            <div className="pt-2 border-t border-[#191919]/8 dark:border-white/8 space-y-2">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#6E6A67] dark:text-[#A9A4A0]">
                Connected folders ({verifiedFolders.length})
              </p>
              <ul className="space-y-1.5 text-xs">
                {verifiedFolders.map((folder) => (
                  <li key={folder.folderId} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B98094] shrink-0" />
                      <span className="truncate">{folder.folderName || folder.folderId}</span>
                    </span>
                    <span className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] shrink-0">
                      {folder.verifiedVia === 'drive_owner_email'
                        ? 'Owner email'
                        : folder.verifiedVia === 'viewer_link'
                          ? 'Viewer link'
                          : 'Connected'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Plan & Entitlements Card */}
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#195451] dark:text-[#9FD1CD]" />
                <h2 className="font-editorial text-2xl font-medium">
                  {billing?.effectivePlanName || plan?.name || 'Free'}
                </h2>
              </div>
              <span className="text-[11px] uppercase tracking-[0.14em] px-2.5 py-1 border border-[#195451]/35 text-[#195451] dark:text-[#9FD1CD]">
                {billing?.paidThroughAt
                  ? `Active through ${formatAccessEndDate(billing.paidThroughAt)}`
                  : billing?.isGrandfatheredEarlyAccess
                    ? 'Early Access'
                    : 'No card required'}
              </span>
            </div>

            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              {billing?.activeGalleriesLimit !== null && billing?.activeGalleriesLimit !== undefined
                ? `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries used. Drafts and archived galleries do not count.`
                : plan?.description ||
                  'Your grandfathered Early Access workspace stays active with unlimited galleries.'}
            </p>

            <dl className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="py-1.5 border-b border-[#191919]/8 dark:border-white/8">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Active gallery limit</dt>
                <dd className="font-medium mt-0.5 tabular-nums">
                  {billing?.activeGalleriesLimit === null
                    ? 'Unlimited'
                    : billing?.activeGalleriesLimit ?? entitlements?.maxGalleries ?? 3}
                </dd>
              </div>
              <div className="py-1.5 border-b border-[#191919]/8 dark:border-white/8">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Renewal mode</dt>
                <dd className="font-medium mt-0.5">
                  {billing?.paidThroughAt ? 'Prepaid · Manual renewal' : 'Free · No card'}
                </dd>
              </div>
              <div className="py-1.5">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">White-label branding</dt>
                <dd className="font-medium mt-0.5">
                  {billing?.canRemoveAttribution ? 'Included' : 'Freelancer / Event Pass'}
                </dd>
              </div>
              <div className="py-1.5">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Signed-in account</dt>
                <dd className="font-medium mt-0.5 truncate">
                  {userProfile?.email || currentUser?.email || '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-3 border-t border-[#191919]/8 dark:border-white/8 flex items-center justify-between gap-3">
            <span className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0]">
              Prepaid PHP upgrades via PayMongo
            </span>
            <Link
              to="/billing"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#195451] text-[#FFFAF6] hover:bg-[#144340] transition-colors whitespace-nowrap"
            >
              Manage Billing <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
