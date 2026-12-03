import { google, type drive_v3 } from 'googleapis';
import type { Readable } from 'node:stream';
import type { DriveProviderStatus } from '../src/types/gallery.js';
import { SUPPORTED_IMAGE_MIME_TYPES } from '../src/utils/galleryUtils.js';

export interface DriveRemoteFile {
  driveFileId: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  takenAt: string;
  thumbnailLink?: string;
}

export interface DriveFolderListResult {
  folderId: string;
  folderName: string;
  files: DriveRemoteFile[];
  unsupportedFiles: string[];
  nextPageToken?: string;
}

export interface IDriveProvider {
  getStatus(): DriveProviderStatus;
  validateAndListFolder(folderId: string): Promise<DriveFolderListResult>;
  streamThumbnail(fileId: string): Promise<{ stream: Readable; contentType: string }>;
  streamOriginalFile(fileId: string): Promise<{ stream: Readable; contentType: string; filename: string }>;
}

const SETUP_STEPS = [
  'Create a dedicated read-only Google Cloud service account in your Google Cloud project and enable Google Drive API v3.',
  'Generate a JSON key for the service account and add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to server-side environment secrets.',
  'Share only the specific client event folders in Google Drive with the service account email as "Viewer" (keep folders private).',
  'Paste any shared folder URL in Step 2 of the Create Gallery wizard to synchronize photo metadata without re-uploading.',
];

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const prefix = local.slice(0, Math.min(4, local.length));
  return `${prefix}***@${domain}`;
}

/**
 * Production Google Drive API v3 provider backed by a dedicated read-only Service Account.
 * Never exposes service account private keys or access tokens to the client.
 */
export class GoogleDriveServiceAccountProvider implements IDriveProvider {
  private lastError: string | null = null;
  private cachedClientKey: string | null = null;
  private cachedDriveClient: { drive: drive_v3.Drive; auth: InstanceType<typeof google.auth.JWT> } | null = null;
  private thumbnailLinkCache = new Map<string, { url: string; expiresAt: number }>();
  private thumbnailBufferCache = new Map<string, { buffer: Buffer; contentType: string; expiresAt: number }>();
  private inFlightThumbs = new Map<string, Promise<{ buffer: Buffer; contentType: string }>>();

  private cacheThumbnailLink(fileId: string, url: string) {
    if (!fileId || !url) return;
    if (this.thumbnailLinkCache.size > 3000) {
      const oldestKey = this.thumbnailLinkCache.keys().next().value;
      if (oldestKey) this.thumbnailLinkCache.delete(oldestKey);
    }
    this.thumbnailLinkCache.set(fileId, {
      url,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
  }

  private getCachedThumbnailLink(fileId: string): string | null {
    const entry = this.thumbnailLinkCache.get(fileId);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.thumbnailLinkCache.delete(fileId);
      return null;
    }
    return entry.url;
  }

  private cacheThumbnailBuffer(key: string, buffer: Buffer, contentType: string) {
    if (buffer.length > 2 * 1024 * 1024) return;
    if (this.thumbnailBufferCache.size >= 400) {
      const oldestKey = this.thumbnailBufferCache.keys().next().value;
      if (oldestKey) this.thumbnailBufferCache.delete(oldestKey);
    }
    this.thumbnailBufferCache.set(key, {
      buffer,
      contentType,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
  }

  private getCachedThumbnailBuffer(key: string): { buffer: Buffer; contentType: string } | null {
    const entry = this.thumbnailBufferCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.thumbnailBufferCache.delete(key);
      return null;
    }
    return { buffer: entry.buffer, contentType: entry.contentType };
  }

  private getCredentials(): { email: string; privateKey: string } | null {
    const email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim().replace(/^["']|["']$/g, '');
    const rawKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').trim().replace(/^["']|["']$/g, '');
    if (!email || !rawKey) {
      return null;
    }
    const privateKey = rawKey.replace(/\\n/g, '\n');
    return { email, privateKey };
  }

  private createDriveClient(): { drive: drive_v3.Drive; auth: InstanceType<typeof google.auth.JWT> } {
    const creds = this.getCredentials();
    if (!creds) {
      throw new Error(
        'Google Drive service account credentials are not configured on the server. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to your environment secrets.',
      );
    }

    const clientKey = `${creds.email}:${creds.privateKey.length}`;
    if (this.cachedDriveClient && this.cachedClientKey === clientKey) {
      return this.cachedDriveClient;
    }

    const auth = new google.auth.JWT({
      email: creds.email,
      key: creds.privateKey,
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    });

    const drive = google.drive({ version: 'v3', auth });
    this.cachedClientKey = clientKey;
    this.cachedDriveClient = { drive, auth };
    return this.cachedDriveClient;
  }

  getStatus(): DriveProviderStatus {
    const creds = this.getCredentials();
    if (!creds) {
      return {
        configured: false,
        mode: 'unconfigured',
        serviceAccountEmailMasked: null,
        lastError: this.lastError,
        setupSteps: SETUP_STEPS,
      };
    }

    return {
      configured: true,
      mode: 'service_account',
      serviceAccountEmailMasked: maskEmail(creds.email),
      lastError: this.lastError,
      setupSteps: SETUP_STEPS,
    };
  }

  async validateAndListFolder(folderId: string): Promise<DriveFolderListResult> {
    const { drive } = this.createDriveClient();

    try {
      // 1. Validate folder metadata and accessibility
      const folderMeta = await drive.files.get({
        fileId: folderId,
        fields: 'id, name, mimeType, trashed',
        supportsAllDrives: true,
      });

      if (folderMeta.data.trashed) {
        throw new Error('This Google Drive folder is in the trash. Restore it before syncing.');
      }

      if (folderMeta.data.mimeType !== 'application/vnd.google-apps.folder') {
        throw new Error('The provided Google Drive identifier does not refer to a folder.');
      }

      // 2. Paginated file listing (Standard Tier friendly, read-only)
      const files: DriveRemoteFile[] = [];
      const unsupportedFiles: string[] = [];
      let pageToken: string | undefined;
      let pageCount = 0;
      const MAX_PAGES = 10; // up to 1,000 files per manual sync

      do {
        const response = await drive.files.list({
          q: `'${folderId.replace(/'/g, '')}' in parents and trashed = false`,
          fields:
            'nextPageToken, files(id, name, mimeType, size, createdTime, imageMediaMetadata(width, height, time), thumbnailLink)',
          orderBy: 'name',
          pageSize: 100,
          pageToken,
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
        });

        for (const file of response.data.files || []) {
          if (!file.id || !file.name || !file.mimeType) continue;
          if (file.mimeType === 'application/vnd.google-apps.folder') continue;

          if (!SUPPORTED_IMAGE_MIME_TYPES.has(file.mimeType.toLowerCase())) {
            unsupportedFiles.push(file.name);
            continue;
          }

          if (file.thumbnailLink) {
            this.cacheThumbnailLink(file.id, file.thumbnailLink);
          }

          files.push({
            driveFileId: file.id,
            filename: file.name,
            mimeType: file.mimeType,
            width: Number(file.imageMediaMetadata?.width) || 1600,
            height: Number(file.imageMediaMetadata?.height) || 1067,
            sizeBytes: Number(file.size) || 0,
            takenAt: file.imageMediaMetadata?.time || file.createdTime || new Date().toISOString(),
            thumbnailLink: file.thumbnailLink || undefined,
          });
        }

        pageToken = response.data.nextPageToken || undefined;
        pageCount += 1;
      } while (pageToken && pageCount < MAX_PAGES);

      this.lastError = null;
      return {
        folderId,
        folderName: folderMeta.data.name || 'Shared Drive Folder',
        files,
        unsupportedFiles,
        nextPageToken: pageToken,
      };
    } catch (err: unknown) {
      const message = this.translateDriveError(err);
      this.lastError = message;
      throw new Error(message);
    }
  }

  async fetchThumbnailBuffer(
    fileId: string,
    maxDim: number = 480,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const safeDim = Math.max(240, Math.min(2048, Math.round(maxDim)));
    const cacheKey = `${fileId}:${safeDim}`;
    const cached = this.getCachedThumbnailBuffer(cacheKey);
    if (cached) {
      return cached;
    }

    const existingFlight = this.inFlightThumbs.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const task = this.loadThumbnailBufferUncached(fileId, safeDim, cacheKey).finally(() => {
      this.inFlightThumbs.delete(cacheKey);
    });
    this.inFlightThumbs.set(cacheKey, task);
    return task;
  }

  private async loadThumbnailBufferUncached(
    fileId: string,
    safeDim: number,
    cacheKey: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const { drive, auth } = this.createDriveClient();
    let thumbUrl = this.getCachedThumbnailLink(fileId);

    if (!thumbUrl) {
      const meta = await drive.files.get({
        fileId,
        fields: 'thumbnailLink, mimeType',
        supportsAllDrives: true,
      });
      if (meta.data.thumbnailLink) {
        thumbUrl = meta.data.thumbnailLink;
        this.cacheThumbnailLink(fileId, thumbUrl);
      }
    }

    const tryFetch = async (url: string, withAuth: boolean): Promise<{ buffer: Buffer; contentType: string } | null> => {
      try {
        let headers: Record<string, string> | undefined;
        if (withAuth) {
          const tokenResp = await auth.getAccessToken();
          if (tokenResp.token) {
            headers = { Authorization: `Bearer ${tokenResp.token}` };
          }
        }
        const res = await fetch(url, { headers });
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || 'image/jpeg';
        if (!contentType.startsWith('image/')) return null;
        const arr = await res.arrayBuffer();
        const buffer = Buffer.from(arr);
        if (buffer.length === 0) return null;
        return { buffer, contentType };
      } catch {
        return null;
      }
    };

    if (thumbUrl) {
      const resizedUrl = thumbUrl.replace(/=s\d+$/, `=s${safeDim}`);
      // Try pre-signed thumbnail URL directly first (avoids extra OAuth overhead)
      const attempt1 = await tryFetch(resizedUrl, false);
      if (attempt1) {
        this.cacheThumbnailBuffer(cacheKey, attempt1.buffer, attempt1.contentType);
        return attempt1;
      }
      const attempt2 = await tryFetch(resizedUrl, true);
      if (attempt2) {
        this.cacheThumbnailBuffer(cacheKey, attempt2.buffer, attempt2.contentType);
        return attempt2;
      }
      if (resizedUrl !== thumbUrl) {
        const attempt3 = await tryFetch(thumbUrl, false);
        if (attempt3) {
          this.cacheThumbnailBuffer(cacheKey, attempt3.buffer, attempt3.contentType);
          return attempt3;
        }
      }
    }

    // Fallback to streaming original media into a buffer if Drive hasn't generated a thumbnail yet
    const original = await this.streamOriginalFile(fileId);
    const chunks: Buffer[] = [];
    for await (const chunk of original.stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);
    this.cacheThumbnailBuffer(cacheKey, buffer, original.contentType);
    return { buffer, contentType: original.contentType };
  }

  async streamThumbnail(fileId: string, maxDim: number = 480): Promise<{ stream: Readable; contentType: string }> {
    const { Readable: NodeReadable } = await import('node:stream');
    const { buffer, contentType } = await this.fetchThumbnailBuffer(fileId, maxDim);
    return { stream: NodeReadable.from(buffer), contentType };
  }

  async streamOriginalFile(
    fileId: string,
  ): Promise<{ stream: Readable; contentType: string; filename: string }> {
    const { drive } = this.createDriveClient();
    const meta = await drive.files.get({
      fileId,
      fields: 'name, mimeType',
      supportsAllDrives: true,
    });

    const mediaRes = await drive.files.get(
      {
        fileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      { responseType: 'stream' },
    );

    return {
      stream: mediaRes.data as unknown as Readable,
      contentType: meta.data.mimeType || 'image/jpeg',
      filename: meta.data.name || 'photo.jpg',
    };
  }

  private translateDriveError(err: unknown): string {
    const code = (err as { code?: number; status?: number })?.code ?? (err as { status?: number })?.status;
    const rawMsg = err instanceof Error ? err.message : String(err);

    if (code === 404) {
      return 'Folder not found or not shared with the PaperGallery service account. Share the folder as "Viewer" and try again.';
    }
    if (code === 403) {
      if (rawMsg.toLowerCase().includes('quota') || rawMsg.toLowerCase().includes('rate')) {
        return 'Google Drive API quota limit reached temporarily. Please wait a minute and retry synchronization.';
      }
      return 'Permission denied by Google Drive. Verify that the folder is shared with the service account email as Viewer.';
    }
    if (code === 401) {
      return 'Google Drive service account authentication failed or expired. Check GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.';
    }
    if (code === 429) {
      return 'Too many requests to Google Drive API. Please retry shortly.';
    }
    return rawMsg || 'Unable to connect to Google Drive folder.';
  }
}

export const driveProvider = new GoogleDriveServiceAccountProvider();
