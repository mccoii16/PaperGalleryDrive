// server/apiApp.ts
import "dotenv/config";
import express from "express";
import fs2 from "node:fs";
import path3 from "node:path";

// server/driveProvider.ts
import crypto from "node:crypto";
import { Readable } from "node:stream";

// src/utils/galleryUtils.ts
var SUPPORTED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif"
]);
function extractDriveFolderId(rawInput) {
  const input = rawInput.trim();
  if (!input) {
    return { valid: false, folderId: null, error: "Please paste a Google Drive folder link or folder ID." };
  }
  if (/^[a-zA-Z0-9_-]{18,64}$/.test(input)) {
    return { valid: true, folderId: input };
  }
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return {
      valid: false,
      folderId: null,
      error: "Enter a valid Google Drive folder URL (e.g., https://drive.google.com/drive/folders/...)."
    };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, folderId: null, error: "Only https:// Google Drive URLs are supported." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "drive.google.com" && hostname !== "www.drive.google.com") {
    return {
      valid: false,
      folderId: null,
      error: "The link must point to drive.google.com."
    };
  }
  if (parsed.pathname.includes("/file/d/")) {
    return {
      valid: false,
      folderId: null,
      error: "This looks like a single file link. Please paste a Google Drive folder link instead."
    };
  }
  const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,64})/);
  if (folderMatch && folderMatch[1]) {
    return { valid: true, folderId: folderMatch[1] };
  }
  const queryId = parsed.searchParams.get("id");
  if (queryId && /^[a-zA-Z0-9_-]{10,64}$/.test(queryId)) {
    return { valid: true, folderId: queryId };
  }
  return {
    valid: false,
    folderId: null,
    error: "Could not find a folder identifier in this Google Drive URL."
  };
}
function slugifyEventName(name) {
  const normalized = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
  return normalized.slice(0, 72) || "untitled-gallery";
}
function isGalleryExpired(expiresAt, now = /* @__PURE__ */ new Date()) {
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs < now.getTime();
}
function addDaysIso(days, from = /* @__PURE__ */ new Date()) {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1e3);
  return d.toISOString();
}
function normalizePublicBaseUrl(rawUrl) {
  let candidate = (rawUrl || "").trim().replace(/^["']|["']$/g, "").trim();
  if (!candidate) return "";
  try {
    let parsed = new URL(candidate);
    if ((parsed.hostname === "www.google.com" || parsed.hostname === "google.com") && parsed.pathname === "/url") {
      const target = parsed.searchParams.get("q") || parsed.searchParams.get("url");
      if (target) {
        candidate = target.trim();
        parsed = new URL(candidate);
      }
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return "";
  }
}
function createDefaultDesignConfig(settings, coverMediaId = "") {
  const isDark = settings.defaultTheme === "dark";
  return {
    coverMediaId,
    coverStyle: "fullscreen",
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 34,
    titleAlignment: "center",
    coverHeight: "cinema",
    headingFont: "Cormorant Garamond",
    bodyFont: "Manrope",
    headingSize: "lg",
    bodySize: "md",
    headingWeight: 500,
    textAlignment: "center",
    headingColor: isDark ? "#F9F8F5" : "#191919",
    bodyColor: isDark ? "#B7B2AE" : "#57534E",
    theme: settings.defaultTheme,
    backgroundColor: isDark ? "#141413" : "#F9F8F5",
    accentColor: "#B98094",
    imageSpacing: "balanced",
    contentWidth: "standard",
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: "editorial",
    businessName: settings.businessName,
    logoText: settings.logoText,
    logoUrl: settings.logoUrl,
    websiteUrl: settings.websiteUrl,
    facebookUrl: settings.facebookUrl,
    messengerUrl: settings.messengerUrl,
    bookingCtaEnabled: true,
    bookingCtaLabel: "Inquire on Messenger",
    footerMessage: settings.footerMessage,
    welcomeMessage: "Thank you for celebrating with us. Browse, favorite, and download your keepsakes below."
  };
}

// server/driveProvider.ts
var DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
var GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
var DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
var SETUP_STEPS = [
  "Create a dedicated read-only Google Cloud service account in your Google Cloud project and enable Google Drive API v3.",
  "Generate a JSON key for the service account and add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to server-side environment secrets.",
  'Share only the specific client event folders in Google Drive with the service account email as "Viewer" (keep folders private).',
  "Paste any shared folder URL in Step 2 of the Create Gallery wizard to synchronize photo metadata without re-uploading."
];
function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(4, local.length));
  return `${prefix}***@${domain}`;
}
function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function createServiceAccountJwtAssertion(email, privateKey, nowSeconds = Math.floor(Date.now() / 1e3)) {
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: DRIVE_READONLY_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  return `${signingInput}.${signature}`;
}
function resizeGoogleThumbnailUrl(rawUrl, maxDim) {
  const safeDim = Math.max(240, Math.min(2048, Math.round(maxDim)));
  if (/=s\d+(-[a-zA-Z0-9]+)*$/.test(rawUrl)) {
    return rawUrl.replace(/=s\d+(-[a-zA-Z0-9]+)*$/, `=s${safeDim}`);
  }
  return rawUrl;
}
var DriveHttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
var GoogleDriveServiceAccountProvider = class {
  constructor() {
    this.lastError = null;
    this.cachedAccessToken = null;
    this.inFlightTokenPromise = null;
    this.thumbnailLinkCache = /* @__PURE__ */ new Map();
    this.folderPrimedAt = /* @__PURE__ */ new Map();
    this.inFlightFolderPrime = /* @__PURE__ */ new Map();
    this.thumbnailBufferCache = /* @__PURE__ */ new Map();
    this.inFlightThumbs = /* @__PURE__ */ new Map();
  }
  cacheThumbnailLink(fileId, url) {
    if (!fileId || !url) return;
    if (this.thumbnailLinkCache.size > 4e3) {
      const oldestKey = this.thumbnailLinkCache.keys().next().value;
      if (oldestKey) this.thumbnailLinkCache.delete(oldestKey);
    }
    this.thumbnailLinkCache.set(fileId, {
      url,
      expiresAt: Date.now() + 25 * 60 * 1e3
    });
  }
  getCachedThumbnailLink(fileId) {
    const entry = this.thumbnailLinkCache.get(fileId);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.thumbnailLinkCache.delete(fileId);
      return null;
    }
    return entry.url;
  }
  cacheThumbnailBuffer(key, buffer, contentType) {
    if (buffer.length > 2 * 1024 * 1024) return;
    if (this.thumbnailBufferCache.size >= 400) {
      const oldestKey = this.thumbnailBufferCache.keys().next().value;
      if (oldestKey) this.thumbnailBufferCache.delete(oldestKey);
    }
    this.thumbnailBufferCache.set(key, {
      buffer,
      contentType,
      expiresAt: Date.now() + 30 * 60 * 1e3
    });
  }
  getCachedThumbnailBuffer(key) {
    const entry = this.thumbnailBufferCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.thumbnailBufferCache.delete(key);
      return null;
    }
    return { buffer: entry.buffer, contentType: entry.contentType };
  }
  getCredentials() {
    const email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim().replace(/^["']|["']$/g, "");
    const rawKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim().replace(/^["']|["']$/g, "");
    if (!email || !rawKey) {
      return null;
    }
    const privateKey = rawKey.replace(/\\n/g, "\n");
    return { email, privateKey };
  }
  async getAccessToken() {
    const creds = this.getCredentials();
    if (!creds) {
      throw new DriveHttpError(
        401,
        "Google Drive service account credentials are not configured on the server. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to your environment secrets."
      );
    }
    const credKey = `${creds.email}:${creds.privateKey.length}`;
    if (this.cachedAccessToken && this.cachedAccessToken.key === credKey && this.cachedAccessToken.expiresAt > Date.now() + 6e4) {
      return this.cachedAccessToken.token;
    }
    if (this.inFlightTokenPromise) {
      return this.inFlightTokenPromise;
    }
    const task = (async () => {
      const assertion = createServiceAccountJwtAssertion(creds.email, creds.privateKey);
      const body = new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      });
      const res = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.access_token) {
        throw new DriveHttpError(
          res.status || 401,
          payload.error_description || payload.error || "Failed to authenticate Google Drive service account."
        );
      }
      const ttlSeconds = Math.max(300, Number(payload.expires_in) || 3600);
      this.cachedAccessToken = {
        key: credKey,
        token: payload.access_token,
        expiresAt: Date.now() + (ttlSeconds - 120) * 1e3
      };
      return payload.access_token;
    })().finally(() => {
      this.inFlightTokenPromise = null;
    });
    this.inFlightTokenPromise = task;
    return task;
  }
  async driveGetJson(endpointPath, params) {
    const token = await this.getAccessToken();
    const url = new URL(`${DRIVE_API_BASE}${endpointPath}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== void 0 && v !== "") {
        url.searchParams.set(k, v);
      }
    }
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new DriveHttpError(
        res.status,
        errBody?.error?.message || `Google Drive API error (${res.status})`
      );
    }
    return await res.json();
  }
  getStatus() {
    const creds = this.getCredentials();
    if (!creds) {
      return {
        configured: false,
        mode: "unconfigured",
        serviceAccountEmailMasked: null,
        lastError: this.lastError,
        setupSteps: SETUP_STEPS
      };
    }
    return {
      configured: true,
      mode: "service_account",
      serviceAccountEmailMasked: maskEmail(creds.email),
      lastError: this.lastError,
      setupSteps: SETUP_STEPS
    };
  }
  /**
   * Batch-fetches fresh Google CDN thumbnailLinks for an entire folder in 1 lightweight
   * API call (cached 20 minutes per folder and deduplicated in-flight). Eliminates
   * per-photo Drive API round-trips on serverless cold starts.
   */
  async primeFolderThumbnailLinks(folderId) {
    if (!folderId || !this.getStatus().configured) return;
    const lastPrimed = this.folderPrimedAt.get(folderId) || 0;
    if (Date.now() - lastPrimed < 20 * 60 * 1e3) {
      return;
    }
    const existing = this.inFlightFolderPrime.get(folderId);
    if (existing) {
      return existing;
    }
    const task = (async () => {
      try {
        let pageToken;
        let pageCount = 0;
        const MAX_PAGES = 4;
        const safeFolderId = folderId.replace(/'/g, "");
        do {
          const data = await this.driveGetJson("/files", {
            q: `'${safeFolderId}' in parents and trashed = false`,
            fields: "nextPageToken,files(id,thumbnailLink)",
            pageSize: "250",
            pageToken: pageToken || "",
            supportsAllDrives: "true",
            includeItemsFromAllDrives: "true"
          });
          for (const file of data.files || []) {
            if (file.id && file.thumbnailLink) {
              this.cacheThumbnailLink(file.id, file.thumbnailLink);
            }
          }
          pageToken = data.nextPageToken || void 0;
          pageCount += 1;
        } while (pageToken && pageCount < MAX_PAGES);
        this.folderPrimedAt.set(folderId, Date.now());
      } catch {
      }
    })().finally(() => {
      this.inFlightFolderPrime.delete(folderId);
    });
    this.inFlightFolderPrime.set(folderId, task);
    return task;
  }
  async validateAndListFolder(folderId) {
    try {
      const folderMeta = await this.driveGetJson(
        `/files/${encodeURIComponent(folderId)}`,
        {
          fields: "id,name,mimeType,trashed",
          supportsAllDrives: "true"
        }
      );
      if (folderMeta.trashed) {
        throw new Error("This Google Drive folder is in the trash. Restore it before syncing.");
      }
      if (folderMeta.mimeType !== "application/vnd.google-apps.folder") {
        throw new Error("The provided Google Drive identifier does not refer to a folder.");
      }
      const files = [];
      const unsupportedFiles = [];
      let pageToken;
      let pageCount = 0;
      const MAX_PAGES = 10;
      const safeFolderId = folderId.replace(/'/g, "");
      do {
        const response = await this.driveGetJson("/files", {
          q: `'${safeFolderId}' in parents and trashed = false`,
          fields: "nextPageToken,files(id,name,mimeType,size,createdTime,imageMediaMetadata(width,height,time),thumbnailLink)",
          orderBy: "name",
          pageSize: "100",
          pageToken: pageToken || "",
          supportsAllDrives: "true",
          includeItemsFromAllDrives: "true"
        });
        for (const file of response.files || []) {
          if (!file.id || !file.name || !file.mimeType) continue;
          if (file.mimeType === "application/vnd.google-apps.folder") continue;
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
            takenAt: file.imageMediaMetadata?.time || file.createdTime || (/* @__PURE__ */ new Date()).toISOString(),
            thumbnailLink: file.thumbnailLink || void 0
          });
        }
        pageToken = response.nextPageToken || void 0;
        pageCount += 1;
      } while (pageToken && pageCount < MAX_PAGES);
      this.folderPrimedAt.set(folderId, Date.now());
      this.lastError = null;
      return {
        folderId,
        folderName: folderMeta.name || "Shared Drive Folder",
        files,
        unsupportedFiles,
        nextPageToken: pageToken
      };
    } catch (err) {
      const message = this.translateDriveError(err);
      this.lastError = message;
      throw new Error(message);
    }
  }
  async fetchThumbnailBuffer(fileId, maxDim = 480) {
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
  async loadThumbnailBufferUncached(fileId, safeDim, cacheKey) {
    let thumbUrl = this.getCachedThumbnailLink(fileId);
    if (!thumbUrl) {
      const meta = await this.driveGetJson(
        `/files/${encodeURIComponent(fileId)}`,
        {
          fields: "thumbnailLink,mimeType",
          supportsAllDrives: "true"
        }
      );
      if (meta.thumbnailLink) {
        thumbUrl = meta.thumbnailLink;
        this.cacheThumbnailLink(fileId, thumbUrl);
      }
    }
    const tryFetch = async (url, withAuth) => {
      try {
        let headers;
        if (withAuth) {
          const token = await this.getAccessToken();
          headers = { Authorization: `Bearer ${token}` };
        }
        const res = await fetch(url, { headers });
        if (!res.ok) return null;
        const contentType = res.headers.get("content-type") || "image/jpeg";
        if (!contentType.startsWith("image/")) return null;
        const arr = await res.arrayBuffer();
        const buffer2 = Buffer.from(arr);
        if (buffer2.length === 0) return null;
        return { buffer: buffer2, contentType };
      } catch {
        return null;
      }
    };
    if (thumbUrl) {
      const resizedUrl = resizeGoogleThumbnailUrl(thumbUrl, safeDim);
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
    const original = await this.streamOriginalFile(fileId);
    const chunks = [];
    for await (const chunk of original.stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);
    this.cacheThumbnailBuffer(cacheKey, buffer, original.contentType);
    return { buffer, contentType: original.contentType };
  }
  async streamThumbnail(fileId, maxDim = 480) {
    const { buffer, contentType } = await this.fetchThumbnailBuffer(fileId, maxDim);
    return { stream: Readable.from(buffer), contentType };
  }
  async streamOriginalFile(fileId) {
    const token = await this.getAccessToken();
    const meta = await this.driveGetJson(
      `/files/${encodeURIComponent(fileId)}`,
      {
        fields: "name,mimeType",
        supportsAllDrives: "true"
      }
    );
    const mediaUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const mediaRes = await fetch(mediaUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!mediaRes.ok || !mediaRes.body) {
      throw new DriveHttpError(
        mediaRes.status || 502,
        `Unable to stream original file from Google Drive (${mediaRes.status}).`
      );
    }
    const nodeStream = Readable.fromWeb(mediaRes.body);
    return {
      stream: nodeStream,
      contentType: meta.mimeType || mediaRes.headers.get("content-type") || "image/jpeg",
      filename: meta.name || "photo.jpg"
    };
  }
  translateDriveError(err) {
    const code = err?.code ?? err?.status;
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (code === 404) {
      return 'Folder not found or not shared with the PaperGallery service account. Share the folder as "Viewer" and try again.';
    }
    if (code === 403) {
      if (rawMsg.toLowerCase().includes("quota") || rawMsg.toLowerCase().includes("rate")) {
        return "Google Drive API quota limit reached temporarily. Please wait a minute and retry synchronization.";
      }
      return "Permission denied by Google Drive. Verify that the folder is shared with the service account email as Viewer.";
    }
    if (code === 401) {
      return "Google Drive service account authentication failed or expired. Check GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.";
    }
    if (code === 429) {
      return "Too many requests to Google Drive API. Please retry shortly.";
    }
    return rawMsg || "Unable to connect to Google Drive folder.";
  }
};
var driveProvider = new GoogleDriveServiceAccountProvider();

// server/store.ts
import crypto3 from "node:crypto";
import fs from "node:fs";
import path2 from "node:path";

// server/security.ts
import crypto2 from "node:crypto";
import path from "node:path";
function resolveSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }
  const driveKeyMaterial = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim();
  if (driveKeyMaterial.length >= 64) {
    return crypto2.createHash("sha256").update("papergallery-session-key-v1:").update(driveKeyMaterial).digest("hex");
  }
  return crypto2.randomBytes(32).toString("hex");
}
var SESSION_SIGNING_SECRET = resolveSessionSecret();
var SCRYPT_KEYLEN = 64;
function hashGalleryPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function verifyGalleryPassword(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto2.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto2.timingSafeEqual(derived, expected);
}
function issueGallerySessionToken(slug, ttlMinutes = 120) {
  const exp = Date.now() + ttlMinutes * 60 * 1e3;
  const payload = {
    slug,
    exp,
    nonce: crypto2.randomBytes(12).toString("hex")
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto2.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  return {
    token: `${encoded}.${signature}`,
    expiresAt: new Date(exp).toISOString()
  };
}
function verifyGallerySessionToken(token, expectedSlug) {
  if (!token || typeof token !== "string") return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return false;
  const expectedSig = crypto2.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  if (!crypto2.timingSafeEqual(providedBuf, expectedBuf)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (payload.slug !== expectedSlug) return false;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}
var MAX_ATTEMPTS = 5;
var WINDOW_MS = 15 * 60 * 1e3;
var LOCKOUT_MS = 15 * 60 * 1e3;
var rateLimitStore = /* @__PURE__ */ new Map();
function checkPasswordRateLimit(key, now = Date.now()) {
  const entry = rateLimitStore.get(key);
  if (!entry) {
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }
  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1e3),
      remainingAttempts: 0
    };
  }
  if (now - entry.windowStart > WINDOW_MS) {
    rateLimitStore.delete(key);
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS - entry.attempts)
  };
}
function recordFailedPasswordAttempt(key, now = Date.now()) {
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
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1e3)
    };
  }
  rateLimitStore.set(key, { ...existing, attempts: nextAttempts });
  return {
    locked: false,
    remainingAttempts: MAX_ATTEMPTS - nextAttempts,
    retryAfterSeconds: 0
  };
}
function resetPasswordRateLimit(key) {
  rateLimitStore.delete(key);
}
function sanitizeDownloadFilename(filename) {
  const base = path.basename(filename).replace(/[\r\n"\\/:*?<>|]+/g, "_").trim();
  return base.slice(0, 180) || "photo.jpg";
}
function resolveContainedAssetPath(baseDir, assetRelativePath) {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = assetRelativePath.replace(/^\/+/, "");
  const resolved = path.resolve(process.cwd(), cleaned);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

// server/store.ts
var DEMO_PHOTO_ASSETS = {
  weddingHero: "/src/assets/images/wedding_cebu_hero_1796299494343.jpg",
  weddingFloral: "/src/assets/images/wedding_floral_detail_1796299494768.jpg",
  debutTablescape: "/src/assets/images/debut_celebration_portrait_1796299495853.jpg",
  corporateGala: "/src/assets/images/corporate_gala_editorial_1796299497060.jpg",
  studioCouple: "/src/assets/images/studio_portrait_minimal_1796299497377.jpg",
  photoboothToast: "/src/assets/images/photobooth_strip_moment_1796299499061.jpg"
};
function makeInitialSettings() {
  return {
    businessName: "Paper Dreams Cebu",
    logoText: "PaperGallery",
    logoUrl: "",
    contactEmail: "hello@paperdreamscebu.com",
    websiteUrl: "https://paperdreamscebu.com",
    facebookUrl: "https://facebook.com/paperdreamscebu",
    messengerUrl: "https://m.me/paperdreamscebu",
    footerMessage: "Beautiful moments, captured by Paper Dreams Cebu.",
    defaultTheme: "light",
    defaultExpirationDays: 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    publicBaseUrl: normalizePublicBaseUrl(
      process.env.PUBLIC_BASE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")
    ),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function buildDemoAnalytics() {
  const days = [];
  const today = /* @__PURE__ */ new Date();
  const basePattern = [
    [42, 28, 19, 3, 14],
    [58, 36, 27, 5, 22],
    [35, 22, 16, 2, 11],
    [74, 49, 44, 7, 31],
    [91, 63, 52, 9, 38],
    [66, 44, 38, 6, 25],
    [83, 55, 49, 8, 34],
    [108, 72, 61, 11, 46],
    [95, 64, 54, 8, 40],
    [79, 51, 41, 6, 29],
    [116, 78, 68, 12, 51],
    [129, 85, 74, 14, 58],
    [104, 69, 63, 10, 44],
    [138, 92, 81, 15, 62]
  ];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 864e5);
    const key = d.toISOString().slice(0, 10);
    const [visits, uniqueSessions, photoDownloads, bulkDownloads, favoritesCount] = basePattern[13 - i] || [40, 26, 20, 3, 12];
    days.push({
      dateKey: key,
      visits,
      uniqueSessions,
      photoDownloads,
      bulkDownloads,
      favoritesCount
    });
  }
  return days;
}
function createInitialStore() {
  const settings = makeInitialSettings();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const g1Base = createDefaultDesignConfig(settings, "m-wed-1");
  const g1Config = {
    ...g1Base,
    layout: "editorial",
    coverStyle: "fullscreen",
    coverFocalX: 52,
    coverFocalY: 38,
    overlayOpacity: 32,
    titleAlignment: "center",
    welcomeMessage: "Captured beneath golden string lights in Mactan. Browse each chapter of Isabella & Mateo\u2019s wedding day, favorite prints for the album, or download full-resolution keepsakes."
  };
  const g2Base = createDefaultDesignConfig(settings, "m-deb-1");
  const g2Config = {
    ...g2Base,
    layout: "mosaic",
    coverStyle: "split",
    overlayOpacity: 22,
    titleAlignment: "left",
    accentColor: "#B98094",
    welcomeMessage: "Warm candlelight, garden blooms, and every joyful toast from Chloe\u2019s 18th celebration at Montebello Pavilion."
  };
  const g3Base = createDefaultDesignConfig(settings, "m-corp-1");
  const g3Config = {
    ...g3Base,
    theme: "dark",
    backgroundColor: "#141413",
    headingColor: "#F9F8F5",
    bodyColor: "#B5B0AC",
    accentColor: "#F3D5DE",
    layout: "classic",
    coverStyle: "minimal",
    coverHeight: "standard",
    overlayOpacity: 40,
    welcomeMessage: "Private executive photography archive for the Ayala Land Cebu Annual Gala. Downloads are enabled for accredited guests."
  };
  const g4Base = createDefaultDesignConfig(settings, "m-pb-1");
  const g4Config = {
    ...g4Base,
    layout: "photostrip",
    coverStyle: "split",
    coverHeight: "compact",
    coverFocalX: 50,
    coverFocalY: 74,
    accentColor: "#B98094",
    welcomeMessage: "Every uncut 2\xD76 photobooth strip from Maya & Paolo\u2019s reception. Tap any strip to view full height or save straight to your phone."
  };
  const g5Base = createDefaultDesignConfig(settings, "m-stu-1");
  const g5Config = {
    ...g5Base,
    layout: "editorial",
    coverStyle: "minimal",
    welcomeMessage: "Intimate natural-light portrait session at Paper Dreams Cebu Studio."
  };
  const galleries = [
    {
      id: "gal-cebu-wedding",
      slug: "cebu-garden-wedding",
      eventName: "Isabella & Mateo \u2014 Garden Wedding",
      clientName: "Isabella Reyes & Mateo Tan",
      eventDate: "2026-11-18",
      category: "Wedding",
      description: "Golden-hour garden ceremony and candlelit dinner at Shangri-La Mactan, Cebu.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(74),
      photoCount: 8,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Isabella & Mateo Wedding",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g1Config,
      publishedConfig: structuredClone(g1Config),
      hasUnpublishedChanges: false,
      visitsCount: 486,
      downloadsCount: 214,
      favoritesCount: 89,
      createdAt: addDaysIso(-16),
      updatedAt: addDaysIso(-2)
    },
    {
      id: "gal-chloe-debut",
      slug: "chloe-18th-debut",
      eventName: "Chloe\u2019s 18th at Montebello Pavilion",
      clientName: "Chloe Lim & Family",
      eventDate: "2026-11-24",
      category: "Birthday",
      description: "Heritage pavilion debut dinner styled in warm off-white linens and muted blush roses.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(12),
      // Upcoming expiration within 14 days!
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Chloe 18th Debut",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g2Config,
      publishedConfig: structuredClone(g2Config),
      hasUnpublishedChanges: false,
      visitsCount: 312,
      downloadsCount: 148,
      favoritesCount: 64,
      createdAt: addDaysIso(-10),
      updatedAt: addDaysIso(-1)
    },
    {
      id: "gal-ayala-gala",
      slug: "ayala-corporate-gala",
      eventName: "Ayala Land Cebu Annual Gala",
      clientName: "Ayala Land VisMin Events",
      eventDate: "2026-11-28",
      category: "Corporate event",
      description: "Black-tie recognition banquet and executive portraits.",
      status: "published",
      accessMode: "password",
      hasPassword: true,
      passwordHash: hashGalleryPassword("cebu2026"),
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(86),
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Ayala Gala 2026",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g3Config,
      publishedConfig: structuredClone(g3Config),
      hasUnpublishedChanges: false,
      visitsCount: 194,
      downloadsCount: 92,
      favoritesCount: 27,
      createdAt: addDaysIso(-6),
      updatedAt: addDaysIso(-1)
    },
    {
      id: "gal-maya-photobooth",
      slug: "maya-paolo-photobooth",
      eventName: "Maya & Paolo \u2014 2\xD76 Photobooth Strips",
      clientName: "Maya Soriano & Paolo Villanueva",
      eventDate: "2026-12-01",
      category: "Photobooth",
      description: "Studio-flash vertical 2\xD76 photobooth keepsake strips captured live during the cocktail reception.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(89),
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Maya & Paolo Photobooth",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g4Config,
      publishedConfig: structuredClone(g4Config),
      hasUnpublishedChanges: false,
      visitsCount: 268,
      downloadsCount: 189,
      favoritesCount: 53,
      createdAt: addDaysIso(-3),
      updatedAt: nowIso
    },
    {
      id: "gal-camille-studio",
      slug: "camille-ken-studio",
      eventName: "Camille & Ken \u2014 Pre-Nup Studio",
      clientName: "Camille Go & Kenji Sato",
      eventDate: "2026-12-02",
      category: "Studio session",
      description: "Minimalist plaster-backdrop editorial portraits currently awaiting final color curation.",
      status: "draft",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expiresAt: addDaysIso(90),
      photoCount: 4,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Studio Session",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g5Config,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: addDaysIso(-2),
      updatedAt: nowIso
    }
  ];
  const collections = [
    { id: "col-wed-1", galleryId: "gal-cebu-wedding", name: "Ceremony & Vows", sortOrder: 0, createdAt: nowIso },
    { id: "col-wed-2", galleryId: "gal-cebu-wedding", name: "Bridal Portraits", sortOrder: 1, createdAt: nowIso },
    { id: "col-wed-3", galleryId: "gal-cebu-wedding", name: "Garden Reception", sortOrder: 2, createdAt: nowIso },
    { id: "col-deb-1", galleryId: "gal-chloe-debut", name: "Tablescape & Styling", sortOrder: 0, createdAt: nowIso },
    { id: "col-deb-2", galleryId: "gal-chloe-debut", name: "Portraits & Toasts", sortOrder: 1, createdAt: nowIso },
    { id: "col-corp-1", galleryId: "gal-ayala-gala", name: "Ballroom & Ambience", sortOrder: 0, createdAt: nowIso },
    { id: "col-corp-2", galleryId: "gal-ayala-gala", name: "Evening Highlights", sortOrder: 1, createdAt: nowIso },
    { id: "col-pb-1", galleryId: "gal-maya-photobooth", name: "Cocktail Hour Strips", sortOrder: 0, createdAt: nowIso },
    { id: "col-pb-2", galleryId: "gal-maya-photobooth", name: "Late Night Strips", sortOrder: 1, createdAt: nowIso },
    { id: "col-stu-1", galleryId: "gal-camille-studio", name: "Selects", sortOrder: 0, createdAt: nowIso }
  ];
  const media = [
    // Wedding (8 photos, varied aspect ratios)
    {
      id: "m-wed-1",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_001_GoldenWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 342e4,
      collectionId: "col-wed-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T17:12:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-wed-2",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_014_LimestoneArch.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 289e4,
      collectionId: "col-wed-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T16:25:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-wed-3",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_029_Tablescape.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 265e4,
      collectionId: "col-wed-3",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T18:05:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-wed-4",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_042_StudioBench.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 274e4,
      collectionId: "col-wed-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T15:40:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-wed-5",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_063_ChampagneToast.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 241e4,
      collectionId: "col-wed-3",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T19:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-wed-6",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_078_EveningDinner.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 318e4,
      collectionId: "col-wed-3",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T19:45:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-wed-7",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_091_VeilLight.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 295e4,
      collectionId: "col-wed-1",
      sortOrder: 6,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T16:48:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-wed-8",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_104_PalmCanopy.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 339e4,
      collectionId: "col-wed-1",
      sortOrder: 7,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T17:32:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    // Debut (6 photos)
    {
      id: "m-deb-1",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_001_PavilionTable.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 279e4,
      collectionId: "col-deb-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T17:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-deb-2",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_012_ArchPortrait.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 264e4,
      collectionId: "col-deb-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T17:45:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-deb-3",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_024_ToastFriends.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 235e4,
      collectionId: "col-deb-2",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T18:30:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-deb-4",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_031_GardenStroll.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 312e4,
      collectionId: "col-deb-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T18:55:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-deb-5",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_047_LinenStudio.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 251e4,
      collectionId: "col-deb-1",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T19:20:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-deb-6",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_058_Candlelight.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 298e4,
      collectionId: "col-deb-1",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T20:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    // Corporate Gala (6 photos)
    {
      id: "m-corp-1",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_001_GrandBallroom.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 356e4,
      collectionId: "col-corp-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T19:05:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-corp-2",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_018_ExecutiveToast.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 249e4,
      collectionId: "col-corp-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T19:40:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-corp-3",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_027_TableSetting.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 281e4,
      collectionId: "col-corp-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T18:50:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-corp-4",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_039_LeadershipPortrait.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 263e4,
      collectionId: "col-corp-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T20:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-corp-5",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_051_CourtyardWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 311e4,
      collectionId: "col-corp-2",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T20:42:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-corp-6",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_064_BallroomLights.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 329e4,
      collectionId: "col-corp-1",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T21:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    // Photobooth 2x6 vertical strips (6 strips, 1:3 aspect ratio, zero cropping)
    {
      id: "m-pb-1",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_001_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 184e4,
      collectionId: "col-pb-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingHero],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-2",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_002_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 179e4,
      collectionId: "col-pb-1",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:22:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
      stripFrames: [DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-3",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_003_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 182e4,
      collectionId: "col-pb-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:36:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-4",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_004_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 191e4,
      collectionId: "col-pb-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T19:44:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.corporateGala, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-5",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_005_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 187e4,
      collectionId: "col-pb-2",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T20:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      stripFrames: [DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.weddingFloral],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-6",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_006_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 185e4,
      collectionId: "col-pb-2",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T20:38:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingHero, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    // Draft Studio Session (4 photos)
    {
      id: "m-stu-1",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_001_PlasterBench.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 278e4,
      collectionId: "col-stu-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T10:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-stu-2",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_009_Archway.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 262e4,
      collectionId: "col-stu-1",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T10:32:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-stu-3",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_017_GardenWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 315e4,
      collectionId: "col-stu-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T11:04:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-stu-4",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_025_Details.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 248e4,
      collectionId: "col-stu-1",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T11:28:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    }
  ];
  const favorites = [
    {
      id: "fav-demo-1",
      galleryId: "gal-cebu-wedding",
      galleryName: "Isabella & Mateo \u2014 Garden Wedding",
      sessionKey: "guest-isabella-01",
      guestName: "Isabella Reyes",
      guestEmail: "isabella.reyes@example.ph",
      note: "Would love 8x10 fine art matte prints of these three for our parents!",
      mediaIds: ["m-wed-1", "m-wed-2", "m-wed-4"],
      filenames: [
        "PDC_Wedding_001_GoldenWalk.jpg",
        "PDC_Wedding_014_LimestoneArch.jpg",
        "PDC_Wedding_042_StudioBench.jpg"
      ],
      isPrintInquiry: true,
      createdAt: addDaysIso(-3)
    },
    {
      id: "fav-demo-2",
      galleryId: "gal-chloe-debut",
      galleryName: "Chloe\u2019s 18th at Montebello Pavilion",
      sessionKey: "guest-chloe-02",
      guestName: "Tita Marisol Lim",
      guestEmail: "",
      note: "Album shortlist for linen coffee-table book.",
      mediaIds: ["m-deb-1", "m-deb-2"],
      filenames: ["PDC_Debut_001_PavilionTable.jpg", "PDC_Debut_012_ArchPortrait.jpg"],
      isPrintInquiry: true,
      createdAt: addDaysIso(-1)
    }
  ];
  return {
    settings,
    galleries,
    collections,
    media,
    favorites,
    analytics: buildDemoAnalytics()
  };
}
var STORE_DATA_FILE = process.env.VERCEL ? path2.join("/tmp", "papergallery-data.json") : path2.resolve(process.cwd(), ".papergallery-data.json");
var REDIS_STATE_KEY = "papergallery:studio_state:v1";
function getRemoteKvConfig() {
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken, provider: "Upstash Redis" };
  }
  const kvUrl = (process.env.KV_REST_API_URL || "").trim().replace(/\/+$/, "");
  const kvToken = (process.env.KV_REST_API_TOKEN || "").trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken, provider: "Vercel KV / Upstash" };
  }
  for (const [key, rawVal] of Object.entries(process.env)) {
    const val = (rawVal || "").trim().replace(/\/+$/, "");
    if (!val || !val.startsWith("https://")) continue;
    if (key.endsWith("_REST_API_URL")) {
      const tokenKey = key.replace(/_REST_API_URL$/, "_REST_API_TOKEN");
      const token = (process.env[tokenKey] || "").trim();
      if (token) {
        return { url: val, token, provider: "Vercel Upstash Redis" };
      }
    }
    if (key.endsWith("_REDIS_REST_URL")) {
      const tokenKey = key.replace(/_REDIS_REST_URL$/, "_REDIS_REST_TOKEN");
      const token = (process.env[tokenKey] || "").trim();
      if (token) {
        return { url: val, token, provider: "Upstash Redis" };
      }
    }
  }
  return null;
}
function hydrateMediaUrls(item) {
  if (!item.driveFileId) return item;
  const encodedId = encodeURIComponent(item.driveFileId);
  return {
    ...item,
    thumbUrl: item.thumbUrl || `/api/admin/drive-media/${encodedId}/thumb`,
    previewUrl: item.previewUrl || `/api/admin/drive-media/${encodedId}/preview`
  };
}
function hydrateLoadedState(parsed, fallback) {
  if (!Array.isArray(parsed.galleries) || !Array.isArray(parsed.media)) {
    return null;
  }
  const demoCorporate = fallback.galleries.find((g) => g.id === "gal-ayala-gala");
  const hydratedGalleries = parsed.galleries.map((g) => {
    const copy = { ...g };
    if (copy.id === "gal-ayala-gala" && !copy.passwordHash && demoCorporate?.passwordHash) {
      copy.passwordHash = demoCorporate.passwordHash;
    }
    return copy;
  });
  const mergedSettings = {
    ...fallback.settings,
    ...parsed.settings || {},
    publicBaseUrl: normalizePublicBaseUrl(
      parsed.settings?.publicBaseUrl || process.env.PUBLIC_BASE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")
    )
  };
  return {
    settings: mergedSettings,
    galleries: hydratedGalleries,
    collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    media: parsed.media.map(hydrateMediaUrls),
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    analytics: Array.isArray(parsed.analytics) ? parsed.analytics : fallback.analytics
  };
}
var GalleryServerStore = class {
  constructor(dataFilePath = STORE_DATA_FILE) {
    this.remoteHydratedAt = 0;
    this.inFlightHydration = null;
    this.pendingRemoteWrite = null;
    this.lastRemoteError = null;
    this.dataFilePath = dataFilePath;
    this.state = this.loadLocalFileOrInitial();
  }
  createSeedState() {
    if (process.env.START_EMPTY === "true") {
      return {
        settings: makeInitialSettings(),
        galleries: [],
        collections: [],
        media: [],
        favorites: [],
        analytics: []
      };
    }
    return createInitialStore();
  }
  loadLocalFileOrInitial() {
    const fallback = this.createSeedState();
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, "utf8");
        const parsed = JSON.parse(raw);
        const hydrated = hydrateLoadedState(parsed, fallback);
        if (hydrated) return hydrated;
      }
    } catch {
    }
    return fallback;
  }
  getPersistenceStatus() {
    const kv = getRemoteKvConfig();
    if (kv) {
      return {
        mode: "redis",
        persistent: true,
        provider: kv.provider,
        lastError: this.lastRemoteError
      };
    }
    if (process.env.VERCEL) {
      return {
        mode: "ephemeral_tmp",
        persistent: false,
        provider: "Vercel temporary memory (connect Upstash Redis for permanent storage)",
        lastError: null
      };
    }
    return {
      mode: "local_file",
      persistent: true,
      provider: "Local disk storage",
      lastError: null
    };
  }
  /**
   * Loads the latest persisted state from Upstash Redis / Vercel KV when configured.
   * Deduplicates concurrent reads so bursts of image requests fire only 1 Redis call.
   */
  async ensureHydrated(force = false) {
    const kv = getRemoteKvConfig();
    if (!kv) return;
    const now = Date.now();
    if (!force && this.remoteHydratedAt > 0 && now - this.remoteHydratedAt < 15e3) {
      return;
    }
    if (this.inFlightHydration) {
      await this.inFlightHydration;
      if (!force) return;
    }
    const task = (async () => {
      try {
        const res = await fetch(`${kv.url}/get/${encodeURIComponent(REDIS_STATE_KEY)}`, {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: "no-store"
        });
        if (!res.ok) {
          this.lastRemoteError = `Remote storage read failed (${res.status})`;
          return;
        }
        const body = await res.json();
        if (typeof body.result === "string" && body.result.length > 2) {
          const parsed = JSON.parse(body.result);
          const hydrated = hydrateLoadedState(parsed, this.createSeedState());
          if (hydrated) {
            this.state = hydrated;
          }
        } else if (this.remoteHydratedAt === 0) {
          await this.writeRemoteState(kv);
        }
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      } catch (err) {
        this.lastRemoteError = err instanceof Error ? err.message : "Unable to reach remote storage.";
      }
    })().finally(() => {
      if (this.inFlightHydration === task) {
        this.inFlightHydration = null;
      }
    });
    this.inFlightHydration = task;
    await task;
  }
  async writeRemoteState(kv) {
    try {
      const res = await fetch(kv.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["SET", REDIS_STATE_KEY, JSON.stringify(this.state)])
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote storage write failed (${res.status})`;
      } else {
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : "Unable to save to remote storage.";
    }
  }
  persistState() {
    try {
      const tmpPath = `${this.dataFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state), "utf8");
      fs.renameSync(tmpPath, this.dataFilePath);
    } catch {
    }
    const kv = getRemoteKvConfig();
    if (kv) {
      const prev = this.pendingRemoteWrite || Promise.resolve();
      const next = prev.catch(() => void 0).then(() => this.writeRemoteState(kv));
      this.pendingRemoteWrite = next;
    }
  }
  /**
   * Awaits any in-flight remote persistence write so Vercel Serverless functions
   * never terminate before gallery creations/deletions are durably stored.
   */
  async flushPersistence() {
    const current = this.pendingRemoteWrite;
    if (current) {
      try {
        await current;
      } finally {
        if (this.pendingRemoteWrite === current) {
          this.pendingRemoteWrite = null;
        }
      }
    }
  }
  getAdminBootstrap() {
    return {
      settings: this.state.settings,
      galleries: this.state.galleries.map((g) => this.stripInternalGallery(g)),
      collections: this.state.collections,
      media: this.state.media.map(hydrateMediaUrls),
      favorites: this.state.favorites,
      analytics: this.state.analytics,
      persistence: this.getPersistenceStatus()
    };
  }
  stripInternalGallery(g) {
    const { passwordHash: _omitted, ...publicAdminRecord } = g;
    return publicAdminRecord;
  }
  findGalleryBySlug(slug) {
    return this.state.galleries.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  }
  findGalleryById(id) {
    return this.state.galleries.find((g) => g.id === id);
  }
  findMediaForGallery(galleryId, mediaId) {
    return this.state.media.find((m) => m.galleryId === galleryId && m.id === mediaId && !m.hidden);
  }
  verifyPasswordForSlug(slug, candidatePassword) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || !gallery.passwordHash) return false;
    return verifyGalleryPassword(candidatePassword, gallery.passwordHash);
  }
  findCoverMediaForGallery(gallery) {
    const galleryMedia = this.state.media.filter((m) => m.galleryId === gallery.id && !m.hidden).sort((a, b) => a.sortOrder - b.sortOrder);
    const coverId = gallery.publishedConfig?.coverMediaId || gallery.draftConfig.coverMediaId;
    return galleryMedia.find((m) => m.id === coverId) || galleryMedia[0];
  }
  buildPublicGalleryResponse(slug, hasValidSession, maxZipFiles, maxZipMb, sessionToken, resolveDirectThumbLink) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || gallery.status === "draft" || gallery.status === "archived" || !gallery.publishedConfig) {
      return {
        state: "unavailable",
        message: "This gallery is not currently published or has been archived."
      };
    }
    if (gallery.status === "expired" || isGalleryExpired(gallery.expiresAt)) {
      return {
        state: "expired",
        message: "This gallery link has expired. Contact Paper Dreams Cebu to request an extension."
      };
    }
    const config = gallery.publishedConfig;
    const galleryMedia = this.state.media.filter((m) => m.galleryId === gallery.id && !m.hidden).sort((a, b) => a.sortOrder - b.sortOrder);
    const coverItem = galleryMedia.find((m) => m.id === config.coverMediaId) || galleryMedia[0];
    if (gallery.accessMode === "password" && !hasValidSession) {
      const lockedCoverUrl = coverItem?.driveFileId ? `/api/public/galleries/${encodeURIComponent(gallery.slug)}/cover` : coverItem?.previewUrl || DEMO_PHOTO_ASSETS.corporateGala;
      return {
        state: "locked",
        lockedPreview: {
          slug: gallery.slug,
          eventName: gallery.eventName,
          eventDate: gallery.eventDate,
          coverUrl: lockedCoverUrl,
          businessName: config.businessName || this.state.settings.businessName,
          theme: config.theme,
          backgroundColor: config.backgroundColor,
          accentColor: config.accentColor,
          footerMessage: config.footerMessage || this.state.settings.footerMessage
        }
      };
    }
    gallery.visitsCount += 1;
    this.bumpTodayAnalytics("visits", 1);
    const galleryCollections = this.state.collections.filter((c) => c.galleryId === gallery.id).sort((a, b) => a.sortOrder - b.sortOrder).map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));
    const mediaTokenQuery = gallery.accessMode === "password" && sessionToken ? `?st=${encodeURIComponent(sessionToken)}` : "";
    const allowDirectCdn = gallery.accessMode === "unlisted" && Boolean(resolveDirectThumbLink);
    return {
      state: "ready",
      gallery: {
        slug: gallery.slug,
        eventName: gallery.eventName,
        clientName: gallery.clientName,
        eventDate: gallery.eventDate,
        category: gallery.category,
        description: gallery.description,
        allowIndividualDownload: gallery.allowIndividualDownload,
        allowBulkDownload: gallery.allowBulkDownload,
        expiresAt: gallery.expiresAt,
        config,
        collections: galleryCollections,
        media: galleryMedia.map((m) => {
          const proxyThumb = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/thumb${mediaTokenQuery}`;
          const proxyPreview = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/preview${mediaTokenQuery}`;
          const directLink = allowDirectCdn && m.driveFileId && resolveDirectThumbLink ? resolveDirectThumbLink(m.driveFileId) : null;
          return {
            id: m.id,
            filename: m.filename,
            mimeType: m.mimeType,
            width: m.width,
            height: m.height,
            sizeBytes: m.sizeBytes,
            collectionId: m.collectionId,
            sortOrder: m.sortOrder,
            isPhotostrip: m.isPhotostrip,
            takenAt: m.takenAt,
            // Direct Google edge CDN for unlisted galleries (PicSpot speed, zero serverless hop)
            // with automatic proxy fallback if a CDN link expires or is blocked
            thumbUrl: m.driveFileId ? directLink ? resizeGoogleThumbnailUrl(directLink, 640) : proxyThumb : m.thumbUrl,
            previewUrl: m.driveFileId ? directLink ? resizeGoogleThumbnailUrl(directLink, 1600) : proxyPreview : m.previewUrl,
            fallbackThumbUrl: m.driveFileId && directLink ? proxyThumb : void 0,
            fallbackPreviewUrl: m.driveFileId && directLink ? proxyPreview : void 0,
            downloadUrl: `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/download`,
            stripFrames: m.stripFrames,
            stripCaption: m.stripCaption
          };
        }),
        maxZipFiles,
        maxZipMb
      }
    };
  }
  createGallery(payload) {
    const id = `gal-${crypto3.randomBytes(5).toString("hex")}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const uniqueSlug = this.ensureUniqueSlug(payload.gallery.slug);
    const hasPassword = payload.gallery.accessMode === "password" && Boolean(payload.password?.trim());
    const passwordHash = hasPassword && payload.password ? hashGalleryPassword(payload.password.trim()) : void 0;
    const record = {
      ...payload.gallery,
      id,
      slug: uniqueSlug,
      hasPassword,
      passwordHash,
      publishedConfig: payload.gallery.status === "published" ? structuredClone(payload.gallery.draftConfig) : payload.gallery.publishedConfig,
      hasUnpublishedChanges: payload.gallery.status !== "published",
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now
    };
    const mappedCollections = payload.collections.map((c, idx) => ({
      ...c,
      id: c.id || `col-${crypto3.randomBytes(4).toString("hex")}`,
      galleryId: id,
      sortOrder: idx,
      createdAt: c.createdAt || now
    }));
    const mappedMedia = payload.media.map(
      (m, idx) => hydrateMediaUrls({
        ...m,
        id: m.id || `m-${crypto3.randomBytes(4).toString("hex")}`,
        galleryId: id,
        sortOrder: idx
      })
    );
    record.photoCount = mappedMedia.filter((m) => !m.hidden).length;
    this.state.galleries.unshift(record);
    this.state.collections.push(...mappedCollections);
    this.state.media.push(...mappedMedia);
    this.persistState();
    return {
      gallery: this.stripInternalGallery(record),
      collections: mappedCollections,
      media: mappedMedia
    };
  }
  updateGallery(id, patch) {
    const target = this.findGalleryById(id);
    if (!target) return null;
    if (patch.slug && patch.slug !== target.slug) {
      target.slug = this.ensureUniqueSlug(patch.slug, id);
    }
    if (patch.eventName !== void 0) target.eventName = patch.eventName;
    if (patch.clientName !== void 0) target.clientName = patch.clientName;
    if (patch.eventDate !== void 0) target.eventDate = patch.eventDate;
    if (patch.category !== void 0) target.category = patch.category;
    if (patch.description !== void 0) target.description = patch.description;
    if (patch.status !== void 0) target.status = patch.status;
    if (patch.accessMode !== void 0) target.accessMode = patch.accessMode;
    if (patch.allowIndividualDownload !== void 0) target.allowIndividualDownload = patch.allowIndividualDownload;
    if (patch.allowBulkDownload !== void 0) target.allowBulkDownload = patch.allowBulkDownload;
    if (patch.expiresAt !== void 0) target.expiresAt = patch.expiresAt;
    if (patch.driveFolderId !== void 0) target.driveFolderId = patch.driveFolderId;
    if (patch.driveFolderName !== void 0) target.driveFolderName = patch.driveFolderName;
    if (patch.driveLastSyncedAt !== void 0) target.driveLastSyncedAt = patch.driveLastSyncedAt;
    if (patch.isSampleDemo !== void 0) target.isSampleDemo = patch.isSampleDemo;
    if (patch.newPassword && patch.newPassword.trim().length > 0) {
      target.passwordHash = hashGalleryPassword(patch.newPassword.trim());
      target.hasPassword = true;
    } else if (patch.accessMode === "unlisted") {
      target.passwordHash = void 0;
      target.hasPassword = false;
    }
    if (patch.draftConfig) {
      target.draftConfig = patch.draftConfig;
      target.hasUnpublishedChanges = true;
    }
    if (patch.media) {
      this.state.media = [
        ...this.state.media.filter((m) => m.galleryId !== id),
        ...patch.media.map((m, idx) => hydrateMediaUrls({ ...m, galleryId: id, sortOrder: idx }))
      ];
      target.photoCount = patch.media.filter((m) => !m.hidden).length;
    }
    if (patch.collections) {
      this.state.collections = [
        ...this.state.collections.filter((c) => c.galleryId !== id),
        ...patch.collections.map((c, idx) => ({ ...c, galleryId: id, sortOrder: idx }))
      ];
    }
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persistState();
    return this.stripInternalGallery(target);
  }
  publishGalleryRevision(id) {
    const target = this.findGalleryById(id);
    if (!target) return null;
    target.publishedConfig = structuredClone(target.draftConfig);
    target.status = "published";
    target.hasUnpublishedChanges = false;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persistState();
    return this.stripInternalGallery(target);
  }
  duplicateGallery(id) {
    const source = this.findGalleryById(id);
    if (!source) return null;
    const newId = `gal-${crypto3.randomBytes(5).toString("hex")}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const colMap = /* @__PURE__ */ new Map();
    const newCollections = this.state.collections.filter((c) => c.galleryId === id).map((c) => {
      const mappedId = `col-${crypto3.randomBytes(4).toString("hex")}`;
      colMap.set(c.id, mappedId);
      return { ...c, id: mappedId, galleryId: newId, createdAt: now };
    });
    const mediaMap = /* @__PURE__ */ new Map();
    const newMedia = this.state.media.filter((m) => m.galleryId === id).map((m) => {
      const mappedId = `m-${crypto3.randomBytes(4).toString("hex")}`;
      mediaMap.set(m.id, mappedId);
      return hydrateMediaUrls({
        ...m,
        id: mappedId,
        galleryId: newId,
        collectionId: colMap.get(m.collectionId) || newCollections[0]?.id || ""
      });
    });
    const clonedDraft = structuredClone(source.draftConfig);
    clonedDraft.coverMediaId = mediaMap.get(clonedDraft.coverMediaId) || newMedia[0]?.id || "";
    const copy = {
      ...structuredClone(source),
      id: newId,
      slug: this.ensureUniqueSlug(`${source.slug}-copy`),
      eventName: `${source.eventName} (Copy)`,
      status: "draft",
      draftConfig: clonedDraft,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now
    };
    this.state.galleries.unshift(copy);
    this.state.collections.push(...newCollections);
    this.state.media.push(...newMedia);
    this.persistState();
    return {
      gallery: this.stripInternalGallery(copy),
      collections: newCollections,
      media: newMedia
    };
  }
  deleteGallery(id) {
    const before = this.state.galleries.length;
    this.state.galleries = this.state.galleries.filter((g) => g.id !== id);
    this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
    this.state.media = this.state.media.filter((m) => m.galleryId !== id);
    this.state.favorites = this.state.favorites.filter((f) => f.galleryId !== id);
    const deleted = this.state.galleries.length < before;
    if (deleted) this.persistState();
    return deleted;
  }
  recordFavoriteSubmission(slug, input) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;
    const validMedia = this.state.media.filter(
      (m) => m.galleryId === gallery.id && !m.hidden && input.mediaIds.includes(m.id)
    );
    if (validMedia.length === 0) return null;
    const submission = {
      id: `fav-${crypto3.randomBytes(5).toString("hex")}`,
      galleryId: gallery.id,
      galleryName: gallery.eventName,
      sessionKey: input.sessionKey.slice(0, 100),
      guestName: (input.guestName || "").trim().slice(0, 120),
      guestEmail: (input.guestEmail || "").trim().slice(0, 254),
      note: (input.note || "").trim().slice(0, 600),
      mediaIds: validMedia.map((m) => m.id),
      filenames: validMedia.map((m) => m.filename),
      isPrintInquiry: Boolean(input.isPrintInquiry),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.favorites.unshift(submission);
    gallery.favoritesCount += validMedia.length;
    this.bumpTodayAnalytics("favoritesCount", validMedia.length);
    this.persistState();
    return submission;
  }
  recordDownload(slug, type, count = 1) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.downloadsCount += count;
    this.bumpTodayAnalytics(type === "bulk" ? "bulkDownloads" : "photoDownloads", type === "bulk" ? 1 : count);
    this.persistState();
  }
  updateSettings(patch) {
    const normalizedPatch = typeof patch.publicBaseUrl === "string" ? { ...patch, publicBaseUrl: normalizePublicBaseUrl(patch.publicBaseUrl) } : patch;
    this.state.settings = {
      ...this.state.settings,
      ...normalizedPatch,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.persistState();
    return this.state.settings;
  }
  bumpTodayAnalytics(field, delta) {
    const todayKey = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    let point = this.state.analytics.find((a) => a.dateKey === todayKey);
    if (!point) {
      point = {
        dateKey: todayKey,
        visits: 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: 0
      };
      this.state.analytics.push(point);
    }
    point[field] += delta;
  }
  ensureUniqueSlug(desired, excludeId) {
    const base = desired.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "gallery";
    let candidate = base;
    let suffix = 2;
    while (this.state.galleries.some((g) => g.slug === candidate && g.id !== excludeId)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }
};
var galleryStore = new GalleryServerStore();

// server/apiApp.ts
async function createZipArchive() {
  const mod = await import("archiver");
  const factory = typeof mod === "function" ? mod : mod.default;
  if (typeof factory !== "function") {
    throw new Error("ZIP archiver library is unavailable.");
  }
  return factory("zip", { store: true });
}
var MAX_ZIP_FILES = Math.max(1, Number(process.env.DRIVE_MAX_ZIP_FILES) || 50);
var MAX_ZIP_MB = Math.max(10, Number(process.env.DRIVE_MAX_ZIP_MB) || 250);
var ASSETS_IMAGES_DIR = path3.resolve(process.cwd(), "src/assets/images");
var DIST_ASSETS_IMAGES_DIR = path3.resolve(process.cwd(), "dist/src/assets/images");
function resolveDemoImageFile(assetPath) {
  const fromSrc = resolveContainedAssetPath(ASSETS_IMAGES_DIR, assetPath);
  if (fromSrc && fs2.existsSync(fromSrc)) return fromSrc;
  const distRelative = assetPath.replace(/^\/+/, "");
  const fromDist = resolveContainedAssetPath(DIST_ASSETS_IMAGES_DIR, `dist/${distRelative}`);
  if (fromDist && fs2.existsSync(fromDist)) return fromDist;
  return null;
}
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const stToken = typeof req.query.st === "string" ? req.query.st.trim() : null;
  if (stToken) return stToken;
  const queryToken = typeof req.query.access_token === "string" ? req.query.access_token.trim() : null;
  return queryToken || null;
}
function getClientKey(req, slug) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = Array.isArray(forwarded) ? forwarded[0] : typeof forwarded === "string" ? forwarded.split(",")[0].trim() : req.socket.remoteAddress || "unknown";
  return `${ip}:${slug.toLowerCase()}`;
}
function applyPrivateCacheHeaders(res) {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
}
function createApiApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use(express.json({ limit: "4mb" }));
  app2.use("/api", async (req, _res, next) => {
    if (req.path === "/drive/status" || req.path.startsWith("/admin/drive-media/")) {
      next();
      return;
    }
    const isMutation = req.method !== "GET" && req.method !== "HEAD";
    await galleryStore.ensureHydrated(isMutation);
    next();
  });
  app2.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "PaperGallery by Paper Dreams Cebu",
      drive: driveProvider.getStatus(),
      persistence: galleryStore.getPersistenceStatus(),
      maxZipFiles: MAX_ZIP_FILES,
      maxZipMb: MAX_ZIP_MB
    });
  });
  app2.get("/api/drive/status", (_req, res) => {
    res.json(driveProvider.getStatus());
  });
  app2.post("/api/drive/sync", async (req, res) => {
    const { folderUrl, useDemoSample, galleryId } = req.body;
    const extraction = extractDriveFolderId(folderUrl || "");
    if (!useDemoSample && !extraction.valid) {
      res.status(400).json({
        ok: false,
        mode: "setup_required",
        folderId: "",
        importedCount: 0,
        unsupportedCount: 0,
        media: [],
        message: extraction.error || "Invalid Google Drive folder link."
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
            mode: "live_drive",
            folderId: result.folderId,
            folderName: result.folderName,
            importedCount: 0,
            unsupportedCount: result.unsupportedFiles.length,
            unsupportedFiles: result.unsupportedFiles,
            media: [],
            message: result.unsupportedFiles.length > 0 ? `Folder "${result.folderName}" has no supported image files (${result.unsupportedFiles.length} unsupported files skipped).` : `Folder "${result.folderName}" is empty. Add JPEG, PNG, or WebP photos in Google Drive and sync again.`
          });
          return;
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const media = result.files.map((f, idx) => ({
          id: `drv-${f.driveFileId.slice(0, 12)}-${idx}`,
          galleryId: galleryId || "pending",
          driveFileId: f.driveFileId,
          filename: f.filename,
          mimeType: f.mimeType,
          width: f.width,
          height: f.height,
          sizeBytes: f.sizeBytes,
          collectionId: "default-col",
          sortOrder: idx,
          hidden: false,
          isPhotostrip: f.height / Math.max(1, f.width) >= 2.2,
          takenAt: f.takenAt || now,
          thumbUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/thumb`,
          previewUrl: `/api/admin/drive-media/${encodeURIComponent(f.driveFileId)}/preview`
        }));
        res.json({
          ok: true,
          mode: "live_drive",
          folderId: result.folderId,
          folderName: result.folderName,
          importedCount: media.length,
          unsupportedCount: result.unsupportedFiles.length,
          unsupportedFiles: result.unsupportedFiles.slice(0, 10),
          media,
          message: `Synchronized ${media.length} photographs from "${result.folderName}".`
        });
        return;
      } catch (err) {
        res.status(400).json({
          ok: false,
          mode: "live_drive",
          folderId: extraction.folderId,
          importedCount: 0,
          unsupportedCount: 0,
          media: [],
          message: err instanceof Error ? err.message : "Failed to synchronize Google Drive folder."
        });
        return;
      }
    }
    if (useDemoSample) {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const sampleMedia = [
        {
          id: `demo-imp-${Date.now()}-1`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_001_GoldenHour.jpg",
          mimeType: "image/jpeg",
          width: 1920,
          height: 1080,
          sizeBytes: 342e4,
          collectionId: "default-col",
          sortOrder: 0,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
          previewUrl: DEMO_PHOTO_ASSETS.weddingHero
        },
        {
          id: `demo-imp-${Date.now()}-2`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_002_PortraitArch.jpg",
          mimeType: "image/jpeg",
          width: 1200,
          height: 1600,
          sizeBytes: 289e4,
          collectionId: "default-col",
          sortOrder: 1,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
          previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
        },
        {
          id: `demo-imp-${Date.now()}-3`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_003_Tablescape.jpg",
          mimeType: "image/jpeg",
          width: 1600,
          height: 1200,
          sizeBytes: 265e4,
          collectionId: "default-col",
          sortOrder: 2,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
          previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
        },
        {
          id: `demo-imp-${Date.now()}-4`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_004_StudioCouple.jpg",
          mimeType: "image/jpeg",
          width: 1200,
          height: 1600,
          sizeBytes: 274e4,
          collectionId: "default-col",
          sortOrder: 3,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
          previewUrl: DEMO_PHOTO_ASSETS.studioCouple
        },
        {
          id: `demo-imp-${Date.now()}-5`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_005_BallroomEvening.jpg",
          mimeType: "image/jpeg",
          width: 1920,
          height: 1080,
          sizeBytes: 318e4,
          collectionId: "default-col",
          sortOrder: 4,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
          previewUrl: DEMO_PHOTO_ASSETS.corporateGala
        },
        {
          id: `demo-imp-${Date.now()}-6`,
          galleryId: galleryId || "pending",
          filename: "PDC_Event_006_PhotoboothToast.jpg",
          mimeType: "image/jpeg",
          width: 1080,
          height: 1920,
          sizeBytes: 241e4,
          collectionId: "default-col",
          sortOrder: 5,
          hidden: false,
          isPhotostrip: false,
          takenAt: now,
          thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
          previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
        }
      ];
      res.json({
        ok: true,
        mode: "demo_sample",
        folderId: extraction.folderId || "demo-sample-folder",
        folderName: "Paper Dreams Cebu Sample Set (Demo Mode)",
        importedCount: sampleMedia.length,
        unsupportedCount: 1,
        unsupportedFiles: ["Raw_Camera_Notes.txt"],
        media: sampleMedia,
        message: "Loaded 6 sample editorial photographs in Demo Mode (live Google Drive is not configured)."
      });
      return;
    }
    res.status(503).json({
      ok: false,
      mode: "setup_required",
      folderId: extraction.folderId || "",
      importedCount: 0,
      unsupportedCount: 0,
      media: [],
      message: "Google Drive service account is not configured yet. Folder ID extracted successfully, but live Drive sync requires GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY on the server."
    });
  });
  app2.get("/api/admin/bootstrap", (_req, res) => {
    applyPrivateCacheHeaders(res);
    const bootstrap = galleryStore.getAdminBootstrap();
    if (driveProvider.getStatus().configured) {
      const folderIds = Array.from(
        new Set(bootstrap.galleries.map((g) => g.driveFolderId).filter(Boolean))
      ).slice(0, 6);
      for (const folderId of folderIds) {
        void driveProvider.primeFolderThumbnailLinks(folderId);
      }
    }
    res.json({
      ...bootstrap,
      driveStatus: driveProvider.getStatus(),
      maxZipFiles: MAX_ZIP_FILES,
      maxZipMb: MAX_ZIP_MB
    });
  });
  app2.get("/api/admin/drive-media/:fileId/:variant", async (req, res) => {
    const { fileId, variant } = req.params;
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(fileId)) {
      res.status(400).json({ error: "Invalid Google Drive file identifier." });
      return;
    }
    if (variant !== "thumb" && variant !== "preview") {
      res.status(400).json({ error: "Invalid preview variant." });
      return;
    }
    if (!driveProvider.getStatus().configured) {
      res.status(503).json({ error: "Google Drive credentials are not configured." });
      return;
    }
    try {
      const maxDim = variant === "preview" ? 1280 : 480;
      const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(fileId, maxDim);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.end(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Unable to fetch Drive preview image."
      });
    }
  });
  app2.post("/api/admin/galleries", async (req, res) => {
    const body = req.body;
    if (!body?.gallery?.eventName || !body?.gallery?.clientName) {
      res.status(400).json({ error: "Event name and client name are required." });
      return;
    }
    const sanitizedSlug = slugifyEventName(body.gallery.slug || body.gallery.eventName);
    const created = galleryStore.createGallery({
      gallery: {
        ...body.gallery,
        slug: sanitizedSlug
      },
      password: body.password,
      collections: Array.isArray(body.collections) ? body.collections : [],
      media: Array.isArray(body.media) ? body.media : []
    });
    await galleryStore.flushPersistence();
    res.status(201).json(created);
  });
  app2.patch("/api/admin/galleries/:id", async (req, res) => {
    const updated = galleryStore.updateGallery(req.params.id, req.body || {});
    if (!updated) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ gallery: updated });
  });
  app2.post("/api/admin/galleries/:id/publish", async (req, res) => {
    const published = galleryStore.publishGalleryRevision(req.params.id);
    if (!published) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ gallery: published });
  });
  app2.post("/api/admin/galleries/:id/duplicate", async (req, res) => {
    const duplicated = galleryStore.duplicateGallery(req.params.id);
    if (!duplicated) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    await galleryStore.flushPersistence();
    res.status(201).json(duplicated);
  });
  app2.delete("/api/admin/galleries/:id", async (req, res) => {
    const deleted = galleryStore.deleteGallery(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    await galleryStore.flushPersistence();
    res.json({ ok: true, note: "Gallery record deleted. Original Google Drive files were not modified." });
  });
  app2.patch("/api/admin/settings", async (req, res) => {
    const updated = galleryStore.updateSettings(req.body || {});
    await galleryStore.flushPersistence();
    res.json({ settings: updated });
  });
  app2.get("/api/public/galleries/:slug", async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const token = extractBearerToken(req);
    const hasValidSession = verifyGallerySessionToken(token, slug);
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (gallery && gallery.status === "published" && !isGalleryExpired(gallery.expiresAt) && gallery.driveFolderId && driveProvider.getStatus().configured && (gallery.accessMode === "unlisted" || hasValidSession)) {
      await driveProvider.primeFolderThumbnailLinks(gallery.driveFolderId);
    }
    const payload = galleryStore.buildPublicGalleryResponse(
      slug,
      hasValidSession,
      MAX_ZIP_FILES,
      MAX_ZIP_MB,
      hasValidSession ? token : null,
      (driveFileId) => driveProvider.getCachedThumbnailLink(driveFileId)
    );
    if (payload.state === "unavailable") {
      res.status(404).json(payload);
      return;
    }
    if (payload.state === "expired") {
      res.status(410).json(payload);
      return;
    }
    res.json(payload);
  });
  app2.get("/api/public/galleries/:slug/cover", async (req, res) => {
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: "Gallery unavailable or expired." });
      return;
    }
    const coverItem = galleryStore.findCoverMediaForGallery(gallery);
    if (!coverItem) {
      res.status(404).json({ error: "Cover image unavailable." });
      return;
    }
    if (coverItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        const { buffer, contentType } = await driveProvider.fetchThumbnailBuffer(coverItem.driveFileId, 1080);
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.end(buffer);
        return;
      } catch {
        res.status(502).json({ error: "Unable to load cover photograph." });
        return;
      }
    }
    const resolvedPath = resolveDemoImageFile(coverItem.previewUrl);
    if (!resolvedPath) {
      res.status(404).json({ error: "Cover asset unavailable." });
      return;
    }
    res.setHeader("Content-Type", coverItem.mimeType || "image/jpeg");
    fs2.createReadStream(resolvedPath).pipe(res);
  });
  app2.post("/api/public/galleries/:slug/unlock", (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const clientKey = getClientKey(req, slug);
    const rateCheck = checkPasswordRateLimit(clientKey);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Too many incorrect password attempts. Please try again in ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minutes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds
      });
      return;
    }
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: "Gallery not available or expired." });
      return;
    }
    if (!password.trim()) {
      res.status(400).json({ error: "Please enter the gallery password." });
      return;
    }
    const valid = galleryStore.verifyPasswordForSlug(slug, password.trim());
    if (!valid) {
      const failState = recordFailedPasswordAttempt(clientKey);
      res.status(401).json({
        error: failState.locked ? "Too many failed attempts. Access is temporarily locked for 15 minutes." : `Incorrect gallery password. ${failState.remainingAttempts} attempt${failState.remainingAttempts === 1 ? "" : "s"} remaining.`,
        remainingAttempts: failState.remainingAttempts
      });
      return;
    }
    resetPasswordRateLimit(clientKey);
    const session = issueGallerySessionToken(slug, 120);
    res.json({
      ok: true,
      accessToken: session.token,
      expiresAt: session.expiresAt
    });
  });
  app2.post("/api/public/galleries/:slug/favorites", async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: "Gallery not found or expired." });
      return;
    }
    if (gallery.accessMode === "password") {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        res.status(401).json({ error: "Gallery access session required." });
        return;
      }
    }
    const { sessionKey, guestName, guestEmail, note, mediaIds, isPrintInquiry } = req.body || {};
    if (!Array.isArray(mediaIds) || mediaIds.length === 0 || mediaIds.length > 200) {
      res.status(400).json({ error: "Select between 1 and 200 photographs to submit favorites." });
      return;
    }
    const saved = galleryStore.recordFavoriteSubmission(slug, {
      sessionKey: typeof sessionKey === "string" && sessionKey.length >= 4 ? sessionKey : `guest-${Date.now()}`,
      guestName: typeof guestName === "string" ? guestName : "",
      guestEmail: typeof guestEmail === "string" ? guestEmail : "",
      note: typeof note === "string" ? note : "",
      mediaIds: mediaIds.filter((id) => typeof id === "string"),
      isPrintInquiry: Boolean(isPrintInquiry)
    });
    if (!saved) {
      res.status(400).json({ error: "No valid photographs matched this gallery." });
      return;
    }
    await galleryStore.flushPersistence();
    res.status(201).json({ submission: saved });
  });
  app2.get("/api/media/:slug/:mediaId/:variant", async (req, res) => {
    const { slug, mediaId, variant } = req.params;
    if (variant !== "thumb" && variant !== "preview" && variant !== "download") {
      applyPrivateCacheHeaders(res);
      res.status(400).json({ error: "Invalid media variant." });
      return;
    }
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || isGalleryExpired(gallery.expiresAt)) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: "Gallery unavailable or expired." });
      return;
    }
    if (gallery.accessMode === "password") {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        applyPrivateCacheHeaders(res);
        res.status(401).json({ error: "Unauthorized gallery media access." });
        return;
      }
    }
    if (variant === "download" && !gallery.allowIndividualDownload) {
      applyPrivateCacheHeaders(res);
      res.status(403).json({ error: "Individual downloads are disabled for this gallery." });
      return;
    }
    const mediaItem = galleryStore.findMediaForGallery(gallery.id, mediaId);
    if (!mediaItem) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: "Photograph not found in this gallery." });
      return;
    }
    if (variant === "download") {
      applyPrivateCacheHeaders(res);
      galleryStore.recordDownload(slug, "single", 1);
      const safeName = sanitizeDownloadFilename(mediaItem.filename);
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    } else if (gallery.accessMode === "unlisted") {
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
      res.setHeader("Referrer-Policy", "no-referrer");
    } else {
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.setHeader("Referrer-Policy", "no-referrer");
    }
    if (mediaItem.driveFileId && driveProvider.getStatus().configured) {
      try {
        if (variant === "thumb" || variant === "preview") {
          if (gallery.driveFolderId && !driveProvider.getCachedThumbnailLink(mediaItem.driveFileId)) {
            await driveProvider.primeFolderThumbnailLinks(gallery.driveFolderId);
          }
          const maxDim = variant === "preview" ? 1440 : 640;
          const { buffer, contentType: contentType2 } = await driveProvider.fetchThumbnailBuffer(mediaItem.driveFileId, maxDim);
          res.setHeader("Content-Type", contentType2);
          res.setHeader("Content-Length", String(buffer.length));
          res.end(buffer);
          return;
        }
        const { stream, contentType } = await driveProvider.streamOriginalFile(mediaItem.driveFileId);
        res.setHeader("Content-Type", contentType);
        stream.pipe(res);
        return;
      } catch (err) {
        applyPrivateCacheHeaders(res);
        res.status(502).json({
          error: err instanceof Error ? err.message : "Unable to stream photograph from Google Drive."
        });
        return;
      }
    }
    const resolvedPath = resolveDemoImageFile(mediaItem.previewUrl);
    if (!resolvedPath) {
      applyPrivateCacheHeaders(res);
      res.status(404).json({ error: "Media asset unavailable." });
      return;
    }
    res.setHeader("Content-Type", mediaItem.mimeType || "image/jpeg");
    fs2.createReadStream(resolvedPath).pipe(res);
  });
  app2.post("/api/public/galleries/:slug/download-zip", async (req, res) => {
    applyPrivateCacheHeaders(res);
    const slug = req.params.slug;
    const gallery = galleryStore.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || isGalleryExpired(gallery.expiresAt)) {
      res.status(404).json({ error: "Gallery unavailable or expired." });
      return;
    }
    if (!gallery.allowBulkDownload) {
      res.status(403).json({ error: "Bulk ZIP downloads are disabled for this gallery." });
      return;
    }
    if (gallery.accessMode === "password") {
      const token = extractBearerToken(req);
      if (!verifyGallerySessionToken(token, slug)) {
        res.status(401).json({ error: "Gallery session required for bulk download." });
        return;
      }
    }
    const requestedIds = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds.filter((id) => typeof id === "string") : [];
    if (requestedIds.length === 0) {
      res.status(400).json({ error: "Select at least one photograph to download." });
      return;
    }
    if (requestedIds.length > MAX_ZIP_FILES) {
      res.status(400).json({
        error: `Maximum ${MAX_ZIP_FILES} photographs per ZIP batch. Please download in smaller batches.`
      });
      return;
    }
    const matchedItems = [];
    let totalBytes = 0;
    for (const id of requestedIds) {
      const item = galleryStore.findMediaForGallery(gallery.id, id);
      if (item) {
        matchedItems.push(item);
        totalBytes += item.sizeBytes || 0;
      }
    }
    if (matchedItems.length === 0) {
      res.status(404).json({ error: "No matching photographs found for this gallery." });
      return;
    }
    if (totalBytes > MAX_ZIP_MB * 1024 * 1024) {
      res.status(400).json({
        error: `Selection exceeds the ${MAX_ZIP_MB} MB per-batch limit. Please download in batches.`
      });
      return;
    }
    galleryStore.recordDownload(slug, "bulk", matchedItems.length);
    const safeZipName = sanitizeDownloadFilename(`${gallery.slug}-photos.zip`);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${safeZipName}"`);
    const archive = await createZipArchive();
    archive.on("error", (err) => {
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      } else {
        res.end();
      }
    });
    archive.pipe(res);
    const usedNames = /* @__PURE__ */ new Set();
    for (const item of matchedItems) {
      let entryName = sanitizeDownloadFilename(item.filename);
      if (usedNames.has(entryName)) {
        const ext = path3.extname(entryName);
        const base = path3.basename(entryName, ext);
        entryName = `${base}_${item.id.slice(-4)}${ext}`;
      }
      usedNames.add(entryName);
      if (item.driveFileId && driveProvider.getStatus().configured) {
        try {
          const { stream } = await driveProvider.streamOriginalFile(item.driveFileId);
          archive.append(stream, { name: entryName });
        } catch {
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
  return app2;
}

// server/vercelEntry.ts
var app = createApiApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};
