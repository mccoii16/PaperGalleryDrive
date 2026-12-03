import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppSettings, GalleryRecord } from '../types/gallery';

const app = initializeApp(firebaseConfig);

function createFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();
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

export async function testFirestoreConnection(): Promise<'connected' | 'offline'> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    firebaseConnectivityState = 'connected';
    return 'connected';
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      firebaseConnectivityState = 'offline';
      return 'offline';
    }
    // Permission denied on /test/connection confirms Firestore endpoint is reachable
    firebaseConnectivityState = 'connected';
    return 'connected';
  }
}

// Run startup connectivity check
void testFirestoreConnection();

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function getFirebaseProjectSummary() {
  return {
    projectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    authDomain: firebaseConfig.authDomain,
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
