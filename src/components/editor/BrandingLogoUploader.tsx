import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import type { BrandLogoAssetRef } from '../../types/gallery';
import { deleteBrandLogoAssetIfUnused, uploadBrandLogoFile } from '../../utils/brandAssetApi';

interface BrandingLogoUploaderProps {
  label: string;
  description: string;
  variantHint: 'light' | 'dark';
  value: BrandLogoAssetRef | null | undefined;
  disabled?: boolean;
  compact?: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onChange: (next: BrandLogoAssetRef | null) => void;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

function formatBytes(sizeBytes?: number): string {
  if (!sizeBytes || sizeBytes <= 0) return '';
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${Math.round(sizeBytes / 1024)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Reusable authorized logo uploader for Light-background and Dark-background logo variants.
 * Uploads PNG, WebP, or JPEG (max 2 MB) to /api/workspace/brand-assets and renders
 * side-by-side miniature previews on both light and dark surfaces.
 */
export function BrandingLogoUploader({
  label,
  description,
  variantHint,
  value,
  disabled = false,
  compact = false,
  getAuthHeaders,
  onChange,
  onNotify,
}: BrandingLogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || disabled) return;

    setError(null);
    setUploading(true);
    setPreviewBroken(false);

    const previousAssetId = value?.assetId;
    const result = await uploadBrandLogoFile(file, variantHint, getAuthHeaders);
    setUploading(false);

    if (!result.ok) {
      setError(result.error);
      onNotify?.(result.error, 'error');
      return;
    }

    onChange(result.asset);
    onNotify?.('Logo uploaded successfully.', 'success');

    // Non-blocking reference-safe cleanup of replaced asset (server preserves if still used elsewhere)
    if (previousAssetId && previousAssetId !== result.asset.assetId) {
      window.setTimeout(() => {
        void deleteBrandLogoAssetIfUnused(previousAssetId, getAuthHeaders);
      }, 1500);
    }
  };

  const handleRemove = () => {
    if (disabled || !value) return;
    const removedAssetId = value.assetId;
    setError(null);
    setPreviewBroken(false);
    onChange(null);
    onNotify?.('Logo removed from this slot.', 'info');

    // Reference-safe cleanup after state settles (server keeps file if referenced elsewhere)
    if (removedAssetId) {
      window.setTimeout(() => {
        void deleteBrandLogoAssetIfUnused(removedAssetId, getAuthHeaders);
      }, 1500);
    }
  };

  const hasLogo = Boolean(value?.url);

  return (
    <div
      data-testid={`logo-uploader-${variantHint}`}
      className="rounded-[9px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] p-3 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#111114] dark:text-[#F4F4F8] leading-snug">
            {label}
          </p>
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed mt-0.5">
            {description}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          disabled={disabled || uploading}
          onChange={(e) => void handleFileChange(e)}
          className="sr-only"
          aria-label={`Upload ${label}`}
        />
      </div>

      {hasLogo && value && !previewBroken ? (
        <div className="space-y-2">
          {/* Side-by-side miniature previews on Light and Dark surfaces */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-[7px] border border-[#E2E2EC] bg-white px-2.5 py-2 flex flex-col items-center justify-center gap-1 min-h-[54px]">
              <img
                src={value.url}
                alt={`${label} preview on light background`}
                onError={() => setPreviewBroken(true)}
                className="max-h-7 max-w-full object-contain block"
              />
              <span className="text-[9.5px] text-[#7A7A8A]">Light</span>
            </div>
            <div className="rounded-[7px] border border-[#2C2D3A] bg-[#14151A] px-2.5 py-2 flex flex-col items-center justify-center gap-1 min-h-[54px]">
              <img
                src={value.url}
                alt={`${label} preview on dark background`}
                onError={() => setPreviewBroken(true)}
                className="max-h-7 max-w-full object-contain block"
              />
              <span className="text-[9.5px] text-[#9A9AAA]">Dark</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] truncate">
              {value.filename || 'Uploaded logo'}
              {value.sizeBytes ? ` · ${formatBytes(value.sizeBytes)}` : ''}
            </p>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => inputRef.current?.click()}
                className="h-6.5 px-2 rounded-[6px] border border-[#DCDCE6] dark:border-[#2F303E] text-[10.5px] font-medium inline-flex items-center gap-1 text-[#2E2E3A] dark:text-[#E2E2EC] hover:border-[#7020F8] hover:text-[#7020F8] disabled:opacity-45 cursor-pointer transition-colors"
              >
                {uploading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Replace</span>
              </button>
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={handleRemove}
                aria-label={`Remove ${label}`}
                className="h-6.5 w-6.5 rounded-[6px] border border-[#DCDCE6] dark:border-[#2F303E] inline-flex items-center justify-center text-[#6E6E7D] hover:border-red-400 hover:text-red-600 disabled:opacity-45 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className={`w-full ${
            compact ? 'py-3' : 'py-4'
          } px-3 rounded-[7px] border border-dashed border-[#D2D2E0] dark:border-[#323342] hover:border-[#7020F8] hover:bg-[#7020F8]/4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors disabled:opacity-45 cursor-pointer`}
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 text-[#7020F8] animate-spin" />
          ) : (
            <ImagePlus className="w-4 h-4 text-[#6E6E7D] dark:text-[#9696A8]" strokeWidth={1.75} />
          )}
          <span className="text-[11.5px] font-medium text-[#2E2E3A] dark:text-[#E2E2EC]">
            {uploading ? 'Uploading logo…' : 'Upload PNG, WebP, or JPEG'}
          </span>
          <span className="text-[10px] text-[#7A7A8C]">
            Transparent PNG recommended · Max 2 MB
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-red-600 dark:text-red-400 leading-snug">
          {error}
        </p>
      )}
    </div>
  );
}
