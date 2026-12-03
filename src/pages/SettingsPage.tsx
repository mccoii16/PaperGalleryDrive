import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  HardDrive,
  LogOut,
  Moon,
  Save,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getFirebaseProjectSummary } from '../lib/firebase';
import type { AppSettings } from '../types/gallery';

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    driveStatus,
    adminUser,
    signInAdmin,
    signOutCurrentAdmin,
    uiTheme,
    setUiTheme,
  } = useApp();

  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const fbSummary = getFirebaseProjectSummary();

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <div className="pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
          Studio Configuration &amp; Integrations
        </p>
        <h1 className="font-editorial text-4xl font-medium">Settings</h1>
      </div>

      <form onSubmit={handleSave} className="space-y-10">
        {/* 1. Business Branding & Social Links */}
        <section className="grid lg:grid-cols-12 gap-8 pb-10 border-b border-[#191919]/10 dark:border-white/10">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-editorial text-2xl font-medium">Business branding</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              Applied by default to newly created galleries, printable QR display cards, and public guest footers.
            </p>
          </div>

          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Business name</span>
              <input
                type="text"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Logo wordmark</span>
              <input
                type="text"
                value={form.logoText}
                onChange={(e) => setForm({ ...form, logoText: e.target.value })}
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
                placeholder="https://paperdreamscebu.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Facebook page</span>
              <input
                type="url"
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/paperdreamscebu"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Messenger booking link</span>
              <input
                type="url"
                value={form.messengerUrl}
                onChange={(e) => setForm({ ...form, messengerUrl: e.target.value })}
                placeholder="https://m.me/paperdreamscebu"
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
          </div>
        </section>

        {/* 2. Gallery Defaults & Custom Domain */}
        <section className="grid lg:grid-cols-12 gap-8 pb-10 border-b border-[#191919]/10 dark:border-white/10">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-editorial text-2xl font-medium">Delivery defaults &amp; domain</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              Configure default expiration (90 days recommended), download rules, and your custom domain for printed QR codes.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">Public Base URL (custom domain)</span>
                <input
                  type="url"
                  value={form.publicBaseUrl}
                  onChange={(e) => setForm({ ...form, publicBaseUrl: e.target.value })}
                  placeholder="https://gallery.paperdreamscebu.com"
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
                      className={`px-4 py-1.5 text-xs font-medium capitalize ${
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
                  Admin studio interface theme
                </span>
                <div className="inline-flex border border-[#191919]/12 dark:border-white/12 p-0.5 bg-white dark:bg-[#1A1918]">
                  <button
                    type="button"
                    onClick={() => setUiTheme('light')}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium ${
                      uiTheme === 'light'
                        ? 'bg-[#191919] text-[#F9F8F5]'
                        : 'text-[#6E6A67] dark:text-[#A9A4A0]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setUiTheme('dark')}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium ${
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
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Studio Settings'}
          </button>
        </div>
      </form>

      {/* 3. Google Drive & Firebase Infrastructure Status */}
      <section className="grid lg:grid-cols-2 gap-6 pt-4">
        {/* Google Drive Service Account Card */}
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#B98094]" />
              <h2 className="font-editorial text-2xl font-medium">Google Drive API v3</h2>
            </div>
            <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
              {driveStatus.configured ? 'Connected' : 'Setup required'}
            </span>
          </div>

          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
            {driveStatus.configured
              ? `Read-only service account active (${driveStatus.serviceAccountEmailMasked}).`
              : 'Server credentials (GOOGLE_SERVICE_ACCOUNT_EMAIL & GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) are not configured yet. Credentials remain strictly server-side and are never exposed to the browser.'}
          </p>

          <ol className="space-y-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0] list-decimal list-inside">
            {driveStatus.setupSteps.map((step, i) => (
              <li key={i} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </div>

        {/* Firebase Auth & Firestore Card */}
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#B98094]" />
                <h2 className="font-editorial text-2xl font-medium">Firebase Auth &amp; Firestore</h2>
              </div>
              <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0]">
                Provisioned
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#191919]/8 dark:border-white/8">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Firebase project</dt>
                <dd className="font-mono">{fbSummary.projectId}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#191919]/8 dark:border-white/8">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Firestore database</dt>
                <dd className="font-mono truncate max-w-[200px]">{fbSummary.firestoreDatabaseId}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Administrator session</dt>
                <dd className="font-medium">
                  {adminUser ? adminUser.email : 'Not signed in (Demo preview active)'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-2">
            {adminUser ? (
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#191919] dark:text-[#F5F3EF]">
                  <CheckCircle2 className="w-4 h-4 text-[#B98094]" /> Authenticated administrator
                </span>
                <button
                  type="button"
                  onClick={() => void signOutCurrentAdmin()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInAdmin()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Sign in with Google Admin Account
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
