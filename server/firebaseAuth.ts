import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  signInProvider: string;
  exp: number;
  iat: number;
}

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;
let inFlightCertFetch: Promise<Record<string, string>> | null = null;
let cachedProjectId: string | null = null;

export function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  if (cachedProjectId) return cachedProjectId;

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) {
        cachedProjectId = parsed.projectId;
        return cachedProjectId;
      }
    }
  } catch {
    // Fallback below
  }
  cachedProjectId = 'pdc-gallery';
  return cachedProjectId;
}

async function fetchGooglePublicCerts(forceRefresh: boolean = false): Promise<Record<string, string>> {
  if (!forceRefresh && cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.map;
  }
  if (!forceRefresh && inFlightCertFetch) {
    return inFlightCertFetch;
  }

  const task = (async () => {
    const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Unable to fetch Firebase public keys (${res.status}).`);
    }
    const map = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') || '';
    const match = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = match ? Math.max(60, Math.min(21600, Number(match[1]))) : 3600;
    cachedCerts = {
      map,
      expiresAt: Date.now() + maxAgeSec * 1000,
    };
    return map;
  })().finally(() => {
    inFlightCertFetch = null;
  });

  inFlightCertFetch = task;
  return task;
}

interface DecodedJwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

interface DecodedFirebasePayload {
  aud?: string;
  iss?: string;
  sub?: string;
  user_id?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  exp?: number;
  iat?: number;
  auth_time?: number;
  firebase?: {
    sign_in_provider?: string;
  };
}

/**
 * Pure cryptographic verification of a Firebase RS256 ID token against a supplied PEM public key / X.509 cert.
 * Exported for deterministic unit tests as well as production verification.
 */
export function verifyFirebaseIdTokenWithPem(
  token: string,
  publicKeyOrCertPem: string,
  expectedProjectId: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): VerifiedFirebaseToken | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as DecodedJwtHeader;
    if (header.alg !== 'RS256') return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(publicKeyOrCertPem, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as DecodedFirebasePayload;
    const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;

    if (payload.aud !== expectedProjectId) return null;
    if (payload.iss !== expectedIssuer) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) return null;
    if (typeof payload.auth_time === 'number' && payload.auth_time > nowSeconds + 300) return null;

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const fullName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim().slice(0, 120)
        : email.split('@')[0] || 'Client';

    return {
      uid: payload.sub,
      email,
      emailVerified: Boolean(payload.email_verified),
      fullName,
      signInProvider: payload.firebase?.sign_in_provider || 'password',
      exp: payload.exp,
      iat: payload.iat,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase Auth ID token using Google's official rotating X.509 certificates.
 * Zero heavy SDK dependency — runs cleanly and fast on Vercel Serverless and Node.
 */
export async function verifyFirebaseIdToken(token: string | null | undefined): Promise<VerifiedFirebaseToken | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let kid: string | undefined;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as DecodedJwtHeader;
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }
    kid = header.kid;
  } catch {
    return null;
  }

  try {
    let certs = await fetchGooglePublicCerts(false);
    let cert = certs[kid];
    if (!cert) {
      certs = await fetchGooglePublicCerts(true);
      cert = certs[kid];
    }
    if (!cert) return null;

    return verifyFirebaseIdTokenWithPem(token, cert, resolveFirebaseProjectId());
  } catch {
    return null;
  }
}

export interface FirebaseAuthDeleteResult {
  configured: boolean;
  attempted: boolean;
  deleted: boolean;
  error?: string;
}

interface ParsedServiceAccountCredentials {
  clientEmail: string;
  privateKey: string;
  projectId?: string;
}

function resolveFirebaseAdminCredentials(): ParsedServiceAccountCredentials | null {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        client_email?: string;
        private_key?: string;
        project_id?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
          projectId: parsed.project_id?.trim(),
        };
      }
    } catch {
      return null;
    }
  }

  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (clientEmail && privateKey) {
    return { clientEmail, privateKey };
  }

  return null;
}

/**
 * Deletes a user from Firebase Authentication via the Identity Toolkit Admin REST API
 * when FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY)
 * is configured on the server. Never fabricates success if credentials are absent.
 */
export async function deleteFirebaseAuthUser(uid: string): Promise<FirebaseAuthDeleteResult> {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) {
    return { configured: false, attempted: false, deleted: false, error: 'Missing user UID.' };
  }

  const creds = resolveFirebaseAdminCredentials();
  if (!creds) {
    return { configured: false, attempted: false, deleted: false };
  }

  try {
    // The Worker shares Firebase Auth with Vercel, so it omits the large Admin SDK and cannot delete accounts.
    const { google } = process.env.PICLAYA_READ_ONLY === 'true' || process.env.PICLAYA_SQLITE === 'true'
      ? { google: null } : await import('googleapis');
    if (!google) return { configured: false, attempted: false, deleted: false };
    const auth = new google.auth.JWT({
      email: creds.clientEmail,
      key: creds.privateKey,
      scopes: ['https://www.googleapis.com/auth/identitytoolkit'],
    });
    const tokenResponse = await auth.getAccessToken();
    const accessToken =
      typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token || '';
    if (!accessToken) {
      return {
        configured: true,
        attempted: true,
        deleted: false,
        error: 'Unable to obtain Google Identity Toolkit access token.',
      };
    }

    const projectId = creds.projectId || resolveFirebaseProjectId();
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:delete`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ localId: cleanUid }),
      },
    );

    if (res.ok) {
      return { configured: true, attempted: true, deleted: true };
    }

    const errJson = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    const message = errJson?.error?.message || `HTTP ${res.status}`;
    if (message.includes('USER_NOT_FOUND')) {
      return { configured: true, attempted: true, deleted: true };
    }

    return {
      configured: true,
      attempted: true,
      deleted: false,
      error: `Firebase Auth deletion failed (${message}).`,
    };
  } catch (err) {
    return {
      configured: true,
      attempted: true,
      deleted: false,
      error: err instanceof Error ? err.message : 'Firebase Auth deletion failed.',
    };
  }
}

