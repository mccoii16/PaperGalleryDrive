import { initializeApp } from 'firebase/app';
import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppSettings, GalleryRecord } from '../types/gallery';

// Only the production hostname serves Firebase's helpers via the Vercel rewrite.
const authDomain = typeof window !== 'undefined' && window.location.origin === 'https://www.piclaya.com'
  ? 'www.piclaya.com'
  : firebaseConfig.authDomain;
const app = initializeApp({ ...firebaseConfig, authDomain });

// Uses Firestore's default streaming transport with built-in experimentalAutoDetectLongPolling
// (avoids forced 20s xmlhttp long-polling stalls that trigger 10s offline timeouts).
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export let firebaseConnectivityState: 'checking' | 'connected' | 'offline' = 'checking';

let inFlightConnectivityCheck: Promise<'connected' | 'offline'> | null = null;

export async function testFirestoreConnection(): Promise<'connected' | 'offline'> {
  if (inFlightConnectivityCheck) {
    return inFlightConnectivityCheck;
  }

  inFlightConnectivityCheck = (async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      firebaseConnectivityState = 'offline';
      return 'offline' as const;
    }

    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      firebaseConnectivityState = 'connected';
      return 'connected' as const;
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
        firebaseConnectivityState = 'offline';
        return 'offline' as const;
      }
      // Permission denied on /test/connection confirms Firestore endpoint is reachable
      firebaseConnectivityState = 'connected';
      return 'connected' as const;
    }
  })().finally(() => {
    inFlightConnectivityCheck = null;
  });

  return inFlightConnectivityCheck;
}

// Run startup connectivity check once initial page resources settle so it does not compete with module loading
if (typeof window !== 'undefined') {
  const runCheck = () => {
    void testFirestoreConnection();
  };
  if (document.readyState === 'complete') {
    window.setTimeout(runCheck, 0);
  } else {
    window.addEventListener('load', runCheck, { once: true });
  }
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 8 characters with letters and numbers).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Please sign in with your original method.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Please allow pop-ups and try again.';
    case 'auth/network-request-failed':
      return 'Unable to connect right now. Please check your internet connection and try again.';
    case 'auth/expired-action-code':
      return 'This link has expired. Please request a new one.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication yet. Please contact Piclaya support.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Unable to complete authentication. Please try again.';
  }
}

export async function registerWithEmailPassword(
  fullName: string,
  email: string,
  password: string,
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = fullName.trim().slice(0, 120);
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Non-fatal; user can resend verification from /verify-email
  }
  return credential.user;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function verifyResetCode(oobCode: string): Promise<string> {
  return verifyPasswordResetCode(auth, oobCode);
}

export async function confirmNewPassword(oobCode: string, newPassword: string): Promise<void> {
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in first to resend your verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function applyEmailVerificationCode(oobCode: string): Promise<void> {
  await applyActionCode(auth, oobCode);
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export async function updateCurrentUserDisplayName(fullName: string): Promise<void> {
  if (!auth.currentUser) return;
  await updateProfile(auth.currentUser, { displayName: fullName.trim().slice(0, 120) });
}

export async function getCurrentUserIdToken(forceRefresh: boolean = false): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}

export async function signInAdminWithGoogle(): Promise<User> {
  return signInWithGoogleAccount();
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function getFirebaseProjectSummary() {
  return {
    projectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    authDomain: app.options.authDomain,
  };
}

/**
 * Syncs studio settings to Firestore when an authorized administrator is signed in.
 */
export async function persistSettingsToFirestore(settings: AppSettings): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = 'settings/studio_default';
  try {
    await setDoc(
      doc(db, 'settings', 'studio_default'),
      {
        id: 'studio_default',
        businessName: settings.businessName.slice(0, 120),
        logoText: settings.logoText.slice(0, 80),
        contactEmail: settings.contactEmail.slice(0, 254),
        websiteUrl: settings.websiteUrl.slice(0, 300),
        facebookUrl: settings.facebookUrl.slice(0, 300),
        messengerUrl: settings.messengerUrl.slice(0, 300),
        footerMessage: settings.footerMessage.slice(0, 240),
        defaultTheme: settings.defaultTheme,
        defaultExpirationDays: Math.max(1, Math.min(3650, Math.round(settings.defaultExpirationDays))),
        defaultAllowIndividualDownload: Boolean(settings.defaultAllowIndividualDownload),
        defaultAllowBulkDownload: Boolean(settings.defaultAllowBulkDownload),
        publicBaseUrl: settings.publicBaseUrl.slice(0, 300),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Syncs a gallery metadata record to Firestore when an authorized administrator is signed in.
 */
export async function persistGalleryToFirestore(gallery: GalleryRecord): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `galleries/${gallery.id}`;
  try {
    await setDoc(
      doc(db, 'galleries', gallery.id),
      {
        id: gallery.id,
        ownerUid: auth.currentUser.uid,
        slug: gallery.slug.slice(0, 80),
        eventName: gallery.eventName.slice(0, 140),
        clientName: gallery.clientName.slice(0, 120),
        eventDate: gallery.eventDate.slice(0, 32),
        category: gallery.category,
        description: gallery.description.slice(0, 1000),
        status: gallery.status,
        accessMode: gallery.accessMode,
        allowIndividualDownload: Boolean(gallery.allowIndividualDownload),
        allowBulkDownload: Boolean(gallery.allowBulkDownload),
        expiresAt: gallery.expiresAt.slice(0, 40),
        photoCount: Math.max(0, Math.min(50000, Math.round(gallery.photoCount))),
        coverMediaId: (gallery.draftConfig.coverMediaId || '').slice(0, 128),
        driveFolderId: (gallery.driveFolderId || '').slice(0, 128),
        driveLastSyncedAt: (gallery.driveLastSyncedAt || '').slice(0, 40),
        draftConfig: gallery.draftConfig,
        publishedConfig: gallery.publishedConfig || {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
