import crypto from 'node:crypto';
import path from 'node:path';

// Session signing key: read from process.env with serverless-safe server-only fallback (never hardcoded)
function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }
  const driveKeyMaterial = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').trim();
  if (driveKeyMaterial.length >= 64) {
    return crypto
      .createHash('sha256')
      .update('papergallery-session-key-v1:')
      .update(driveKeyMaterial)
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

let sessionKey: string | undefined;
function sessionSigningSecret() {
  return sessionKey ??= resolveSessionSecret();
}

const SCRYPT_KEYLEN = 64;

export function hashGalleryPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyGalleryPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface SessionPayload {
  slug: string;
  exp: number;
  nonce: string;
}

export function issueGallerySessionToken(slug: string, ttlMinutes: number = 120): {
  token: string;
  expiresAt: string;
} {
  const exp = Date.now() + ttlMinutes * 60 * 1000;
  const payload: SessionPayload = {
    slug,
    exp,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', sessionSigningSecret())
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${signature}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyGallerySessionToken(token: string | undefined | null, expectedSlug: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return false;

  const expectedSig = crypto
    .createHmac('sha256', sessionSigningSecret())
    .update(encoded)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (payload.slug !== expectedSlug) return false;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

// Per-IP + per-slug sliding-window rate limiter for password attempts
interface RateLimitEntry {
  attempts: number;
  windowStart: number;
  lockedUntil: number;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const rateLimitStore = new Map<string, RateLimitEntry>();

export function checkPasswordRateLimit(key: string, now: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
} {
  const entry = rateLimitStore.get(key);
  if (!entry) {
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
      remainingAttempts: 0,
    };
  }

  if (now - entry.windowStart > WINDOW_MS) {
    rateLimitStore.delete(key);
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS - entry.attempts),
  };
}

export function recordFailedPasswordAttempt(key: string, now: number = Date.now()): {
  locked: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const existing = rateLimitStore.get(key);
  if (!existing || now - existing.windowStart > WINDOW_MS) {
    rateLimitStore.set(key, { attempts: 1, windowStart: now, lockedUntil: 0 });
    return { locked: false, remainingAttempts: MAX_ATTEMPTS - 1, retryAfterSeconds: 0 };
  }

  const nextAttempts = existing.attempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    rateLimitStore.set(key, { ...existing, attempts: nextAttempts, lockedUntil });
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000),
    };
  }

  rateLimitStore.set(key, { ...existing, attempts: nextAttempts });
  return {
    locked: false,
    remainingAttempts: MAX_ATTEMPTS - nextAttempts,
    retryAfterSeconds: 0,
  };
}

export function resetPasswordRateLimit(key: string): void {
  rateLimitStore.delete(key);
}

/**
 * Sanitizes filenames for Content-Disposition attachment headers.
 */
export function sanitizeDownloadFilename(filename: string): string {
  const base = path.basename(filename).replace(/[\r\n"\\/:*?<>|]+/g, '_').trim();
  return base.slice(0, 180) || 'photo.jpg';
}

/**
 * Resolves a local demo asset strictly inside the allowed assets directory (prevents path traversal).
 */
export function resolveContainedAssetPath(baseDir: string, assetRelativePath: string): string | null {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = assetRelativePath.replace(/^\/+/, '');
  const resolved = path.resolve(process.cwd(), cleaned);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

// -----------------------------------------------------------------------------
// Private Client Access, Invitation Tokens, and Media Authorization Helpers
// -----------------------------------------------------------------------------

export function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateInvitationToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

const ACCESS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateAccessCode(): string {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i += 1) {
    raw += ACCESS_CODE_ALPHABET[bytes[i] % ACCESS_CODE_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function normalizeAccessCode(input: string): string {
  return String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

interface MediaAccessPayload {
  kind: 'media';
  uid: string;
  galleryId: string;
  slug: string;
  exp: number;
}

export function issueMediaAccessToken(
  input: { uid: string; galleryId: string; slug: string },
  ttlMinutes: number = 30,
): string {
  const payload: MediaAccessPayload = {
    kind: 'media',
    uid: input.uid,
    galleryId: input.galleryId,
    slug: input.slug,
    exp: Date.now() + ttlMinutes * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyMediaAccessToken(
  token: string | null | undefined,
  expected: { slug?: string; galleryId?: string },
): { uid: string; galleryId: string; slug: string } | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', sessionSigningSecret())
    .update(encoded)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MediaAccessPayload;
    if (payload.kind !== 'media') return null;
    if (!payload.uid || !payload.galleryId || !payload.slug) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    if (expected.slug && payload.slug.toLowerCase() !== expected.slug.toLowerCase()) return null;
    if (expected.galleryId && payload.galleryId !== expected.galleryId) return null;
    return { uid: payload.uid, galleryId: payload.galleryId, slug: payload.slug };
  } catch {
    return null;
  }
}

interface AdminMediaPayload {
  kind: 'admin_media';
  uid: string;
  exp: number;
}

export function issueAdminMediaToken(uid: string, ttlMinutes: number = 60): string {
  const payload: AdminMediaPayload = {
    kind: 'admin_media',
    uid,
    exp: Date.now() + ttlMinutes * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminMediaToken(token: string | null | undefined): { uid: string } | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', sessionSigningSecret())
    .update(encoded)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminMediaPayload;
    if (payload.kind !== 'admin_media' || !payload.uid) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return { uid: payload.uid };
  } catch {
    return null;
  }
}

// Per-IP/user sliding-window rate limiter for invitation redemption
const INVITE_MAX_ATTEMPTS = 10;
const INVITE_WINDOW_MS = 15 * 60 * 1000;
const INVITE_LOCKOUT_MS = 15 * 60 * 1000;
const inviteRateLimitStore = new Map<string, RateLimitEntry>();

export function checkInviteRateLimit(key: string, now: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = inviteRateLimitStore.get(key);
  if (!entry) return { allowed: true, retryAfterSeconds: 0 };
  if (entry.lockedUntil > now) {
    return { allowed: false, retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (now - entry.windowStart > INVITE_WINDOW_MS) {
    inviteRateLimitStore.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedInviteAttempt(key: string, now: number = Date.now()): {
  locked: boolean;
  retryAfterSeconds: number;
} {
  const existing = inviteRateLimitStore.get(key);
  if (!existing || now - existing.windowStart > INVITE_WINDOW_MS) {
    inviteRateLimitStore.set(key, { attempts: 1, windowStart: now, lockedUntil: 0 });
    return { locked: false, retryAfterSeconds: 0 };
  }
  const nextAttempts = existing.attempts + 1;
  if (nextAttempts >= INVITE_MAX_ATTEMPTS) {
    const lockedUntil = now + INVITE_LOCKOUT_MS;
    inviteRateLimitStore.set(key, { ...existing, attempts: nextAttempts, lockedUntil });
    return { locked: true, retryAfterSeconds: Math.ceil(INVITE_LOCKOUT_MS / 1000) };
  }
  inviteRateLimitStore.set(key, { ...existing, attempts: nextAttempts });
  return { locked: false, retryAfterSeconds: 0 };
}

export function resetInviteRateLimit(key: string): void {
  inviteRateLimitStore.delete(key);
}

