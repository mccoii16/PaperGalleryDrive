import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Palette,
  RotateCcw,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  AccountBrandKit,
  BrandAccentTargets,
  GalleryBrandingConfig,
  GalleryDesignConfig,
  GalleryRecord,
} from '../../types/gallery';
import {
  BRAND_ALIGNMENT_OPTIONS,
  BRAND_COVER_PLACEMENT_OPTIONS,
  BRAND_CREDIT_PLACEMENT_OPTIONS,
  BRAND_CREDIT_PREFIX_OPTIONS,
  BRAND_DISPLAY_MODE_OPTIONS,
  BRAND_LOGO_SIZE_PRESETS,
  BRAND_LOGO_VARIANT_OPTIONS,
  buildGalleryBrandingPatchFromBrandKit,
  isAccountBrandKitConfigured,
  normalizeBrandingConfig,
  validateSafeBrandWebsiteUrl,
} from '../../utils/brandingEngine';
import { STUDIO_ACCENT_SWATCHES } from '../../utils/galleryDesignStudio';
import {
  ColorSwatchField,
  CompactSlider,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';
import { BrandingLogoUploader } from './BrandingLogoUploader';

interface BrandingPanelProps {
  gallery: GalleryRecord;
  draftConfig: GalleryDesignConfig;
  accountBrandKit?: AccountBrandKit | null;
  canRemoveAttributionForGallery: boolean;
  isPublicBetaMode: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

type BrandingGroupId = 'identity' | 'logo' | 'placement' | 'credit' | 'colors' | 'website';

const INPUT_CLASS =
  'w-full h-8 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors';

const TEXTAREA_CLASS =
  'w-full p-2.5 rounded-[7px] text-[12px] leading-relaxed bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors resize-y';

function SubGroup({
  id,
  title,
  icon: Icon,
  badge,
  isOpen,
  onToggle,
  children,
}: {
  id: BrandingGroupId;
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid={`branding-group-${id}`}
      className="rounded-[9px] border border-[#E8E8F0] dark:border-[#242530] bg-white dark:bg-[#16171E] overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAFD] dark:hover:bg-[#1C1D26] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[#7020F8] shrink-0" strokeWidth={1.85} />
          <span className="text-[12px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
            {title}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span className="text-[10px] font-medium text-[#7020F8] dark:text-[#B48BFF]">
              {badge}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#6E6E7D] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
      {isOpen && (
        <div className="px-3 pb-3 pt-1.5 space-y-3 border-t border-[#F0F0F5] dark:border-[#22232D]">
          {children}
        </div>
      )}
    </div>
  );
}

export function BrandingPanel({
  gallery,
  draftConfig,
  accountBrandKit,
  canRemoveAttributionForGallery,
  isPublicBetaMode,
  getAuthHeaders,
  onPatchConfig,
  onNotify,
}: BrandingPanelProps) {
  // Keep primary group open and advanced sub-groups collapsed by default
  const [openGroups, setOpenGroups] = useState<Record<BrandingGroupId, boolean>>({
    identity: true,
    logo: false,
    placement: false,
    credit: false,
    colors: false,
    website: false,
  });

  const [websiteDraft, setWebsiteDraft] = useState<string | null>(null);
  const [creditUrlDraft, setCreditUrlDraft] = useState<string | null>(null);

  const branding = useMemo(() => normalizeBrandingConfig(draftConfig), [draftConfig]);
  const hasBrandKit = useMemo(
    () => isAccountBrandKitConfigured(accountBrandKit),
    [accountBrandKit],
  );

  const toggleGroup = (id: BrandingGroupId) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const patchBranding = (
    updates: Partial<GalleryBrandingConfig>,
    extraConfig?: Partial<GalleryDesignConfig>,
  ) => {
    const nextBranding: GalleryBrandingConfig = {
      ...branding,
      ...updates,
      sourceMode: updates.sourceMode ?? 'custom',
    };
    const nextConfigPatch: Partial<GalleryDesignConfig> = {
      ...extraConfig,
      branding: nextBranding,
      showBranding: nextBranding.enabled,
    };
    if (updates.businessName !== undefined) {
      nextConfigPatch.businessName = updates.businessName;
      nextConfigPatch.logoText = updates.businessName;
    }
    if (updates.lightLogo !== undefined || updates.darkLogo !== undefined) {
      nextConfigPatch.logoUrl =
        nextBranding.lightLogo?.url || nextBranding.darkLogo?.url || '';
    }
    if (updates.websiteUrl !== undefined) {
      nextConfigPatch.websiteUrl = updates.websiteUrl || '';
    }
    onPatchConfig(nextConfigPatch);
  };

  const handleApplyBrandKit = (isReset = false) => {
    if (!accountBrandKit || !hasBrandKit) {
      onNotify('Set up your Brand Kit in Settings first.', 'info');
      return;
    }
    const patch = buildGalleryBrandingPatchFromBrandKit(accountBrandKit, draftConfig);
    onPatchConfig(patch);
    setWebsiteDraft(null);
    setCreditUrlDraft(null);
    onNotify(
      isReset
        ? 'Reset this gallery’s branding to your Account Brand Kit.'
        : 'Applied your Brand Kit to this gallery.',
      'success',
    );
  };

  const handleCustomizeForGallery = () => {
    patchBranding({ sourceMode: 'custom' });
    onNotify('Customized branding unlocked for this gallery only.', 'info');
  };

  const handleAccentTargetToggle = (key: keyof BrandAccentTargets, checked: boolean) => {
    patchBranding({
      brandAccentTargets: {
        ...branding.brandAccentTargets,
        [key]: checked,
      },
    });
  };

  const currentWebsiteInput = websiteDraft ?? branding.websiteUrl ?? '';
  const websiteValidation = validateSafeBrandWebsiteUrl(currentWebsiteInput);

  const currentCreditUrlInput = creditUrlDraft ?? branding.creditWebsiteUrl ?? '';
  const creditUrlValidation = validateSafeBrandWebsiteUrl(currentCreditUrlInput);

  const hasAnyLogo = Boolean(branding.lightLogo?.url || branding.darkLogo?.url);

  return (
    <div data-testid="branding-panel" className="space-y-3">
      {/* Reusable Account Brand Kit Actions */}
      <div
        data-testid="brand-kit-actions"
        className="p-2.5 rounded-[9px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
            Account Brand Kit
          </span>
          <Link
            to="/settings?section=studio"
            className="text-[10.5px] font-medium text-[#7020F8] dark:text-[#B48BFF] hover:underline"
          >
            {hasBrandKit ? 'Edit kit' : 'Set up kit'}
          </Link>
        </div>

        {hasBrandKit ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="apply-brand-kit-btn"
                onClick={() => handleApplyBrandKit(false)}
                className="flex-1 min-w-[120px] h-7.5 px-2.5 rounded-[7px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Apply My Brand Kit
              </button>
              {branding.sourceMode === 'brand-kit' ? (
                <button
                  type="button"
                  data-testid="customize-gallery-brand-btn"
                  onClick={handleCustomizeForGallery}
                  className="h-7.5 px-2.5 rounded-[7px] border border-[#DCDCE6] dark:border-[#2F303E] text-[11px] font-medium text-[#2E2E3A] dark:text-[#E2E2EC] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
                >
                  Customize
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="reset-brand-kit-btn"
                  onClick={() => handleApplyBrandKit(true)}
                  className="h-7.5 px-2.5 rounded-[7px] border border-[#DCDCE6] dark:border-[#2F303E] text-[11px] font-medium inline-flex items-center gap-1 text-[#2E2E3A] dark:text-[#E2E2EC] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset to Kit</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#707080] dark:text-[#9696A8] leading-relaxed">
              Copied into this gallery only — future Brand Kit updates will never alter published
              galleries.
            </p>
          </div>
        ) : (
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            Save your studio name, light &amp; dark logos, and website once in Settings to reuse
            across any gallery in one click.
          </p>
        )}
      </div>

      {/* 1. BRAND IDENTITY */}
      <SubGroup
        id="identity"
        title="Brand Identity"
        icon={Sparkles}
        badge={branding.enabled ? 'On' : 'Off'}
        isOpen={openGroups.identity}
        onToggle={() => toggleGroup('identity')}
      >
        <ToggleRow
          label="Enable photographer branding"
          description="Display your studio name, logo, and credits in this client gallery."
          checked={branding.enabled}
          onChange={(enabled) => patchBranding({ enabled })}
        />

        <label className="block space-y-1">
          <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Studio / business name
          </span>
          <input
            type="text"
            value={branding.businessName}
            maxLength={100}
            onChange={(e) => patchBranding({ businessName: e.target.value })}
            placeholder="e.g. Atelier Solis Photography"
            className={INPUT_CLASS}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Tagline (optional)
          </span>
          <input
            type="text"
            value={branding.tagline || ''}
            maxLength={140}
            onChange={(e) => patchBranding({ tagline: e.target.value })}
            placeholder="Fine art wedding & editorial photography"
            className={INPUT_CLASS}
          />
        </label>

        <SegmentedControl
          label="Display mode"
          value={branding.displayMode}
          disabled={!branding.enabled}
          proportional
          onChange={(displayMode) => patchBranding({ displayMode })}
          options={BRAND_DISPLAY_MODE_OPTIONS}
        />

        {branding.enabled && branding.displayMode === 'logo-only' && !hasAnyLogo && (
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            No logo uploaded yet — your business name will display gracefully until you upload a
            logo.
          </p>
        )}

        <label className="block space-y-1 pt-1">
          <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Welcome message
          </span>
          <textarea
            rows={2}
            value={draftConfig.welcomeMessage}
            onChange={(e) => onPatchConfig({ welcomeMessage: e.target.value })}
            placeholder="Share a welcoming note for your guests…"
            className={TEXTAREA_CLASS}
          />
        </label>
      </SubGroup>

      {/* 2. LOGO */}
      <SubGroup
        id="logo"
        title="Logo"
        icon={ImageIcon}
        badge={hasAnyLogo ? `${branding.logoWidthPx}px` : undefined}
        isOpen={openGroups.logo}
        onToggle={() => toggleGroup('logo')}
      >
        <BrandingLogoUploader
          label="Logo for light backgrounds"
          description="Dark-ink logo shown on bright gallery themes and light covers."
          variantHint="light"
          value={branding.lightLogo}
          disabled={!branding.enabled}
          compact
          getAuthHeaders={getAuthHeaders}
          onChange={(lightLogo) => patchBranding({ lightLogo })}
          onNotify={onNotify}
        />

        <BrandingLogoUploader
          label="Logo for dark backgrounds"
          description="White or light-ink logo shown on dark themes and dark photography covers."
          variantHint="dark"
          value={branding.darkLogo}
          disabled={!branding.enabled}
          compact
          getAuthHeaders={getAuthHeaders}
          onChange={(darkLogo) => patchBranding({ darkLogo })}
          onNotify={onNotify}
        />

        <SegmentedControl
          label="Logo variant selection"
          value={branding.logoVariantMode}
          disabled={!branding.enabled || !hasAnyLogo}
          onChange={(logoVariantMode) => patchBranding({ logoVariantMode })}
          options={BRAND_LOGO_VARIANT_OPTIONS}
        />

        <SegmentedControl
          label="Logo size preset"
          value={branding.logoSizePreset}
          disabled={!branding.enabled || !hasAnyLogo}
          proportional
          onChange={(logoSizePreset) => {
            const preset = BRAND_LOGO_SIZE_PRESETS.find((p) => p.value === logoSizePreset);
            patchBranding({
              logoSizePreset,
              logoWidthPx:
                logoSizePreset === 'custom'
                  ? branding.logoWidthPx
                  : preset?.widthPx || branding.logoWidthPx,
            });
          }}
          options={BRAND_LOGO_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
        />

        <CompactSlider
          label="Desktop logo width"
          value={branding.logoWidthPx}
          min={40}
          max={240}
          step={4}
          valueLabel={`${branding.logoWidthPx}px`}
          disabled={!branding.enabled || !hasAnyLogo}
          onChange={(logoWidthPx) =>
            patchBranding({ logoSizePreset: 'custom', logoWidthPx })
          }
        />

        <ToggleRow
          label="Custom mobile logo size"
          description="Override automatic mobile scaling independently."
          checked={branding.mobileLogoWidthPx !== undefined}
          disabled={!branding.enabled || !hasAnyLogo}
          onChange={(enabled) =>
            patchBranding({
              mobileLogoWidthPx: enabled
                ? Math.max(32, Math.min(180, Math.round(branding.logoWidthPx * 0.72)))
                : undefined,
            })
          }
        />

        {branding.mobileLogoWidthPx !== undefined && (
          <CompactSlider
            label="Mobile logo width"
            value={branding.mobileLogoWidthPx}
            min={32}
            max={180}
            step={4}
            valueLabel={`${branding.mobileLogoWidthPx}px`}
            disabled={!branding.enabled || !hasAnyLogo}
            onChange={(mobileLogoWidthPx) => patchBranding({ mobileLogoWidthPx })}
          />
        )}
      </SubGroup>

      {/* 3. PLACEMENT */}
      <SubGroup
        id="placement"
        title="Placement"
        icon={LayoutTemplate}
        isOpen={openGroups.placement}
        onToggle={() => toggleGroup('placement')}
      >
        <div className="space-y-2">
          <ToggleRow
            label="Show in gallery navigation"
            checked={branding.showInNav}
            disabled={!branding.enabled}
            onChange={(showInNav) => patchBranding({ showInNav })}
          />
          {branding.showInNav && (
            <SegmentedControl
              label="Navigation alignment"
              value={branding.navAlignment}
              disabled={!branding.enabled}
              onChange={(navAlignment) => patchBranding({ navAlignment })}
              options={BRAND_ALIGNMENT_OPTIONS}
            />
          )}
        </div>

        <div className="pt-2.5 border-t border-[#F0F0F5] dark:border-[#22232D] space-y-2">
          <ToggleRow
            label="Show on gallery cover"
            description="Positions your mark cleanly without overlapping cover titles."
            checked={branding.showInCover}
            disabled={!branding.enabled}
            onChange={(showInCover) => patchBranding({ showInCover })}
          />
          {branding.showInCover && (
            <>
              <SegmentedControl
                label="Cover position"
                value={branding.coverPlacement}
                disabled={!branding.enabled}
                proportional
                onChange={(coverPlacement) => patchBranding({ coverPlacement })}
                options={BRAND_COVER_PLACEMENT_OPTIONS}
              />
              {branding.coverPlacement !== 'hidden' && (
                <SegmentedControl
                  label="Cover alignment"
                  value={branding.coverAlignment}
                  disabled={!branding.enabled}
                  onChange={(coverAlignment) => patchBranding({ coverAlignment })}
                  options={BRAND_ALIGNMENT_OPTIONS}
                />
              )}
            </>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#F0F0F5] dark:border-[#22232D] space-y-2">
          <ToggleRow
            label="Show in gallery footer"
            checked={branding.showInFooter}
            disabled={!branding.enabled}
            onChange={(showInFooter) => patchBranding({ showInFooter })}
          />
          {branding.showInFooter && (
            <SegmentedControl
              label="Footer alignment"
              value={branding.footerAlignment}
              disabled={!branding.enabled}
              onChange={(footerAlignment) => patchBranding({ footerAlignment })}
              options={BRAND_ALIGNMENT_OPTIONS}
            />
          )}
        </div>
      </SubGroup>

      {/* 4. PHOTOGRAPHER CREDIT */}
      <SubGroup
        id="credit"
        title="Photographer Credit"
        icon={UserCheck}
        badge={branding.creditEnabled ? 'On' : undefined}
        isOpen={openGroups.credit}
        onToggle={() => toggleGroup('credit')}
      >
        <ToggleRow
          label="Enable photographer credit"
          description="Adds a subtle editorial credit line inherited from your gallery typography."
          checked={branding.creditEnabled}
          disabled={!branding.enabled}
          onChange={(creditEnabled) => patchBranding({ creditEnabled })}
        />

        {branding.creditEnabled && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                Credit prefix
              </span>
              <select
                value={branding.creditPrefixPreset}
                disabled={!branding.enabled}
                onChange={(e) =>
                  patchBranding({
                    creditPrefixPreset: e.target.value as GalleryBrandingConfig['creditPrefixPreset'],
                  })
                }
                className={INPUT_CLASS}
              >
                {BRAND_CREDIT_PREFIX_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {branding.creditPrefixPreset === 'custom' && (
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Custom prefix
                </span>
                <input
                  type="text"
                  value={branding.creditCustomPrefix || ''}
                  maxLength={48}
                  disabled={!branding.enabled}
                  onChange={(e) => patchBranding({ creditCustomPrefix: e.target.value })}
                  placeholder="e.g. Photographed with love by"
                  className={INPUT_CLASS}
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                Photographer / business name
              </span>
              <input
                type="text"
                value={branding.creditName ?? branding.businessName}
                maxLength={100}
                disabled={!branding.enabled}
                onChange={(e) => patchBranding({ creditName: e.target.value })}
                placeholder="Defaults to your business name"
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                Optional credit link
              </span>
              <input
                type="url"
                value={currentCreditUrlInput}
                disabled={!branding.enabled}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreditUrlDraft(val);
                  const check = validateSafeBrandWebsiteUrl(val);
                  if (check.valid) {
                    patchBranding({ creditWebsiteUrl: check.normalized || undefined });
                  }
                }}
                onBlur={() => {
                  if (creditUrlValidation.valid) setCreditUrlDraft(null);
                }}
                placeholder="https://yourportfolio.com"
                className={INPUT_CLASS}
              />
              {!creditUrlValidation.valid && (
                <span className="block text-[10.5px] text-red-600 dark:text-red-400">
                  {creditUrlValidation.error}
                </span>
              )}
            </label>

            <SegmentedControl
              label="Credit placement"
              value={branding.creditPlacement}
              disabled={!branding.enabled}
              proportional
              onChange={(creditPlacement) => patchBranding({ creditPlacement })}
              options={BRAND_CREDIT_PLACEMENT_OPTIONS}
            />
          </div>
        )}
      </SubGroup>

      {/* 5. BRAND COLORS */}
      <SubGroup
        id="colors"
        title="Brand Colors"
        icon={Palette}
        badge={branding.useBrandAccentColor ? 'Custom' : 'Theme'}
        isOpen={openGroups.colors}
        onToggle={() => toggleGroup('colors')}
      >
        <SegmentedControl
          label="Brand accent mode"
          value={branding.useBrandAccentColor ? 'custom' : 'theme'}
          disabled={!branding.enabled}
          onChange={(mode) => {
            if (mode === 'theme') {
              patchBranding({ useBrandAccentColor: false });
            } else {
              patchBranding({
                useBrandAccentColor: true,
                brandAccentColor: branding.brandAccentColor || draftConfig.accentColor || '#7020F8',
              });
            }
          }}
          options={[
            { value: 'theme', label: 'Theme default' },
            { value: 'custom', label: 'Custom brand accent' },
          ]}
        />

        {branding.useBrandAccentColor && (
          <div className="space-y-3">
            <ColorSwatchField
              label="Brand accent color"
              value={branding.brandAccentColor || draftConfig.accentColor || '#7020F8'}
              swatches={STUDIO_ACCENT_SWATCHES}
              disabled={!branding.enabled}
              onChange={(brandAccentColor) =>
                patchBranding({ useBrandAccentColor: true, brandAccentColor })
              }
            />

            <div className="space-y-2 pt-1">
              <span className="block text-[11px] font-semibold text-[#5C5C6B] dark:text-[#A1A1B2]">
                Apply accent to
              </span>
              <ToggleRow
                label="Active collection indicators"
                checked={branding.brandAccentTargets.activeCollection}
                disabled={!branding.enabled}
                onChange={(v) => handleAccentTargetToggle('activeCollection', v)}
              />
              <ToggleRow
                label="Gallery buttons"
                checked={branding.brandAccentTargets.buttons}
                disabled={!branding.enabled}
                onChange={(v) => handleAccentTargetToggle('buttons', v)}
              />
              <ToggleRow
                label="Links"
                checked={branding.brandAccentTargets.links}
                disabled={!branding.enabled}
                onChange={(v) => handleAccentTargetToggle('links', v)}
              />
              <ToggleRow
                label="Selected states"
                checked={branding.brandAccentTargets.selectedStates}
                disabled={!branding.enabled}
                onChange={(v) => handleAccentTargetToggle('selectedStates', v)}
              />
              <ToggleRow
                label="Decorative accents"
                checked={branding.brandAccentTargets.decorativeAccents}
                disabled={!branding.enabled}
                onChange={(v) => handleAccentTargetToggle('decorativeAccents', v)}
              />
            </div>

            <button
              type="button"
              onClick={() => patchBranding({ useBrandAccentColor: false })}
              className="w-full h-7.5 rounded-[7px] border border-[#DCDCE6] dark:border-[#2F303E] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 text-[#5C5C6B] dark:text-[#A1A1B2] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset to theme colors</span>
            </button>
          </div>
        )}
      </SubGroup>

      {/* 6. WEBSITE */}
      <SubGroup
        id="website"
        title="Website"
        icon={Globe}
        badge={branding.websiteLinkEnabled && branding.websiteUrl ? 'Linked' : undefined}
        isOpen={openGroups.website}
        onToggle={() => toggleGroup('website')}
      >
        <ToggleRow
          label="Link logo & name to website"
          description="Clicking your photographer logo or business name opens your website."
          checked={branding.websiteLinkEnabled}
          disabled={!branding.enabled}
          onChange={(websiteLinkEnabled) => patchBranding({ websiteLinkEnabled })}
        />

        <label className="block space-y-1">
          <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Website URL
          </span>
          <input
            type="url"
            value={currentWebsiteInput}
            disabled={!branding.enabled}
            onChange={(e) => {
              const val = e.target.value;
              setWebsiteDraft(val);
              const check = validateSafeBrandWebsiteUrl(val);
              if (check.valid) {
                patchBranding({
                  websiteUrl: check.normalized || undefined,
                  websiteLinkEnabled: Boolean(check.normalized) ? branding.websiteLinkEnabled : false,
                });
              }
            }}
            onBlur={() => {
              if (websiteValidation.valid) setWebsiteDraft(null);
            }}
            placeholder="https://yourstudio.com"
            className={INPUT_CLASS}
          />
          {!websiteValidation.valid && (
            <span className="block text-[10.5px] text-red-600 dark:text-red-400">
              {websiteValidation.error}
            </span>
          )}
        </label>

        <ToggleRow
          label="Open in new tab"
          checked={branding.websiteOpenInNewTab}
          disabled={!branding.enabled || !branding.websiteLinkEnabled}
          onChange={(websiteOpenInNewTab) => patchBranding({ websiteOpenInNewTab })}
        />
      </SubGroup>

      {/* Preserved Existing White-Label Attribution (no plan/entitlement changes) */}
      {(!isPublicBetaMode || canRemoveAttributionForGallery) && (
        <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
              White-label attribution
            </span>
            <span className="text-[10.5px] font-medium text-[#7020F8] dark:text-[#B388FF]">
              {canRemoveAttributionForGallery ? 'Unlocked' : 'Freelancer'}
            </span>
          </div>

          <ToggleRow
            label="Remove Piclaya attribution"
            description="Hides the Delivered with Piclaya footer badge on the live gallery."
            checked={Boolean(draftConfig.hidePlatformAttribution)}
            onChange={(hidePlatformAttribution) =>
              onPatchConfig({ hidePlatformAttribution })
            }
          />

          {!canRemoveAttributionForGallery && (
            <div className="p-2.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] space-y-2">
              <p className="text-[11px] text-[#5C5C6B] dark:text-[#A1A1B2] leading-relaxed">
                Your draft preference is saved. Upgrade to Freelancer or add an Event Pass to
                remove attribution on the live guest page.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Link
                  to={`/billing?package=freelancer&period=monthly&returnTo=${encodeURIComponent(
                    `/editor/${gallery.id}?tab=branding`,
                  )}`}
                  className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold rounded-[6px] bg-[#7020F8] text-white hover:bg-[#5B15D6]"
                >
                  Freelancer · ₱299/mo
                </Link>
                <Link
                  to={`/billing?package=event-pass&galleryId=${encodeURIComponent(
                    gallery.id,
                  )}&returnTo=${encodeURIComponent(
                    `/editor/${gallery.id}?tab=branding`,
                  )}`}
                  className="inline-flex items-center px-2.5 py-1 text-[11px] font-medium rounded-[6px] border border-[#DCDCE6] dark:border-[#2F303E] text-[#111114] dark:text-[#F4F4F8]"
                >
                  ₱149 Event Pass
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
