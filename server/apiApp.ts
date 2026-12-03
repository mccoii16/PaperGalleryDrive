import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Archiver } from 'archiver';
import { driveProvider } from './driveProvider.js';
import { DEMO_PHOTO_ASSETS, galleryStore } from './store.js';
import {
  checkPasswordRateLimit,
  issueGallerySessionToken,
  recordFailedPasswordAttempt,
  resetPasswordRateLimit,
  resolveContainedAssetPath,
  sanitizeDownloadFilename,
  verifyGallerySessionToken,
} from './security.js';
import { extractDriveFolderId, isGalleryExpired, slugifyEventName } from '../src/utils/galleryUtils.js';
import type { GalleryMediaItem } from '../src/types/gallery.js';

type ArchiverFactory = (format: 'zip', options?: { store?: boolean }) => Archiver;

async function createZipArchive(): Promise<Archiver> {
  const mod = (await import('archiver')) as unknown as ArchiverFactory | { default?: ArchiverFactory };
  const factory = typeof mod === 'function' ? mod : mod.default;
  if (typeof factory !== 'function') {
    throw new Error('ZIP archiver library is unavailable.');
  }
  return factory('zip', { store: true });
}

const MAX_ZIP_FILES = Math.max(1, Number(process.env.DRIVE_MAX_ZIP_FILES) || 50);
const MAX_ZIP_MB = Math.max(10, Number(process.env.DRIVE_MAX_ZIP_MB) || 250);
const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'src/assets/images');
const DIST_ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'dist/src/assets/images');

function resolveDemoImageFile(assetPath: string): string | null {
  const fromSrc = resolveContainedAssetPath(ASSETS_IMAGES_DIR, assetPath);
  if (fromSrc && fs.existsSync(fromSrc)) return fromSrc;

  const distRelative = assetPath.replace(/^\/+/, '');
  const fromDist = resolveContainedAssetPath(DIST_ASSETS_IMAGES_DIR, `dist/${distRelative}`);
  if (fromDist && fs.existsSync(fromDist)) return fromDist;

  return null;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const stToken = typeof req.query.st === 'string' ? req.query.st.trim() : null;
  if (stToken) return stToken;
  const queryToken = typeof req.query.access_token === 'string' ? req.query.access_token.trim() : null;
  return queryToken || null;
}

function getClientKey(req: Request, slug: string): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown';
  return `${ip}:${slug.toLowerCase()}`;
}

function applyPrivateCacheHeaders(res: Response) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
}

/**
 * Creates the Express API application without dev-only Vite dependencies so it runs
 * identically on local/Cloud Run Node servers (server.ts) and Vercel Serverless (api/index.ts).
 */
export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Hydrate persistent state (Upstash Redis / Vercel KV) on serverless cold starts
  app.use('/api', async (req, _res, next) => {
    if (req.path === '/drive/status' || req.path.startsWith('/admin/drive-media/')) {
      next();
      return;
    }
    const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
    await galleryStore.ensureHydrated(isMutation);
    next();
  });

  // ---------------------------------------------------------------------------
  // Health & Integration Status
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'PaperGallery by Paper Dreams Cebu',
      drive: driveProvider.getStatus(),
      persistence: galleryStore.getPersistenceStatus(),
      maxZipFiles: MAX_ZIP_FILES,
      maxZipMb: MAX_ZIP_MB,
    });
  });

  app.get('/api/drive/status', (_req, res) => {
    res.json(driveProvider.getStatus());
  });

  // ---------------------------------------------------------------------------
  // Google Drive Folder Validation & Sync (Real API v3 or Explicit Demo Sample)
  // ---------------------------------------------------------------------------
  app.post('/api/drive/sync', async (req, res) => {
    const { folderUrl, useDemoSample, galleryId } = req.body as {
      folderUrl?: string;
      useDemoSample?: boolean;
      galleryId?: string;
    };

    const extraction = extractDriveFolderId(folderUrl || '');
    if (!useDemoSample && !extraction.valid) {
      res.status(400).json({
        ok: false,
        mode: 'setup_required',
        folderId: '',
        importedCount: 0,
        unsupportedCount: 0,
        media: [],
        message: extraction.error || 'Invalid Google Drive folder link.',
      });
      return;
    }

    const driveStatus = driveProvider.getStatus();

    // Real Google Drive API v3 path when service account credentials are configured
    if (driveStatus.configured && extraction.valid && extraction.folderId && !useDemoSample) {
      try {
        const result = await driveProvider.validateAndListFolder(extraction.folderId);
        if (result.files.length === 0) {
          res.status(200).json({
            ok: false,
            mode: 'live_drive',
            folderId: result.folderId,
            folderName: result.folderName,
            importedCount: 0,
            unsupportedCount: result.unsupportedFiles.length,
            unsupportedFiles: result.unsupportedFiles,
            media: [],
            message:
              result.unsupportedFiles.length > 0
                ? `Folder "${result.folderName}" has no supported image files (${result.unsupportedFiles.length} unsupported files skipped).`
                : `Folder "${result.folderName}" is empty. Add JPEG, PNG, or WebP photos in Google Drive and sync again.`,
          });
          return;
        }

        const now = new Date().toISOString();
        const media: GalleryMediaItem[] = result.files.map((f, idx) => ({
          id: `drv-${f.driveFileId.slice(0, 12)}-${idx}`,
          galleryId: galleryId || 'pending',
          driveFileId: f.driveFileId,
          filename: f.filename,
          mimeType: f.mimeType,
          width: f.width,
          height: f.height,
          sizeBytes: f.sizeBytes,
          collectionId: 'default-col',
          sortOrder: idx,
          hidden: false,
          isPhotostrip: f.height / Math.max(1, f.width) >= 2.2,
          takenAt: f.takenAt || now,
          thumbUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/thumb`,
          previewUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/preview`,
        }));

        res.json({
          ok: true,
          mode: 'live_drive',
          folderId: result.folderId,
          folderName: result.folderName,
          importedCount: media.length,
          unsupportedCount: result.unsupportedFiles.length,
          unsupportedFiles: result.unsupportedFiles.slice(0, 10),
          media,
          message: `Synchronized ${media.length} photographs from "${result.folderName}".`,
        });
        return;
      } catch (err) {
        res.status(400).json({
          ok: false,
          mode: 'live_drive',
          folderId: extraction.folderId,
          importedCount: 0,
          unsupportedCount: 0,
          media: [],
          message: err instanceof Error ? err.message : 'Failed to synchronize Google Drive folder.',
        });
        return;
      }
    }

    // Explicit opt-in sample import ONLY when user explicitly chooses Demo Mode import
    if (useDemoSample) {
      const now = new Date().toISOString();
      const sampleMedia: GalleryMediaItem[] = [
        {
          id: `demo-imp-${Date.now()}-1`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_001_GoldenHour.jpg',
          mimeType: 'image/jpeg',
          width: 1920,
          height: 1080,
          sizeBytes: 3420000,
          collectionId: 'default-col',
          sortOrder: 0,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
          previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
        },
        {
          id: `demo-imp-${Date.now()}-2`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_002_PortraitArch.jpg',
          mimeType: 'image/jpeg',
          width: 1200,
          height: 1600,
          sizeBytes: 2890000,
          collectionId: 'default-col',
          sortOrder: 1,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
          previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
        },
        {
          id: `demo-imp-${Date.now()}-3`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_003_Tablescape.jpg',
          mimeType: 'image/jpeg',
          width: 1600,
          height: 1200,
          sizeBytes: 2650000,
          collectionId: 'default-col',
          sortOrder: 2,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
          previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
        },
        {
          id: `demo-imp-${Date.now()}-4`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_004_StudioCouple.jpg',
          mimeType: 'image/jpeg',
          width: 1200,
          height: 1600,
          sizeBytes: 2740000,
          collectionId: 'default-col',
          sortOrder: 3,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
          previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
        },
        {
          id: `demo-imp-${Date.now()}-5`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_005_BallroomEvening.jpg',
          mimeType: 'image/jpeg',
          width: 1920,
          height: 1080,
          sizeBytes: 3180000,
          collectionId: 'default-col',
          sortOrder: 4,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
          previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
        },
        {
          id: `demo-imp-${Date.now()}-6`,
          galleryId: galleryId || 'pending',
          filename: 'PDC_Event_006_PhotoboothToast.jpg',
          mimeType: 'image/jpeg',
          width: 1080,
          height: 1920,
          sizeBytes: 2410000,
          collectionId: 'default-col',
          sortOrder: 5,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
          previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
        },
      ];

      res.json({
        ok: true,
        mode: 'demo_sample',
        folderId: extraction.folderId || 'demo-sample-folder',
        folderName: 'Paper Dreams Cebu Sample Set (Demo Mode)',
        importedCount: sampleMedia.length,
        unsupportedCount: 1,
        unsupportedFiles: ['Raw_Camera_Notes.txt'],
        media: sampleMedia,
        message: 'Loaded 6 sample editorial photographs in Demo Mode (live Google Drive is not configured).',
      });
      return;
    }

    // Honest setup-required response when Google Drive credentials are missing
    res.status(503).json({
      ok: false,
      mode: 'setup_required',
      folderId: extraction.folderId || '',
      importedCount: 0,
      unsupportedCount: 0,
      media: [],
      message:
        'Google Drive service account is not configured yet. Folder ID extracted successfully, but live Drive sync requires GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY on the server.',
    });
  });

  // ---------------------------------------------------------------------------
  // Admin Workspace API (Metadata, Galleries, Revisions, Settings)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/bootstrap', (_req, res) => {
    applyPrivateCacheHeaders(res);
    const bootstrap = galleryStore.getAdminBootstrap();
    if (driveProvider.getStatus().configured) {
      const folderIds = Array.from(
        new Set(bootstrap.galleries.map((g) => g.driveFolderId).filter(Boolean)),
      ).slice(0, 6);
      for (const folderId of folderIds) {
        void driveProvider.primeFolderThumbnailLinks(folderId);
      }
    }
    res.json({
      ...bootstrap,
      driveStatus: driveProvider.getStatus(),
      maxZipFiles: MAX_ZIP_FILES,
      maxZipMb: MAX_ZIP_MB,
    });
  });

  // Admin-workspace Google Drive thumbnail & preview proxy (for Step 3 Organize, Cards, and Live Editor)
  app.get('/api/admin/drive-media/:fileId/:variant', async (req, res) => {
    const { fileId, variant } = req.params;
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file identifier.' });
      return;
    }
    if (variant !== 'thumb' && variant !== 'preview') {
      res.status(400).json({ error: 'Invalid preview variant.' });
      return;
    }
    if (!driveProvider.getStatus().configured) {
      res.status(503).json({ error: 'Google Drive credentials are not configured.' });
      return;
    }

    try {
      const maxDim = variant === 'preview' ? 1280 : 480;
      const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(fileId, maxDim);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.end(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to fetch Drive preview image.',
      });
    }
  });

  app.post('/api/admin/galleries', async (req, res) => {
    const body = req.body;
    if (!body?.gallery?.eventName || !body?.gallery?.clientName) {
      res.status(400).json({ error: 'Event name and client name are required.' });
      return;
    }

    const sanitizedSlug = slugifyEventName(body.gallery.slug || body.gallery.eventName);
    const created = galleryStore.createGallery({
      gallery: {
        ...body.gallery,
        slug: sanitizedSlug,
      },
      password: body.password,
      collections: Array.isArray(body.collections) ? body.collections : [],
      media: Array.isArray(body.media) ? body.media : [],
    });

    await galleryStore.flushPersistence();
    res.status(201).json(created);
  });

  app.patch('/api/admin/galleries/:id', async (req, res) => {
    const updated = galleryStore.updateGallery(req.params.id, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ gallery: updated });
  });

  app.post('/api/admin/galleries/:id/publish', async (req, res) => {
    const published = galleryStore.publishGalleryRevision(req.params.id);
    if (!published) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ gallery: published });
  });

  app.post('/api/admin/galleries/:id/duplicate', async (req, res) => {
    const duplicated = galleryStore.duplicateGallery(req.params.id);
    if (!duplicated) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await galleryStore.flushPersistence();
    res.status(201).json(duplicated);
  });

  app.delete('/api/admin/galleries/:id', async (req, res) => {
    const deleted = galleryStore.deleteGallery(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ ok: true, note: 'Gallery record deleted. Original Google Drive files were not modified.' });
  });

  app.patch('/api/admin/settings', async (req, res) => {
    const updated = galleryStore.updateSettings(req.body || {});
    await galleryStore.flushPersistence();
    res.json({ settings: updated });
  });

  // ---------------------------------------------------------------------------
  // Public Client Gallery API (Sanitized, Access-Controlled, Rate-Limited)
  // ---------------------------------------------------------------------------
  app.get('/api/public/galleries/:slug', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const token = extractBearerToken(req);
    const hasValidSession = verifyGallerySessionToken(token, slug);

    const gallery = galleryStore.findGalleryBySlug(slug);
    if (
      gallery &&
      gallery.status === 'published' &&
      !isGalleryExpired(gallery.expiresAt) &&
      gallery.driveFolderId &&
      driveProvider.getStatus().configured &&
      (gallery.accessMode === 'unlisted' || hasValidSession)
    ) {
      await driveProvider.primeFolderThumbnailLinks(gallery.driveFolderId);
    }

    const payload = galleryStore.buildPublicGalleryResponse(
      slug,
      hasValidSession,
      MAX_ZIP_FILES,
      MAX_ZIP_MB,
      hasValidSession ? token : null,
      (driveFileId) => driveProvider.getCachedThumbnailLink(driveFileId),
    );

    if (payload.state === 'unavailable') {
      res.status(404).json(payload);
      return;
    }
    if (payload.state === 'expired') {
      res.status(410).json(payload);
      return;
    }
    res.json(payload);
  });

  // Public cover thumbnail endpoint (serves ONLY the single designated cover image for lock screens)
  app.get('/api/public/galleries/:slug/cover', async (req, res) => {
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }
    const coverItem = galleryStore.findCoverMediaForGallery(gallery);
    if (!coverItem) {
      res.status(404).json({ error: 'Cover image unavailable.' });
      return;
    }
    if (coverItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(coverItem.driveFileId, 1080);
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.end(buffer);
        return;
      } catch {
        res.status(502).json({ error: 'Unable to load cover photograph.' });
        return;
      }
    }
    const resolvedPath = resolveDemoImageFile(coverItem.previewUrl);
    if (!resolvedPath) {
      res.status(404).json({ error: 'Cover asset unavailable.' });
      return;
    }
    res.setHeader('Content-Type', coverItem.mimeType || 'image/jpeg');
    fs.createReadStream(resolvedPath).pipe(res);
  });

  app.post('/api/public/galleries/:slug/unlock', (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const clientKey = getClientKey(req, slug);

    const rateCheck = checkPasswordRateLimit(clientKey);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Too many incorrect password attempts. Please try again in ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minutes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }

    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery not available or expired.' });
      return;
    }

    if (!password.trim()) {
      res.status(400).json({ error: 'Please enter the gallery password.' });
      return;
    }

    const valid = galleryStore.verifyPasswordForSlug(slug, password.trim());
    if (!valid) {
      const failState = recordFailedPasswordAttempt(clientKey);
      res.status(401).json({
        error: failState.locked
          ? 'Too many failed attempts. Access is temporarily locked for 15 minutes.'
          : `Incorrect gallery password. ${failState.remainingAttempts} attempt${failState.remainingAttempts === 1 ? '' : 's'} remaining.`,
        remainingAttempts: failState.remainingAttempts,
      });
      return;
    }

    resetPasswordRateLimit(clientKey);
    const session = issueGallerySessionToken(slug, 120);
    res.json({
      ok: true,
      accessToken: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/public/galleries/:slug/favorites', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery not found or expired.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        res.status(401).json({ error: 'Gallery access session required.' });
        return;
      }
    }

    const { sessionKey, guestName, guestEmail, note, mediaIds, isPrintInquiry } = req.body || {};
    if (!Array.isArray(mediaIds) || mediaIds.length === 0 || mediaIds.length > 200) {
      res.status(400).json({ error: 'Select between 1 and 200 photographs to submit favorites.' });
      return;
    }

    const saved = galleryStore.recordFavoriteSubmission(slug, {
      sessionKey: typeof sessionKey === 'string' && sessionKey.length >= 4 ? sessionKey : `guest-${Date.now()}`,
      guestName: typeof guestName === 'string' ? guestName : '',
      guestEmail: typeof guestEmail === 'string' ? guestEmail : '',
      note: typeof note === 'string' ? note : '',
      mediaIds: mediaIds.filter((id: unknown): id is string => typeof id === 'string'),
      isPrintInquiry: Boolean(isPrintInquiry),
    });

    if (!saved) {
      res.status(400).json({ error: 'No valid photographs matched this gallery.' });
      return;
    }

    await galleryStore.flushPersistence();
    res.status(201).json({ submission: saved });
  });

  // ---------------------------------------------------------------------------
  // Application-Controlled Media Proxy & Streaming Downloads
  // Enforces gallery status, expiration, password session, membership & permissions
  // ---------------------------------------------------------------------------
  app.get('/api/media/:slug/:mediaId/:variant', async (req, res) => {
    const { slug, mediaId, variant } = req.params;
    if (variant !== 'thumb' && variant !== 'preview' && variant !== 'download') {
      applyPrivateCacheHeaders(res);
      res.status(400).json({ error: 'Invalid media variant.' });
      return;
    }

    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        applyPrivateCacheHeaders(res);
        res.status(401).json({ error: 'Unauthorized gallery media access.' });
        return;
      }
    }

    if (variant === 'download' && !gallery.allowIndividualDownload) {
      applyPrivateCacheHeaders(res);
      res.status(403).json({ error: 'Individual downloads are disabled for this gallery.' });
      return;
    }

    // Strict membership check prevents cross-gallery file access
    const mediaItem = galleryStore.findMediaForGallery(gallery.id, mediaId);
    if (!mediaItem) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: 'Photograph not found in this gallery.' });
      return;
    }

    if (variant === 'download') {
      applyPrivateCacheHeaders(res);
      galleryStore.recordDownload(slug, 'single', 1);
      const safeName = sanitizeDownloadFilename(mediaItem.filename);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    } else if (gallery.accessMode === 'unlisted') {
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      res.setHeader('Referrer-Policy', 'no-referrer');
    } else {
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Referrer-Policy', 'no-referrer');
    }

    // Live Google Drive streaming path
    if (mediaItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        if (variant === 'thumb' || variant === 'preview') {
          if (gallery.driveFolderId && !driveProvider.getCachedThumbnailLink(mediaItem.driveFileId)) {
            await driveProvider.primeFolderThumbnailLinks(gallery.driveFolderId);
          }
          const maxDim = variant === 'preview' ? 1440 : 640;
          const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(mediaItem.driveFileId, maxDim);
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Length', String(buffer.length));
          res.end(buffer);
          return;
        }
        const { stream, contentType } = await driveProvider.streamOriginalFile(mediaItem.driveFileId);
        res.setHeader('Content-Type', contentType);
        stream.pipe(res);
        return;
      } catch (err) {
        applyPrivateCacheHeaders(res);
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Unable to stream photograph from Google Drive.',
        });
        return;
      }
    }

    // Contained demo local asset streaming path
    const resolvedPath = resolveDemoImageFile(mediaItem.previewUrl);
    if (!resolvedPath) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: 'Media asset unavailable.' });
      return;
    }

    res.setHeader('Content-Type', mediaItem.mimeType || 'image/jpeg');
    fs.createReadStream(resolvedPath).pipe(res);
  });

  // Streaming Bulk ZIP download (memory-conscious archiver stream + batch caps)
  app.post('/api/public/galleries/:slug/download-zip', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }

    if (!gallery.allowBulkDownload) {
      res.status(403).json({ error: 'Bulk ZIP downloads are disabled for this gallery.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        res.status(401).json({ error: 'Gallery session required for bulk download.' });
        return;
      }
    }

    const requestedIds: string[] = Array.isArray(req.body?.mediaIds)
      ? req.body.mediaIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];

    if (requestedIds.length === 0) {
      res.status(400).json({ error: 'Select at least one photograph to download.' });
      return;
    }

    if (requestedIds.length > MAX_ZIP_FILES) {
      res.status(400).json({
        error: `Maximum ${MAX_ZIP_FILES} photographs per ZIP batch. Please download in smaller batches.`,
      });
      return;
    }

    const matchedItems: GalleryMediaItem[] = [];
    let totalBytes = 0;
    for (const id of requestedIds) {
      const item = galleryStore.findMediaForGallery(gallery.id, id);
      if (item) {
        matchedItems.push(item);
        totalBytes += item.sizeBytes || 0;
      }
    }

    if (matchedItems.length === 0) {
      res.status(404).json({ error: 'No matching photographs found for this gallery.' });
      return;
    }

    if (totalBytes > MAX_ZIP_MB * 1024 * 1024) {
      res.status(400).json({
        error: `Selection exceeds the ${MAX_ZIP_MB} MB per-batch limit. Please download in batches.`,
      });
      return;
    }

    galleryStore.recordDownload(slug, 'bulk', matchedItems.length);

    const safeZipName = sanitizeDownloadFilename(`${gallery.slug}-photos.zip`);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeZipName}"`);

    const archive = await createZipArchive(); // Store mode avoids re-compressing JPEGs & saves CPU/RAM
    archive.on('error', (err: Error) => {
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      } else {
        res.end();
      }
    });

    archive.pipe(res);

    const usedNames = new Set<string>();
    for (const item of matchedItems) {
      let entryName = sanitizeDownloadFilename(item.filename);
      if (usedNames.has(entryName)) {
        const ext = path.extname(entryName);
        const base = path.basename(entryName, ext);
        entryName = `${base}_${item.id.slice(-4)}${ext}`;
      }
      usedNames.add(entryName);

      if (item.driveFileId && driveProvider.getStatus().configured) {
        try {
          const { stream } = await driveProvider.streamOriginalFile(item.driveFileId);
          archive.append(stream, { name: entryName });
        } catch {
          // Skip unreadable Drive file without crashing entire batch
        }
      } else {
        const resolved = resolveDemoImageFile(item.previewUrl);
        if (resolved) {
          archive.file(resolved, { name: entryName });
        }
      }
    }

    await archive.finalize();
  });

  return app;
}
