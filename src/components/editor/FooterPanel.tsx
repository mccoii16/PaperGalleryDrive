import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Check,
  ChevronDown,
  Copyright,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  LayoutTemplate,
  MessageSquareQuote,
  MousePointerClick,
  Palette,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AccountBrandKit,
  BrandAlignment,
  FooterActionButtonConfig,
  FooterActionType,
  FooterBackgroundMode,
  FooterBackToTopPlacement,
  FooterBackToTopStyle,
  FooterButtonColorMode,
  FooterButtonCorner,
  FooterButtonSize,
  FooterButtonStyle,
  FooterClosingMessagePreset,
  FooterContentWidth,
  FooterDividerStyle,
  FooterLayoutStyle,
  FooterSocialIconSize,
  FooterSocialIconStyle,
  FooterSocialLinkItem,
  FooterSocialPlatform,
  FooterSpacingPreset,
  GalleryDesignConfig,
  GalleryFooterConfig,
} from '../../types/gallery';
import {
  buildGalleryFooterPatchFromBrandKit,
  buildResetFooterPatch,
  FOOTER_ACTION_LABEL_PRESETS,
  FOOTER_ACTION_TYPES,
  FOOTER_CLOSING_MESSAGE_PRESETS,
  FOOTER_LAYOUT_OPTIONS,
  FOOTER_SOCIAL_PLATFORMS,
  hasStorytellingClosingMessage,
  isAccountFooterDefaultsConfigured,
  MAX_FOOTER_SOCIAL_LINKS,
  normalizeFooterConfig,
  resolveFooterActionDestination,
  resolveFooterCopyrightText,
  validateSafeFooterWebUrl,
} from '../../utils/footerEngine';
import { normalizeBrandingConfig } from '../../utils/brandingEngine';
import {
  STUDIO_ACCENT_SWATCHES,
  STUDIO_DARK_CANVAS_SWATCHES,
  STUDIO_INK_SWATCHES,
  STUDIO_LIGHT_CANVAS_SWATCHES,
} from '../../utils/galleryDesignStudio';
import {
  ColorSwatchField,
  CompactSlider,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';
import { FooterSocialPlatformIcon } from '../gallery/FooterSocialIcons';

interface FooterPanelProps {
  draftConfig: GalleryDesignConfig;
  accountBrandKit?: AccountBrandKit | null;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onOpenBranding?: () => void;
  onScrollToFooter?: () => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

type FooterGroupId =
  | 'layout'
  | 'closing'
  | 'social'
  | 'actions'
  | 'copyright'
  | 'appearance'
  | 'backToTop';

const INPUT_CLASS =
  'w-full h-8 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors';

const TEXTAREA_CLASS =
  'w-full p-2.5 rounded-[7px] text-[12px] leading-relaxed bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors resize-y';

const FOOTER_BG_SWATCHES = [
  ...STUDIO_LIGHT_CANVAS_SWATCHES.slice(0, 3),
  ...STUDIO_DARK_CANVAS_SWATCHES.slice(0, 3),
];

function FooterLayoutDiagram({ layout }: { layout: FooterLayoutStyle }) {
  if (layout === 'minimal') {
    return (
      <svg viewBox="0 0 92 48" className="w-full h-[44px]" fill="none" aria-hidden="true">
        <line x1="6" y1="6" x2="86" y2="6" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
        <rect x="31" y="13" width="30" height="5" rx="2.5" className="fill-current opacity-46" />
        <circle cx="38" cy="26" r="2.6" className="fill-current opacity-34" />
        <circle cx="46" cy="26" r="2.6" className="fill-current opacity-34" />
        <circle cx="54" cy="26" r="2.6" className="fill-current opacity-34" />
        <rect x="27" y="35" width="38" height="3" rx="1.5" className="fill-current opacity-24" />
      </svg>
    );
  }

  if (layout === 'signature') {
    return (
      <svg viewBox="0 0 92 48" className="w-full h-[44px]" fill="none" aria-hidden="true">
        <line x1="6" y1="5" x2="86" y2="5" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
        <rect x="33" y="9" width="26" height="4.5" rx="2" className="fill-current opacity-48" />
        <rect x="21" y="16.5" width="50" height="3" rx="1.5" className="fill-current opacity-28" />
        <rect x="27" y="21.5" width="38" height="2.5" rx="1.25" className="fill-current opacity-22" />
        <rect x="25" y="27.5" width="20" height="7" rx="3" className="fill-current opacity-52" />
        <rect x="48" y="27.5" width="19" height="7" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
        <circle cx="40" cy="40.5" r="2" className="fill-current opacity-32" />
        <circle cx="46" cy="40.5" r="2" className="fill-current opacity-32" />
        <circle cx="52" cy="40.5" r="2" className="fill-current opacity-32" />
      </svg>
    );
  }

  // Split: two-column desktop arrangement
  return (
    <svg viewBox="0 0 92 48" className="w-full h-[44px]" fill="none" aria-hidden="true">
      <line x1="6" y1="5" x2="86" y2="5" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
      {/* Left column: identity + message */}
      <rect x="7" y="11" width="24" height="4.5" rx="2" className="fill-current opacity-48" />
      <rect x="7" y="18.5" width="38" height="3" rx="1.5" className="fill-current opacity-28" />
      <rect x="7" y="24" width="31" height="2.5" rx="1.25" className="fill-current opacity-22" />
      {/* Right column: action button + social dots */}
      <rect x="57" y="12" width="28" height="7.5" rx="3" className="fill-current opacity-52" />
      <circle cx="67" cy="25.5" r="2.2" className="fill-current opacity-32" />
      <circle cx="75" cy="25.5" r="2.2" className="fill-current opacity-32" />
      <circle cx="83" cy="25.5" r="2.2" className="fill-current opacity-32" />
      {/* Bottom divider + copyright */}
      <line x1="7" y1="35" x2="85" y2="35" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
      <rect x="7" y="39" width="28" height="2.5" rx="1.25" className="fill-current opacity-24" />
      <rect x="72" y="39" width="13" height="2.5" rx="1.25" className="fill-current opacity-28" />
    </svg>
  );
}

function SubGroup({
  id,
  title,
  icon: Icon,
  badge,
  isOpen,
  onToggle,
  children,
}: {
  id: FooterGroupId;
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid={`footer-group-${id}`}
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
        <div className="px-3 pb-3 pt-2 space-y-3 border-t border-[#F0F0F5] dark:border-[#22232D]">
          {children}
        </div>
      )}
    </div>
  );
}

export function FooterPanel({
  draftConfig,
  accountBrandKit = null,
  onPatchConfig,
  onOpenBranding,
  onScrollToFooter,
  onNotify,
}: FooterPanelProps) {
  const [openGroups, setOpenGroups] = useState<Record<FooterGroupId, boolean>>({
    layout: true,
    closing: false,
    social: false,
    actions: false,
    copyright: false,
    appearance: false,
    backToTop: false,
  });
  const [newPlatform, setNewPlatform] = useState<FooterSocialPlatform>('instagram');
  const [socialDraftUrls, setSocialDraftUrls] = useState<Record<string, string>>({});
  const [actionDraftDests, setActionDraftDests] = useState<Record<string, string>>({});

  const footer = useMemo(() => normalizeFooterConfig(draftConfig), [draftConfig]);
  const branding = useMemo(() => normalizeBrandingConfig(draftConfig), [draftConfig]);
  const storytellingHasClosing = useMemo(
    () => hasStorytellingClosingMessage(draftConfig.storytelling),
    [draftConfig.storytelling],
  );
  const hasBrandKitFooterDefaults = useMemo(
    () => isAccountFooterDefaultsConfigured(accountBrandKit?.footerDefaults),
    [accountBrandKit],
  );

  const toggleGroup = (id: FooterGroupId) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const patchFooter = (
    updater: (current: GalleryFooterConfig) => GalleryFooterConfig,
    extraConfig?: Partial<GalleryDesignConfig>,
  ) => {
    const nextFooter = updater(footer);
    onPatchConfig({
      ...(extraConfig || {}),
      footer: nextFooter,
    });
  };

  const handleSelectLayout = (layout: FooterLayoutStyle) => {
    patchFooter((curr) => ({
      ...curr,
      layout,
    }));
  };

  const handleApplyClosingPreset = (presetId: FooterClosingMessagePreset) => {
    const preset = FOOTER_CLOSING_MESSAGE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (presetId === 'custom') {
      patchFooter((curr) => ({
        ...curr,
        closingMessage: {
          ...curr.closingMessage,
          enabled: true,
          preset: 'custom',
        },
      }));
      return;
    }
    patchFooter((curr) => ({
      ...curr,
      closingMessage: {
        ...curr.closingMessage,
        enabled: true,
        preset: presetId,
        heading: preset.heading,
        body: preset.body,
      },
    }));
  };

  const handleAddSocialLink = () => {
    if (footer.social.links.length >= MAX_FOOTER_SOCIAL_LINKS) {
      onNotify(`Up to ${MAX_FOOTER_SOCIAL_LINKS} social links can be added.`, 'info');
      return;
    }
    const newItem: FooterSocialLinkItem = {
      id: `social-${newPlatform}-${Date.now().toString(36)}`,
      platform: newPlatform,
      url: '',
      visible: true,
    };
    patchFooter((curr) => ({
      ...curr,
      social: {
        ...curr.social,
        enabled: true,
        links: [...curr.social.links, newItem],
      },
    }));
  };

  const handleUpdateSocialLink = (id: string, updates: Partial<FooterSocialLinkItem>) => {
    patchFooter((curr) => ({
      ...curr,
      social: {
        ...curr.social,
        links: curr.social.links.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      },
    }));
  };

  const handleMoveSocialLink = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= footer.social.links.length) return;
    patchFooter((curr) => {
      const next = [...curr.social.links];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...curr,
        social: {
          ...curr.social,
          links: next,
        },
      };
    });
  };

  const handleRemoveSocialLink = (id: string) => {
    setSocialDraftUrls((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    patchFooter((curr) => ({
      ...curr,
      social: {
        ...curr.social,
        links: curr.social.links.filter((item) => item.id !== id),
      },
    }));
  };

  const handleUpdateActionButton = (
    index: number,
    updates: Partial<FooterActionButtonConfig>,
  ) => {
    patchFooter((curr) => {
      const nextButtons = curr.actionButtons.map((btn, i) =>
        i === index ? { ...btn, ...updates } : btn,
      );
      return {
        ...curr,
        actionButtons: nextButtons,
      };
    });
  };

  const handleImportBrandKitDefaults = () => {
    if (!accountBrandKit) return;
    setSocialDraftUrls({});
    setActionDraftDests({});
    onPatchConfig(buildGalleryFooterPatchFromBrandKit(accountBrandKit, draftConfig));
    onNotify('Imported reusable footer defaults from your Brand Kit.', 'success');
  };

  const handleResetFooter = () => {
    setSocialDraftUrls({});
    setActionDraftDests({});
    onPatchConfig(buildResetFooterPatch(draftConfig));
    onNotify('Footer settings reset. Branding and storytelling were preserved.', 'info');
  };

  const enabledSocialCount = footer.social.links.filter((l) => l.visible && l.url.trim()).length;
  const enabledActionCount = footer.actionButtons.filter((b) => b.enabled).length;
  const fallbackStudioName =
    (branding.businessName || draftConfig.businessName || '').trim().toLowerCase() === 'piclaya'
      ? ''
      : (branding.businessName || draftConfig.businessName || '').trim();
  const copyrightPreview = resolveFooterCopyrightText(footer.copyright, fallbackStudioName);

  return (
    <div className="space-y-3" data-testid="footer-studio-panel">
      {/* Master Visibility Toggle */}
      <ToggleRow
        label="Show gallery footer"
        description="Display a refined closing section at the bottom of your gallery."
        checked={draftConfig.showFooter}
        onChange={(showFooter) => onPatchConfig({ showFooter })}
      />

      {draftConfig.showFooter && (
        <>
          {/* Quick Studio Actions: Preview Footer + Edit Branding */}
          <div className="grid grid-cols-2 gap-1.5">
            {onScrollToFooter && (
              <button
                type="button"
                data-testid="footer-preview-scroll-btn"
                onClick={onScrollToFooter}
                className="h-8 px-2.5 rounded-[7px] border border-[#E2E2EC] dark:border-[#2A2B36] bg-[#FAFAFD] dark:bg-[#111216] hover:border-[#7020F8]/50 text-[11.5px] font-medium text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#7020F8]" strokeWidth={1.8} />
                <span>Preview Footer</span>
              </button>
            )}
            {onOpenBranding && (
              <button
                type="button"
                data-testid="footer-edit-branding-btn"
                onClick={onOpenBranding}
                className="h-8 px-2.5 rounded-[7px] border border-[#E2E2EC] dark:border-[#2A2B36] bg-[#FAFAFD] dark:bg-[#111216] hover:border-[#7020F8]/50 text-[11.5px] font-medium text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#7020F8]" strokeWidth={1.8} />
                <span>Edit Branding</span>
              </button>
            )}
          </div>

          {/* Optional Brand Kit Footer Defaults Import */}
          {hasBrandKitFooterDefaults && (
            <div className="rounded-[9px] border border-[#7020F8]/25 bg-[#F7F3FF] dark:bg-[#1E1730] p-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Brand Kit footer defaults
                  </p>
                  <p className="text-[10.5px] leading-snug text-[#626272] dark:text-[#A1A1B2]">
                    Copy your saved studio socials, booking links, and closing note into this
                    gallery draft.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="footer-import-brand-kit-btn"
                onClick={handleImportBrandKitDefaults}
                className="w-full h-7.5 px-2.5 rounded-[7px] bg-[#7020F8] hover:bg-[#5D16DB] text-white text-[11.5px] font-medium transition-colors cursor-pointer"
              >
                Import Footer Defaults
              </button>
            </div>
          )}

          {/* 1. FOOTER LAYOUT */}
          <SubGroup
            id="layout"
            title="Footer Layout"
            icon={LayoutTemplate}
            badge={FOOTER_LAYOUT_OPTIONS.find((o) => o.id === footer.layout)?.label}
            isOpen={openGroups.layout}
            onToggle={() => toggleGroup('layout')}
          >
            <div
              role="radiogroup"
              aria-label="Footer layout style"
              className="grid grid-cols-3 gap-1.5"
            >
              {FOOTER_LAYOUT_OPTIONS.map((opt) => {
                const active = footer.layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`footer-layout-${opt.id}`}
                    onClick={() => handleSelectLayout(opt.id)}
                    className={`group relative rounded-[8px] border p-1.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#7020F8] bg-[#F7F3FF] dark:bg-[#23193A] text-[#7020F8] dark:text-[#C8A8FF] ring-1 ring-[#7020F8]/30'
                        : 'border-[#E6E6EE] dark:border-[#2A2B36] bg-[#FAFAFD] dark:bg-[#111216] text-[#5C5C6B] dark:text-[#A1A1B2] hover:border-[#C7C7D8] dark:hover:border-[#3E4050]'
                    }`}
                  >
                    <FooterLayoutDiagram layout={opt.id} />
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <span
                        className={`text-[11px] font-semibold truncate ${
                          active
                            ? 'text-[#7020F8] dark:text-[#D5BEFF]'
                            : 'text-[#111114] dark:text-[#F4F4F8]'
                        }`}
                      >
                        {opt.label}
                      </span>
                      {active && (
                        <span className="w-3.5 h-3.5 rounded-full bg-[#7020F8] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[10.5px] leading-relaxed text-[#6E6E7D] dark:text-[#9898A8]">
              {FOOTER_LAYOUT_OPTIONS.find((o) => o.id === footer.layout)?.description}
            </p>
          </SubGroup>

          {/* 2. CLOSING MESSAGE */}
          <SubGroup
            id="closing"
            title="Closing Message"
            icon={MessageSquareQuote}
            badge={footer.closingMessage.enabled ? 'On' : 'Off'}
            isOpen={openGroups.closing}
            onToggle={() => toggleGroup('closing')}
          >
            {storytellingHasClosing && (
              <div
                data-testid="footer-storytelling-advisory"
                className="rounded-[7px] border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/25 p-2 flex items-start gap-2 text-[10.5px] leading-relaxed text-amber-900 dark:text-amber-200"
              >
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.8} />
                <span>
                  Storytelling already has a closing block at the end of this gallery. You can keep
                  both or turn off one if you prefer a single note.
                </span>
              </div>
            )}

            <ToggleRow
              label="Enable closing message"
              checked={footer.closingMessage.enabled}
              onChange={(enabled) =>
                patchFooter((curr) => ({
                  ...curr,
                  closingMessage: { ...curr.closingMessage, enabled },
                }))
              }
            />

            {footer.closingMessage.enabled && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Message preset
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {FOOTER_CLOSING_MESSAGE_PRESETS.map((preset) => {
                      const active = footer.closingMessage.preset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`footer-closing-preset-${preset.id}`}
                          onClick={() => handleApplyClosingPreset(preset.id)}
                          className={`h-6.5 px-2 rounded-[6px] text-[11px] font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#7020F8] bg-[#F4EFFF] dark:bg-[#241A3B] text-[#7020F8] dark:text-[#CDB4FF]'
                              : 'border-[#E2E2EC] dark:border-[#2A2B36] text-[#5C5C6B] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Heading <span className="opacity-65">(optional)</span>
                  </span>
                  <input
                    type="text"
                    data-testid="footer-closing-heading-input"
                    value={footer.closingMessage.heading || ''}
                    maxLength={100}
                    onChange={(e) =>
                      patchFooter((curr) => ({
                        ...curr,
                        closingMessage: {
                          ...curr.closingMessage,
                          preset: 'custom',
                          heading: e.target.value,
                        },
                      }))
                    }
                    placeholder="Thank you for viewing"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Message
                  </span>
                  <textarea
                    rows={3}
                    data-testid="footer-closing-body-input"
                    value={footer.closingMessage.body}
                    maxLength={600}
                    onChange={(e) =>
                      patchFooter((curr) => ({
                        ...curr,
                        closingMessage: {
                          ...curr.closingMessage,
                          preset: 'custom',
                          body: e.target.value,
                        },
                      }))
                    }
                    placeholder="Share a warm closing note or inquiry invitation…"
                    className={TEXTAREA_CLASS}
                  />
                </label>

                {footer.layout !== 'split' && (
                  <SegmentedControl<BrandAlignment>
                    label="Message alignment"
                    value={footer.closingMessage.alignment}
                    onChange={(alignment) =>
                      patchFooter((curr) => ({
                        ...curr,
                        closingMessage: { ...curr.closingMessage, alignment },
                      }))
                    }
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'center', label: 'Center' },
                      { value: 'right', label: 'Right' },
                    ]}
                  />
                )}

                <SegmentedControl<'sm' | 'md' | 'lg'>
                  label="Text size"
                  value={footer.closingMessage.textSize}
                  onChange={(textSize) =>
                    patchFooter((curr) => ({
                      ...curr,
                      closingMessage: { ...curr.closingMessage, textSize },
                    }))
                  }
                  options={[
                    { value: 'sm', label: 'Small' },
                    { value: 'md', label: 'Medium' },
                    { value: 'lg', label: 'Large' },
                  ]}
                />

                <SegmentedControl<'narrow' | 'standard' | 'wide'>
                  label="Max width"
                  value={footer.closingMessage.maxWidth}
                  onChange={(maxWidth) =>
                    patchFooter((curr) => ({
                      ...curr,
                      closingMessage: { ...curr.closingMessage, maxWidth },
                    }))
                  }
                  options={[
                    { value: 'narrow', label: 'Narrow' },
                    { value: 'standard', label: 'Standard' },
                    { value: 'wide', label: 'Wide' },
                  ]}
                />
              </div>
            )}
          </SubGroup>

          {/* 3. SOCIAL LINKS */}
          <SubGroup
            id="social"
            title="Social Links"
            icon={Share2}
            badge={
              footer.social.enabled && enabledSocialCount > 0
                ? `${enabledSocialCount}`
                : footer.social.enabled
                  ? 'On'
                  : 'Off'
            }
            isOpen={openGroups.social}
            onToggle={() => toggleGroup('social')}
          >
            <ToggleRow
              label="Show social links"
              checked={footer.social.enabled}
              onChange={(enabled) =>
                patchFooter((curr) => ({
                  ...curr,
                  social: { ...curr.social, enabled },
                }))
              }
            />

            {footer.social.enabled && (
              <div className="space-y-3">
                {/* Add social platform */}
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Choose social platform to add"
                    data-testid="footer-social-platform-select"
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(e.target.value as FooterSocialPlatform)}
                    className={`${INPUT_CLASS} flex-1`}
                  >
                    {FOOTER_SOCIAL_PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="footer-social-add-btn"
                    onClick={handleAddSocialLink}
                    className="h-8 px-2.5 rounded-[7px] bg-[#7020F8] hover:bg-[#5D16DB] text-white text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Configured social links list */}
                {footer.social.links.length === 0 ? (
                  <p className="text-[11px] text-[#7A7A8C] text-center py-2">
                    Add your studio’s Instagram, Facebook, website, or other profiles.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {footer.social.links.map((item, idx) => {
                      const meta = FOOTER_SOCIAL_PLATFORMS.find((p) => p.id === item.platform);
                      const draftVal =
                        socialDraftUrls[item.id] !== undefined ? socialDraftUrls[item.id] : item.url;
                      const urlCheck = validateSafeFooterWebUrl(draftVal);

                      return (
                        <div
                          key={item.id}
                          data-testid={`footer-social-row-${item.platform}`}
                          className="rounded-[7px] border border-[#E6E6EE] dark:border-[#2A2B36] bg-[#FAFAFD] dark:bg-[#111216] p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#111114] dark:text-[#F4F4F8] min-w-0">
                              <FooterSocialPlatformIcon platform={item.platform} sizePx={13} />
                              <span className="truncate">{meta?.label || item.platform}</span>
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {urlCheck.valid && urlCheck.href && (
                                <a
                                  href={urlCheck.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Test link in new tab"
                                  data-testid={`footer-social-test-${item.platform}`}
                                  className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#7020F8] hover:bg-[#7020F8]/10 transition-colors"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                aria-label={item.visible ? 'Hide link' : 'Show link'}
                                onClick={() =>
                                  handleUpdateSocialLink(item.id, { visible: !item.visible })
                                }
                                className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#6E6E7D] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                              >
                                {item.visible ? (
                                  <Eye className="w-3 h-3" />
                                ) : (
                                  <EyeOff className="w-3 h-3 opacity-55" />
                                )}
                              </button>
                              <button
                                type="button"
                                aria-label="Move up"
                                disabled={idx === 0}
                                onClick={() => handleMoveSocialLink(idx, -1)}
                                className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#6E6E7D] hover:text-[#111114] dark:hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move down"
                                disabled={idx === footer.social.links.length - 1}
                                onClick={() => handleMoveSocialLink(idx, 1)}
                                className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#6E6E7D] hover:text-[#111114] dark:hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Remove social link"
                                onClick={() => handleRemoveSocialLink(item.id)}
                                className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#6E6E7D] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <input
                            type="url"
                            data-testid={`footer-social-url-${item.platform}`}
                            value={draftVal}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setSocialDraftUrls((prev) => ({ ...prev, [item.id]: nextVal }));
                              const check = validateSafeFooterWebUrl(nextVal);
                              if (check.valid) {
                                handleUpdateSocialLink(item.id, { url: check.normalized });
                              }
                            }}
                            onBlur={() => {
                              const check = validateSafeFooterWebUrl(draftVal);
                              if (check.valid) {
                                setSocialDraftUrls((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                              }
                            }}
                            placeholder={meta?.placeholder || 'https://...'}
                            className={INPUT_CLASS}
                          />

                          {!urlCheck.valid && (
                            <p className="text-[10.5px] text-red-600 dark:text-red-400">
                              {urlCheck.error}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <SegmentedControl<FooterSocialIconStyle>
                  label="Icon style"
                  value={footer.social.iconStyle}
                  onChange={(iconStyle) =>
                    patchFooter((curr) => ({
                      ...curr,
                      social: { ...curr.social, iconStyle },
                    }))
                  }
                  options={[
                    { value: 'minimal-outline', label: 'Minimal' },
                    { value: 'solid', label: 'Solid' },
                    { value: 'circular-outline', label: 'Circular' },
                  ]}
                />

                <SegmentedControl<FooterSocialIconSize>
                  label="Icon size"
                  value={footer.social.iconSize}
                  onChange={(iconSize) =>
                    patchFooter((curr) => ({
                      ...curr,
                      social: { ...curr.social, iconSize },
                    }))
                  }
                  options={[
                    { value: 'sm', label: 'Small' },
                    { value: 'md', label: 'Medium' },
                    { value: 'lg', label: 'Large' },
                  ]}
                />

                <SegmentedControl<'theme' | 'custom'>
                  label="Icon color"
                  value={footer.social.colorMode}
                  onChange={(colorMode) =>
                    patchFooter((curr) => ({
                      ...curr,
                      social: {
                        ...curr.social,
                        colorMode,
                        customColor:
                          colorMode === 'custom'
                            ? curr.social.customColor || '#5C5C6B'
                            : curr.social.customColor,
                      },
                    }))
                  }
                  options={[
                    { value: 'theme', label: 'Match Theme' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                />

                {footer.social.colorMode === 'custom' && (
                  <ColorSwatchField
                    label="Custom icon color"
                    value={footer.social.customColor || '#5C5C6B'}
                    swatches={[...STUDIO_INK_SWATCHES, ...STUDIO_ACCENT_SWATCHES.slice(0, 3)]}
                    onChange={(customColor) =>
                      patchFooter((curr) => ({
                        ...curr,
                        social: { ...curr.social, customColor },
                      }))
                    }
                  />
                )}
              </div>
            )}
          </SubGroup>

          {/* 4. ACTION BUTTONS (MAX 2) */}
          <SubGroup
            id="actions"
            title="Action Buttons"
            icon={MousePointerClick}
            badge={`${enabledActionCount} / 2`}
            isOpen={openGroups.actions}
            onToggle={() => toggleGroup('actions')}
          >
            <p className="text-[10.5px] leading-relaxed text-[#6E6E7D] dark:text-[#9898A8]">
              Add up to two clean inquiry or booking actions for gallery guests.
            </p>

            <div className="space-y-3">
              {footer.actionButtons.slice(0, 2).map((btn, index) => {
                const typeMeta = FOOTER_ACTION_TYPES.find((t) => t.id === btn.actionType);
                const draftDest =
                  actionDraftDests[btn.id] !== undefined
                    ? actionDraftDests[btn.id]
                    : btn.destination;
                const destCheck = resolveFooterActionDestination({
                  ...btn,
                  destination: draftDest,
                });

                return (
                  <div
                    key={btn.id}
                    data-testid={`footer-action-slot-${index + 1}`}
                    className="rounded-[8px] border border-[#E6E6EE] dark:border-[#2A2B36] bg-[#FAFAFD] dark:bg-[#111216] p-2.5 space-y-2.5"
                  >
                    <ToggleRow
                      label={index === 0 ? 'Primary button' : 'Secondary button'}
                      checked={btn.enabled}
                      onChange={(enabled) => handleUpdateActionButton(index, { enabled })}
                    />

                    {btn.enabled && (
                      <div className="space-y-2.5 pt-1 border-t border-[#ECECF3] dark:border-[#23242F]">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                            Button label
                          </span>
                          <input
                            type="text"
                            data-testid={`footer-action-label-${index + 1}`}
                            value={btn.label}
                            maxLength={48}
                            onChange={(e) =>
                              handleUpdateActionButton(index, { label: e.target.value })
                            }
                            placeholder="Book a Session"
                            className={INPUT_CLASS}
                          />
                        </label>

                        {/* Quick label presets */}
                        <div className="flex flex-wrap gap-1">
                          {FOOTER_ACTION_LABEL_PRESETS.slice(0, 5).map((presetLabel) => (
                            <button
                              key={presetLabel}
                              type="button"
                              onClick={() =>
                                handleUpdateActionButton(index, { label: presetLabel })
                              }
                              className={`h-6 px-2 rounded-[5px] text-[10px] border transition-colors cursor-pointer ${
                                btn.label === presetLabel
                                  ? 'border-[#7020F8] text-[#7020F8] bg-[#F4EFFF] dark:bg-[#241A3B]'
                                  : 'border-[#E2E2EC] dark:border-[#2A2B36] text-[#6E6E7D] hover:text-[#111114] dark:hover:text-white'
                              }`}
                            >
                              {presetLabel}
                            </button>
                          ))}
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                            Action type
                          </span>
                          <select
                            data-testid={`footer-action-type-${index + 1}`}
                            value={btn.actionType}
                            onChange={(e) => {
                              const nextType = e.target.value as FooterActionType;
                              setActionDraftDests((prev) => {
                                const next = { ...prev };
                                delete next[btn.id];
                                return next;
                              });
                              handleUpdateActionButton(index, {
                                actionType: nextType,
                                destination: '',
                              });
                            }}
                            className={INPUT_CLASS}
                          >
                            {FOOTER_ACTION_TYPES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                              Destination
                            </span>
                            {destCheck.valid && destCheck.href && (
                              <a
                                href={destCheck.href}
                                target={destCheck.openInNewTab ? '_blank' : undefined}
                                rel={destCheck.openInNewTab ? 'noopener noreferrer' : undefined}
                                data-testid={`footer-action-test-${index + 1}`}
                                className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#7020F8] hover:underline"
                              >
                                <span>Test Link</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                          <input
                            type="text"
                            data-testid={`footer-action-dest-${index + 1}`}
                            value={draftDest}
                            onChange={(e) => {
                              const val = e.target.value;
                              setActionDraftDests((prev) => ({ ...prev, [btn.id]: val }));
                              const check = resolveFooterActionDestination({
                                ...btn,
                                destination: val,
                              });
                              if (check.valid) {
                                handleUpdateActionButton(index, {
                                  destination: check.normalized,
                                });
                              }
                            }}
                            onBlur={() => {
                              const check = resolveFooterActionDestination({
                                ...btn,
                                destination: draftDest,
                              });
                              if (check.valid) {
                                setActionDraftDests((prev) => {
                                  const next = { ...prev };
                                  delete next[btn.id];
                                  return next;
                                });
                              }
                            }}
                            placeholder={typeMeta?.placeholder || 'https://...'}
                            className={INPUT_CLASS}
                          />
                          {!destCheck.valid ? (
                            <span className="block text-[10.5px] text-red-600 dark:text-red-400">
                              {destCheck.error}
                            </span>
                          ) : (
                            <span className="block text-[10px] text-[#7A7A8C]">
                              {typeMeta?.helper}
                            </span>
                          )}
                        </label>

                        {btn.actionType === 'email' && (
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                              Email subject <span className="opacity-65">(optional)</span>
                            </span>
                            <input
                              type="text"
                              value={btn.emailSubject || ''}
                              maxLength={140}
                              onChange={(e) =>
                                handleUpdateActionButton(index, { emailSubject: e.target.value })
                              }
                              placeholder="Photography Inquiry"
                              className={INPUT_CLASS}
                            />
                          </label>
                        )}

                        {btn.actionType === 'whatsapp' && (
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                              Prefilled message <span className="opacity-65">(optional)</span>
                            </span>
                            <input
                              type="text"
                              value={btn.whatsappMessage || ''}
                              maxLength={240}
                              onChange={(e) =>
                                handleUpdateActionButton(index, { whatsappMessage: e.target.value })
                              }
                              placeholder="Hi! I saw your gallery and would love to inquire."
                              className={INPUT_CLASS}
                            />
                          </label>
                        )}

                        <SegmentedControl<FooterButtonStyle>
                          label="Style"
                          value={btn.style}
                          onChange={(style) => handleUpdateActionButton(index, { style })}
                          options={[
                            { value: 'filled', label: 'Filled' },
                            { value: 'outline', label: 'Outline' },
                            { value: 'minimal-text', label: 'Minimal' },
                          ]}
                        />

                        {btn.style !== 'minimal-text' && (
                          <>
                            <SegmentedControl<FooterButtonSize>
                              label="Size"
                              value={btn.size}
                              onChange={(size) => handleUpdateActionButton(index, { size })}
                              options={[
                                { value: 'sm', label: 'Small' },
                                { value: 'md', label: 'Medium' },
                                { value: 'lg', label: 'Large' },
                              ]}
                            />

                            <SegmentedControl<FooterButtonCorner>
                              label="Corners"
                              value={btn.corner}
                              onChange={(corner) => handleUpdateActionButton(index, { corner })}
                              options={[
                                { value: 'square', label: 'Square' },
                                { value: 'soft', label: 'Soft' },
                                { value: 'pill', label: 'Pill' },
                              ]}
                            />
                          </>
                        )}

                        <ToggleRow
                          label="Show action icon"
                          checked={btn.showIcon}
                          onChange={(showIcon) => handleUpdateActionButton(index, { showIcon })}
                        />

                        <SegmentedControl<FooterButtonColorMode>
                          label="Color"
                          value={btn.colorMode}
                          onChange={(colorMode) =>
                            handleUpdateActionButton(index, {
                              colorMode,
                              customColor:
                                colorMode === 'custom'
                                  ? btn.customColor || '#18181B'
                                  : btn.customColor,
                            })
                          }
                          options={[
                            { value: 'theme', label: 'Theme' },
                            { value: 'brand-accent', label: 'Brand' },
                            { value: 'custom', label: 'Custom' },
                          ]}
                        />

                        {btn.colorMode === 'custom' && (
                          <ColorSwatchField
                            label="Custom button color"
                            value={btn.customColor || '#18181B'}
                            swatches={[...STUDIO_INK_SWATCHES, ...STUDIO_ACCENT_SWATCHES.slice(0, 3)]}
                            onChange={(customColor) =>
                              handleUpdateActionButton(index, { customColor })
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </SubGroup>

          {/* 5. COPYRIGHT */}
          <SubGroup
            id="copyright"
            title="Copyright"
            icon={Copyright}
            badge={footer.copyright.enabled ? 'On' : 'Off'}
            isOpen={openGroups.copyright}
            onToggle={() => toggleGroup('copyright')}
          >
            <ToggleRow
              label="Show copyright notice"
              checked={footer.copyright.enabled}
              onChange={(enabled) =>
                patchFooter((curr) => ({
                  ...curr,
                  copyright: { ...curr.copyright, enabled },
                }))
              }
            />

            {footer.copyright.enabled && (
              <div className="space-y-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Business / studio name
                  </span>
                  <input
                    type="text"
                    data-testid="footer-copyright-name-input"
                    value={footer.copyright.businessName || ''}
                    maxLength={100}
                    onChange={(e) =>
                      patchFooter((curr) => ({
                        ...curr,
                        copyright: { ...curr.copyright, businessName: e.target.value },
                      }))
                    }
                    placeholder={fallbackStudioName || 'Uses studio name from Branding'}
                    className={INPUT_CLASS}
                  />
                </label>

                <SegmentedControl<'auto' | 'custom'>
                  label="Year"
                  value={footer.copyright.yearMode}
                  onChange={(yearMode) =>
                    patchFooter((curr) => ({
                      ...curr,
                      copyright: { ...curr.copyright, yearMode },
                    }))
                  }
                  options={[
                    { value: 'auto', label: `Auto (${new Date().getFullYear()})` },
                    { value: 'custom', label: 'Custom' },
                  ]}
                />

                {footer.copyright.yearMode === 'custom' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                      Custom year
                    </span>
                    <input
                      type="text"
                      value={footer.copyright.customYear || ''}
                      maxLength={16}
                      onChange={(e) =>
                        patchFooter((curr) => ({
                          ...curr,
                          copyright: { ...curr.copyright, customYear: e.target.value },
                        }))
                      }
                      placeholder="2024–2026"
                      className={INPUT_CLASS}
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Rights statement
                  </span>
                  <input
                    type="text"
                    value={footer.copyright.rightsStatement ?? 'All rights reserved.'}
                    maxLength={80}
                    onChange={(e) =>
                      patchFooter((curr) => ({
                        ...curr,
                        copyright: { ...curr.copyright, rightsStatement: e.target.value },
                      }))
                    }
                    placeholder="All rights reserved."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    Custom copyright line <span className="opacity-65">(overrides above)</span>
                  </span>
                  <input
                    type="text"
                    value={footer.copyright.customText || ''}
                    maxLength={160}
                    onChange={(e) =>
                      patchFooter((curr) => ({
                        ...curr,
                        copyright: { ...curr.copyright, customText: e.target.value },
                      }))
                    }
                    placeholder="Optional full custom notice"
                    className={INPUT_CLASS}
                  />
                </label>

                {copyrightPreview && (
                  <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9898A8] bg-[#FAFAFD] dark:bg-[#111216] rounded-[6px] px-2.5 py-1.5 border border-[#ECECF3] dark:border-[#23242F] break-words">
                    {copyrightPreview}
                  </p>
                )}
              </div>
            )}
          </SubGroup>

          {/* 6. APPEARANCE */}
          <SubGroup
            id="appearance"
            title="Appearance"
            icon={Palette}
            isOpen={openGroups.appearance}
            onToggle={() => toggleGroup('appearance')}
          >
            <SegmentedControl<FooterBackgroundMode>
              label="Background"
              value={footer.appearance.backgroundMode}
              onChange={(backgroundMode) =>
                patchFooter((curr) => ({
                  ...curr,
                  appearance: {
                    ...curr.appearance,
                    backgroundMode,
                    customBackgroundColor:
                      backgroundMode === 'custom'
                        ? curr.appearance.customBackgroundColor || '#151518'
                        : curr.appearance.customBackgroundColor,
                  },
                }))
              }
              options={[
                { value: 'theme', label: 'Theme' },
                { value: 'transparent', label: 'Clear' },
                { value: 'custom', label: 'Custom' },
              ]}
            />

            {footer.appearance.backgroundMode === 'custom' && (
              <ColorSwatchField
                label="Footer background color"
                value={footer.appearance.customBackgroundColor || '#151518'}
                swatches={FOOTER_BG_SWATCHES}
                onChange={(customBackgroundColor) =>
                  patchFooter((curr) => ({
                    ...curr,
                    appearance: { ...curr.appearance, customBackgroundColor },
                  }))
                }
              />
            )}

            <SegmentedControl<'theme' | 'custom'>
              label="Text color"
              value={footer.appearance.textColorMode}
              onChange={(textColorMode) =>
                patchFooter((curr) => ({
                  ...curr,
                  appearance: {
                    ...curr.appearance,
                    textColorMode,
                    customTextColor:
                      textColorMode === 'custom'
                        ? curr.appearance.customTextColor || '#1C1B1A'
                        : curr.appearance.customTextColor,
                  },
                }))
              }
              options={[
                { value: 'theme', label: 'Theme Default' },
                { value: 'custom', label: 'Custom' },
              ]}
            />

            {footer.appearance.textColorMode === 'custom' && (
              <ColorSwatchField
                label="Footer text color"
                value={footer.appearance.customTextColor || '#1C1B1A'}
                swatches={[...STUDIO_INK_SWATCHES, { label: 'Pure White', hex: '#FFFFFF' }]}
                onChange={(customTextColor) =>
                  patchFooter((curr) => ({
                    ...curr,
                    appearance: { ...curr.appearance, customTextColor },
                  }))
                }
              />
            )}

            <SegmentedControl<FooterDividerStyle>
              label="Top divider"
              value={footer.appearance.dividerStyle}
              onChange={(dividerStyle) =>
                patchFooter((curr) => ({
                  ...curr,
                  appearance: { ...curr.appearance, dividerStyle },
                }))
              }
              options={[
                { value: 'none', label: 'None' },
                { value: 'thin', label: 'Thin Line' },
                { value: 'short-centered', label: 'Centered' },
              ]}
            />

            <SegmentedControl<FooterSpacingPreset>
              label="Vertical spacing"
              value={footer.appearance.spacingPreset}
              onChange={(spacingPreset) =>
                patchFooter((curr) => ({
                  ...curr,
                  appearance: { ...curr.appearance, spacingPreset },
                }))
              }
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'standard', label: 'Standard' },
                { value: 'spacious', label: 'Spacious' },
                { value: 'custom', label: 'Custom' },
              ]}
            />

            {footer.appearance.spacingPreset === 'custom' && (
              <CompactSlider
                label="Vertical padding"
                value={footer.appearance.customSpacingPx ?? 64}
                min={24}
                max={140}
                step={4}
                valueLabel={`${footer.appearance.customSpacingPx ?? 64}px`}
                onChange={(customSpacingPx) =>
                  patchFooter((curr) => ({
                    ...curr,
                    appearance: { ...curr.appearance, customSpacingPx },
                  }))
                }
              />
            )}

            <SegmentedControl<FooterContentWidth>
              label="Content width"
              value={footer.appearance.contentWidth}
              onChange={(contentWidth) =>
                patchFooter((curr) => ({
                  ...curr,
                  appearance: { ...curr.appearance, contentWidth },
                }))
              }
              options={[
                { value: 'narrow', label: 'Narrow' },
                { value: 'standard', label: 'Standard' },
                { value: 'wide', label: 'Wide' },
              ]}
            />

            {/* Alignment only applies to Minimal and Signature layouts (Split has structured left/right columns) */}
            {footer.layout !== 'split' && (
              <SegmentedControl<BrandAlignment>
                label="Content alignment"
                value={footer.appearance.alignment}
                onChange={(alignment) =>
                  patchFooter((curr) => ({
                    ...curr,
                    appearance: { ...curr.appearance, alignment },
                  }))
                }
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                ]}
              />
            )}
          </SubGroup>

          {/* 7. BACK TO TOP */}
          <SubGroup
            id="backToTop"
            title="Back to Top"
            icon={ArrowUpToLine}
            badge={footer.backToTop.enabled ? 'On' : 'Off'}
            isOpen={openGroups.backToTop}
            onToggle={() => toggleGroup('backToTop')}
          >
            <ToggleRow
              label="Enable Back to Top"
              checked={footer.backToTop.enabled}
              onChange={(enabled) =>
                patchFooter((curr) => ({
                  ...curr,
                  backToTop: { ...curr.backToTop, enabled },
                }))
              }
            />

            {footer.backToTop.enabled && (
              <div className="space-y-2.5">
                <SegmentedControl<FooterBackToTopPlacement>
                  label="Placement"
                  value={footer.backToTop.placement}
                  onChange={(placement) =>
                    patchFooter((curr) => ({
                      ...curr,
                      backToTop: { ...curr.backToTop, placement },
                    }))
                  }
                  options={[
                    { value: 'footer', label: 'Inside Footer' },
                    { value: 'floating', label: 'Floating' },
                  ]}
                />

                {footer.backToTop.placement === 'footer' ? (
                  <>
                    <SegmentedControl<FooterBackToTopStyle>
                      label="Button style"
                      value={footer.backToTop.style}
                      onChange={(style) =>
                        patchFooter((curr) => ({
                          ...curr,
                          backToTop: { ...curr.backToTop, style },
                        }))
                      }
                      options={[
                        { value: 'text-arrow', label: 'Text' },
                        { value: 'minimal-arrow', label: 'Minimal' },
                        { value: 'circular-button', label: 'Circle' },
                      ]}
                    />

                    {footer.backToTop.style === 'text-arrow' && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                          Label
                        </span>
                        <input
                          type="text"
                          value={footer.backToTop.label || 'Back to top'}
                          maxLength={32}
                          onChange={(e) =>
                            patchFooter((curr) => ({
                              ...curr,
                              backToTop: { ...curr.backToTop, label: e.target.value },
                            }))
                          }
                          placeholder="Back to top"
                          className={INPUT_CLASS}
                        />
                      </label>
                    )}
                  </>
                ) : (
                  <p className="text-[10.5px] leading-relaxed text-[#6E6E7D] dark:text-[#9898A8]">
                    Appears subtly at bottom-right after guests scroll down, and hides automatically
                    during Lightbox and Slideshow.
                  </p>
                )}
              </div>
            )}
          </SubGroup>

          {/* Reset ONLY Footer Settings */}
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              data-testid="footer-reset-btn"
              onClick={handleResetFooter}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E7D] hover:text-[#111114] dark:hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Footer Settings</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
