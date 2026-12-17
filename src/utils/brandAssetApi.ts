import type { BrandLogoAssetRef } from '../types/gallery';
import { validateLogoFileMetadata } from './brandingEngine';

export interface UploadBrandLogoResult {
  ok: true;
  asset: BrandLogoAssetRef;
}

export interface UploadBrandLogoError {
  ok: false;
  error: string;
}

/**
 * Uploads a validated photographer logo (PNG, WebP, or JPEG up to 2 MB)
 * to the authenticated owner-isolated brand asset endpoint.
 * Never embeds base64 data into gallery configuration documents.
 */
export async function uploadBrandLogoFile(
  file: File,
  variantHint: 'light' | 'dark',
  getAuthHeaders: () => Promise<Record<string, string>>,
): Promise<UploadBrandLogoResult | UploadBrandLogoError> {
  const clientCheck = validateLogoFileMetadata(file);
  if (!clientCheck.valid) {
    return { ok: false, error: clientCheck.error || 'Invalid logo file.' };
  }

  try {
    const baseAuthHeaders = await getAuthHeaders();
    const authHeaders: Record<string, string> = {
      ...baseAuthHeaders,
      'Content-Type': file.type || 'application/octet-stream',
      'X-Brand-Mime-Type': file.type || 'application/octet-stream',
      'X-Brand-Filename': encodeURIComponent(file.name || `logo-${variantHint}.png`),
      'X-Brand-Variant': variantHint,
    };

    const res = await fetch('/api/workspace/brand-assets', {
      method: 'POST',
      headers: authHeaders,
      body: file,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.asset?.url) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'Could not upload logo. Please try again.',
      };
    }

    const asset: BrandLogoAssetRef = {
      assetId: data.asset.id,
      url: data.asset.url,
      filename: data.asset.filename,
      mimeType: data.asset.mimeType,
      width: data.asset.width,
      height: data.asset.height,
      sizeBytes: data.asset.sizeBytes,
    };

    return { ok: true, asset };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error uploading logo.',
    };
  }
}

/**
 * Requests reference-safe cleanup of a removed brand logo asset.
 * The server automatically keeps the underlying file intact if it is still
 * referenced by the Account Brand Kit or another gallery.
 */
export async function deleteBrandLogoAssetIfUnused(
  assetId: string | undefined,
  getAuthHeaders: () => Promise<Record<string, string>>,
): Promise<void> {
  if (!assetId) return;
  try {
    const headers = await getAuthHeaders();
    await fetch(`/api/workspace/brand-assets/${encodeURIComponent(assetId)}`, {
      method: 'DELETE',
      headers,
    });
  } catch {
    // Non-blocking cleanup; reference-safe deletion never blocks user flow
  }
}
