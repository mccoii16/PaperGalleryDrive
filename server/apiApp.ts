import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import { galleryStore, GalleryServerStore, readOnlyPreview } from './store.js';

import {
  driveProvider,
  GoogleDriveServiceAccountProvider,
  resizeGoogleThumbnailUrl,
  type DriveFolderListResult,
  type DriveFolderOwnershipInfo,
} from './driveProvider.js';
import {
  checkPasswordRateLimit,
  issueAdminMediaToken,
  issueGallerySessionToken,
  issueMediaAccessToken,
  recordFailedPasswordAttempt,
  resetPasswordRateLimit,
  resolveContainedAssetPath,
  sanitizeDownloadFilename,
  verifyAdminMediaToken,
  verifyGallerySessionToken,
  verifyMediaAccessToken,
} from './security.js';
import {
  deleteFirebaseAuthUser,
  verifyFirebaseIdToken,
  type FirebaseAuthDeleteResult,
  type VerifiedFirebaseToken,
} from './firebaseAuth.js';
import {
  createEnvPayMongoAdapter,
  parsePayMongoWebhookEvent,
  verifyPayMongoSignature,
  type PayMongoAdapter,
} from './paymongo.js';
import { ROLLOUT_POLICY, SERVER_PLAN_CATALOG } from '../shared/planCatalog.js';
import { extractDriveFolderId, isGalleryExpired } from '../src/utils/galleryUtils.js';
import {
  isFeedbackCategory,
  isFeedbackStatus,
  sanitizeFeedbackPagePath,
  validateFeedbackInput,
} from '../src/utils/feedbackUtils.js';
import type {
  CheckoutBillingPeriod,
  DriveProviderStatus,
  FeedbackCategory,
  FeedbackStatus,
  GalleryMediaItem,
  PaidPackageId,
  UserProfile,
} from '../src/types/gallery.js';

export interface ApiDriveAdapter {
  getStatus(includeShareEmail?: boolean): DriveProviderStatus;
  getFolderOwnershipInfo(folderId: string): Promise<DriveFolderOwnershipInfo>;
  validateAndListFolder(folderId: string): Promise<DriveFolderListResult>;
  primeFolderThumbnailLinks(folderId: string): Promise<void>;
  getCachedThumbnailLink(fileId: string): string | null;
  fetchThumbnailBuffer(fileId: string, maxDim?: number): Promise<{ buffer: Buffer; contentType: string }>;
  streamOriginalFile(fileId: string): Promise<{ stream: NodeJS.ReadableStream; contentType: string; filename: string }>;
}

export interface CreateApiAppOptions {
  store?: GalleryServerStore;
  readDemo?: (filename: string) => Promise<Buffer | null>;
  drive?: ApiDriveAdapter;
  paymongo?: PayMongoAdapter;
  verifyIdToken?: (token: string) => Promise<VerifiedFirebaseToken | null>;
  deleteFirebaseUser?: (uid: string) => Promise<FirebaseAuthDeleteResult>;
  autoSyncCooldownMs?: number;
  now?: () => Date;
}

const DEMO_ASSETS_DIR = path.resolve(process.cwd(), 'src/assets/images');

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'local';
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function resolveRequestOrigin(req: express.Request, fallbackBaseUrl: string): string {
  const cleanFallback = (fallbackBaseUrl || '').trim().replace(/\/+$/, '');
  if (cleanFallback && /^https?:\/\//i.test(cleanFallback)) {
    return cleanFallback;
  }
  const envAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envAppUrl && /^https?:\/\//i.test(envAppUrl)) {
    return envAppUrl;
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim()
      : req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${Array.isArray(host) ? host[0] : host}`;
}

export function createApiApp(options: CreateApiAppOptions = {}): express.Express {
  const store = options.store || galleryStore;
  async function demoImage(relativePath: string) {
    const file = resolveContainedAssetPath(DEMO_ASSETS_DIR, relativePath);
    if (!file) return null;
    if (options.readDemo) return options.readDemo(path.basename(file));
    return fs.existsSync(file) ? fs.readFileSync(file) : null;
  }
  const drive: ApiDriveAdapter = options.drive || (driveProvider as unknown as ApiDriveAdapter);
  const paymongo: PayMongoAdapter = options.paymongo || createEnvPayMongoAdapter();
  const verifyIdTokenFn = options.verifyIdToken || verifyFirebaseIdToken;
  const deleteFirebaseUserFn = options.deleteFirebaseUser || deleteFirebaseAuthUser;
  const getNowIso = () => (options.now ? options.now() : new Date()).toISOString();
  const getNowEpochSeconds = () => Math.floor((options.now ? options.now().getTime() : Date.now()) / 1000);
  const autoSyncCooldownMs =
    typeof options.autoSyncCooldownMs === 'number' && options.autoSyncCooldownMs >= 0
      ? options.autoSyncCooldownMs
      : 30_000;

  // Per-owner async lock so concurrent gallery publish requests cannot race past plan active limits
  const publishLocksByOwner = new Map<string, Promise<unknown>>();
  function withOwnerPublishLock<T>(ownerUid: string, fn: () => Promise<T>): Promise<T> {
    const prev = publishLocksByOwner.get(ownerUid) || Promise.resolve();
    const next = prev.catch(() => undefined).then(fn);
    const tracked = next.finally(() => {
      if (publishLocksByOwner.get(ownerUid) === tracked) {
        publishLocksByOwner.delete(ownerUid);
      }
    });
    publishLocksByOwner.set(ownerUid, tracked);
    return next;
  }

  function getPayMongoMeta() {
    const cfg = paymongo.getConfigStatus();
    return {
      mode: cfg.mode,
      configured: cfg.configured,
      paymentMethods: cfg.paymentMethods,
    };
  }

  // Tracks Drive file IDs freshly synced by an authenticated user for Step 3 wizard previews
  const recentSyncedFilesByUser = new Map<string, Set<string>>();
  // Deduplicates concurrent Drive auto-syncs per gallery and enforces cooldown across requests
  const lastAutoSyncAttemptByGallery = new Map<string, number>();
  const inFlightGallerySyncs = new Map<string, Promise<{ addedCount: number; removedCount: number; totalVisible: number; changed: boolean; syncedAt: string } | null>>();

  // Per-user sliding-window rate limiter for authenticated feedback submissions (5 per 15 min)
  const FEEDBACK_RATE_WINDOW_MS = 15 * 60 * 1000;
  const FEEDBACK_RATE_MAX_SUBMISSIONS = 5;
  const feedbackSubmissionsByUser = new Map<string, number[]>();

  function checkAndRecordFeedbackRateLimit(uid: string): { allowed: boolean; retryAfterSeconds: number } {
    const nowMs = options.now ? options.now().getTime() : Date.now();
    const cutoff = nowMs - FEEDBACK_RATE_WINDOW_MS;
    const recent = (feedbackSubmissionsByUser.get(uid) || []).filter((ts) => ts > cutoff);
    if (recent.length >= FEEDBACK_RATE_MAX_SUBMISSIONS) {
      const oldest = recent[0] || nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + FEEDBACK_RATE_WINDOW_MS - nowMs) / 1000));
      feedbackSubmissionsByUser.set(uid, recent);
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(nowMs);
    feedbackSubmissionsByUser.set(uid, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  async function maybeAutoSyncGallery(
    galleryId: string,
    opts: { force?: boolean } = {},
  ): Promise<{ addedCount: number; removedCount: number; totalVisible: number; changed: boolean; syncedAt: string } | null> {
    if (readOnlyPreview) return null;
    const gallery = store.findGalleryById(galleryId);
    if (!gallery) return null;
    if (!gallery.driveFolderId || gallery.isSampleDemo) return null;
    if (!opts.force) {
      if (gallery.status !== 'published') return null;
      if (gallery.autoSyncEnabled === false) return null;
      if (isGalleryExpired(gallery.expiresAt)) return null;
    }
    if (!drive.getStatus(false).configured) return null;

    const existingFlight = inFlightGallerySyncs.get(galleryId);
    if (existingFlight) {
      return existingFlight;
    }

    if (!opts.force && autoSyncCooldownMs > 0) {
      const nowMs = Date.now();
      const lastAttempt = lastAutoSyncAttemptByGallery.get(galleryId) || 0;
      const lastPersisted = Date.parse(gallery.driveLastSyncedAt || '') || 0;
      const mostRecent = Math.max(lastAttempt, lastPersisted);
      if (nowMs - mostRecent < autoSyncCooldownMs) {
        return null;
      }
    }

    lastAutoSyncAttemptByGallery.set(galleryId, Date.now());
    const task = (async () => {
      try {
        const listed = await drive.validateAndListFolder(gallery.driveFolderId);
        const reconciled = store.syncGalleryMediaFromDrive(
          gallery.id,
          listed.files,
          listed.folderName,
        );
        if (!reconciled.ok) return null;
        await store.flushPersistence();
        return {
          addedCount: reconciled.addedCount,
          removedCount: reconciled.removedCount,
          totalVisible: reconciled.totalVisible,
          changed: reconciled.changed,
          syncedAt: reconciled.syncedAt,
        };
      } catch {
        // Non-fatal: serve existing cached gallery media gracefully if Drive is temporarily unreachable
        return null;
      }
    })().finally(() => {
      inFlightGallerySyncs.delete(galleryId);
    });

    inFlightGallerySyncs.set(galleryId, task);
    return task;
  }

  const app = express();
  if (readOnlyPreview) {
    app.use((req, res, next) => {
      res.setHeader('X-Piclaya-Mode', 'read-only');
      const allowedPost = req.method === 'POST' && (
        req.path === '/api/auth/session' ||
        /^\/api\/public\/galleries\/[^/]+\/(unlock|download-zip)$/.test(req.path)
      );
      if (!['GET', 'HEAD'].includes(req.method) && !allowedPost) {
        res.status(403).json({ error: 'Cloudflare preview is read-only. Changes are disabled.' });
        return;
      }
      next();
    });
  }

  // Capture exact raw request body before JSON parsing so PayMongo webhook HMAC signatures verify cleanly
  app.use(
    express.json({
      limit: '4mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  // Ensure remote persistence (Upstash Redis / Vercel KV) is hydrated before serving requests
  app.use('/api', async (req, res, next) => {
    try {
      const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
      await store.ensureHydrated(isMutation && !readOnlyPreview);
      if (readOnlyPreview) {
        const status = store.getPersistenceStatus();
        if (status.mode !== 'redis' || status.lastError) {
          res.status(503).json({ ok: false, error: status.mode !== 'redis'
            ? 'Preview Redis credentials missing.' : 'Preview Redis read failed.' });
          return;
        }
      }
    } catch {
      if (readOnlyPreview) {
        res.status(503).json({ ok: false, error: 'Preview storage unavailable.' });
        return;
      }
    }
    next();
  });

  async function resolveOptionalUser(req: express.Request): Promise<{
    claims: VerifiedFirebaseToken | null;
    user: UserProfile | null;
  }> {
    const token = extractBearerToken(req);
    if (!token) return { claims: null, user: null };
    const claims = await verifyIdTokenFn(token);
    if (!claims) return { claims: null, user: null };
    if (!claims.emailVerified) return { claims, user: null };
    let user = store.getUserByUid(claims.uid) || null;
    if (!user) {
      const synced = store.syncAuthenticatedUser(claims);
      if (synced.ok) {
        user = synced.profile;
        await store.flushPersistence();
      }
    }
    return { claims, user };
  }

  async function requireActiveUser(
    req: express.Request,
    res: express.Response,
  ): Promise<UserProfile | null> {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return null;
    }
    const claims = await verifyIdTokenFn(token);
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired authentication session. Please sign in again.' });
      return null;
    }
    if (!claims.emailVerified) {
      res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Please verify your email address before using Piclaya.',
      });
      return null;
    }
    let user = store.getUserByUid(claims.uid);
    if (!user) {
      const synced = store.syncAuthenticatedUser(claims);
      if (!synced.ok) {
        res.status(synced.status).json({
          ...(synced.code ? { code: synced.code } : {}),
          error: synced.error,
        });
        return null;
      }
      user = synced.profile;
      await store.flushPersistence();
    }
    if (user.status !== 'active') {
      res.status(403).json({
        error: 'Your account is currently suspended. Please contact platform support.',
      });
      return null;
    }
    return user;
  }

  async function requireSuperAdmin(
    req: express.Request,
    res: express.Response,
  ): Promise<UserProfile | null> {
    const user = await requireActiveUser(req, res);
    if (!user) return null;
    if (user.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Administrator permissions are required.' });
      return null;
    }
    return user;
  }

  async function resolvePrivateGalleryViewer(
    req: express.Request,
    galleryId: string,
    slug: string,
  ): Promise<UserProfile | null> {
    const { user } = await resolveOptionalUser(req);
    if (user) return user;

    const mt = typeof req.query.mt === 'string' ? req.query.mt : '';
    const verified = verifyMediaAccessToken(mt, { galleryId, slug });
    if (!verified) return null;
    return store.getUserByUid(verified.uid) || null;
  }

  function isAuthorizedForPrivateGallery(user: UserProfile | null, ownerId: string): boolean {
    if (!user || user.status !== 'active') return false;
    return user.uid === ownerId || user.role === 'super_admin';
  }

  // ---------------------------------------------------------------------------
  // Health & Public Site Information
  // ---------------------------------------------------------------------------

  app.get('/api/health', (_req, res) => {
    const status = drive.getStatus(false);
    const persistence = store.getPersistenceStatus();
    res.json({
      ok: true,
      service: 'papergallery-saas-api',
      driveConfigured: status.configured,
      driveMode: status.mode,
      persistence,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/public/site-info', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(store.getPublicSiteInfo());
  });

  // ---------------------------------------------------------------------------
  // Authentication & Account Profile
  // ---------------------------------------------------------------------------

  app.post('/api/auth/session', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Missing Authorization Bearer token.' });
      return;
    }
    const claims = await verifyIdTokenFn(token);
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
      return;
    }
    if (!claims.emailVerified) {
      res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Please verify your email address before using Piclaya.',
      });
      return;
    }

    // Strictly ignore any role/planId/status sent from the client
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName : undefined;
    const synced = store.syncAuthenticatedUser(claims, fullName);
    if (!synced.ok) {
      res.status(synced.status).json({
        ...(synced.code ? { code: synced.code } : {}),
        error: synced.error,
      });
      return;
    }
    await store.flushPersistence();

    const nowIso = getNowIso();
    const { plan, entitlements } = store.getUserPlanAndEntitlements(synced.profile, nowIso);
    const billing = store.getWorkspaceBillingSummary(synced.profile.uid, getPayMongoMeta(), nowIso);
    res.json({
      ok: true,
      profile: store.getUserByUid(synced.profile.uid) || synced.profile,
      plan,
      entitlements,
      billing,
      isNewUser: synced.isNewUser,
    });
  });

  app.patch('/api/account/profile', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    // Explicitly block privilege or plan tampering fields
    const forbiddenFields = [
      'role',
      'status',
      'planId',
      'subscriptionStatus',
      'billingInterval',
      'subscriptionStartDate',
      'subscriptionEndDate',
      'entitlementVersion',
      'entitlements',
    ];
    for (const field of forbiddenFields) {
      if (field in (req.body || {})) {
        res.status(403).json({ error: `Field "${field}" cannot be modified from your account profile.` });
        return;
      }
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please provide a valid display name (at least 2 characters).' });
      return;
    }

    const updated = store.updateUserFullName(user.uid, fullName);
    if (!updated) {
      res.status(404).json({ error: 'Account profile not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, profile: updated });
  });

  // ---------------------------------------------------------------------------
  // Public Gallery Viewing, Password Unlock, Favorites & Media Delivery
  // (No registration or login required for published unlisted/password galleries)
  // ---------------------------------------------------------------------------

  app.get('/api/public/galleries/:slug', async (req, res) => {
    const slug = String(req.params.slug || '');
    const gallery = store.findGalleryBySlug(slug);
    const { user } = await resolveOptionalUser(req);

    const passwordSessionHeader = req.headers['x-gallery-session'];
    const rawPasswordToken = typeof passwordSessionHeader === 'string' ? passwordSessionHeader : '';
    const hasValidPasswordSession = verifyGallerySessionToken(rawPasswordToken, slug);

    const canViewContent =
      Boolean(gallery) &&
      gallery!.status === 'published' &&
      !isGalleryExpired(gallery!.expiresAt) &&
      (gallery!.accessMode === 'unlisted' ||
        (gallery!.accessMode === 'password' && hasValidPasswordSession) ||
        (gallery!.accessMode === 'private' && isAuthorizedForPrivateGallery(user, gallery!.ownerId)));

    // Auto-sync published Drive galleries (cooldown-protected & single-flight deduplicated)
    // so new uploads to the linked Google Drive folder appear automatically without manual re-sync.
    if (gallery && canViewContent) {
      await maybeAutoSyncGallery(gallery.id);
    }

    // Prime Google CDN thumbnail links in 1 fast call for published unlisted live Drive galleries
    let directThumbResolver: ((fileId: string) => string | null) | undefined;
    let directPreviewResolver: ((fileId: string) => string | null) | undefined;

    if (
      gallery &&
      gallery.status === 'published' &&
      gallery.accessMode === 'unlisted' &&
      !isGalleryExpired(gallery.expiresAt) &&
      gallery.driveFolderId &&
      !gallery.isSampleDemo &&
      drive.getStatus(false).configured
    ) {
      await drive.primeFolderThumbnailLinks(gallery.driveFolderId).catch(() => {});
      directThumbResolver = (fileId: string) => {
        const raw = drive.getCachedThumbnailLink(fileId);
        return raw ? resizeGoogleThumbnailUrl(raw, 640) : null;
      };
      directPreviewResolver = (fileId: string) => {
        const raw = drive.getCachedThumbnailLink(fileId);
        return raw ? resizeGoogleThumbnailUrl(raw, 1600) : null;
      };
    }

    const privateMediaToken =
      gallery && gallery.accessMode === 'private' && user && isAuthorizedForPrivateGallery(user, gallery.ownerId)
        ? issueMediaAccessToken({ uid: user.uid, galleryId: gallery.id, slug: gallery.slug }, 60)
        : null;

    const payload = store.buildPublicGalleryResponse(slug, {
      authenticatedUser: user,
      hasValidPasswordSession,
      passwordSessionToken: hasValidPasswordSession ? rawPasswordToken : null,
      privateMediaToken,
      resolveDirectThumbUrl: directThumbResolver,
      resolveDirectPreviewUrl: directPreviewResolver,
      nowIso: getNowIso(),
    });

    const isBackgroundPoll = req.query.poll === '1';
    if (payload.status === 'ready' && !isBackgroundPoll) {
      const isNewSession = req.headers['x-pg-new-session'] === '1';
      store.recordGalleryVisit(slug, isNewSession);
      await store.flushPersistence();
    }

    if (payload.status === 'auth_required') {
      res.status(401).json(payload);
      return;
    }
    if (payload.status === 'forbidden') {
      res.status(403).json(payload);
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json(payload);
  });

  app.get('/api/public/galleries/:slug/cover', async (req, res) => {
    const slug = String(req.params.slug || '');
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status === 'draft' || gallery.status === 'archived' || !gallery.publishedConfig) {
      res.status(404).json({ error: 'Gallery not available.' });
      return;
    }
    if (gallery.status === 'expired' || isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: 'Gallery expired.' });
      return;
    }
    if (gallery.accessMode === 'private') {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: 'Private gallery cover requires owner authentication.' });
        return;
      }
    }
    if (gallery.accessMode === 'password') {
      const headerToken = typeof req.headers['x-gallery-session'] === 'string' ? req.headers['x-gallery-session'] : '';
      const queryToken = typeof req.query.st === 'string' ? req.query.st : '';
      if (!verifyGallerySessionToken(headerToken || queryToken, slug)) {
        res.status(403).json({ error: 'Password-protected gallery cover requires unlock.' });
        return;
      }
    }

    const coverId = gallery.publishedConfig.coverMediaId;
    const found =
      (coverId ? store.getMediaItem(slug, coverId) : null) ||
      (() => {
        const resp = store.buildPublicGalleryResponse(slug, {
          authenticatedUser: {
            uid: gallery.ownerId,
            role: 'super_admin',
            status: 'active',
          } as UserProfile,
          hasValidPasswordSession: true,
        });
        const firstId = resp.media?.[0]?.id;
        return firstId ? store.getMediaItem(slug, firstId) : null;
      })();

    if (!found) {
      res.status(404).json({ error: 'Cover image unavailable.' });
      return;
    }

    const { item } = found;
    if (!item.driveFileId) {
      const photo = await demoImage(item.previewUrl);
      if (!photo) {
        res.status(404).json({ error: 'Cover asset not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('jpeg').send(photo);
      return;
    }

    try {
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(item.driveFileId, 960);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Unable to load cover preview from Google Drive.' });
    }
  });

  app.post('/api/public/galleries/:slug/unlock', async (req, res) => {
    const slug = String(req.params.slug || '');
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || !gallery.publishedConfig) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: 'This gallery has expired.' });
      return;
    }
    if (gallery.accessMode !== 'password') {
      res.status(400).json({ error: 'This gallery does not require a password.' });
      return;
    }

    const rateKey = `${getClientIp(req)}:${slug.toLowerCase()}`;
    const rate = checkPasswordRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many incorrect password attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: rate.retryAfterSeconds,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the gallery password.' });
      return;
    }

    if (!store.verifyGalleryUnlock(slug, password)) {
      const fail = recordFailedPasswordAttempt(rateKey);
      res.status(fail.locked ? 429 : 401).json({
        error: fail.locked
          ? 'Too many incorrect password attempts. Access temporarily locked for 15 minutes.'
          : `Incorrect password. ${fail.remainingAttempts} attempt${fail.remainingAttempts === 1 ? '' : 's'} remaining.`,
        remainingAttempts: fail.remainingAttempts,
        retryAfterSeconds: fail.retryAfterSeconds,
      });
      return;
    }

    resetPasswordRateLimit(rateKey);
    const issued = issueGallerySessionToken(slug, 120);
    res.json({
      ok: true,
      sessionToken: issued.token,
      expiresAt: issued.expiresAt,
    });
  });

  app.post('/api/public/galleries/:slug/favorites', async (req, res) => {
    const slug = String(req.params.slug || '');
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || !gallery.publishedConfig) {
      res.status(404).json({ error: 'Gallery not available.' });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: 'This gallery has expired.' });
      return;
    }
    if (gallery.accessMode === 'private') {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: 'Unauthorized.' });
        return;
      }
    }
    if (gallery.accessMode === 'password') {
      const sessionToken = typeof req.headers['x-gallery-session'] === 'string' ? req.headers['x-gallery-session'] : '';
      if (!verifyGallerySessionToken(sessionToken, slug)) {
        res.status(401).json({ error: 'Gallery password session required.' });
        return;
      }
    }

    const mediaIds = Array.isArray(req.body?.mediaIds) ? (req.body.mediaIds as string[]) : [];
    if (mediaIds.length === 0) {
      res.status(400).json({ error: 'Select at least one favorite photograph.' });
      return;
    }

    const saved = store.submitFavorites(slug, {
      sessionKey: String(req.body?.sessionKey || 'guest'),
      guestName: typeof req.body?.guestName === 'string' ? req.body.guestName : '',
      guestEmail: typeof req.body?.guestEmail === 'string' ? req.body.guestEmail : '',
      note: typeof req.body?.note === 'string' ? req.body.note : '',
      mediaIds,
      isPrintInquiry: Boolean(req.body?.isPrintInquiry),
    });

    if (!saved) {
      res.status(400).json({ error: 'Unable to save favorites selection.' });
      return;
    }

    await store.flushPersistence();
    res.status(201).json({ ok: true, submission: saved });
  });

  app.post('/api/public/galleries/:slug/download-zip', async (req, res) => {
    const slug = String(req.params.slug || '');
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== 'published' || !gallery.publishedConfig) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: 'This gallery has expired.' });
      return;
    }
    if (!gallery.allowBulkDownload) {
      res.status(403).json({ error: 'Bulk ZIP downloads are disabled for this gallery.' });
      return;
    }

    if (gallery.accessMode === 'private') {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: 'Owner authentication required for this private gallery.' });
        return;
      }
    }

    if (gallery.accessMode === 'password') {
      const headerToken = typeof req.headers['x-gallery-session'] === 'string' ? req.headers['x-gallery-session'] : '';
      const bodyToken = typeof req.body?.sessionToken === 'string' ? req.body.sessionToken : '';
      if (!verifyGallerySessionToken(headerToken || bodyToken, slug)) {
        res.status(401).json({ error: 'Gallery password session required.' });
        return;
      }
    }

    const platform = store.getPlatformSettings();
    const maxFiles = platform.maxZipFiles || 50;
    const maxBytes = (platform.maxZipMb || 250) * 1024 * 1024;

    const requestedIds = Array.isArray(req.body?.mediaIds) ? (req.body.mediaIds as string[]) : [];
    const batchLabel = typeof req.body?.batchLabel === 'string' ? req.body.batchLabel.replace(/[^a-z0-9-_]/gi, '') : '';

    const resolvedItems: GalleryMediaItem[] = [];
    for (const id of requestedIds) {
      const found = store.getMediaItem(slug, id);
      if (found) resolvedItems.push(found.item);
    }

    if (resolvedItems.length === 0) {
      res.status(400).json({ error: 'No valid photographs specified for download.' });
      return;
    }
    if (resolvedItems.length > maxFiles) {
      res.status(400).json({
        error: `ZIP downloads are capped at ${maxFiles} files per batch.`,
      });
      return;
    }

    const totalBytes = resolvedItems.reduce((sum, i) => sum + (i.sizeBytes || 0), 0);
    if (totalBytes > maxBytes) {
      res.status(400).json({
        error: `Selected batch exceeds the ${platform.maxZipMb} MB ZIP limit.`,
      });
      return;
    }

    const archiveName = sanitizeDownloadFilename(
      `${gallery.slug}${batchLabel ? `-${batchLabel}` : ''}-photos.zip`,
    );

    store.recordDownload(slug, 'bulk', resolvedItems.length);
    await store.flushPersistence();

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${archiveName}"`);
    res.setHeader('Cache-Control', 'no-store');

    const archive = new ZipArchive({ store: true });
    archive.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to create ZIP archive.' });
      }
    });
    archive.pipe(res);

    const usedNames = new Set<string>();
    const uniqueName = (raw: string) => {
      const clean = sanitizeDownloadFilename(raw);
      if (!usedNames.has(clean)) {
        usedNames.add(clean);
        return clean;
      }
      const ext = path.extname(clean);
      const base = clean.slice(0, clean.length - ext.length);
      let idx = 2;
      while (usedNames.has(`${base}_${idx}${ext}`)) idx += 1;
      const next = `${base}_${idx}${ext}`;
      usedNames.add(next);
      return next;
    };

    for (const item of resolvedItems) {
      if (!item.driveFileId) {
        const photo = await demoImage(item.previewUrl);
        if (photo) {
          archive.append(photo, { name: uniqueName(item.filename) });
        }
      } else {
        try {
          const remote = await drive.streamOriginalFile(item.driveFileId);
          archive.append(remote.stream as unknown as fs.ReadStream, {
            name: uniqueName(item.filename || remote.filename),
          });
        } catch {
          // Skip unavailable item without aborting rest of ZIP
        }
      }
    }

    await archive.finalize();
  });

  app.get('/api/media/:slug/:mediaId/:variant', async (req, res) => {
    const slug = String(req.params.slug || '');
    const mediaId = String(req.params.mediaId || '');
    const variant = String(req.params.variant || 'preview');

    if (variant !== 'thumb' && variant !== 'preview' && variant !== 'download') {
      res.status(400).json({ error: 'Invalid media variant.' });
      return;
    }

    const found = store.getMediaItem(slug, mediaId);
    if (!found) {
      res.status(404).json({ error: 'Photograph not found.' });
      return;
    }

    const { gallery, item } = found;
    if (gallery.status !== 'published' || !gallery.publishedConfig) {
      res.status(404).json({ error: 'Gallery is not published.' });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: 'Gallery has expired.' });
      return;
    }

    if (gallery.accessMode === 'private') {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: 'Owner authentication required for this private gallery.' });
        return;
      }
    }

    if (gallery.accessMode === 'password') {
      const headerToken = typeof req.headers['x-gallery-session'] === 'string' ? req.headers['x-gallery-session'] : '';
      const queryToken = typeof req.query.st === 'string' ? req.query.st : '';
      if (!verifyGallerySessionToken(headerToken || queryToken, slug)) {
        res.status(401).json({ error: 'Gallery password session required.' });
        return;
      }
    }

    if (variant === 'download' && !gallery.allowIndividualDownload) {
      res.status(403).json({ error: 'Individual downloads are disabled for this gallery.' });
      return;
    }

    const cacheHeader =
      variant === 'download'
        ? 'no-store'
        : gallery.accessMode === 'unlisted'
          ? 'public, max-age=3600, stale-while-revalidate=86400'
          : 'private, max-age=1800';

    if (!item.driveFileId) {
      const photo = await demoImage(item.previewUrl);
      if (!photo) {
        res.status(404).json({ error: 'Local photograph asset missing.' });
        return;
      }
      if (variant === 'download') {
        store.recordDownload(slug, 'single', 1);
        await store.flushPersistence();
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${sanitizeDownloadFilename(item.filename)}"`,
        );
      }
      res.setHeader('Cache-Control', cacheHeader);
      res.type('jpeg').send(photo);
      return;
    }

    try {
      if (variant === 'download') {
        const remote = await drive.streamOriginalFile(item.driveFileId);
        store.recordDownload(slug, 'single', 1);
        await store.flushPersistence();
        res.setHeader('Content-Type', remote.contentType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${sanitizeDownloadFilename(item.filename || remote.filename)}"`,
        );
        res.setHeader('Cache-Control', 'no-store');
        remote.stream.pipe(res);
        return;
      }

      const maxDim = variant === 'thumb' ? 560 : 1600;
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(item.driveFileId, maxDim);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', cacheHeader);
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Unable to stream photograph from Google Drive.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Authenticated User Workspace Endpoints (Multi-Tenant, Owner-Scoped)
  // ---------------------------------------------------------------------------

  async function handleWorkspaceBootstrap(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const ownerMediaToken = issueAdminMediaToken(user.uid, 120);
    const bootstrap = store.getWorkspaceBootstrapForUser(
      user,
      ownerMediaToken,
      getPayMongoMeta(),
      getNowIso(),
    );
    await store.flushPersistence();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ...bootstrap,
      driveStatus: drive.getStatus(true),
    });
  }

  app.get('/api/workspace/bootstrap', handleWorkspaceBootstrap);
  app.get('/api/admin/bootstrap', handleWorkspaceBootstrap); // Backwards-compatible alias, still strictly scoped to user.uid

  async function handleWorkspaceDriveMedia(req: express.Request, res: express.Response) {
    const fileId = String(req.params.fileId || '');
    const variant = String(req.params.variant || 'thumb');
    if (variant !== 'thumb' && variant !== 'preview') {
      res.status(400).json({ error: 'Invalid media variant.' });
      return;
    }

    let user: UserProfile | null = null;
    const { user: bearerUser } = await resolveOptionalUser(req);
    if (bearerUser) {
      user = bearerUser;
    } else {
      const tokenParam = typeof req.query.at === 'string' ? req.query.at : '';
      const verified = verifyAdminMediaToken(tokenParam);
      if (verified) {
        user = store.getUserByUid(verified.uid) || null;
      }
    }

    if (!user || user.status !== 'active') {
      res.status(401).json({ error: 'Workspace media authentication required.' });
      return;
    }

    // Strict multi-tenant IDOR protection: user can ONLY stream Drive files belonging to their
    // own galleries or their freshly verified sync session
    const recentFiles = recentSyncedFilesByUser.get(user.uid);
    const ownsFile =
      store.isDriveFileAuthorizedForUser(user.uid, fileId) || Boolean(recentFiles?.has(fileId));

    if (!ownsFile && user.role !== 'super_admin') {
      res.status(403).json({ error: 'You do not have permission to access this Google Drive file.' });
      return;
    }

    try {
      const maxDim = variant === 'thumb' ? 560 : 1600;
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(fileId, maxDim);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, max-age=1800');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Unable to load preview from Google Drive.' });
    }
  }

  app.get('/api/workspace/drive-media/:fileId/:variant', handleWorkspaceDriveMedia);
  app.get('/api/admin/drive-media/:fileId/:variant', handleWorkspaceDriveMedia);

  // Verify Google Drive folder ownership before binding to user's account
  app.post('/api/drive/verify-folder', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const rawUrl = typeof req.body?.folderUrl === 'string' ? req.body.folderUrl : '';
    const extracted = extractDriveFolderId(rawUrl);
    if (!extracted.valid || !extracted.folderId) {
      res.status(400).json({ error: extracted.error || 'Invalid Google Drive folder URL.' });
      return;
    }

    if (!drive.getStatus(false).configured) {
      res.status(503).json({
        error: 'Google Drive integration is not configured on the server yet.',
      });
      return;
    }

    try {
      const folderInfo = await drive.getFolderOwnershipInfo(extracted.folderId);
      const check = store.verifyDriveFolderOwnership(user, folderInfo);
      await store.flushPersistence();

      if (!check.ok) {
        res.status(check.status).json({ error: check.error });
        return;
      }

      res.json({
        ok: true,
        verified: check.verified,
        authorization: check.authorization,
        reason: check.verified ? undefined : check.reason,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to verify Google Drive folder.',
      });
    }
  });

  app.post('/api/drive/sync', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const useDemoSample = Boolean(req.body?.useDemoSample);
    const rawUrl = typeof req.body?.folderUrl === 'string' ? req.body.folderUrl : '';

    if (useDemoSample) {
      const sampleMedia = store.buildDemoSampleMedia('default-col');
      res.json({
        ok: true,
        mode: 'demo_sample',
        folderId: '',
        folderName: 'Demo Sample Set',
        media: sampleMedia,
        unsupportedFiles: [],
        message: 'Loaded 6 demo photographs for testing your layout.',
      });
      return;
    }

    const extracted = extractDriveFolderId(rawUrl);
    if (!extracted.valid || !extracted.folderId) {
      res.status(400).json({
        ok: false,
        error: extracted.error || 'Invalid Google Drive folder link.',
      });
      return;
    }

    if (!drive.getStatus(false).configured) {
      res.status(503).json({
        ok: false,
        error: 'Google Drive API service account credentials are not configured on the server.',
      });
      return;
    }

    try {
      // Enforce multi-tenant Drive folder ownership verification BEFORE listing any files
      const folderInfo = await drive.getFolderOwnershipInfo(extracted.folderId);
      const ownership = store.verifyDriveFolderOwnership(user, folderInfo);
      await store.flushPersistence();

      if (!ownership.ok) {
        res.status(ownership.status).json({
          ok: false,
          code: 'FOLDER_OWNED_BY_OTHER',
          error: ownership.error,
        });
        return;
      }

      if (!ownership.verified) {
        res.status(403).json({
          ok: false,
          code: 'FOLDER_VERIFICATION_REQUIRED',
          folderId: ownership.authorization.folderId,
          folderName: ownership.authorization.folderName,
          verificationToken: ownership.authorization.verificationToken,
          error: ownership.reason,
        });
        return;
      }

      const listed = await drive.validateAndListFolder(extracted.folderId);
      const ownerMediaToken = issueAdminMediaToken(user.uid, 120);

      let recentSet = recentSyncedFilesByUser.get(user.uid);
      if (!recentSet) {
        recentSet = new Set<string>();
        recentSyncedFilesByUser.set(user.uid, recentSet);
      }

      const mappedMedia: GalleryMediaItem[] = listed.files.map((file, idx) => {
        recentSet!.add(file.driveFileId);
        const encodedId = encodeURIComponent(file.driveFileId);
        return {
          id: `drv-${file.driveFileId.slice(0, 12)}-${idx}`,
          galleryId: 'pending',
          driveFileId: file.driveFileId,
          filename: file.filename,
          mimeType: file.mimeType,
          width: file.width,
          height: file.height,
          sizeBytes: file.sizeBytes,
          collectionId: 'default-col',
          sortOrder: idx,
          hidden: false,
          isPhotostrip: file.height > file.width * 2.2,
          takenAt: file.takenAt,
          thumbUrl: `/api/workspace/drive-media/${encodedId}/thumb?at=${encodeURIComponent(ownerMediaToken)}`,
          previewUrl: `/api/workspace/drive-media/${encodedId}/preview?at=${encodeURIComponent(ownerMediaToken)}`,
        };
      });

      res.json({
        ok: true,
        mode: 'live_drive',
        folderId: listed.folderId,
        folderName: listed.folderName,
        authorization: ownership.authorization,
        media: mappedMedia,
        unsupportedFiles: listed.unsupportedFiles,
        message: `Synchronized ${mappedMedia.length} photographs from "${listed.folderName}".`,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to synchronize Google Drive folder.',
      });
    }
  });

  async function handleCreateGallery(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const body = req.body || {};
    if (!body.gallery || !body.gallery.eventName) {
      res.status(400).json({ error: 'Gallery details and eventName are required.' });
      return;
    }

    // Explicitly strip any client-supplied ownerId so ownership is strictly server-assigned
    const { ownerId: _ignoredOwnerId, ...safeGalleryInput } = body.gallery;

    const runCreate = async () => {
      const result = store.createGallery(
        user,
        {
          gallery: safeGalleryInput,
          password: typeof body.password === 'string' ? body.password : undefined,
          collections: Array.isArray(body.collections) ? body.collections : [],
          media: Array.isArray(body.media) ? body.media : [],
        },
        getNowIso(),
      );

      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...(result.code ? { code: result.code } : {}),
          ...(typeof result.activeCount === 'number' ? { activeCount: result.activeCount } : {}),
          ...(typeof result.limit === 'number' ? { limit: result.limit } : {}),
          ...(result.planId ? { planId: result.planId } : {}),
        });
        return;
      }

      await store.flushPersistence();
      res.status(201).json({
        ok: true,
        gallery: result.gallery,
        collections: result.collections,
        media: result.media,
      });
    };

    if (safeGalleryInput.status === 'published') {
      await withOwnerPublishLock(user.uid, runCreate);
    } else {
      await runCreate();
    }
  }

  app.post('/api/workspace/galleries', handleCreateGallery);
  app.post('/api/admin/galleries', handleCreateGallery);

  async function handleUpdateGallery(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const id = String(req.params.id || '');
    const { ownerId: _ignoredOwnerId, ...safePatch } = req.body || {};

    const runUpdate = async () => {
      const result = store.updateGallery(id, user.uid, safePatch, getNowIso());
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...(result.code ? { code: result.code } : {}),
          ...(typeof result.activeCount === 'number' ? { activeCount: result.activeCount } : {}),
          ...(typeof result.limit === 'number' ? { limit: result.limit } : {}),
          ...(result.planId ? { planId: result.planId } : {}),
          ...(result.galleryId ? { galleryId: result.galleryId } : {}),
        });
        return;
      }
      await store.flushPersistence();
      res.json({ ok: true, gallery: result.gallery });
    };

    if (safePatch.status === 'published') {
      await withOwnerPublishLock(user.uid, runUpdate);
    } else {
      await runUpdate();
    }
  }

  app.patch('/api/workspace/galleries/:id', handleUpdateGallery);
  app.patch('/api/admin/galleries/:id', handleUpdateGallery);

  async function handlePublishGallery(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const galleryId = String(req.params.id || '');
    await withOwnerPublishLock(user.uid, async () => {
      const result = store.publishGallery(galleryId, user.uid, getNowIso());
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...(result.code ? { code: result.code } : {}),
          ...(typeof result.activeCount === 'number' ? { activeCount: result.activeCount } : {}),
          ...(typeof result.limit === 'number' ? { limit: result.limit } : {}),
          ...(result.planId ? { planId: result.planId } : {}),
          ...(result.galleryId ? { galleryId: result.galleryId } : {}),
        });
        return;
      }
      // Pull any fresh uploads from the linked Google Drive folder right on publish
      await maybeAutoSyncGallery(galleryId, { force: true });
      await store.flushPersistence();
      const latest = store.findGalleryById(galleryId);
      res.json({
        ok: true,
        gallery: latest
          ? {
              ...result.gallery,
              photoCount: latest.photoCount,
              driveLastSyncedAt: latest.driveLastSyncedAt,
            }
          : result.gallery,
      });
    });
  }

  app.post('/api/workspace/galleries/:id/publish', handlePublishGallery);
  app.post('/api/admin/galleries/:id/publish', handlePublishGallery);

  async function handleManualGallerySync(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const galleryId = String(req.params.id || '');
    const gallery = store.findGalleryById(galleryId);
    if (!gallery) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }
    if (!store.isGalleryOwner(gallery, user.uid)) {
      res.status(403).json({ error: 'You do not have permission to sync this gallery.' });
      return;
    }
    if (!gallery.driveFolderId || gallery.isSampleDemo) {
      res.status(400).json({ error: 'This gallery is not connected to a live Google Drive folder.' });
      return;
    }
    if (!drive.getStatus(false).configured) {
      res.status(503).json({ error: 'Google Drive API credentials are not configured on the server.' });
      return;
    }

    const synced = await maybeAutoSyncGallery(galleryId, { force: true });
    if (!synced) {
      res.status(502).json({
        error: 'Unable to sync with Google Drive right now. Verify the folder is still shared as Viewer.',
      });
      return;
    }
    res.json({ ok: true, ...synced });
  }

  app.post('/api/workspace/galleries/:id/sync', handleManualGallerySync);
  app.post('/api/admin/galleries/:id/sync', handleManualGallerySync);

  async function handleDuplicateGallery(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const result = store.duplicateGallery(String(req.params.id || ''), user);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.status(201).json({ ok: true, gallery: result.gallery });
  }

  app.post('/api/workspace/galleries/:id/duplicate', handleDuplicateGallery);
  app.post('/api/admin/galleries/:id/duplicate', handleDuplicateGallery);

  async function handleDeleteGallery(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const result = store.deleteGallery(String(req.params.id || ''), user.uid);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true });
  }

  app.delete('/api/workspace/galleries/:id', handleDeleteGallery);
  app.delete('/api/admin/galleries/:id', handleDeleteGallery);

  async function handleUpdateWorkspaceSettings(req: express.Request, res: express.Response) {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const patch = req.body || {};
    if (patch.hidePlatformAttribution === true) {
      const { entitlements } = store.getUserPlanAndEntitlements(user, getNowIso());
      if (!entitlements.removePlatformAttribution) {
        res.status(403).json({
          code: 'FREELANCER_FEATURE_REQUIRED',
          feature: 'removePlatformAttribution',
          error:
            'Removing "Powered by Piclaya" across your workspace requires Freelancer (₱299 for one month or ₱2,990 for one year).',
        });
        return;
      }
    }

    const updated = store.updateWorkspaceSettings(user.uid, patch, getNowIso());
    await store.flushPersistence();
    res.json({ ok: true, settings: updated });
  }

  app.patch('/api/workspace/settings', handleUpdateWorkspaceSettings);
  app.patch('/api/admin/settings', handleUpdateWorkspaceSettings);

  // ---------------------------------------------------------------------------
  // Authorized Brand Logo Asset Upload, Listing, Reference-Safe Delete & Delivery
  // ---------------------------------------------------------------------------

  app.get('/api/workspace/brand-assets', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, assets: store.listBrandAssetsForUser(user.uid) });
  });

  app.post(
    '/api/workspace/brand-assets',
    express.raw({
      type: ['image/png', 'image/webp', 'image/jpeg', 'application/octet-stream'],
      limit: '2mb',
    }),
    async (req, res) => {
      const user = await requireActiveUser(req, res);
      if (!user) return;

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const declaredMime = String(
        req.headers['x-brand-mime-type'] || req.headers['content-type'] || '',
      )
        .split(';')[0]
        .trim()
        .toLowerCase();
      const rawFilename = String(req.headers['x-brand-filename'] || '').trim();
      let decodedFilename = rawFilename;
      try {
        if (rawFilename) decodedFilename = decodeURIComponent(rawFilename);
      } catch {
        decodedFilename = rawFilename;
      }
      const rawVariant = String(req.headers['x-brand-variant'] || '').trim().toLowerCase();
      const variantHint =
        rawVariant === 'dark' ? 'dark' : rawVariant === 'light' ? 'light' : undefined;

      const created = store.createBrandAsset(
        user.uid,
        {
          buffer,
          mimeType: declaredMime,
          filename: decodedFilename || undefined,
          variantHint,
        },
        getNowIso(),
      );

      if (!created.ok) {
        res.status(created.status).json({ error: created.error });
        return;
      }

      await store.flushPersistence();
      res.status(201).json({ ok: true, asset: created.asset });
    },
  );

  app.delete('/api/workspace/brand-assets/:assetId', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const assetId = String(req.params.assetId || '').trim();
    const result = store.deleteBrandAssetIfUnused(user.uid, assetId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    await store.flushPersistence();
    res.json(result);
  });

  app.get('/api/brand-assets/:assetId', async (req, res) => {
    const assetId = String(req.params.assetId || '').trim();
    const asset = store.getBrandAssetById(assetId);
    if (!asset) {
      res.status(404).json({ error: 'Logo asset not found.' });
      return;
    }

    const buffer = await store.readBrandAssetBuffer(asset);
    if (!buffer) {
      res.status(404).json({ error: 'Logo file not found.' });
      return;
    }

    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.status(200).send(buffer);
  });

  // ---------------------------------------------------------------------------
  // Prepaid Billing, PayMongo Hosted Checkout & Signed Webhook Confirmation
  // ---------------------------------------------------------------------------

  app.get('/api/billing/catalog', (_req, res) => {
    const cfg = paymongo.getConfigStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      packages: Object.values(SERVER_PLAN_CATALOG),
      rolloutPolicy: ROLLOUT_POLICY,
      paymongo: {
        mode: cfg.mode,
        configured: cfg.configured,
        webhookConfigured: cfg.webhookConfigured,
        paymentMethods: cfg.paymentMethods,
      },
    });
  });

  app.get('/api/billing/summary', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const summary = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), getNowIso());
    await store.flushPersistence();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, billing: summary });
  });

  app.post('/api/billing/checkout', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    if (store.isPublicBetaEnabled()) {
      res.status(403).json({
        code: 'PUBLIC_BETA_PAYMENTS_DISABLED',
        error: 'Paid plans and checkout are paused while Piclaya is in Public Beta. Enjoy free access during the beta.',
      });
      return;
    }

    const packageId = String(req.body?.packageId || '').trim() as PaidPackageId;
    const billingPeriod = String(req.body?.billingPeriod || '').trim() as CheckoutBillingPeriod;
    const galleryId = typeof req.body?.galleryId === 'string' ? req.body.galleryId.trim() : null;
    const rawReturnPath = typeof req.body?.returnPath === 'string' ? req.body.returnPath.trim() : '';
    const safeReturnPath =
      rawReturnPath.startsWith('/') && !rawReturnPath.startsWith('//') ? rawReturnPath : '';

    const cfg = paymongo.getConfigStatus();
    if (!cfg.configured) {
      res.status(503).json({
        error: `PayMongo ${cfg.mode} checkout is not configured yet on the server. Add ${
          cfg.mode === 'live' ? 'PAYMONGO_LIVE_SECRET_KEY' : 'PAYMONGO_TEST_SECRET_KEY'
        } and retry.`,
        missingEnvVars: cfg.missingEnvVars,
      });
      return;
    }

    const orderResult = store.createPendingBillingOrder({
      owner: user,
      packageId,
      billingPeriod,
      galleryId,
      mode: cfg.mode,
      nowIso: getNowIso(),
    });

    if (!orderResult.ok) {
      res.status(orderResult.status).json({ error: orderResult.error });
      return;
    }

    const { order, accessEndDatePreview, durationLabel, shortDescription } = orderResult;
    const origin = resolveRequestOrigin(req, store.getPlatformSettings().publicBaseUrl);
    const extraReturn = safeReturnPath ? `&returnTo=${encodeURIComponent(safeReturnPath)}` : '';
    const successUrl = `${origin}/billing?checkout=success&orderId=${encodeURIComponent(order.id)}${extraReturn}`;
    const cancelUrl = `${origin}/billing?checkout=cancel&orderId=${encodeURIComponent(order.id)}${extraReturn}`;

    const lineItemName =
      order.packageId === 'event-pass'
        ? `Piclaya Event Pass (${order.galleryName || '1 Gallery'} · 60 days)`
        : `Piclaya ${SERVER_PLAN_CATALOG[order.packageId].name} (${durationLabel})`;

    try {
      const session = await paymongo.createCheckoutSession({
        orderId: order.id,
        ownerUid: user.uid,
        ownerEmail: user.email,
        ownerName: user.fullName,
        packageId: order.packageId,
        billingPeriod: order.billingPeriod,
        ...(order.galleryId ? { galleryId: order.galleryId } : {}),
        lineItemName,
        lineItemDescription: shortDescription,
        amountCentavos: order.amountCentavos,
        currency: order.currency,
        successUrl,
        cancelUrl,
        referenceNumber: order.id,
      });

      const updatedOrder =
        store.attachCheckoutSessionToOrder(order.id, session.checkoutSessionId, session.checkoutUrl) ||
        order;
      await store.flushPersistence();

      res.status(201).json({
        ok: true,
        orderId: updatedOrder.id,
        checkoutSessionId: session.checkoutSessionId,
        checkoutUrl: session.checkoutUrl,
        mode: session.mode,
        amountPhp: updatedOrder.amountPhp,
        durationLabel,
        accessEndDatePreview,
        order: updatedOrder,
      });
    } catch (err) {
      store.markBillingOrderStatus(order.id, 'failed', getNowIso());
      await store.flushPersistence();
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to start PayMongo checkout session.',
      });
    }
  });

  app.get('/api/billing/orders/:orderId', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const orderId = String(req.params.orderId || '');
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Billing order not found.' });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== 'super_admin') {
      res.status(403).json({ error: 'You do not have permission to view this billing order.' });
      return;
    }

    // Strictly read-only: viewing an order or visiting the success URL NEVER grants access.
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, order });
  });

  app.post('/api/billing/orders/:orderId/cancel', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const orderId = String(req.params.orderId || '');
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Billing order not found.' });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== 'super_admin') {
      res.status(403).json({ error: 'You do not have permission to modify this billing order.' });
      return;
    }

    const updated =
      order.status === 'pending'
        ? store.markBillingOrderStatus(order.id, 'canceled', getNowIso())
        : order;
    await store.flushPersistence();

    const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), getNowIso());
    res.json({ ok: true, order: updated, billing });
  });

  app.post('/api/billing/orders/:orderId/reconcile', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const orderId = String(req.params.orderId || '');
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Billing order not found.' });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== 'super_admin') {
      res.status(403).json({ error: 'You do not have permission to reconcile this billing order.' });
      return;
    }

    const nowIso = getNowIso();
    if (order.status === 'paid') {
      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: true, order, billing });
      return;
    }

    if (!order.checkoutSessionId) {
      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: false, order, billing });
      return;
    }

    try {
      const remoteSession = await paymongo.retrieveCheckoutSession(order.checkoutSessionId);

      if (
        remoteSession.paymentStatus === 'paid' &&
        remoteSession.paymentId &&
        typeof remoteSession.amountCentavos === 'number' &&
        remoteSession.currency
      ) {
        const confirmed = store.confirmOrderPaymentAtomically({
          orderId: order.id,
          checkoutSessionId: remoteSession.checkoutSessionId,
          paymongoPaymentId: remoteSession.paymentId,
          amountCentavos: remoteSession.amountCentavos,
          currency: remoteSession.currency,
          livemode: remoteSession.livemode,
          paymentMethod: remoteSession.paymentMethod,
          paidAt: remoteSession.paidAt,
          nowIso,
        });
        if (!confirmed.ok) {
          res.status(confirmed.status).json({ error: confirmed.error });
          return;
        }
        await store.flushPersistence();
        const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
        res.json({
          ok: true,
          reconciled: true,
          idempotentDuplicate: confirmed.idempotentDuplicate,
          order: confirmed.order,
          billing,
        });
        return;
      }

      if (remoteSession.paymentStatus === 'expired' || remoteSession.paymentStatus === 'failed') {
        const updated = store.markBillingOrderStatus(
          order.id,
          remoteSession.paymentStatus === 'expired' ? 'expired' : 'failed',
          nowIso,
        );
        await store.flushPersistence();
        const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
        res.json({ ok: true, reconciled: false, order: updated, billing });
        return;
      }

      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: false, order, billing });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reconcile payment status with PayMongo.',
      });
    }
  });

  app.post('/api/webhooks/paymongo', async (req, res) => {
    const cfg = paymongo.getConfigStatus();
    const webhookSecret = paymongo.getWebhookSecretForActiveMode();
    if (!webhookSecret) {
      res.status(503).json({
        error: `PayMongo ${cfg.mode} webhook secret is not configured on the server.`,
      });
      return;
    }

    const rawBody =
      typeof (req as express.Request & { rawBody?: string }).rawBody === 'string'
        ? (req as express.Request & { rawBody?: string }).rawBody!
        : JSON.stringify(req.body || {});
    const sigHeader = req.headers['paymongo-signature'];
    const signatureHeader = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;

    const sigCheck = verifyPayMongoSignature({
      signatureHeader,
      rawBody,
      webhookSecret,
      mode: cfg.mode,
      nowEpochSeconds: getNowEpochSeconds(),
    });
    if (!sigCheck.ok) {
      res.status(401).json({ error: sigCheck.reason });
      return;
    }

    const parsedEvent = parsePayMongoWebhookEvent(req.body);
    if (!parsedEvent) {
      res.status(400).json({ error: 'Malformed PayMongo webhook payload.' });
      return;
    }

    const expectedLivemode = cfg.mode === 'live';
    if (parsedEvent.livemode !== expectedLivemode) {
      res.status(400).json({
        error: `Webhook livemode (${String(parsedEvent.livemode)}) does not match server PAYMONGO_MODE (${cfg.mode}).`,
      });
      return;
    }

    const nowIso = getNowIso();

    if (parsedEvent.outcome === 'paid') {
      if (
        !parsedEvent.paymentId ||
        typeof parsedEvent.amountCentavos !== 'number' ||
        !parsedEvent.currency
      ) {
        res.status(400).json({ error: 'Paid webhook event is missing payment ID, amount, or currency.' });
        return;
      }

      const confirmed = store.confirmOrderPaymentAtomically({
        orderId: parsedEvent.orderId,
        checkoutSessionId: parsedEvent.checkoutSessionId,
        paymongoPaymentId: parsedEvent.paymentId,
        paymongoEventId: parsedEvent.eventId,
        amountCentavos: parsedEvent.amountCentavos,
        currency: parsedEvent.currency,
        livemode: parsedEvent.livemode,
        paymentMethod: parsedEvent.paymentMethod,
        paidAt: parsedEvent.paidAt,
        nowIso,
      });

      if (!confirmed.ok) {
        res.status(confirmed.status).json({ error: confirmed.error });
        return;
      }

      await store.flushPersistence();
      res.status(200).json({
        received: true,
        eventId: parsedEvent.eventId,
        orderId: confirmed.order.id,
        idempotentDuplicate: confirmed.idempotentDuplicate,
      });
      return;
    }

    if (parsedEvent.outcome === 'failed' && parsedEvent.orderId) {
      store.markBillingOrderStatus(parsedEvent.orderId, 'failed', nowIso);
      await store.flushPersistence();
    }

    res.status(200).json({
      received: true,
      eventId: parsedEvent.eventId,
      outcome: parsedEvent.outcome,
    });
  });

  // ---------------------------------------------------------------------------
  // Super Administrator Platform Console Endpoints (strict role === 'super_admin')
  // ---------------------------------------------------------------------------

  app.get('/api/super-admin/overview', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      overview: store.getSuperAdminOverview(),
      platformSettings: store.getPlatformSettings(),
      driveStatus: drive.getStatus(false),
      persistence: store.getPersistenceStatus(),
      paymentGateway: getPayMongoMeta(),
    });
  });

  app.get('/api/super-admin/users', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      users: store.listUsersForSuperAdmin(),
    });
  });

  app.patch('/api/super-admin/users/:uid', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const targetUid = String(req.params.uid || '');
    const status =
      req.body?.status === 'active' || req.body?.status === 'suspended' ? req.body.status : undefined;
    const planId = typeof req.body?.planId === 'string' ? req.body.planId : undefined;

    if (!status && !planId) {
      res.status(400).json({ error: 'Provide a valid status ("active" | "suspended") or planId.' });
      return;
    }

    const result = store.updateUserBySuperAdmin(admin.uid, targetUid, { status, planId });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, user: result.user });
  });

  app.delete('/api/super-admin/users/:uid', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const targetUid = String(req.params.uid || '').trim();
    const result = store.deleteUserBySuperAdmin(admin.uid, targetUid);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    await store.flushPersistence();
    const firebaseAuth = await deleteFirebaseUserFn(result.deletedUser.uid);

    res.json({
      ok: true,
      deletedUser: result.deletedUser,
      deletedGalleryCount: result.deletedGalleryCount,
      firebaseAuthDeleted: firebaseAuth.deleted,
      firebaseAuthConfigured: firebaseAuth.configured,
      ...(firebaseAuth.error ? { firebaseAuthWarning: firebaseAuth.error } : {}),
    });
  });

  app.get('/api/super-admin/plans', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      plans: store.listPlans(),
    });
  });

  app.put('/api/super-admin/plans/:planId', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const planId = String(req.params.planId || '');
    const updated = store.upsertPlan(planId, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'Plan definition not found.' });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, plan: updated });
  });

  app.get('/api/super-admin/settings', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      settings: store.getPlatformSettings(),
    });
  });

  async function handleUpdatePlatformSettings(req: express.Request, res: express.Response) {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const updated = store.updatePlatformSettings(req.body || {});
    await store.flushPersistence();
    res.json({ ok: true, settings: updated });
  }

  app.patch('/api/super-admin/settings', handleUpdatePlatformSettings);
  app.put('/api/super-admin/settings', handleUpdatePlatformSettings);

  app.get('/api/super-admin/sample-galleries', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      ...store.listSampleGalleryCandidatesForSuperAdmin(),
    });
  });

  app.put('/api/super-admin/sample-galleries', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const featuredSampleGalleryId =
      req.body?.featuredSampleGalleryId === undefined
        ? undefined
        : req.body.featuredSampleGalleryId === null
          ? null
          : typeof req.body.featuredSampleGalleryId === 'string'
            ? req.body.featuredSampleGalleryId
            : undefined;

    const sampleGalleryIds = Array.isArray(req.body?.sampleGalleryIds)
      ? (req.body.sampleGalleryIds as unknown[]).filter(
          (id): id is string => typeof id === 'string',
        )
      : undefined;

    if (featuredSampleGalleryId === undefined && sampleGalleryIds === undefined) {
      res.status(400).json({
        error: 'Provide featuredSampleGalleryId or sampleGalleryIds to update sample galleries.',
      });
      return;
    }

    const result = store.updateSampleGalleriesBySuperAdmin({
      featuredSampleGalleryId,
      sampleGalleryIds,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    await store.flushPersistence();
    res.json(result);
  });

  // ---------------------------------------------------------------------------
  // Authenticated User Feedback Submission & Super Admin Feedback Management
  // ---------------------------------------------------------------------------

  app.post('/api/feedback', async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;

    const validation = validateFeedbackInput({
      category: req.body?.category,
      subject: req.body?.subject,
      description: req.body?.description,
    });
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const rate = checkAndRecordFeedbackRateLimit(user.uid);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        code: 'FEEDBACK_RATE_LIMITED',
        error: 'You have sent several feedback notes recently. Please wait a few minutes and try again.',
        retryAfterSeconds: rate.retryAfterSeconds,
      });
      return;
    }

    const pagePath = sanitizeFeedbackPagePath(req.body?.pagePath);
    const created = store.createFeedbackSubmission({
      user,
      category: validation.data.category,
      subject: validation.data.subject,
      description: validation.data.description,
      pagePath,
      nowIso: getNowIso(),
    });
    await store.flushPersistence();

    res.status(201).json({
      ok: true,
      message: 'Thank you for helping us improve Piclaya!',
      feedback: {
        id: created.id,
        category: created.category,
        subject: created.subject,
        status: created.status,
        pagePath: created.pagePath,
        createdAt: created.createdAt,
      },
    });
  });

  app.get('/api/super-admin/feedback', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const category: FeedbackCategory | undefined =
      rawCategory && rawCategory !== 'all' && isFeedbackCategory(rawCategory) ? rawCategory : undefined;
    const status: FeedbackStatus | undefined =
      rawStatus && rawStatus !== 'all' && isFeedbackStatus(rawStatus) ? rawStatus : undefined;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      feedback: store.listFeedbackForSuperAdmin({ category, status }),
    });
  });

  app.patch('/api/super-admin/feedback/:feedbackId', async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;

    const feedbackId = String(req.params.feedbackId || '').trim();
    const rawStatus = req.body?.status;
    if (!isFeedbackStatus(rawStatus)) {
      res.status(400).json({
        error: 'Provide a valid status ("new" | "under_review" | "in_progress" | "resolved" | "closed").',
      });
      return;
    }

    const result = store.updateFeedbackStatusBySuperAdmin(feedbackId, rawStatus, admin.uid, getNowIso());
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, feedback: result.feedback });
  });

  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err && (err.type === 'entity.too.large' || err.status === 413)) {
        res.status(413).json({ error: 'Uploaded file exceeds the maximum allowed size (2 MB).' });
        return;
      }
      next(err);
    },
  );

  return app;
}

// Re-export provider class for tests
export { GoogleDriveServiceAccountProvider };
