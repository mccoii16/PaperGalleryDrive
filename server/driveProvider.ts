import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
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

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_READONLY_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

const SETUP_STEPS = [
  'Create a dedicated read-only Google Cloud service account in your Google Cloud project and enable Google Drive API v3.',
  'Generate a JSON key for the service account and add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to server-side environment secrets.',
  'In Google Drive, set your event folder sharing to "Anyone with the link → Viewer" (or share it with the connector email as Viewer).',
  'Paste the folder link in Step 2 of the Create Gallery wizard. Published galleries automatically sync newly uploaded photos.',
];

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const prefix = local.slice(0, Math.min(4, local.length));
  return `${prefix}***@${domain}`;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function createServiceAccountJwtAssertion(
  email: string,
  privateKey: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: DRIVE_READONLY_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  return `${signingInput}.${signature}`;
}

export function resizeGoogleThumbnailUrl(rawUrl: string, maxDim: number): string {
  const safeDim = Math.max(240, Math.min(2048, Math.round(maxDim)));
  if (/=s\d+(-[a-zA-Z0-9]+)*$/.test(rawUrl)) {
    return rawUrl.replace(/=s\d+(-[a-zA-Z0-9]+)*$/, `=s${safeDim}`);
  }
  return rawUrl;
}

interface DriveApiFileMetadata {
  id?: string;
  name?: string;
  mimeType?: string;
  trashed?: boolean;
  description?: string;
  owners?: Array<{
    emailAddress?: string;
    displayName?: string;
  }>;
  size?: string;
  createdTime?: string;
  thumbnailLink?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    time?: string;
  };
}

export interface DriveFolderOwnershipInfo {
  folderId: string;
  folderName: string;
  mimeType: string;
  trashed: boolean;
  description: string;
  ownerEmails: string[];
}

interface DriveApiListResponse {
  nextPageToken?: string;
  files?: DriveApiFileMetadata[];
}

class DriveHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Lightweight, zero-cold-start Google Drive API v3 provider backed by a dedicated
 * read-only Service Account using native Node crypto + fetch (no heavy googleapis SDK).
 * Never exposes service account private keys or access tokens to the client.
 */
export class GoogleDriveServiceAccountProvider implements IDriveProvider {
  private lastError: string | null = null;
  private cachedAccessToken: { key: string; token: string; expiresAt: number } | null = null;
  private inFlightTokenPromise: Promise<string> | null = null;

  private thumbnailLinkCache = new Map<string, { url: string; expiresAt: number }>();
  private folderPrimedAt = new Map<string, number>();
  private inFlightFolderPrime = new Map<string, Promise<void>>();

  private thumbnailBufferCache = new Map<string, { buffer: Buffer; contentType: string; expiresAt: number }>();
  private inFlightThumbs = new Map<string, Promise<{ buffer: Buffer; contentType: string }>>();

  private cacheThumbnailLink(fileId: string, url: string) {
    if (!fileId || !url) return;
    if (this.thumbnailLinkCache.size > 4000) {
      const oldestKey = this.thumbnailLinkCache.keys().next().value;
      if (oldestKey) this.thumbnailLinkCache.delete(oldestKey);
    }
    this.thumbnailLinkCache.set(fileId, {
      url,
      expiresAt: Date.now() + 25 * 60 * 1000,
    });
  }

  getCachedThumbnailLink(fileId: string): string | null {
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

  private async getAccessToken(): Promise<string> {
    const creds = this.getCredentials();
    if (!creds) {
      throw new DriveHttpError(
        401,
        'Google Drive service account credentials are not configured on the server. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to your environment secrets.',
      );
    }

    const credKey = `${creds.email}:${creds.privateKey.length}`;
    if (
      this.cachedAccessToken &&
      this.cachedAccessToken.key === credKey &&
      this.cachedAccessToken.expiresAt > Date.now() + 60_000
    ) {
      return this.cachedAccessToken.token;
    }

    if (this.inFlightTokenPromise) {
      return this.inFlightTokenPromise;
    }

    const task = (async () => {
      const assertion = createServiceAccountJwtAssertion(creds.email, creds.privateKey);
      const body = new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      });

      const res = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        access_token?: string;
        expires_in?: number;
        error_description?: string;
        error?: string;
      };

      if (!res.ok || !payload.access_token) {
        throw new DriveHttpError(
          res.status || 401,
          payload.error_description || payload.error || 'Failed to authenticate Google Drive service account.',
        );
      }

      const ttlSeconds = Math.max(300, Number(payload.expires_in) || 3600);
      this.cachedAccessToken = {
        key: credKey,
        token: payload.access_token,
        expiresAt: Date.now() + (ttlSeconds - 120) * 1000,
      };
      return payload.access_token;
    })().finally(() => {
      this.inFlightTokenPromise = null;
    });

    this.inFlightTokenPromise = task;
    return task;
  }

  private async driveGetJson<T>(endpointPath: string, params: Record<string, string>): Promise<T> {
    const token = await this.getAccessToken();
    const url = new URL(`${DRIVE_API_BASE}${endpointPath}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, v);
      }
    }

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; code?: number };
      };
      throw new DriveHttpError(
        res.status,
        errBody?.error?.message || `Google Drive API error (${res.status})`,
      );
    }

    return (await res.json()) as T;
  }

  getStatus(includeShareEmail: boolean = false): DriveProviderStatus {
    const creds = this.getCredentials();
    if (!creds) {
      return {
        configured: false,
        mode: 'unconfigured',
        serviceAccountEmailMasked: null,
        serviceAccountShareEmail: null,
        lastError: this.lastError,
        setupSteps: SETUP_STEPS,
      };
    }

    return {
      configured: true,
      mode: 'service_account',
      serviceAccountEmailMasked: maskEmail(creds.email),
      serviceAccountShareEmail: includeShareEmail ? creds.email : undefined,
      lastError: this.lastError,
      setupSteps: SETUP_STEPS,
    };
  }

  /**
   * Fetches folder ownership & description metadata from Google Drive API v3 so the
   * backend can verify folder ownership before binding a folder to a tenant account.
   */
  async getFolderOwnershipInfo(folderId: string): Promise<DriveFolderOwnershipInfo> {
    try {
      const meta = await this.driveGetJson<DriveApiFileMetadata>(
        `/files/${encodeURIComponent(folderId)}`,
        {
          fields: 'id,name,mimeType,trashed,description,owners(emailAddress,displayName)',
          supportsAllDrives: 'true',
        },
      );

      if (meta.trashed) {
        throw new Error('This Google Drive folder is in the trash. Restore it before connecting.');
      }

      if (meta.mimeType !== 'application/vnd.google-apps.folder') {
        throw new Error('The provided Google Drive identifier does not refer to a folder.');
      }

      const ownerEmails = (meta.owners || [])
        .map((o) => String(o.emailAddress || '').trim().toLowerCase())
        .filter(Boolean);

      return {
        folderId: meta.id || folderId,
        folderName: meta.name || 'Shared Drive Folder',
        mimeType: meta.mimeType || 'application/vnd.google-apps.folder',
        trashed: Boolean(meta.trashed),
        description: String(meta.description || ''),
        ownerEmails,
      };
    } catch (err: unknown) {
      const message = this.translateDriveError(err);
      this.lastError = message;
      throw new Error(message);
    }
  }

  /**
   * Batch-fetches fresh Google CDN thumbnailLinks for an entire folder in 1 lightweight
   * API call (cached 20 minutes per folder and deduplicated in-flight). Eliminates
   * per-photo Drive API round-trips on serverless cold starts.
   */
  async primeFolderThumbnailLinks(folderId: string): Promise<void> {
    if (!folderId || !this.getStatus().configured) return;

    const lastPrimed = this.folderPrimedAt.get(folderId) || 0;
    if (Date.now() - lastPrimed < 20 * 60 * 1000) {
      return;
    }

    const existing = this.inFlightFolderPrime.get(folderId);
    if (existing) {
      return existing;
    }

    const task = (async () => {
      try {
        let pageToken: string | undefined;
        let pageCount = 0;
        const MAX_PAGES = 4; // up to 1,000 files (250/page)
        const safeFolderId = folderId.replace(/'/g, '');

        do {
          const data = await this.driveGetJson<DriveApiListResponse>('/files', {
            q: `'${safeFolderId}' in parents and trashed = false`,
            fields: 'nextPageToken,files(id,thumbnailLink)',
            pageSize: '250',
            pageToken: pageToken || '',
            supportsAllDrives: 'true',
            includeItemsFromAllDrives: 'true',
          });

          for (const file of data.files || []) {
            if (file.id && file.thumbnailLink) {
              this.cacheThumbnailLink(file.id, file.thumbnailLink);
            }
          }

          pageToken = data.nextPageToken || undefined;
          pageCount += 1;
        } while (pageToken && pageCount < MAX_PAGES);

        this.folderPrimedAt.set(folderId, Date.now());
      } catch {
        // Non-fatal: individual proxy fallback will still work
      }
    })().finally(() => {
      this.inFlightFolderPrime.delete(folderId);
    });

    this.inFlightFolderPrime.set(folderId, task);
    return task;
  }

  async validateAndListFolder(folderId: string): Promise<DriveFolderListResult> {
    try {
      const folderMeta = await this.driveGetJson<DriveApiFileMetadata>(
        `/files/${encodeURIComponent(folderId)}`,
        {
          fields: 'id,name,mimeType,trashed',
          supportsAllDrives: 'true',
        },
      );

      if (folderMeta.trashed) {
        throw new Error('This Google Drive folder is in the trash. Restore it before syncing.');
      }

      if (folderMeta.mimeType !== 'application/vnd.google-apps.folder') {
        throw new Error('The provided Google Drive identifier does not refer to a folder.');
      }

      const files: DriveRemoteFile[] = [];
      const unsupportedFiles: string[] = [];
      let pageToken: string | undefined;
      let pageCount = 0;
      const MAX_PAGES = 10;
      const safeFolderId = folderId.replace(/'/g, '');

      do {
        const response = await this.driveGetJson<DriveApiListResponse>('/files', {
          q: `'${safeFolderId}' in parents and trashed = false`,
          fields:
            'nextPageToken,files(id,name,mimeType,size,createdTime,imageMediaMetadata(width,height,time),thumbnailLink)',
          orderBy: 'name',
          pageSize: '100',
          pageToken: pageToken || '',
          supportsAllDrives: 'true',
          includeItemsFromAllDrives: 'true',
        });

        for (const file of response.files || []) {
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

        pageToken = response.nextPageToken || undefined;
        pageCount += 1;
      } while (pageToken && pageCount < MAX_PAGES);

      this.folderPrimedAt.set(folderId, Date.now());
      this.lastError = null;
      return {
        folderId,
        folderName: folderMeta.name || 'Shared Drive Folder',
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
    let thumbUrl = this.getCachedThumbnailLink(fileId);

    if (!thumbUrl) {
      const meta = await this.driveGetJson<DriveApiFileMetadata>(
        `/files/${encodeURIComponent(fileId)}`,
        {
          fields: 'thumbnailLink,mimeType',
          supportsAllDrives: 'true',
        },
      );
      if (meta.thumbnailLink) {
        thumbUrl = meta.thumbnailLink;
        this.cacheThumbnailLink(fileId, thumbUrl);
      }
    }

    const tryFetch = async (url: string, withAuth: boolean): Promise<{ buffer: Buffer; contentType: string } | null> => {
      try {
        let headers: Record<string, string> | undefined;
        if (withAuth) {
          const token = await this.getAccessToken();
          headers = { Authorization: `Bearer ${token}` };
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
      const resizedUrl = resizeGoogleThumbnailUrl(thumbUrl, safeDim);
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
    const { buffer, contentType } = await this.fetchThumbnailBuffer(fileId, maxDim);
    return { stream: Readable.from(buffer), contentType };
  }

  async streamOriginalFile(
    fileId: string,
  ): Promise<{ stream: Readable; contentType: string; filename: string }> {
    const token = await this.getAccessToken();
    const meta = await this.driveGetJson<DriveApiFileMetadata>(
      `/files/${encodeURIComponent(fileId)}`,
      {
        fields: 'name,mimeType',
        supportsAllDrives: 'true',
      },
    );

    const mediaUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const mediaRes = await fetch(mediaUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    if (!mediaRes.ok || !mediaRes.body) {
      throw new DriveHttpError(
        mediaRes.status || 502,
        `Unable to stream original file from Google Drive (${mediaRes.status}).`,
      );
    }

    const nodeStream = Readable.fromWeb(mediaRes.body as unknown as NodeWebReadableStream);
    return {
      stream: nodeStream,
      contentType: meta.mimeType || mediaRes.headers.get('content-type') || 'image/jpeg',
      filename: meta.name || 'photo.jpg',
    };
  }

  private translateDriveError(err: unknown): string {
    const code = (err as { code?: number; status?: number })?.code ?? (err as { status?: number })?.status;
    const rawMsg = err instanceof Error ? err.message : String(err);

    if (code === 404) {
      return 'Folder not found or not accessible yet. Set the Google Drive folder sharing to "Anyone with the link → Viewer" (or share it with the connector email as Viewer) and try again.';
    }
    if (code === 403) {
      if (rawMsg.toLowerCase().includes('quota') || rawMsg.toLowerCase().includes('rate')) {
        return 'Google Drive API quota limit reached temporarily. Please wait a minute and retry synchronization.';
      }
      return 'Permission denied by Google Drive. Make sure the folder is shared as "Anyone with the link → Viewer" (or shared with the connector email as Viewer).';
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
