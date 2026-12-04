import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Archiver } from 'archiver';
import { driveProvider } from './driveProvider.js';
import { DEMO_PHOTO_ASSETS, GalleryServerStore, galleryStore } from './store.js';
import { verifyFirebaseIdToken, type VerifiedFirebaseToken } from './firebaseAuth.js';
import {
  checkInviteRateLimit,
  checkPasswordRateLimit,
  issueAdminMediaToken,
  issueGallerySessionToken,
  issueMediaAccessToken,
  recordFailedInviteAttempt,
  recordFailedPasswordAttempt,
  resetInviteRateLimit,
  resetPasswordRateLimit,
  resolveContainedAssetPath,
  sanitizeDownloadFilename,
  verifyAdminMediaToken,
  verifyGallerySessionToken,
  verifyMediaAccessToken,
} from './security.js';
import { extractDriveFolderId, isGalleryExpired, slugifyEventName } from '../src/utils/galleryUtils.js';
import type {
  AccountStatus,
  GalleryMediaItem,
  InvitationType,
  UserProfile,
} from '../src/types/gallery.js';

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

function extractFirebaseBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return null;
}

function extractGalleryPasswordToken(req: Request): string | null {
  const headerToken = req.headers['x-gallery-session'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const stToken = typeof req.query.st === 'string' ? req.query.st.trim() : null;
  if (stToken) return stToken;
  const queryToken = typeof req.query.access_token === 'string' ? req.query.access_token.trim() : null;
  return queryToken || null;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  return Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown';
}

function getClientKey(req: Request, scope: string): string {
  return `${getClientIp(req)}:${scope.toLowerCase()}`;
}

function applyPrivateCacheHeaders(res: Response) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

export interface CreateApiAppOptions {
  store?: GalleryServerStore;
  tokenVerifier?: (token: string | null | undefined) => Promise<VerifiedFirebaseToken | null>;
}

/**
 * Creates the Express API application without dev-only Vite dependencies so it runs
 * identically on local/Cloud Run Node servers (server.ts) and Vercel Serverless (api/index.ts).
 */
export function createApiApp(options: CreateApiAppOptions = {}): express.Express {
  const store = options.store ?? galleryStore;
  const verifyIdToken = options.tokenVerifier ?? verifyFirebaseIdToken;

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Prevent search indexing of any API route
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Hydrate persistent state (Upstash Redis / Vercel KV) on serverless cold starts
  app.use('/api', async (req, _res, next) => {
    if (req.path === '/drive/status') {
      next();
      return;
    }
    const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
    await store.ensureHydrated(isMutation);
    next();
  });

  async function resolveAuthenticatedUser(
    req: Request,
    fullNameOverride?: string,
  ): Promise<{ user: UserProfile; claimedCount: number } | null> {
    const idToken = extractFirebaseBearerToken(req);
    if (!idToken) return null;
    const claims = await verifyIdToken(idToken);
    if (!claims) return null;

    const existing = store.getUserByUid(claims.uid);
    if (
      !existing ||
      existing.emailVerified !== claims.emailVerified ||
      existing.email !== claims.email ||
      Boolean(fullNameOverride)
    ) {
      const synced = store.syncAuthenticatedUser(claims, fullNameOverride);
      return { user: synced.profile, claimedCount: synced.claimedCount };
    }
    return { user: existing, claimedCount: 0 };
  }

  async function requireAuth(req: Request, res: Response): Promise<UserProfile | null> {
    const auth = await resolveAuthenticatedUser(req);
    if (!auth) {
      applyPrivateCacheHeaders(res);
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return null;
    }
    if (auth.user.status !== 'active') {
      applyPrivateCacheHeaders(res);
      res.status(403).json({ error: 'This account is currently disabled. Please contact Paper Dreams Cebu.' });
      return null;
    }
    return auth.user;
  }

  async function requireAdmin(req: Request, res: Response): Promise<UserProfile | null> {
    const user = await requireAuth(req, res);
    if (!user) return null;
    if (user.role !== 'admin') {
      applyPrivateCacheHeaders(res);
      res.status(403).json({ error: 'Administrator access is required for this resource.' });
      return null;
    }
    return user;
  }

  async function authenticateMediaUser(
    req: Request,
    expected: { slug?: string; galleryId?: string },
  ): Promise<UserProfile | null> {
    const bearerAuth = await resolveAuthenticatedUser(req);
    if (bearerAuth) {
      return bearerAuth.user.status === 'active' ? bearerAuth.user : null;
    }
    const mt = typeof req.query.mt === 'string' ? req.query.mt.trim() : null;
    const verified = verifyMediaAccessToken(mt, expected);
    if (!verified) return null;
    const user = store.getUserByUid(verified.uid);
    if (!user || user.status !== 'active') return null;
    return user;
  }

  async function authenticateAdminMediaUser(req: Request): Promise<UserProfile | null> {
    const bearerAuth = await resolveAuthenticatedUser(req);
    if (bearerAuth && bearerAuth.user.status === 'active' && bearerAuth.user.role === 'admin') {
      return bearerAuth.user;
    }
    const at = typeof req.query.at === 'string' ? req.query.at.trim() : null;
    const verified = verifyAdminMediaToken(at);
    if (!verified) return null;
    const user = store.getUserByUid(verified.uid);
    if (!user || user.status !== 'active' || user.role !== 'admin') return null;
    return user;
  }

  // ---------------------------------------------------------------------------
  // Health, Integration Status & Public Site Info (Zero private gallery data)
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'PaperGallery by Paper Dreams Cebu',
      drive: driveProvider.getStatus(),
      persistence: store.getPersistenceStatus(),
      maxZipFiles: MAX_ZIP_FILES,
      maxZipMb: MAX_ZIP_MB,
    });
  });

  app.get('/api/drive/status', (_req, res) => {
    res.json(driveProvider.getStatus());
  });

  app.get('/api/public/site-info', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ site: store.getPublicSiteInfo() });
  });

  // ---------------------------------------------------------------------------
  // Account Session Sync & Client Profile Settings
  // ---------------------------------------------------------------------------
  app.post('/api/auth/session', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName : undefined;
    const auth = await resolveAuthenticatedUser(req, fullName);
    if (!auth) {
      res.status(401).json({ error: 'Invalid or expired authentication session.' });
      return;
    }
    await store.flushPersistence();
    if (auth.user.status !== 'active') {
      res.status(403).json({
        error: 'This account is currently disabled. Please contact Paper Dreams Cebu.',
        profile: auth.user,
      });
      return;
    }
    res.json({ profile: auth.user, claimedCount: auth.claimedCount });
  });

  app.patch('/api/account/profile', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const user = await requireAuth(req, res);
    if (!user) return;

    // Strictly allow only fullName edits; ignore any role/status escalation attempts
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }

    const updated = store.updateUserFullName(user.uid, fullName);
    if (!updated) {
      res.status(404).json({ error: 'Account profile not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ profile: updated });
  });

  // ---------------------------------------------------------------------------
  // Client Private Workspace API (My Galleries & Private Cover Proxy)
  // ---------------------------------------------------------------------------
  app.get('/api/client/galleries', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const user = await requireAuth(req, res);
    if (!user) return;

    const galleries = store.listAuthorizedGalleriesForUser(user, (gallery) =>
      issueMediaAccessToken({ uid: user.uid, galleryId: gallery.id, slug: gallery.slug }, 45),
    );
    res.json({ galleries });
  });

  app.get('/api/client/galleries/:galleryId/cover', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const galleryId = req.params.galleryId;
    const user = await authenticateMediaUser(req, { galleryId });
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const gallery = store.findGalleryById(galleryId);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'Access restricted.' });
      return;
    }

    const coverItem = store.findCoverMediaForGallery(gallery);
    if (!coverItem) {
      res.status(404).json({ error: 'Cover image unavailable.' });
      return;
    }

    if (coverItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(coverItem.driveFileId, 960);
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', String(buffer.length));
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

  // ---------------------------------------------------------------------------
  // Gallery Invitation Preview (Non-Leaky) & Authenticated Redemption
  // ---------------------------------------------------------------------------
  app.get('/api/invitations/preview/:token', (req, res) => {
    applyPrivateCacheHeaders(res);
    const rawToken = String(req.params.token || '').trim();
    const preview = store.previewInvitation(rawToken);
    res.json(preview);
  });

  app.post('/api/invitations/redeem', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const user = await requireAuth(req, res);
    if (!user) return;

    const rateKey = `${getClientIp(req)}:${user.uid}:invite`;
    const rate = checkInviteRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        code: 'rate_limited',
        message: `Too many invitation attempts. Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minutes and try again.`,
      });
      return;
    }

    const rawInput =
      typeof req.body?.tokenOrCode === 'string'
        ? req.body.tokenOrCode.trim()
        : typeof req.body?.token === 'string'
          ? req.body.token.trim()
          : typeof req.body?.accessCode === 'string'
            ? req.body.accessCode.trim()
            : '';

    if (!rawInput || rawInput.length < 6) {
      res.status(400).json({
        ok: false,
        code: 'invalid_input',
        message: 'Please enter a valid invitation link or access code.',
      });
      return;
    }

    // If user pasted a full invitation URL like https://.../invite/TOKEN, extract TOKEN cleanly
    const inviteUrlMatch = rawInput.match(/\/invite\/([A-Za-z0-9_-]+)/i);
    const normalizedInput = inviteUrlMatch ? inviteUrlMatch[1] : rawInput;

    const result = store.redeemInvitation(user, normalizedInput);
    if (!result.ok) {
      if (result.code === 'not_found') {
        recordFailedInviteAttempt(rateKey);
      }
      await store.flushPersistence();
      const statusCode =
        result.code === 'email_verification_required' || result.code === 'email_mismatch' || result.code === 'account_disabled'
          ? 403
          : result.code === 'expired' || result.code === 'revoked' || result.code === 'exhausted'
            ? 410
            : 400;
      res.status(statusCode).json(result);
      return;
    }

    resetInviteRateLimit(rateKey);
    await store.flushPersistence();
    res.json(result);
  });

  // ---------------------------------------------------------------------------
  // Google Drive Folder Validation & Sync (Admin Only)
  // ---------------------------------------------------------------------------
  app.post('/api/drive/sync', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const adminMediaToken = issueAdminMediaToken(admin.uid, 90);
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
        const atQuery = `?at=${encodeURIComponent(adminMediaToken)}`;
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
          thumbUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/thumb${atQuery}`,
          previewUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/preview${atQuery}`,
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
  // Admin Workspace API (Strictly Admin-Protected)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/bootstrap', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const adminMediaToken = issueAdminMediaToken(admin.uid, 90);
    const bootstrap = store.getAdminBootstrap(adminMediaToken);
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

  // Admin-workspace Google Drive thumbnail & preview proxy (Admin-authenticated)
  app.get('/api/admin/drive-media/:fileId/:variant', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await authenticateAdminMediaUser(req);
    if (!admin) {
      res.status(401).json({ error: 'Administrator authentication required.' });
      return;
    }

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
      res.end(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to fetch Drive preview image.',
      });
    }
  });

  app.post('/api/admin/galleries', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = req.body;
    if (!body?.gallery?.eventName || !body?.gallery?.clientName) {
      res.status(400).json({ error: 'Event name and client name are required.' });
      return;
    }

    const sanitizedSlug = slugifyEventName(body.gallery.slug || body.gallery.eventName);
    const created = store.createGallery({
      gallery: {
        ...body.gallery,
        slug: sanitizedSlug,
      },
      password: body.password,
      collections: Array.isArray(body.collections) ? body.collections : [],
      media: Array.isArray(body.media) ? body.media : [],
    });

    await store.flushPersistence();
    res.status(201).json(created);
  });

  app.patch('/api/admin/galleries/:id', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const updated = store.updateGallery(req.params.id, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ gallery: updated });
  });

  app.post('/api/admin/galleries/:id/publish', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const published = store.publishGalleryRevision(req.params.id);
    if (!published) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ gallery: published });
  });

  app.post('/api/admin/galleries/:id/duplicate', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const duplicated = store.duplicateGallery(req.params.id);
    if (!duplicated) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await store.flushPersistence();
    res.status(201).json(duplicated);
  });

  app.delete('/api/admin/galleries/:id', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const deleted = store.deleteGallery(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, note: 'Gallery record deleted. Original Google Drive files were not modified.' });
  });

  app.patch('/api/admin/settings', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const updated = store.updateSettings(req.body || {});
    await store.flushPersistence();
    res.json({ settings: updated });
  });

  // ---------------------------------------------------------------------------
  // Admin Client Accounts, Gallery Access Memberships & Invitations
  // ---------------------------------------------------------------------------
  app.get('/api/admin/clients', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    res.json(store.listClientsWithAccess());
  });

  app.patch('/api/admin/clients/:uid/status', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const status = req.body?.status as AccountStatus;
    if (status !== 'active' && status !== 'disabled') {
      res.status(400).json({ error: 'Account status must be "active" or "disabled".' });
      return;
    }

    const updated = store.setUserAccountStatus(req.params.uid, status);
    if (!updated) {
      res.status(400).json({ error: 'Unable to update this account status.' });
      return;
    }
    await store.flushPersistence();
    res.json({ user: updated });
  });

  app.get('/api/admin/galleries/:id/access', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const details = store.getGalleryAccessDetails(req.params.id);
    if (!details) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    res.json(details);
  });

  app.post('/api/admin/galleries/:id/access/grant', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { userId, email, expiresAt } = req.body || {};
    const result = store.grantGalleryAccess({
      galleryId: req.params.id,
      userId: typeof userId === 'string' ? userId : undefined,
      email: typeof email === 'string' ? email : undefined,
      expiresAt: typeof expiresAt === 'string' && expiresAt.trim() ? expiresAt.trim() : undefined,
      grantedBy: admin.uid,
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.status(201).json(result);
  });

  app.post('/api/admin/galleries/:id/access/revoke', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const userId = typeof req.body?.userId === 'string' ? req.body.userId : '';
    if (!userId) {
      res.status(400).json({ error: 'userId is required.' });
      return;
    }

    const revoked = store.revokeGalleryMembership(req.params.id, userId);
    if (!revoked) {
      res.status(404).json({ error: 'Active membership not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true });
  });

  app.delete('/api/admin/pending-assignments/:id', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const revoked = store.revokePendingAssignment(req.params.id);
    if (!revoked) {
      res.status(404).json({ error: 'Pending email assignment not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true });
  });

  app.post('/api/admin/galleries/:id/invitations', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const rawType = req.body?.invitationType;
    const invitationType: InvitationType = rawType === 'multi_use' ? 'multi_use' : 'single_use';
    const created = store.createGalleryInvitation({
      galleryId: req.params.id,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
      invitationType,
      restrictedEmail:
        typeof req.body?.restrictedEmail === 'string' && req.body.restrictedEmail.trim()
          ? req.body.restrictedEmail.trim()
          : undefined,
      expiresAt:
        typeof req.body?.expiresAt === 'string' && req.body.expiresAt.trim()
          ? req.body.expiresAt.trim()
          : undefined,
      maxRedemptions: Number(req.body?.maxRedemptions) || (invitationType === 'single_use' ? 1 : 250),
      createdBy: admin.uid,
    });

    if (!created) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    await store.flushPersistence();
    res.status(201).json(created);
  });

  app.post('/api/admin/invitations/:id/revoke', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const ok = store.revokeInvitation(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true });
  });

  app.post('/api/admin/invitations/:id/revoke-memberships', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const revokedCount = store.revokeMembershipsByInvitation(req.params.id);
    await store.flushPersistence();
    res.json({ ok: true, revokedCount });
  });

  // ---------------------------------------------------------------------------
  // Private Client Gallery API (Strictly Authenticated & Membership-Enforced)
  // ---------------------------------------------------------------------------
  app.get('/api/public/galleries/:slug', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;

    const auth = await resolveAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({
        state: 'auth_required',
        message: 'Sign in with your PaperGallery account to access this private gallery.',
      });
      return;
    }

    const user = auth.user;
    if (user.status !== 'active') {
      res.status(403).json({
        state: 'forbidden',
        message: 'This account is currently disabled. Please contact Paper Dreams Cebu.',
      });
      return;
    }

    const gallery = store.findGalleryBySlug(slug);
    if (!gallery) {
      if (user.role === 'admin') {
        res.status(404).json({
          state: 'unavailable',
          message: 'This gallery is not currently published or has been archived.',
        });
      } else {
        // Generic access restricted message prevents slug enumeration
        res.status(403).json({
          state: 'forbidden',
          message: 'You do not currently have access to this gallery.',
        });
      }
      return;
    }

    if (!store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({
        state: 'forbidden',
        message: 'You do not currently have access to this gallery.',
      });
      return;
    }

    const passwordSessionToken = extractGalleryPasswordToken(req);
    const hasValidSession = verifyGallerySessionToken(passwordSessionToken, slug);

    if (
      gallery.status === 'published' &&
      !isGalleryExpired(gallery.expiresAt) &&
      gallery.driveFolderId &&
      driveProvider.getStatus().configured &&
      (gallery.accessMode === 'unlisted' || hasValidSession)
    ) {
      await driveProvider.primeFolderThumbnailLinks(gallery.driveFolderId);
    }

    const mediaToken = issueMediaAccessToken(
      { uid: user.uid, galleryId: gallery.id, slug: gallery.slug },
      45,
    );

    const payload = store.buildPublicGalleryResponse(
      slug,
      hasValidSession,
      MAX_ZIP_FILES,
      MAX_ZIP_MB,
      {
        mediaToken,
        sessionToken: hasValidSession ? passwordSessionToken : null,
      },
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

  // Authenticated cover thumbnail endpoint (authorized users only, private no-store cache)
  app.get('/api/public/galleries/:slug/cover', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;

    const user = await authenticateMediaUser(req, { slug });
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'Access restricted.' });
      return;
    }

    if (gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }

    const coverItem = store.findCoverMediaForGallery(gallery);
    if (!coverItem) {
      res.status(404).json({ error: 'Cover image unavailable.' });
      return;
    }

    if (coverItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(coverItem.driveFileId, 1080);
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', String(buffer.length));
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

  app.post('/api/public/galleries/:slug/unlock', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const user = await requireAuth(req, res);
    if (!user) return;

    const slug = req.params.slug;
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'You do not have access to this gallery.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const clientKey = getClientKey(req, `${slug}:${user.uid}`);

    const rateCheck = checkPasswordRateLimit(clientKey);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Too many incorrect password attempts. Please try again in ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minutes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }

    if (gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery not available or expired.' });
      return;
    }

    if (!password.trim()) {
      res.status(400).json({ error: 'Please enter the gallery password.' });
      return;
    }

    const valid = store.verifyPasswordForSlug(slug, password.trim());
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
    const user = await requireAuth(req, res);
    if (!user) return;

    const slug = req.params.slug;
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'You do not have access to this gallery.' });
      return;
    }

    if (gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery not found or expired.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const passwordToken = extractGalleryPasswordToken(req);
      if (!verifyGallerySessionToken(passwordToken, slug)) {
        res.status(401).json({ error: 'Gallery access session required.' });
        return;
      }
    }

    const { sessionKey, guestName, guestEmail, note, mediaIds, isPrintInquiry } = req.body || {};
    if (!Array.isArray(mediaIds) || mediaIds.length === 0 || mediaIds.length > 200) {
      res.status(400).json({ error: 'Select between 1 and 200 photographs to submit favorites.' });
      return;
    }

    const saved = store.recordFavoriteSubmission(slug, {
      sessionKey: typeof sessionKey === 'string' && sessionKey.length >= 4 ? sessionKey : `user-${user.uid}`,
      guestName: typeof guestName === 'string' && guestName.trim() ? guestName : user.fullName,
      guestEmail: typeof guestEmail === 'string' && guestEmail.trim() ? guestEmail : user.email,
      note: typeof note === 'string' ? note : '',
      mediaIds: mediaIds.filter((id: unknown): id is string => typeof id === 'string'),
      isPrintInquiry: Boolean(isPrintInquiry),
    });

    if (!saved) {
      res.status(400).json({ error: 'No valid photographs matched this gallery.' });
      return;
    }

    await store.flushPersistence();
    res.status(201).json({ submission: saved });
  });

  // ---------------------------------------------------------------------------
  // Application-Controlled Private Media Proxy & Streaming Downloads
  // Re-verifies active user status + live gallery membership on EVERY request
  // ---------------------------------------------------------------------------
  app.get('/api/media/:slug/:mediaId/:variant', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const { slug, mediaId, variant } = req.params;
    if (variant !== 'thumb' && variant !== 'preview' && variant !== 'download') {
      res.status(400).json({ error: 'Invalid media variant.' });
      return;
    }

    const user = await authenticateMediaUser(req, { slug });
    if (!user) {
      res.status(401).json({ error: 'Authentication required for private gallery media.' });
      return;
    }

    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'Access restricted.' });
      return;
    }

    if (gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const passwordToken = extractGalleryPasswordToken(req);
      if (!verifyGallerySessionToken(passwordToken, slug)) {
        res.status(401).json({ error: 'Gallery password session required.' });
        return;
      }
    }

    if (variant === 'download' && !gallery.allowIndividualDownload) {
      res.status(403).json({ error: 'Individual downloads are disabled for this gallery.' });
      return;
    }

    // Strict membership check prevents cross-gallery file access
    const mediaItem = store.findMediaForGallery(gallery.id, mediaId);
    if (!mediaItem) {
      res.status(404).json({ error: 'Photograph not found in this gallery.' });
      return;
    }

    if (variant === 'download') {
      store.recordDownload(slug, 'single', 1);
      const safeName = sanitizeDownloadFilename(mediaItem.filename);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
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
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Unable to stream photograph from Google Drive.',
        });
        return;
      }
    }

    // Contained demo local asset streaming path
    const resolvedPath = resolveDemoImageFile(mediaItem.previewUrl);
    if (!resolvedPath) {
      res.status(404).json({ error: 'Media asset unavailable.' });
      return;
    }

    res.setHeader('Content-Type', mediaItem.mimeType || 'image/jpeg');
    fs.createReadStream(resolvedPath).pipe(res);
  });

  // Streaming Bulk ZIP download (Authenticated + Membership-Enforced + Batch Caps)
  app.post('/api/public/galleries/:slug/download-zip', async (req, res) => {
    applyPrivateCacheHeaders(res);
    const user = await requireAuth(req, res);
    if (!user) return;

    const slug = req.params.slug;
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || !store.canUserAccessGallery(user, gallery)) {
      res.status(403).json({ error: 'You do not have access to this gallery.' });
      return;
    }

    if (gallery.status !== 'published' || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: 'Gallery unavailable or expired.' });
      return;
    }

    if (!gallery.allowBulkDownload) {
      res.status(403).json({ error: 'Bulk ZIP downloads are disabled for this gallery.' });
      return;
    }

    if (gallery.accessMode === 'password') {
      const passwordToken = extractGalleryPasswordToken(req);
      if (!verifyGallerySessionToken(passwordToken, slug)) {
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
      const item = store.findMediaForGallery(gallery.id, id);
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

    store.recordDownload(slug, 'bulk', matchedItems.length);

    const safeZipName = sanitizeDownloadFilename(`${gallery.slug}-photos.zip`);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeZipName}"`);

    const archive = await createZipArchive();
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
