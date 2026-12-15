import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import type { AddressInfo } from 'node:net';
import { createApiApp, type ApiDriveAdapter } from './apiApp';
import { GalleryServerStore } from './store';
import type { VerifiedFirebaseToken } from './firebaseAuth';
import type { PayMongoAdapter } from './paymongo';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';
import { DEFAULT_PUBLIC_BETA_BANNER_TEXT } from '../src/config/publicSiteFlags';

async function createPublicBetaTestServer(initialNowIso = '2026-06-01T10:00:00.000Z') {
  let currentNow = new Date(initialNowIso);
  const tmpFile = path.join(
    os.tmpdir(),
    `pg-beta-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
  );
  const store = new GalleryServerStore(tmpFile);

  const nowSec = Math.floor(Date.now() / 1000);
  const tokens: Record<string, VerifiedFirebaseToken> = {
    'tok-super': {
      uid: 'uid-super-beta',
      email: 'martiligando@gmail.com',
      emailVerified: true,
      fullName: 'Marti Admin',
      signInProvider: 'google.com',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-user': {
      uid: 'uid-user-beta',
      email: 'elena@studio.ph',
      emailVerified: true,
      fullName: 'Elena Cruz Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-unverified': {
      uid: 'uid-unverified-1',
      email: 'pending@studio.ph',
      emailVerified: false,
      fullName: 'Pending Photographer',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-now-verified': {
      uid: 'uid-unverified-1',
      email: 'pending@studio.ph',
      emailVerified: true,
      fullName: 'Pending Photographer',
      signInProvider: 'password',
      iat: nowSec - 30,
      exp: nowSec + 3600,
    },
  };

  const mockDrive: ApiDriveAdapter = {
    getStatus() {
      return {
        configured: false,
        mode: 'unconfigured',
        serviceAccountEmailMasked: null,
        lastError: null,
        setupSteps: [],
      };
    },
    async getFolderOwnershipInfo() {
      throw new Error('Not used');
    },
    async validateAndListFolder() {
      throw new Error('Not used');
    },
    async primeFolderThumbnailLinks() {
      return;
    },
    getCachedThumbnailLink() {
      return null;
    },
    async streamOriginalFile() {
      return {
        stream: Readable.from(Buffer.from('fake')),
        contentType: 'image/jpeg',
        filename: 'photo.jpg',
      };
    },
    async fetchThumbnailBuffer() {
      return { buffer: Buffer.from('thumb'), contentType: 'image/jpeg' };
    },
  };

  let checkoutCounter = 0;
  const mockPayMongo: PayMongoAdapter = {
    getConfigStatus() {
      return {
        mode: 'test',
        configured: true,
        webhookConfigured: true,
        paymentMethods: ['card', 'gcash', 'paymaya', 'qrph'],
        missingEnvVars: [],
      };
    },
    getWebhookSecretForActiveMode() {
      return 'whsk_test_beta_123';
    },
    async createCheckoutSession() {
      checkoutCounter += 1;
      return {
        checkoutSessionId: `cs_beta_${checkoutCounter}`,
        checkoutUrl: `https://checkout.paymongo.test/sessions/cs_beta_${checkoutCounter}`,
        mode: 'test',
        paymentMethods: ['card', 'gcash', 'paymaya', 'qrph'],
      };
    },
    async retrieveCheckoutSession(sessionId: string) {
      return {
        checkoutSessionId: sessionId,
        livemode: false,
        status: 'active',
        paymentStatus: 'unpaid',
        paymentId: null,
        amountCentavos: 29900,
        currency: 'PHP',
        paymentMethod: null,
        paidAt: null,
        metadata: {},
      };
    },
  };

  const firebaseAuthDeletedUids: string[] = [];
  const app = createApiApp({
    store,
    drive: mockDrive,
    paymongo: mockPayMongo,
    now: () => new Date(currentNow.getTime()),
    verifyIdToken: async (token: string) => tokens[token] || null,
    deleteFirebaseUser: async (uid: string) => {
      firebaseAuthDeletedUids.push(uid);
      return { configured: true, attempted: true, deleted: true };
    },
  });

  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const createGallery = async (token: string, slug: string, status: 'draft' | 'published') => {
    const design = createDefaultDesignConfig(
      {
        businessName: 'Elena Cruz Studio',
        logoText: 'Elena Cruz',
        logoUrl: '',
        contactEmail: 'elena@studio.ph',
        websiteUrl: '',
        facebookUrl: '',
        messengerUrl: '',
        footerMessage: 'Elena Cruz Studio',
        publicBaseUrl: '',
        defaultExpirationDays: 90,
        defaultAllowIndividualDownload: true,
        defaultAllowBulkDownload: true,
        defaultTheme: 'light',
        defaultBackgroundColor: '#F3ECDF',
        defaultAccentColor: '#7020F8',
        defaultHeadingFont: 'Cormorant Garamond',
        defaultBodyFont: 'Manrope',
        hidePlatformAttribution: false,
        maxZipFiles: 50,
        maxZipMb: 250,
      },
      `m-${slug}-1`,
    );

    const res = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        gallery: {
          slug,
          eventName: `Event ${slug}`,
          clientName: 'Client',
          eventDate: '2026-06-01',
          category: 'Wedding',
          description: 'Beta test gallery',
          status,
          accessMode: 'unlisted',
          hasPassword: false,
          allowIndividualDownload: true,
          allowBulkDownload: true,
          expiresAt: null,
          photoCount: 1,
          driveFolderId: '',
          driveFolderName: 'Demo',
          isSampleDemo: true,
          draftConfig: design,
          publishedConfig: status === 'published' ? design : null,
          hasUnpublishedChanges: status !== 'published',
        },
        collections: [
          {
            id: `col-${slug}`,
            galleryId: 'pending',
            name: 'Highlights',
            sortOrder: 0,
            createdAt: currentNow.toISOString(),
          },
        ],
        media: [
          {
            id: `m-${slug}-1`,
            galleryId: 'pending',
            collectionId: `col-${slug}`,
            filename: 'IMG_001.jpg',
            mimeType: 'image/jpeg',
            width: 1200,
            height: 800,
            sizeBytes: 120000,
            sortOrder: 0,
            hidden: false,
            isPhotostrip: false,
            takenAt: currentNow.toISOString(),
            thumbUrl: 'https://example.com/t.jpg',
            previewUrl: 'https://example.com/p.jpg',
          },
        ],
      }),
    });

    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  return {
    baseUrl,
    store,
    firebaseAuthDeletedUids,
    advanceMinutes: (minutes: number) => {
      currentNow = new Date(currentNow.getTime() + minutes * 60 * 1000);
    },
    createGallery,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

test('Public Beta Mode defaults enabled, blocks server-side checkout, preserves 3-gallery limits, and cleanly restores checkout when disabled by Super Admin', async () => {
  const h = await createPublicBetaTestServer();
  try {
    // 1. Public site info defaults to Public Beta Mode active
    const siteInfoRes = await fetch(`${h.baseUrl}/api/public/site-info`);
    assert.equal(siteInfoRes.status, 200);
    const siteInfo = (await siteInfoRes.json()) as {
      earlyAccessEnabled: boolean;
      earlyAccessBannerText: string;
    };
    assert.equal(siteInfo.earlyAccessEnabled, true);
    assert.equal(siteInfo.earlyAccessBannerText, DEFAULT_PUBLIC_BETA_BANNER_TEXT);

    // Bootstrap Super Admin and regular beta user
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: '{}',
    });
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: '{}',
    });

    // 2. Server-side checkout is strictly blocked while Public Beta Mode is enabled
    const blockedFreelancer = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: 'freelancer', billingPeriod: 'monthly' }),
    });
    assert.equal(blockedFreelancer.status, 403);
    const blockedBody = (await blockedFreelancer.json()) as { code: string; error: string };
    assert.equal(blockedBody.code, 'PUBLIC_BETA_PAYMENTS_DISABLED');
    assert.match(blockedBody.error, /Public Beta/i);

    const blockedEventPass = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        packageId: 'event-pass',
        billingPeriod: 'one_time_60d',
        galleryId: 'gal-missing',
      }),
    });
    assert.equal(blockedEventPass.status, 403);
    assert.equal(
      ((await blockedEventPass.json()) as { code: string }).code,
      'PUBLIC_BETA_PAYMENTS_DISABLED',
    );

    // 3. Existing 3-active-gallery Free limit remains enforced during Public Beta Mode
    assert.equal((await h.createGallery('tok-user', 'beta-g1', 'published')).status, 201);
    assert.equal((await h.createGallery('tok-user', 'beta-g2', 'published')).status, 201);
    assert.equal((await h.createGallery('tok-user', 'beta-g3', 'published')).status, 201);
    const g4Blocked = await h.createGallery('tok-user', 'beta-g4', 'published');
    assert.equal(g4Blocked.status, 403);
    assert.equal(g4Blocked.body.code, 'ACTIVE_GALLERY_LIMIT_REACHED');

    // 4. Regular user cannot toggle Public Beta Mode
    const nonAdminToggle = await fetch(`${h.baseUrl}/api/super-admin/settings`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({ earlyAccessEnabled: false }),
    });
    assert.equal(nonAdminToggle.status, 403);

    // 5. Super Admin disables Public Beta Mode -> checkout works again and existing data stays intact
    const disableRes = await fetch(`${h.baseUrl}/api/super-admin/settings`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: JSON.stringify({ earlyAccessEnabled: false }),
    });
    assert.equal(disableRes.status, 200);

    const siteInfoOff = (await (await fetch(`${h.baseUrl}/api/public/site-info`)).json()) as {
      earlyAccessEnabled: boolean;
    };
    assert.equal(siteInfoOff.earlyAccessEnabled, false);

    const restoredCheckout = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: 'freelancer', billingPeriod: 'monthly' }),
    });
    assert.equal(restoredCheckout.status, 201);

    // Existing galleries are untouched after toggling Public Beta Mode off & back on
    const reEnableRes = await fetch(`${h.baseUrl}/api/super-admin/settings`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: JSON.stringify({ earlyAccessEnabled: true }),
    });
    assert.equal(reEnableRes.status, 200);

    const blockedAgain = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: 'freelancer', billingPeriod: 'monthly' }),
    });
    assert.equal(blockedAgain.status, 403);

    const userBoot = (await (
      await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
        headers: { Authorization: 'Bearer tok-user' },
      })
    ).json()) as { galleries: Array<{ slug: string }> };
    assert.equal(userBoot.galleries.length, 3);
  } finally {
    await h.close();
  }
});

test('Authenticated feedback submission, path sanitization, rate limiting, and Super Admin feedback management', async () => {
  const h = await createPublicBetaTestServer();
  try {
    // Bootstrap users
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: '{}',
    });
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: '{}',
    });

    // 1. Unauthenticated submission rejected (401)
    const unauthRes = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'bug',
        subject: 'Cannot submit logged out',
        description: 'This request has no Authorization token.',
      }),
    });
    assert.equal(unauthRes.status, 401);

    // 2. Invalid feedback payload rejected (400)
    const invalidRes = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'bug',
        subject: 'No',
        description: 'Short',
      }),
    });
    assert.equal(invalidRes.status, 400);

    // 3. Valid authenticated feedback submission sanitizes pagePath and binds authenticated user identity
    const createdRes = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'bug',
        subject: 'Gallery cover preview misaligned on mobile',
        description: 'When opening the editor on iPhone Safari, the cover preview shifts right.',
        pagePath: '/editor/gal_1?token=secret_token#preview',
        // Attempted spoofing fields should be ignored
        userId: 'uid-spoofed',
        userEmail: 'fake@evil.example',
        status: 'resolved',
      }),
    });
    assert.equal(createdRes.status, 201);
    const createdBody = (await createdRes.json()) as {
      message: string;
      feedback: {
        id: string;
        category: string;
        status: string;
        pagePath: string;
      };
    };
    assert.equal(createdBody.message, 'Thank you for helping us improve Piclaya!');
    assert.equal(createdBody.feedback.status, 'new');
    assert.equal(createdBody.feedback.pagePath, '/editor/gal_1');

    // 4. Rate limit allows 5 total submissions in 15 min, blocks 6th with 429
    for (let i = 2; i <= 5; i += 1) {
      const r = await fetch(`${h.baseUrl}/api/feedback`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: i === 2 ? 'feature' : 'feedback',
          subject: `Feedback item #${i}`,
          description: `Detailed feedback submission number ${i} during beta testing.`,
          pagePath: '/dashboard',
        }),
      });
      assert.equal(r.status, 201);
    }

    const rateLimited = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'other',
        subject: 'Sixth feedback in window',
        description: 'This sixth submission should be rate limited.',
      }),
    });
    assert.equal(rateLimited.status, 429);
    assert.equal(((await rateLimited.json()) as { code: string }).code, 'FEEDBACK_RATE_LIMITED');

    // Advancing 16 minutes allows submitting again
    h.advanceMinutes(16);
    const afterWindow = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'other',
        subject: 'Feedback after cooldown',
        description: 'Submitting again after the 15-minute cooldown window.',
      }),
    });
    assert.equal(afterWindow.status, 201);

    // 5. Regular user is denied Super Admin feedback list & status update (403)
    const userListDenied = await fetch(`${h.baseUrl}/api/super-admin/feedback`, {
      headers: { Authorization: 'Bearer tok-user' },
    });
    assert.equal(userListDenied.status, 403);

    const userPatchDenied = await fetch(
      `${h.baseUrl}/api/super-admin/feedback/${createdBody.feedback.id}`,
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' }),
      },
    );
    assert.equal(userPatchDenied.status, 403);

    // 6. Super Admin can list, filter, update status, and see accurate overview counts
    const adminListRes = await fetch(`${h.baseUrl}/api/super-admin/feedback?category=bug`, {
      headers: { Authorization: 'Bearer tok-super' },
    });
    assert.equal(adminListRes.status, 200);
    const adminListBody = (await adminListRes.json()) as {
      feedback: Array<{
        id: string;
        userId: string;
        userEmail: string;
        userName: string;
        category: string;
        status: string;
        pagePath: string;
      }>;
    };
    assert.equal(adminListBody.feedback.length, 1);
    assert.equal(adminListBody.feedback[0].id, createdBody.feedback.id);
    assert.equal(adminListBody.feedback[0].userId, 'uid-user-beta');
    assert.equal(adminListBody.feedback[0].userEmail, 'elena@studio.ph');
    assert.equal(adminListBody.feedback[0].userName, 'Elena Cruz Studio');
    assert.equal(adminListBody.feedback[0].pagePath, '/editor/gal_1');

    const patchRes = await fetch(
      `${h.baseUrl}/api/super-admin/feedback/${createdBody.feedback.id}`,
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' }),
      },
    );
    assert.equal(patchRes.status, 200);
    const patchBody = (await patchRes.json()) as { feedback: { status: string; updatedByUid: string } };
    assert.equal(patchBody.feedback.status, 'resolved');
    assert.equal(patchBody.feedback.updatedByUid, 'uid-super-beta');

    const filteredResolved = (await (
      await fetch(`${h.baseUrl}/api/super-admin/feedback?status=resolved`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as { feedback: Array<{ id: string }> };
    assert.equal(filteredResolved.feedback.length, 1);
    assert.equal(filteredResolved.feedback[0].id, createdBody.feedback.id);

    const overviewRes = (await (
      await fetch(`${h.baseUrl}/api/super-admin/overview`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as {
      overview: { totalFeedbackCount: number; openFeedbackCount: number };
    };
    assert.equal(overviewRes.overview.totalFeedbackCount, 6);
    assert.equal(overviewRes.overview.openFeedbackCount, 5);
  } finally {
    await h.close();
  }
});

test('Super Admin can permanently delete a regular user and cascade-clean their galleries, samples, and feedback while protecting Super Admin accounts', async () => {
  const h = await createPublicBetaTestServer();
  try {
    // Bootstrap Super Admin and regular user
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: '{}',
    });
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: '{}',
    });

    // Regular user creates a published gallery + submits feedback; Super Admin also has a gallery
    const userGalRes = await h.createGallery('tok-user', 'elena-delete-me', 'published');
    assert.equal(userGalRes.status, 201);
    const userGalId = (userGalRes.body.gallery as { id: string }).id;

    const adminGalRes = await h.createGallery('tok-super', 'admin-keep-me', 'published');
    assert.equal(adminGalRes.status, 201);

    // Feature the user's gallery as a homepage sample so we verify sample scrubbing on delete
    const sampleRes = await fetch(`${h.baseUrl}/api/super-admin/sample-galleries`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        featuredSampleGalleryId: userGalId,
        sampleGalleryIds: [userGalId],
      }),
    });
    assert.equal(sampleRes.status, 200);

    const fbRes = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-user', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'feedback',
        subject: 'Sample feedback before deletion',
        description: 'This feedback belongs to the user who will be deleted.',
      }),
    });
    assert.equal(fbRes.status, 201);

    // 1. Regular user cannot delete any account (403)
    const userDeleteDenied = await fetch(`${h.baseUrl}/api/super-admin/users/uid-super-beta`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok-user' },
    });
    assert.equal(userDeleteDenied.status, 403);

    // 2. Super Admin cannot delete themselves (400)
    const selfDeleteBlocked = await fetch(`${h.baseUrl}/api/super-admin/users/uid-super-beta`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok-super' },
    });
    assert.equal(selfDeleteBlocked.status, 400);

    // 3. Deleting missing user returns 404
    const missingDelete = await fetch(`${h.baseUrl}/api/super-admin/users/uid-nonexistent`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok-super' },
    });
    assert.equal(missingDelete.status, 404);

    // 4. Super Admin permanently deletes the regular user
    const deleteRes = await fetch(`${h.baseUrl}/api/super-admin/users/uid-user-beta`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok-super' },
    });
    assert.equal(deleteRes.status, 200);
    const deleteBody = (await deleteRes.json()) as {
      ok: boolean;
      deletedUser: { uid: string; email: string };
      deletedGalleryCount: number;
      firebaseAuthDeleted: boolean;
    };
    assert.equal(deleteBody.ok, true);
    assert.equal(deleteBody.deletedUser.uid, 'uid-user-beta');
    assert.equal(deleteBody.deletedGalleryCount, 1);
    assert.equal(deleteBody.firebaseAuthDeleted, true);
    assert.deepEqual(h.firebaseAuthDeletedUids, ['uid-user-beta']);

    // 5. User, their gallery, their feedback, and sample reference are removed; Super Admin gallery remains intact
    const usersAfter = (await (
      await fetch(`${h.baseUrl}/api/super-admin/users`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as { users: Array<{ profile: { uid: string } }> };
    assert.equal(usersAfter.users.some((u) => u.profile.uid === 'uid-user-beta'), false);

    const feedbackAfter = (await (
      await fetch(`${h.baseUrl}/api/super-admin/feedback`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as { feedback: Array<{ userId: string }> };
    assert.equal(feedbackAfter.feedback.some((f) => f.userId === 'uid-user-beta'), false);

    const deletedGalPublic = await fetch(`${h.baseUrl}/api/public/galleries/elena-delete-me`);
    const deletedGalBody = (await deletedGalPublic.json()) as { status?: string };
    assert.ok(deletedGalPublic.status === 404 || deletedGalBody.status === 'unavailable');

    const adminGalPublic = await fetch(`${h.baseUrl}/api/public/galleries/admin-keep-me`);
    assert.equal(adminGalPublic.status, 200);

    const samplesAfter = (await (
      await fetch(`${h.baseUrl}/api/super-admin/sample-galleries`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as { featuredSampleGalleryId: string | null; sampleGalleryIds: string[] };
    assert.equal(samplesAfter.featuredSampleGalleryId, null);
    assert.deepEqual(samplesAfter.sampleGalleryIds, []);
  } finally {
    await h.close();
  }
});

test('Unverified email users cannot auto-create a Piclaya account or access workspace APIs until email is verified', async () => {
  const h = await createPublicBetaTestServer();
  try {
    // Bootstrap Super Admin to inspect user list
    const adminSession = await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-super', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(adminSession.status, 200);

    // 1. Unverified token calling POST /api/auth/session is rejected (403 EMAIL_NOT_VERIFIED)
    const unverifiedSession = await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-unverified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Pending Photographer' }),
    });
    assert.equal(unverifiedSession.status, 403);
    const unverifiedSessionBody = (await unverifiedSession.json()) as { code?: string; error?: string };
    assert.equal(unverifiedSessionBody.code, 'EMAIL_NOT_VERIFIED');

    // 2. Unverified token calling protected workspace & feedback APIs is rejected (403 EMAIL_NOT_VERIFIED)
    const bootstrapBlocked = await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-unverified' },
    });
    assert.equal(bootstrapBlocked.status, 403);
    assert.equal(((await bootstrapBlocked.json()) as { code?: string }).code, 'EMAIL_NOT_VERIFIED');

    const galleryBlocked = await h.createGallery('tok-unverified', 'blocked-unverified-gal', 'draft');
    assert.equal(galleryBlocked.status, 403);
    assert.equal((galleryBlocked.body as { code?: string }).code, 'EMAIL_NOT_VERIFIED');

    const feedbackBlocked = await fetch(`${h.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-unverified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'feedback',
        subject: 'Should be blocked',
        description: 'Unverified user should not be allowed to submit feedback.',
      }),
    });
    assert.equal(feedbackBlocked.status, 403);
    assert.equal(((await feedbackBlocked.json()) as { code?: string }).code, 'EMAIL_NOT_VERIFIED');

    // 3. Verify NO user record was automatically created in the store
    const usersBeforeVerify = (await (
      await fetch(`${h.baseUrl}/api/super-admin/users`, {
        headers: { Authorization: 'Bearer tok-super' },
      })
    ).json()) as { users: Array<{ profile: { uid: string } }> };
    assert.equal(
      usersBeforeVerify.users.some((u) => u.profile.uid === 'uid-unverified-1'),
      false,
    );

    // 4. Once the user verifies their email (emailVerified: true), session creation & workspace access succeed
    const verifiedSession = await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-now-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Pending Photographer' }),
    });
    assert.equal(verifiedSession.status, 200);
    const verifiedSessionBody = (await verifiedSession.json()) as {
      ok: boolean;
      isNewUser: boolean;
      profile: { uid: string; emailVerified: boolean; fullName: string };
    };
    assert.equal(verifiedSessionBody.ok, true);
    assert.equal(verifiedSessionBody.isNewUser, true);
    assert.equal(verifiedSessionBody.profile.uid, 'uid-unverified-1');
    assert.equal(verifiedSessionBody.profile.emailVerified, true);
    assert.equal(verifiedSessionBody.profile.fullName, 'Pending Photographer');

    const bootstrapAllowed = await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-now-verified' },
    });
    assert.equal(bootstrapAllowed.status, 200);
  } finally {
    await h.close();
  }
});
