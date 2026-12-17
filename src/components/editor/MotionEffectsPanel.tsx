import React, { useState } from 'react';
import {
  ChevronDown,
  Film,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Maximize2,
  MousePointerClick,
  Play,
  PlayCircle,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
} from 'lucide-react';
import type {
  CoverCurtainDirection,
  CoverMotionType,
  GalleryDesignConfig,
  GalleryMotionConfig,
  GalleryRevealType,
  LightboxMotionConfig,
  LightboxTransitionSpeed,
  MotionIntensity,
  MotionPresetId,
  SlideshowDurationPresetSec,
  SlideshowMotionConfig,
  TextMotionType,
  TextRoleMotionConfig,
  TileHoverEffect,
} from '../../types/gallery';
import {
  COVER_MOTION_OPTIONS,
  CURTAIN_DIRECTION_OPTIONS,
  GALLERY_REVEAL_OPTIONS,
  HOVER_EFFECT_OPTIONS,
  MOTION_PRESETS,
  TEXT_MOTION_OPTIONS,
  buildMotionFromPreset,
  cloneMotionConfig,
  getMotionPresetById,
  isCoverEffectCropSafeForFitMode,
  isMotionCustomized,
  normalizeMotionConfig,
  supportsCoverPlaybackRepeat,
} from '../../utils/galleryMotion';
import {
  LIGHTBOX_BACKGROUND_OPTIONS,
  LIGHTBOX_OPEN_OPTIONS,
  LIGHTBOX_SPEED_OPTIONS,
  LIGHTBOX_TRANSITION_OPTIONS,
  SLIDESHOW_DURATION_OPTIONS,
  SLIDESHOW_TRANSITION_OPTIONS,
  normalizeLightboxMotionConfig,
  normalizeSlideshowMotionConfig,
} from '../../utils/viewerMotion';
import { resolveCoverImageFit, resolveCoverTemplate } from '../../utils/coverDesigner';
import { usePrefersReducedMotion } from '../../hooks/useMotion';
import { CompactSlider, SegmentedControl, ToggleRow } from './StudioControls';

export type MotionReplayScope = 'all' | 'cover' | 'text' | 'gallery';

type MotionSubgroupId =
  | 'presets'
  | 'cover'
  | 'text'
  | 'reveal'
  | 'hover'
  | 'viewer'
  | 'slideshow'
  | 'settings';
type TextRoleId = 'title' | 'subtitle' | 'support';

interface MotionEffectsPanelProps {
  draftConfig: GalleryDesignConfig;
  isStudio: boolean;
  hasPhotos?: boolean;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onReplayMotion: (scope: MotionReplayScope) => void;
  onPreviewViewer?: (target: 'lightbox' | 'slideshow') => void;
}

interface MotionSubGroupProps {
  id: MotionSubgroupId;
  title: string;
  summary?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function MotionSubGroup({
  id,
  title,
  summary,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: MotionSubGroupProps) {
  return (
    <div
      data-testid={`motion-subgroup-${id}`}
      className="rounded-[8px] border border-[#E7E7F0] dark:border-[#252632] bg-[#FCFCFE] dark:bg-[#121319] overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full h-9 px-3 flex items-center justify-between gap-2 text-left hover:bg-[#F5F5FA] dark:hover:bg-[#1A1B24] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[#646474] dark:text-[#9898A8] shrink-0" strokeWidth={1.75} />
          <span className="text-[11.5px] font-semibold text-[#18181F] dark:text-[#EFEFF5] truncate">
            {title}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {summary && !isOpen && (
            <span className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0] max-w-[96px] truncate">
              {summary}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#7A7A8C] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            strokeWidth={1.75}
          />
        </span>
      </button>
      {isOpen && (
        <div className="px-3 pb-3 pt-2.5 border-t border-[#ECECF4] dark:border-[#22232E] space-y-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

function getDefaultDurationForCoverEffect(type: CoverMotionType): number {
  switch (type) {
    case 'cinematic-zoom':
      return 9000;
    case 'cinematic-pullback':
      return 9500;
    case 'ken-burns':
      return 12000;
    case 'curtain-reveal':
      return 950;
    case 'soft-fade':
      return 1100;
    default:
      return 900;
  }
}

function formatDurationSeconds(ms: number): string {
  if (ms >= 1000) {
    const sec = ms / 1000;
    return `${Number.isInteger(sec) ? sec.toFixed(0) : sec.toFixed(1)}s`;
  }
  return `${ms}ms`;
}

export function MotionEffectsPanel({
  draftConfig,
  isStudio,
  hasPhotos = true,
  onPatchConfig,
  onReplayMotion,
  onPreviewViewer,
}: MotionEffectsPanelProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [openGroups, setOpenGroups] = useState<Record<MotionSubgroupId, boolean>>({
    presets: true,
    cover: false,
    text: false,
    reveal: false,
    hover: false,
    viewer: false,
    slideshow: false,
    settings: false,
  });
  const [activeTextRole, setActiveTextRole] = useState<TextRoleId>('title');

  const motion = normalizeMotionConfig(draftConfig.motion);
  const lightboxConfig = normalizeLightboxMotionConfig(motion.lightbox);
  const slideshowConfig = normalizeSlideshowMotionConfig(motion.slideshow);
  const activePreset = getMotionPresetById(motion.presetId);
  const customized = isMotionCustomized(motion);

  const activeTemplate = resolveCoverTemplate(draftConfig);
  const activeFitMode = resolveCoverImageFit(draftConfig, activeTemplate);
  const coverCropProtected =
    motion.enabled &&
    motion.cover.type !== 'none' &&
    !isCoverEffectCropSafeForFitMode(motion.cover.type, activeFitMode);

  const toggleGroup = (id: MotionSubgroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const commitMotion = (nextMotion: GalleryMotionConfig) => {
    onPatchConfig({ motion: cloneMotionConfig(nextMotion) });
  };

  const handleMasterToggle = (enabled: boolean) => {
    if (enabled) {
      const hasAnySelectedEffect =
        motion.cover.type !== 'none' ||
        motion.text.title.type !== 'none' ||
        motion.text.subtitle.type !== 'none' ||
        motion.text.support.type !== 'none' ||
        motion.galleryReveal.type !== 'none' ||
        motion.hoverEffect !== 'none';

      if (!draftConfig.motion || !hasAnySelectedEffect) {
        commitMotion(buildMotionFromPreset('elegant', motion));
      } else {
        commitMotion({ ...motion, enabled: true });
      }
      onReplayMotion('all');
    } else {
      commitMotion({ ...motion, enabled: false });
    }
  };

  const handleSelectPreset = (presetId: MotionPresetId) => {
    const next = buildMotionFromPreset(presetId, motion);
    commitMotion(next);
    if (presetId !== 'still') {
      onReplayMotion('all');
    }
  };

  const handleUpdateCover = (patch: Partial<GalleryMotionConfig['cover']>, triggerReplay = false) => {
    const nextType = patch.type ?? motion.cover.type;
    const shouldAutoEnable = patch.type && patch.type !== 'none' && !motion.enabled;
    const nextDuration =
      patch.type && patch.type !== motion.cover.type && patch.durationMs === undefined
        ? getDefaultDurationForCoverEffect(patch.type)
        : (patch.durationMs ?? motion.cover.durationMs);

    commitMotion({
      ...motion,
      enabled: shouldAutoEnable ? true : motion.enabled,
      cover: {
        ...motion.cover,
        ...patch,
        type: nextType,
        durationMs: nextDuration,
      },
    });
    if (triggerReplay && nextType !== 'none' && nextType !== 'parallax') {
      onReplayMotion('cover');
    }
  };

  const selectedTextRole: TextRoleId = motion.text.linked ? 'title' : activeTextRole;
  const currentTextRoleConfig: TextRoleMotionConfig = motion.text[selectedTextRole];

  const handleUpdateTextRole = (patch: Partial<TextRoleMotionConfig>, triggerReplay = false) => {
    const shouldAutoEnable = patch.type && patch.type !== 'none' && !motion.enabled;
    const updatedRole: TextRoleMotionConfig = {
      ...currentTextRoleConfig,
      ...patch,
    };

    if (motion.text.linked) {
      commitMotion({
        ...motion,
        enabled: shouldAutoEnable ? true : motion.enabled,
        text: {
          linked: true,
          title: updatedRole,
          subtitle: {
            ...updatedRole,
            delayMs: Math.min(750, updatedRole.delayMs + 110),
            distancePx: Math.max(6, Math.round(updatedRole.distancePx * 0.85)),
          },
          support: {
            ...updatedRole,
            delayMs: Math.min(850, updatedRole.delayMs + 200),
            distancePx: Math.max(4, Math.round(updatedRole.distancePx * 0.7)),
          },
        },
      });
    } else {
      commitMotion({
        ...motion,
        enabled: shouldAutoEnable ? true : motion.enabled,
        text: {
          ...motion.text,
          [selectedTextRole]: updatedRole,
        },
      });
    }

    if (triggerReplay && updatedRole.type !== 'none') {
      onReplayMotion('text');
    }
  };

  const handleToggleTextLinked = (linked: boolean) => {
    if (linked) {
      const base = motion.text.title;
      commitMotion({
        ...motion,
        text: {
          linked: true,
          title: { ...base },
          subtitle: {
            ...base,
            delayMs: Math.min(750, base.delayMs + 110),
            distancePx: Math.max(6, Math.round(base.distancePx * 0.85)),
          },
          support: {
            ...base,
            delayMs: Math.min(850, base.delayMs + 200),
            distancePx: Math.max(4, Math.round(base.distancePx * 0.7)),
          },
        },
      });
    } else {
      commitMotion({
        ...motion,
        text: {
          ...motion.text,
          linked: false,
        },
      });
    }
  };

  const handleUpdateGalleryReveal = (
    patch: Partial<GalleryMotionConfig['galleryReveal']>,
    triggerReplay = false,
  ) => {
    const nextType = patch.type ?? motion.galleryReveal.type;
    const shouldAutoEnable = patch.type && patch.type !== 'none' && !motion.enabled;
    commitMotion({
      ...motion,
      enabled: shouldAutoEnable ? true : motion.enabled,
      galleryReveal: {
        ...motion.galleryReveal,
        ...patch,
      },
    });
    if (triggerReplay && nextType !== 'none') {
      onReplayMotion('gallery');
    }
  };

  const handleUpdateHoverEffect = (hoverEffect: TileHoverEffect) => {
    const shouldAutoEnable = hoverEffect !== 'none' && !motion.enabled;
    commitMotion({
      ...motion,
      enabled: shouldAutoEnable ? true : motion.enabled,
      hoverEffect,
    });
  };

  const handleGlobalIntensityChange = (intensity: MotionIntensity) => {
    commitMotion({
      ...motion,
      intensity,
      cover: {
        ...motion.cover,
        intensity,
      },
    });
  };

  const handleResetMotion = () => {
    if (activePreset && customized) {
      commitMotion(buildMotionFromPreset(activePreset.id, motion));
      if (activePreset.id !== 'still') onReplayMotion('all');
    } else {
      commitMotion(buildMotionFromPreset('still', motion));
    }
  };

  const isLongCoverEffect = supportsCoverPlaybackRepeat(motion.cover.type);
  const coverDurationMin = isLongCoverEffect ? 3000 : 350;
  const coverDurationMax = isLongCoverEffect ? 16000 : 2400;
  const coverDurationStep = isLongCoverEffect ? 500 : 50;
  const clampedCoverDuration = Math.max(
    coverDurationMin,
    Math.min(coverDurationMax, motion.cover.durationMs),
  );

  const handleUpdateLightbox = (patch: Partial<LightboxMotionConfig>) => {
    const nextLightbox = normalizeLightboxMotionConfig({
      ...lightboxConfig,
      ...patch,
    });
    commitMotion({
      ...motion,
      lightbox: nextLightbox,
    });
  };

  const handleUpdateSlideshow = (patch: Partial<SlideshowMotionConfig>) => {
    const nextSlideshow = normalizeSlideshowMotionConfig({
      ...slideshowConfig,
      ...patch,
    });
    commitMotion({
      ...motion,
      slideshow: nextSlideshow,
    });
  };

  const coverLabel =
    COVER_MOTION_OPTIONS.find((o) => o.id === motion.cover.type)?.label || 'None';
  const textLabel =
    TEXT_MOTION_OPTIONS.find((o) => o.id === motion.text.title.type)?.label || 'None';
  const revealLabel =
    GALLERY_REVEAL_OPTIONS.find((o) => o.id === motion.galleryReveal.type)?.label || 'None';
  const hoverLabel =
    HOVER_EFFECT_OPTIONS.find((o) => o.id === motion.hoverEffect)?.label || 'None';
  const viewerBgLabel =
    LIGHTBOX_BACKGROUND_OPTIONS.find((o) => o.id === lightboxConfig.backgroundStyle)?.label ||
    'Pure Black';
  const slideshowTransLabel =
    SLIDESHOW_TRANSITION_OPTIONS.find((o) => o.id === slideshowConfig.transition)?.label ||
    'Crossfade';

  return (
    <div data-testid="motion-effects-panel" className="space-y-3">
      {!isStudio && (
        <div className="p-2.5 rounded-[8px] border border-[#E7E7F0] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] text-[11px] text-[#646474] dark:text-[#9898A8] leading-relaxed">
          Enable <strong>Studio Design</strong> above to customize cover motion, typography
          reveals, scroll choreography, and hover effects.
        </div>
      )}

      {/* Master Enable Motion Toggle + Replay Bar */}
      <div className="p-2.5 rounded-[8px] border border-[#E7E7F0] dark:border-[#252632] bg-[#FAFAFD] dark:bg-[#121319] space-y-2.5">
        <ToggleRow
          label="Enable Motion"
          description="Cinematic cover, typography, scroll & hover effects."
          checked={motion.enabled}
          disabled={!isStudio}
          onChange={handleMasterToggle}
        />

        <div className="flex items-center gap-1.5 pt-1 border-t border-[#ECECF4] dark:border-[#22232E]">
          <button
            type="button"
            data-testid="motion-replay-btn"
            disabled={!isStudio || !motion.enabled}
            onClick={() => onReplayMotion('all')}
            className="flex-1 h-7.5 px-2.5 rounded-[7px] border border-[#DCDCE8] dark:border-[#2C2D3B] bg-white dark:bg-[#1B1C25] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4A3FF] text-[11.5px] font-medium text-[#18181F] dark:text-[#EFEFF5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Play className="w-3 h-3" strokeWidth={2} />
            <span>Replay Animation</span>
          </button>

          <button
            type="button"
            data-testid="motion-reset-quick-btn"
            disabled={!isStudio}
            title={
              activePreset && customized
                ? `Restore ${activePreset.name} preset defaults`
                : 'Reset motion to Still'
            }
            onClick={handleResetMotion}
            className="h-7.5 px-2 rounded-[7px] border border-[#DCDCE8] dark:border-[#2C2D3B] bg-white dark:bg-[#1B1C25] hover:bg-[#F4F4F9] dark:hover:bg-[#232430] text-[11px] font-medium text-[#646474] dark:text-[#9E9EAE] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-45"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.8} />
            <span>{activePreset && customized ? 'Restore' : 'Reset'}</span>
          </button>
        </div>

        {(activePreset || customized) && (
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8]">
            <span>
              Preset:{' '}
              <strong className="text-[#18181F] dark:text-[#EFEFF5] font-semibold">
                {activePreset ? activePreset.name : 'Custom'}
              </strong>
            </span>
            {customized && (
              <span
                data-testid="motion-customized-badge"
                className="px-1.5 py-0.5 rounded-[4px] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A3FF] font-medium"
              >
                Customized
              </span>
            )}
          </div>
        )}
      </div>

      {prefersReducedMotion && (
        <div
          role="status"
          className="p-2.5 rounded-[8px] border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/70 dark:bg-amber-950/20 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed"
        >
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.8} />
          <span>
            Reduced Motion is active on your device. Decorative animations are paused in preview
            while still saving cleanly for visitors.
          </span>
        </div>
      )}

      {/* 1. MOTION PRESETS */}
      <MotionSubGroup
        id="presets"
        title="Motion Presets"
        summary={activePreset ? (customized ? `${activePreset.name} · Custom` : activePreset.name) : 'Custom'}
        icon={Sparkles}
        isOpen={openGroups.presets}
        onToggle={() => toggleGroup('presets')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {MOTION_PRESETS.map((preset) => {
            const isSelected = motion.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`motion-preset-${preset.id}`}
                disabled={!isStudio}
                aria-pressed={isSelected}
                onClick={() => handleSelectPreset(preset.id)}
                className={`p-2 rounded-[7px] border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'border-[#7020F8] bg-[#7020F8]/8'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] hover:border-[#C8C8D6] dark:hover:border-[#3A3C4C]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11.5px] font-semibold truncate ${
                      isSelected
                        ? 'text-[#7020F8] dark:text-[#C4A3FF]'
                        : 'text-[#18181F] dark:text-[#EFEFF5]'
                    }`}
                  >
                    {preset.name}
                  </span>
                  {isSelected && customized && (
                    <span className="text-[9.5px] font-medium text-[#7020F8] dark:text-[#C4A3FF] shrink-0">
                      Edited
                    </span>
                  )}
                </div>
                <span className="block text-[10px] text-[#6E6E7D] dark:text-[#9696A8] leading-snug mt-0.5 line-clamp-2">
                  {preset.tagline}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0] leading-relaxed">
          Motion presets stay independent of visual themes—switching themes never overwrites your
          motion preferences.
        </p>
      </MotionSubGroup>

      {/* 2. COVER ANIMATION */}
      <MotionSubGroup
        id="cover"
        title="Cover Animation"
        summary={motion.enabled ? coverLabel : 'Off'}
        icon={ImageIcon}
        isOpen={openGroups.cover}
        onToggle={() => toggleGroup('cover')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {COVER_MOTION_OPTIONS.map((opt) => {
            const active = motion.cover.type === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`cover-motion-opt-${opt.id}`}
                disabled={!isStudio}
                aria-pressed={active}
                onClick={() => handleUpdateCover({ type: opt.id }, true)}
                className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                }`}
              >
                <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        {coverCropProtected && (
          <div className="p-2 rounded-[7px] border border-[#E5E5F0] dark:border-[#2A2B38] bg-[#F6F6FB] dark:bg-[#171822] text-[10.5px] text-[#5C5C6B] dark:text-[#A4A4B6] leading-relaxed">
            Your cover image fit is set to <strong>{activeFitMode}</strong>. To avoid cropping the
            photograph, zoom/pan motion plays gracefully as a Soft Fade.
          </div>
        )}

        {motion.cover.type !== 'none' && (
          <div className="space-y-3 pt-1">
            {motion.cover.type !== 'parallax' && (
              <CompactSlider
                label="Duration"
                value={clampedCoverDuration}
                min={coverDurationMin}
                max={coverDurationMax}
                step={coverDurationStep}
                valueLabel={formatDurationSeconds(clampedCoverDuration)}
                disabled={!isStudio}
                onChange={(durationMs) => handleUpdateCover({ durationMs })}
              />
            )}

            {motion.cover.type !== 'soft-fade' && motion.cover.type !== 'curtain-reveal' && (
              <SegmentedControl<MotionIntensity>
                label="Motion intensity"
                value={motion.cover.intensity}
                disabled={!isStudio}
                onChange={(intensity) => handleUpdateCover({ intensity })}
                options={[
                  { value: 'subtle', label: 'Subtle' },
                  { value: 'moderate', label: 'Moderate' },
                  { value: 'expressive', label: 'Expressive' },
                ]}
              />
            )}

            {motion.cover.type === 'curtain-reveal' && (
              <SegmentedControl<CoverCurtainDirection>
                label="Reveal direction"
                value={motion.cover.direction}
                disabled={!isStudio}
                onChange={(direction) => handleUpdateCover({ direction }, true)}
                options={CURTAIN_DIRECTION_OPTIONS}
              />
            )}

            {motion.cover.type !== 'parallax' && (
              <CompactSlider
                label="Start delay"
                value={motion.cover.delayMs}
                min={0}
                max={800}
                step={50}
                valueLabel={`${motion.cover.delayMs}ms`}
                disabled={!isStudio}
                onChange={(delayMs) => handleUpdateCover({ delayMs })}
              />
            )}

            {supportsCoverPlaybackRepeat(motion.cover.type) && (
              <SegmentedControl<'once' | 'repeat'>
                label="Playback"
                value={motion.cover.playback}
                disabled={!isStudio}
                onChange={(playback) => handleUpdateCover({ playback }, true)}
                options={[
                  { value: 'once', label: 'Play once' },
                  { value: 'repeat', label: 'Repeat' },
                ]}
              />
            )}

            {motion.cover.type !== 'parallax' && (
              <button
                type="button"
                disabled={!isStudio || !motion.enabled}
                onClick={() => onReplayMotion('cover')}
                className="w-full h-7 rounded-[6px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[11px] font-medium text-[#4C4C5A] dark:text-[#B4B4C4] hover:border-[#7020F8] hover:text-[#7020F8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
              >
                <Film className="w-3 h-3" strokeWidth={1.8} />
                <span>Replay cover animation</span>
              </button>
            )}
          </div>
        )}
      </MotionSubGroup>

      {/* 3. TEXT ANIMATION */}
      <MotionSubGroup
        id="text"
        title="Text Animation"
        summary={motion.enabled ? textLabel : 'Off'}
        icon={Type}
        isOpen={openGroups.text}
        onToggle={() => toggleGroup('text')}
      >
        <ToggleRow
          label="Link all text animations"
          description="Coordinate title, subtitle & date with a single cadence."
          checked={motion.text.linked}
          disabled={!isStudio}
          onChange={handleToggleTextLinked}
        />

        {!motion.text.linked && (
          <SegmentedControl<TextRoleId>
            label="Text element"
            value={activeTextRole}
            disabled={!isStudio}
            onChange={setActiveTextRole}
            options={[
              { value: 'title', label: 'Title' },
              { value: 'subtitle', label: 'Subtitle' },
              { value: 'support', label: 'Details' },
            ]}
          />
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {TEXT_MOTION_OPTIONS.map((opt) => {
            const active = currentTextRoleConfig.type === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`text-motion-opt-${opt.id}`}
                disabled={!isStudio}
                aria-pressed={active}
                onClick={() => handleUpdateTextRole({ type: opt.id as TextMotionType }, true)}
                className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                }`}
              >
                <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        {currentTextRoleConfig.type !== 'none' && (
          <div className="space-y-3 pt-1">
            <CompactSlider
              label="Duration"
              value={currentTextRoleConfig.durationMs}
              min={300}
              max={1600}
              step={40}
              valueLabel={formatDurationSeconds(currentTextRoleConfig.durationMs)}
              disabled={!isStudio}
              onChange={(durationMs) => handleUpdateTextRole({ durationMs })}
            />

            <CompactSlider
              label="Delay"
              value={currentTextRoleConfig.delayMs}
              min={0}
              max={700}
              step={20}
              valueLabel={`${currentTextRoleConfig.delayMs}ms`}
              disabled={!isStudio}
              onChange={(delayMs) => handleUpdateTextRole({ delayMs })}
            />

            {(currentTextRoleConfig.type === 'word-reveal' ||
              currentTextRoleConfig.type === 'letter-reveal') && (
              <CompactSlider
                label="Stagger"
                value={currentTextRoleConfig.staggerMs}
                min={15}
                max={100}
                step={5}
                valueLabel={`${currentTextRoleConfig.staggerMs}ms`}
                disabled={!isStudio}
                onChange={(staggerMs) => handleUpdateTextRole({ staggerMs })}
              />
            )}

            {(currentTextRoleConfig.type === 'fade-up' ||
              currentTextRoleConfig.type === 'mask-reveal' ||
              currentTextRoleConfig.type === 'word-reveal' ||
              currentTextRoleConfig.type === 'letter-reveal') && (
              <CompactSlider
                label="Movement distance"
                value={currentTextRoleConfig.distancePx}
                min={6}
                max={32}
                step={2}
                valueLabel={`${currentTextRoleConfig.distancePx}px`}
                disabled={!isStudio}
                onChange={(distancePx) => handleUpdateTextRole({ distancePx })}
              />
            )}

            <button
              type="button"
              disabled={!isStudio || !motion.enabled}
              onClick={() => onReplayMotion('text')}
              className="w-full h-7 rounded-[6px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[11px] font-medium text-[#4C4C5A] dark:text-[#B4B4C4] hover:border-[#7020F8] hover:text-[#7020F8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
            >
              <Play className="w-3 h-3" strokeWidth={1.8} />
              <span>Replay text animation</span>
            </button>
          </div>
        )}
      </MotionSubGroup>

      {/* 4. GALLERY REVEAL */}
      <MotionSubGroup
        id="reveal"
        title="Gallery Reveal"
        summary={motion.enabled ? revealLabel : 'Off'}
        icon={LayoutGrid}
        isOpen={openGroups.reveal}
        onToggle={() => toggleGroup('reveal')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {GALLERY_REVEAL_OPTIONS.map((opt) => {
            const active = motion.galleryReveal.type === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`gallery-reveal-opt-${opt.id}`}
                disabled={!isStudio}
                aria-pressed={active}
                onClick={() =>
                  handleUpdateGalleryReveal({ type: opt.id as GalleryRevealType }, true)
                }
                className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                }`}
              >
                <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        {motion.galleryReveal.type !== 'none' && (
          <div className="space-y-3 pt-1">
            <CompactSlider
              label="Reveal duration"
              value={motion.galleryReveal.durationMs}
              min={250}
              max={1000}
              step={25}
              valueLabel={`${motion.galleryReveal.durationMs}ms`}
              disabled={!isStudio}
              onChange={(durationMs) => handleUpdateGalleryReveal({ durationMs })}
            />

            <CompactSlider
              label="Stagger delay"
              value={motion.galleryReveal.staggerMs}
              min={0}
              max={100}
              step={5}
              valueLabel={`${motion.galleryReveal.staggerMs}ms`}
              disabled={!isStudio}
              onChange={(staggerMs) => handleUpdateGalleryReveal({ staggerMs })}
            />

            <ToggleRow
              label="Animate once per visit"
              description="Keep revealed photographs steady when scrolling back up."
              checked={motion.galleryReveal.once}
              disabled={!isStudio}
              onChange={(once) => handleUpdateGalleryReveal({ once })}
            />

            <button
              type="button"
              disabled={!isStudio || !motion.enabled}
              onClick={() => onReplayMotion('gallery')}
              className="w-full h-7 rounded-[6px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[11px] font-medium text-[#4C4C5A] dark:text-[#B4B4C4] hover:border-[#7020F8] hover:text-[#7020F8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
            >
              <Play className="w-3 h-3" strokeWidth={1.8} />
              <span>Replay gallery reveal</span>
            </button>
          </div>
        )}
      </MotionSubGroup>

      {/* 5. HOVER EFFECTS */}
      <MotionSubGroup
        id="hover"
        title="Hover Effects"
        summary={motion.enabled ? hoverLabel : 'Off'}
        icon={MousePointerClick}
        isOpen={openGroups.hover}
        onToggle={() => toggleGroup('hover')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {HOVER_EFFECT_OPTIONS.map((opt) => {
            const active = motion.hoverEffect === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`hover-effect-opt-${opt.id}`}
                disabled={!isStudio}
                aria-pressed={active}
                onClick={() => handleUpdateHoverEffect(opt.id)}
                className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                }`}
              >
                <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0] leading-relaxed">
          Applies on pointer-capable desktop devices and keyboard focus. Original downloadable
          photographs are never modified.
        </p>
      </MotionSubGroup>

      {/* 6. PHOTO VIEWER (LIGHTBOX) */}
      <MotionSubGroup
        id="viewer"
        title="Photo Viewer"
        summary={motion.lightbox ? viewerBgLabel : 'Default'}
        icon={Maximize2}
        isOpen={openGroups.viewer}
        onToggle={() => toggleGroup('viewer')}
      >
        {/* Opening Animation */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Opening animation
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {LIGHTBOX_OPEN_OPTIONS.map((opt) => {
              const active = lightboxConfig.openAnimation === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`lightbox-open-opt-${opt.id}`}
                  disabled={!isStudio}
                  aria-pressed={active}
                  onClick={() => handleUpdateLightbox({ openAnimation: opt.id })}
                  className={`px-2.5 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                  <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Photo Transition */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Photo transition
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {LIGHTBOX_TRANSITION_OPTIONS.map((opt) => {
              const active = lightboxConfig.photoTransition === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`lightbox-transition-opt-${opt.id}`}
                  disabled={!isStudio}
                  aria-pressed={active}
                  onClick={() => handleUpdateLightbox({ photoTransition: opt.id })}
                  className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                  <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transition Speed */}
        {lightboxConfig.photoTransition !== 'none' && (
          <SegmentedControl<LightboxTransitionSpeed>
            label="Transition speed"
            value={lightboxConfig.transitionSpeed}
            disabled={!isStudio}
            onChange={(transitionSpeed) => handleUpdateLightbox({ transitionSpeed })}
            options={LIGHTBOX_SPEED_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
        )}

        {/* Viewer Background */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Viewer background
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {LIGHTBOX_BACKGROUND_OPTIONS.map((opt) => {
              const active = lightboxConfig.backgroundStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`lightbox-bg-opt-${opt.id}`}
                  disabled={!isStudio}
                  aria-pressed={active}
                  onClick={() => handleUpdateLightbox({ backgroundStyle: opt.id })}
                  className={`px-2 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                  <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Blurred Current Photo Controls */}
        {lightboxConfig.backgroundStyle === 'blurred-photo' && (
          <div className="space-y-3 p-2.5 rounded-[7px] border border-[#E5E5F0] dark:border-[#2A2B38] bg-[#F7F7FC] dark:bg-[#171822]">
            <CompactSlider
              label="Blur intensity"
              value={lightboxConfig.blurIntensityPx}
              min={12}
              max={48}
              step={2}
              valueLabel={`${lightboxConfig.blurIntensityPx}px`}
              disabled={!isStudio}
              onChange={(blurIntensityPx) => handleUpdateLightbox({ blurIntensityPx })}
            />
            <CompactSlider
              label="Background darkness"
              value={lightboxConfig.backdropDarknessPct}
              min={20}
              max={85}
              step={5}
              valueLabel={`${lightboxConfig.backdropDarknessPct}%`}
              disabled={!isStudio}
              onChange={(backdropDarknessPct) => handleUpdateLightbox({ backdropDarknessPct })}
            />
          </div>
        )}

        <ToggleRow
          label="Auto-hide controls"
          description="Fade navigation bar after 3 seconds of inactivity."
          checked={lightboxConfig.autoHideControls}
          disabled={!isStudio}
          onChange={(autoHideControls) => handleUpdateLightbox({ autoHideControls })}
        />

        {!motion.enabled &&
          (lightboxConfig.openAnimation !== 'none' || lightboxConfig.photoTransition !== 'none') && (
            <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
              Global motion is currently off—viewer background and controls apply, while decorative
              transitions stay paused until Enable Motion is turned on.
            </p>
          )}

        {onPreviewViewer && (
          <button
            type="button"
            data-testid="preview-photo-viewer-btn"
            disabled={!hasPhotos}
            onClick={() => onPreviewViewer('lightbox')}
            className="w-full h-8 px-3 rounded-[7px] border border-[#DCDCE8] dark:border-[#2C2D3B] bg-white dark:bg-[#1B1C25] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4A3FF] text-[11.5px] font-medium text-[#18181F] dark:text-[#EFEFF5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>Preview Photo Viewer</span>
          </button>
        )}
      </MotionSubGroup>

      {/* 7. SLIDESHOW */}
      <MotionSubGroup
        id="slideshow"
        title="Slideshow"
        summary={motion.slideshow ? `${slideshowConfig.durationSec}s · ${slideshowTransLabel}` : 'Default'}
        icon={PlayCircle}
        isOpen={openGroups.slideshow}
        onToggle={() => toggleGroup('slideshow')}
      >
        <SegmentedControl<SlideshowDurationPresetSec>
          label="Photo duration"
          value={slideshowConfig.durationSec}
          disabled={!isStudio}
          onChange={(durationSec) => handleUpdateSlideshow({ durationSec })}
          options={SLIDESHOW_DURATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Transition
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {SLIDESHOW_TRANSITION_OPTIONS.map((opt) => {
              const active = slideshowConfig.transition === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`slideshow-transition-opt-${opt.id}`}
                  disabled={!isStudio}
                  aria-pressed={active}
                  onClick={() => handleUpdateSlideshow({ transition: opt.id })}
                  className={`px-2.5 py-1.5 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] bg-white dark:bg-[#16171F] text-[#18181F] dark:text-[#EFEFF5] hover:border-[#C8C8D6]'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate">{opt.label}</span>
                  <span className="block text-[9.5px] text-[#767686] dark:text-[#9292A4] truncate">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <ToggleRow
          label="Loop slideshow"
          description="Restart seamlessly from the first photograph after the final frame."
          checked={slideshowConfig.loop}
          disabled={!isStudio}
          onChange={(loop) => handleUpdateSlideshow({ loop })}
        />

        <ToggleRow
          label="Auto-hide controls"
          description="Keep the stage uninterrupted while playing."
          checked={slideshowConfig.autoHideControls}
          disabled={!isStudio}
          onChange={(autoHideControls) => handleUpdateSlideshow({ autoHideControls })}
        />

        {!motion.enabled && slideshowConfig.transition === 'cinematic' && (
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            Global motion is currently off—cinematic zoom and animated transitions remain paused
            until Enable Motion is turned on.
          </p>
        )}

        {onPreviewViewer && (
          <button
            type="button"
            data-testid="preview-slideshow-btn"
            disabled={!hasPhotos}
            onClick={() => onPreviewViewer('slideshow')}
            className="w-full h-8 px-3 rounded-[7px] border border-[#DCDCE8] dark:border-[#2C2D3B] bg-white dark:bg-[#1B1C25] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4A3FF] text-[11.5px] font-medium text-[#18181F] dark:text-[#EFEFF5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <PlayCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>Preview Slideshow</span>
          </button>
        )}
      </MotionSubGroup>

      {/* 8. MOTION SETTINGS */}
      <MotionSubGroup
        id="settings"
        title="Motion Settings"
        summary={`${motion.intensity} · ${motion.speedMultiplier.toFixed(2).replace(/\.00$/, '')}x`}
        icon={SlidersHorizontal}
        isOpen={openGroups.settings}
        onToggle={() => toggleGroup('settings')}
      >
        <SegmentedControl<MotionIntensity>
          label="Global motion intensity"
          value={motion.intensity}
          disabled={!isStudio}
          onChange={handleGlobalIntensityChange}
          options={[
            { value: 'subtle', label: 'Subtle' },
            { value: 'moderate', label: 'Moderate' },
            { value: 'expressive', label: 'Expressive' },
          ]}
        />

        <CompactSlider
          label="Global animation speed"
          value={motion.speedMultiplier}
          min={0.6}
          max={1.6}
          step={0.05}
          valueLabel={`${motion.speedMultiplier.toFixed(2).replace(/0$/, '')}×`}
          disabled={!isStudio}
          onChange={(speedMultiplier) => commitMotion({ ...motion, speedMultiplier })}
        />

        <ToggleRow
          label="Disable decorative motion on mobile"
          description="Keeps mobile galleries instant and battery-friendly."
          checked={motion.disableOnMobile}
          disabled={!isStudio}
          onChange={(disableOnMobile) => commitMotion({ ...motion, disableOnMobile })}
        />

        <p className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0] leading-relaxed">
          Respects visitor reduced-motion preferences automatically and pauses ambient cover
          animations when browser tabs are hidden.
        </p>
      </MotionSubGroup>
    </div>
  );
}
