import React, { useRef } from 'react';
import { ChevronDown, Crosshair } from 'lucide-react';
import type { CoverStyle, GalleryLayoutMode } from '../../types/gallery';
import { SafeImage } from '../SafeImage';

interface AccordionSectionProps {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  isOpen: boolean;
  onToggle: () => void;
  badge?: string;
  children: React.ReactNode;
}

export function AccordionSection({
  id,
  title,
  icon: Icon,
  isOpen,
  onToggle,
  badge,
  children,
}: AccordionSectionProps) {
  return (
    <section
      data-testid={`studio-section-${id}`}
      className="border-b border-[#ECECF2] dark:border-[#23242E]"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`studio-panel-${id}`}
        className="w-full h-11 px-4 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAFD] dark:hover:bg-[#1B1C24] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className="w-3.5 h-3.5 text-[#646474] dark:text-[#9898A8] shrink-0"
            strokeWidth={1.8}
          />
          <span className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#111114] dark:text-[#F4F4F8] truncate">
            {title}
          </span>
          {badge && (
            <span className="text-[10.5px] font-medium text-[#7020F8] dark:text-[#B388FF] truncate">
              {badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#767686] dark:text-[#8A8A9C] transition-transform duration-150 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.8}
        />
      </button>

      {isOpen && (
        <div
          id={`studio-panel-${id}`}
          className="px-4 pb-4 pt-1.5 space-y-4"
        >
          {children}
        </div>
      )}
    </section>
  );
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

interface SegmentedControlProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Distributes width proportionally to label length so longer labels like "Standard" never truncate. */
  proportional?: boolean;
}

export function SegmentedControl<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  proportional = false,
}: SegmentedControlProps<T>) {
  return (
    <div className="space-y-1.5">
      <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
        {label}
      </span>
      <div
        role="group"
        aria-label={label}
        style={
          proportional
            ? undefined
            : {
                gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
              }
        }
        className={`${
          proportional ? 'flex items-center' : 'grid'
        } gap-0.5 p-0.5 rounded-[8px] bg-[#F2F2F7] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#252630]`}
      >
        {options.map((opt) => {
          const active = opt.value === value;
          const Icon = opt.icon;
          return (
            <button
              key={String(opt.value)}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`min-h-[34px] md:min-h-0 md:h-7 ${
                proportional ? 'flex-auto px-1.5 text-[11px] whitespace-nowrap' : 'px-2 text-[11.5px]'
              } rounded-[6px] font-medium inline-flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-45 ${
                active
                  ? 'bg-white dark:bg-[#242530] text-[#111114] dark:text-white shadow-[0_1px_2px_rgba(17,17,20,0.08)]'
                  : 'text-[#626270] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white'
              }`}
            >
              {Icon && <Icon className="w-3 h-3 shrink-0" strokeWidth={1.8} />}
              <span className={proportional ? 'whitespace-nowrap' : 'truncate'}>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface CompactSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueLabel?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function CompactSlider({
  label,
  value,
  min,
  max,
  step = 1,
  valueLabel,
  onChange,
  disabled = false,
}: CompactSliderProps) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
          {label}
        </span>
        <span className="text-[11px] font-mono tabular-nums text-[#343440] dark:text-[#D2D2DF]">
          {valueLabel ?? `${value}%`}
        </span>
      </div>
      <div className="py-2 md:py-0.5 flex items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-1.5 rounded-full accent-[#7020F8] bg-[#E6E6EE] dark:bg-[#2A2B36] cursor-pointer disabled:opacity-45"
        />
      </div>
    </label>
  );
}

interface ColorSwatch {
  label: string;
  hex: string;
}

interface ColorSwatchFieldProps {
  label: string;
  value: string;
  swatches: readonly ColorSwatch[];
  onChange: (hex: string) => void;
  disabled?: boolean;
}

export function ColorSwatchField({
  label,
  value,
  swatches,
  onChange,
  disabled = false,
}: ColorSwatchFieldProps) {
  const normalized = (value || '').trim().toUpperCase();

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
          {label}
        </span>
        <span className="text-[10.5px] font-mono uppercase text-[#767686] dark:text-[#8E8EA0]">
          {normalized || '#FFFFFF'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {swatches.map((swatch) => {
            const active = swatch.hex.toUpperCase() === normalized;
            return (
              <button
                key={swatch.hex}
                type="button"
                disabled={disabled}
                onClick={() => onChange(swatch.hex)}
                title={`${swatch.label} (${swatch.hex})`}
                aria-label={`${label}: ${swatch.label}`}
                aria-pressed={active}
                style={{ backgroundColor: swatch.hex }}
                className={`w-6 h-6 rounded-[6px] border transition-transform cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#7020F8] ring-2 ring-[#7020F8]/35 scale-105'
                    : 'border-black/15 dark:border-white/20 hover:scale-105'
                }`}
              />
            );
          })}
        </div>

        <label
          title={`Custom ${label.toLowerCase()}`}
          className="relative w-7 h-6 rounded-[6px] border border-[#DCDCE6] dark:border-[#323342] overflow-hidden shrink-0 cursor-pointer flex items-center justify-center bg-[#FAFAFC] dark:bg-[#1B1C24]"
        >
          <span
            aria-hidden="true"
            style={{ backgroundColor: /^#[0-9A-F]{3,6}$/i.test(value) ? value : '#7020F8' }}
            className="w-4 h-3.5 rounded-[3px] border border-black/10"
          />
          <input
            type="color"
            disabled={disabled}
            aria-label={`Custom ${label.toLowerCase()} color picker`}
            value={/^#[0-9A-F]{6}$/i.test(value) ? value : '#7020F8'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        <span className="block text-[12px] font-medium text-[#1D1D24] dark:text-[#ECECF4] leading-snug">
          {label}
        </span>
        {description && (
          <span className="block text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 md:h-5 md:w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 cursor-pointer disabled:opacity-45 mt-0.5 ${
          checked
            ? 'bg-[#7020F8]'
            : 'bg-[#D6D6E0] dark:bg-[#2F303E]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 md:h-4 md:w-4 rounded-full bg-white shadow-sm transform transition-transform duration-150 ${
            checked ? 'translate-x-5 md:translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

interface FocalPointPadProps {
  imageUrl?: string;
  focalX: number;
  focalY: number;
  onChange: (x: number, y: number) => void;
  disabled?: boolean;
}

export function FocalPointPad({
  imageUrl,
  focalX,
  focalY,
  onChange,
  disabled = false,
}: FocalPointPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (disabled || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    onChange(x, y);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2] inline-flex items-center gap-1">
          <Crosshair className="w-3 h-3" /> Focal point
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(50, 42)}
          className="text-[11px] font-medium text-[#7020F8] dark:text-[#B388FF] hover:underline cursor-pointer disabled:opacity-45"
        >
          Reset
        </button>
      </div>

      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) {
            updateFromPointer(e.clientX, e.clientY);
          }
        }}
        className={`relative w-full aspect-[16/9] rounded-[8px] overflow-hidden border border-[#DCDCE6] dark:border-[#2C2D3A] bg-[#18181E] select-none touch-none ${
          disabled ? 'opacity-50' : 'cursor-crosshair'
        }`}
      >
        {imageUrl ? (
          <SafeImage
            src={imageUrl}
            alt="Cover focal point preview"
            className="w-full h-full object-cover pointer-events-none opacity-90"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[11px] text-[#8E8EA0]">
            No cover photograph selected
          </div>
        )}

        {/* Rule-of-thirds hairline guide */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '33.33% 33.33%',
          }}
        />

        {/* Focal crosshair handle */}
        <div
          aria-hidden="true"
          style={{
            left: `${focalX}%`,
            top: `${focalY}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white bg-[#7020F8]/80 shadow-[0_1px_6px_rgba(0,0,0,0.5)] pointer-events-none flex items-center justify-center"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
        </div>
      </div>
    </div>
  );
}

export function CoverStyleWireframe({ style }: { style: CoverStyle }) {
  if (style === 'fullscreen') {
    return (
      <svg viewBox="0 0 48 30" className="w-full h-7" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="46" height="28" rx="3" className="fill-current opacity-18 stroke-current" strokeWidth="1.2" />
        <rect x="6" y="18" width="22" height="2.5" rx="1" className="fill-current opacity-85" />
        <rect x="6" y="22.5" width="14" height="1.5" rx="0.75" className="fill-current opacity-50" />
      </svg>
    );
  }
  if (style === 'split') {
    return (
      <svg viewBox="0 0 48 30" className="w-full h-7" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="46" height="28" rx="3" className="stroke-current opacity-40" strokeWidth="1.2" />
        <rect x="22" y="1.6" width="24.4" height="26.8" rx="2" className="fill-current opacity-22" />
        <rect x="5" y="11" width="13" height="2.5" rx="1" className="fill-current opacity-85" />
        <rect x="5" y="15.5" width="10" height="1.5" rx="0.75" className="fill-current opacity-50" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 30" className="w-full h-7" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="46" height="28" rx="3" className="stroke-current opacity-40" strokeWidth="1.2" />
      <rect x="12" y="10" width="24" height="2.5" rx="1" className="fill-current opacity-85" />
      <rect x="16" y="15" width="16" height="1.5" rx="0.75" className="fill-current opacity-45" />
      <line x1="8" y1="23" x2="40" y2="23" className="stroke-current opacity-25" strokeWidth="1" />
    </svg>
  );
}

export function LayoutModeWireframe({ layout }: { layout: GalleryLayoutMode }) {
  if (layout === 'masonry') {
    return (
      <svg viewBox="0 0 44 28" className="w-11 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="11" height="14" rx="1.5" className="fill-current opacity-25" />
        <rect x="2" y="18" width="11" height="8" rx="1.5" className="fill-current opacity-45" />
        <rect x="16" y="2" width="12" height="9" rx="1.5" className="fill-current opacity-45" />
        <rect x="16" y="13" width="12" height="13" rx="1.5" className="fill-current opacity-25" />
        <rect x="31" y="2" width="11" height="16" rx="1.5" className="fill-current opacity-35" />
        <rect x="31" y="20" width="11" height="6" rx="1.5" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (layout === 'editorial') {
    return (
      <svg viewBox="0 0 44 28" className="w-11 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="40" height="12" rx="1.5" className="fill-current opacity-40" />
        <rect x="2" y="16" width="19" height="10" rx="1.5" className="fill-current opacity-25" />
        <rect x="23" y="16" width="19" height="10" rx="1.5" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (layout === 'mosaic') {
    return (
      <svg viewBox="0 0 44 28" className="w-11 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="22" height="12" rx="1.5" className="fill-current opacity-45" />
        <rect x="26" y="2" width="16" height="12" rx="1.5" className="fill-current opacity-25" />
        <rect x="2" y="16" width="12" height="10" rx="1.5" className="fill-current opacity-25" />
        <rect x="16" y="16" width="12" height="10" rx="1.5" className="fill-current opacity-35" />
        <rect x="30" y="16" width="12" height="10" rx="1.5" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (layout === 'classic') {
    return (
      <svg viewBox="0 0 44 28" className="w-11 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="12" height="11" rx="1.5" className="fill-current opacity-35" />
        <rect x="16" y="2" width="12" height="11" rx="1.5" className="fill-current opacity-35" />
        <rect x="30" y="2" width="12" height="11" rx="1.5" className="fill-current opacity-35" />
        <rect x="2" y="15" width="12" height="11" rx="1.5" className="fill-current opacity-25" />
        <rect x="16" y="15" width="12" height="11" rx="1.5" className="fill-current opacity-25" />
        <rect x="30" y="15" width="12" height="11" rx="1.5" className="fill-current opacity-25" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 28" className="w-11 h-7 shrink-0" fill="none" aria-hidden="true">
      <rect x="3" y="2" width="8" height="24" rx="1.5" className="fill-current opacity-35" />
      <rect x="13" y="2" width="8" height="24" rx="1.5" className="fill-current opacity-25" />
      <rect x="23" y="2" width="8" height="24" rx="1.5" className="fill-current opacity-35" />
      <rect x="33" y="2" width="8" height="24" rx="1.5" className="fill-current opacity-25" />
    </svg>
  );
}
