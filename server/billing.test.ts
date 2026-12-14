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
import {
  buildPayMongoSignatureHeader,
  type CreatedCheckoutSession,
  type PayMongoAdapter,
  type RetrievedCheckoutSession,
} from './paymongo';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';

const TEST_WEBHOOK_SECRET = 'whsk_test_papergallery_verify_999';

interface MockCheckoutSessionRecord {
  sessionId: string;
  orderId: string;
  amountCentavos: number;
  currency: 'PHP';
  livemode: boolean;
  paymentStatus: 'paid' | 'unpaid' | 'expired' | 'failed';
  paymentId: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  metadata: Record<string, string>;
}

interface BillingHarness {
  baseUrl: string;
  store: GalleryServerStore;
  sessions: Map<string, MockCheckoutSessionRecord>;
  setNow: (isoOrDate: string | Date) => void;
  getNow: () => Date;
  sendSignedWebhook: (
    payload: unknown,
    options?: { secret?: string; mode?: 'test' | 'live' },
  ) => Promise<Response>;
  createGalleryApi: (
    token: string,
    opts: { slug: string; eventName: string; status: 'draft' | 'published' },
  ) => Promise<{ status: number; body: Record<string, unknown> }>;
  close: () => Promise<void>;
}

async function createBillingTestServer(
  initialNowIso = '2026-05-01T08:00:00.000Z',
): Promise<BillingHarness> {
  let currentNow = new Date(initialNowIso);
  const tmpFile = path.join(
    os.tmpdir(),
    `pg-billing-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
  );
  const store = new GalleryServerStore(tmpFile);
  // Billing suite tests post-beta PayMongo checkout & Event Pass activation.
  // Public Beta Mode checkout protection (403 PUBLIC_BETA_PAYMENTS_DISABLED) is tested in server/publicBeta.test.ts.
  store.updatePlatformSettings({ earlyAccessEnabled: false });
  const sessions = new Map<string, MockCheckoutSessionRecord>();
  let sessionCounter = 0;

  const nowSec = Math.floor(Date.now() / 1000);
  const tokens: Record<string, VerifiedFirebaseToken> = {
    'tok-alice': {
      uid: 'uid-alice',
      email: 'alice@studio.ph',
      emailVerified: true,
      fullName: 'Alice Reyes Photography',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-bob': {
      uid: 'uid-bob',
      email: 'bob@studio.ph',
      emailVerified: true,
      fullName: 'Bob Santos Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-legacy': {
      uid: 'uid-legacy',
      email: 'legacy@earlyaccess.ph',
      emailVerified: true,
      fullName: 'Legacy Early Access Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
  };

  // Pre-seed an existing grandfathered Early Access workspace before the Free rollout
  store.syncAuthenticatedUser(tokens['tok-legacy']);
  store.updateUserBySuperAdmin('uid-super', 'uid-legacy', { planId: 'early_access' });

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
      throw new Error('Not used in billing test');
    },
    async validateAndListFolder() {
      throw new Error('Not used in billing test');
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
      return TEST_WEBHOOK_SECRET;
    },
    async createCheckoutSession(input): Promise<CreatedCheckoutSession> {
      sessionCounter += 1;
      const sessionId = `cs_test_pg_${sessionCounter}`;
      sessions.set(sessionId, {
        sessionId,
        orderId: input.orderId,
        amountCentavos: input.amountCentavos,
        currency: 'PHP',
        livemode: false,
        paymentStatus: 'unpaid',
        paymentId: null,
        paymentMethod: null,
        paidAt: null,
        metadata: {
          order_id: input.orderId,
          workspace_uid: input.ownerUid,
          package_id: input.packageId,
          billing_period: input.billingPeriod,
          ...(input.galleryId ? { gallery_id: input.galleryId } : {}),
        },
      });
      return {
        checkoutSessionId: sessionId,
        checkoutUrl: `https://checkout.paymongo.test/sessions/${sessionId}`,
        mode: 'test',
        paymentMethods: ['card', 'gcash', 'paymaya', 'qrph'],
      };
    },
    async retrieveCheckoutSession(checkoutSessionId: string): Promise<RetrievedCheckoutSession> {
      const rec = sessions.get(checkoutSessionId);
      if (!rec) {
        throw new Error('Checkout session not found');
      }
      return {
        checkoutSessionId: rec.sessionId,
        livemode: rec.livemode,
        status: rec.paymentStatus === 'paid' ? 'paid' : 'active',
        paymentStatus: rec.paymentStatus,
        paymentId: rec.paymentId,
        amountCentavos: rec.amountCentavos,
        currency: rec.currency,
        paymentMethod: rec.paymentMethod,
        paidAt: rec.paidAt,
        metadata: rec.metadata,
      };
    },
  };

  const app = createApiApp({
    store,
    drive: mockDrive,
    paymongo: mockPayMongo,
    now: () => new Date(currentNow.getTime()),
    verifyIdToken: async (token: string) => {
      return tokens[token] || null;
    },
  });

  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const sendSignedWebhook = async (
    payload: unknown,
    options?: { secret?: string; mode?: 'test' | 'live' },
  ) => {
    const rawBody = JSON.stringify(payload);
    const sig = buildPayMongoSignatureHeader({
      rawBody,
      webhookSecret: options?.secret ?? TEST_WEBHOOK_SECRET,
      mode: options?.mode ?? 'test',
      timestampSeconds: Math.floor(currentNow.getTime() / 1000),
    });
    return fetch(`${baseUrl}/api/webhooks/paymongo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Paymongo-Signature': sig,
      },
      body: rawBody,
    });
  };

  const createGalleryApi = async (
    token: string,
    opts: { slug: string; eventName: string; status: 'draft' | 'published' },
  ) => {
    const design = createDefaultDesignConfig(
      {
        businessName: 'Alice Reyes Photography',
        logoText: 'Alice Reyes',
        logoUrl: '',
        contactEmail: 'alice@studio.ph',
        websiteUrl: '',
        facebookUrl: '',
        messengerUrl: '',
        footerMessage: 'Alice Reyes Photography',
        publicBaseUrl: '',
        defaultExpirationDays: 90,
        defaultAllowIndividualDownload: true,
        defaultAllowBulkDownload: true,
        defaultTheme: 'light',
        defaultBackgroundColor: '#F3ECDF',
        defaultAccentColor: '#B84634',
        defaultHeadingFont: 'Cormorant Garamond',
        defaultBodyFont: 'Manrope',
        hidePlatformAttribution: false,
        maxZipFiles: 50,
        maxZipMb: 250,
      },
      `m-${opts.slug}-1`,
    );

    const res = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        gallery: {
          slug: opts.slug,
          eventName: opts.eventName,
          clientName: 'Client Name',
          eventDate: '2026-05-01',
          category: 'Wedding',
          description: 'Event photos',
          status: opts.status,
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
          publishedConfig: opts.status === 'published' ? design : null,
          hasUnpublishedChanges: opts.status !== 'published',
        },
        collections: [
          {
            id: `col-${opts.slug}`,
            galleryId: 'pending',
            name: 'Highlights',
            sortOrder: 0,
            createdAt: currentNow.toISOString(),
          },
        ],
        media: [
          {
            id: `m-${opts.slug}-1`,
            galleryId: 'pending',
            collectionId: `col-${opts.slug}`,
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
    const body = (await res.json()) as Record<string, unknown>;
    return { status: res.status, body };
  };

  return {
    baseUrl,
    store,
    sessions,
    setNow: (isoOrDate) => {
      currentNow = typeof isoOrDate === 'string' ? new Date(isoOrDate) : new Date(isoOrDate.getTime());
    },
    getNow: () => new Date(currentNow.getTime()),
    sendSignedWebhook,
    createGalleryApi,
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

function makePaidWebhookEvent(params: {
  eventId: string;
  checkoutSessionId: string;
  orderId: string;
  paymentId: string;
  amountCentavos: number;
  currency?: string;
  livemode?: boolean;
  paymentMethod?: string;
}) {
  return {
    data: {
      id: params.eventId,
      type: 'event',
      attributes: {
        type: 'checkout_session.payment.paid',
        livemode: params.livemode ?? false,
        data: {
          id: params.checkoutSessionId,
          type: 'checkout_session',
          attributes: {
            reference_number: params.orderId,
            metadata: { order_id: params.orderId },
            payments: [
              {
                id: params.paymentId,
                attributes: {
                  amount: params.amountCentavos,
                  currency: params.currency ?? 'PHP',
                  status: 'paid',
                  source: { type: params.paymentMethod ?? 'gcash' },
                },
              },
            ],
          },
        },
      },
    },
  };
}

test('Free signup, grandfathered Early Access, 3-gallery limit, drafts/archives exclusion, and concurrent publish race safety', async () => {
  const h = await createBillingTestServer();
  try {
    // 1. New photographer signs up without card -> starts on Free (0 of 3 active galleries)
    const sessionRes = await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Alice Reyes Photography' }),
    });
    assert.equal(sessionRes.status, 200);
    const sessionData = (await sessionRes.json()) as {
      profile: { planId: string };
      billing: {
        effectivePlanId: string;
        effectivePlanName: string;
        baseActiveGalleriesCount: number;
        activeGalleriesLimit: number;
      };
    };
    assert.equal(sessionData.profile.planId, 'free');
    assert.equal(sessionData.billing.effectivePlanId, 'free');
    assert.equal(sessionData.billing.baseActiveGalleriesCount, 0);
    assert.equal(sessionData.billing.activeGalleriesLimit, 3);

    // 2. Existing early_access workspace stays grandfathered with unlimited galleries
    const legacyBoot = await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-legacy' },
    });
    assert.equal(legacyBoot.status, 200);
    const legacyData = (await legacyBoot.json()) as {
      billing: { effectivePlanId: string; activeGalleriesLimit: number | null; isGrandfatheredEarlyAccess: boolean };
    };
    assert.equal(legacyData.billing.effectivePlanId, 'early_access');
    assert.equal(legacyData.billing.activeGalleriesLimit, null);
    assert.equal(legacyData.billing.isGrandfatheredEarlyAccess, true);

    // 3. Publish 2 galleries (2 of 3) + create 2 drafts (drafts do NOT count)
    assert.equal((await h.createGalleryApi('tok-alice', { slug: 'alice-g1', eventName: 'G1', status: 'published' })).status, 201);
    assert.equal((await h.createGalleryApi('tok-alice', { slug: 'alice-g2', eventName: 'G2', status: 'published' })).status, 201);

    const draft3 = await h.createGalleryApi('tok-alice', { slug: 'alice-g3', eventName: 'G3', status: 'draft' });
    const draft4 = await h.createGalleryApi('tok-alice', { slug: 'alice-g4', eventName: 'G4', status: 'draft' });
    assert.equal(draft3.status, 201);
    assert.equal(draft4.status, 201);
    const g3Id = (draft3.body.gallery as { id: string }).id;
    const g4Id = (draft4.body.gallery as { id: string }).id;

    // 4. Concurrency race test: fire two simultaneous publish requests at 2/3!
    // Exactly one MUST succeed (200) and the second MUST be rejected (403 ACTIVE_GALLERY_LIMIT_REACHED).
    const [pubA, pubB] = await Promise.all([
      fetch(`${h.baseUrl}/api/workspace/galleries/${g3Id}/publish`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-alice' },
      }),
      fetch(`${h.baseUrl}/api/workspace/galleries/${g4Id}/publish`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-alice' },
      }),
    ]);

    const statuses = [pubA.status, pubB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 403]);
    const blockedRes = pubA.status === 403 ? pubA : pubB;
    const blockedBody = (await blockedRes.json()) as { code: string; error: string; limit: number; activeCount: number };
    assert.equal(blockedBody.code, 'ACTIVE_GALLERY_LIMIT_REACHED');
    assert.match(blockedBody.error, /You’re using all 3 Free galleries/);
    assert.equal(blockedBody.limit, 3);
    assert.equal(blockedBody.activeCount, 3);

    // 5. Public guest can view published gallery without any paid account
    const guestRes = await fetch(`${h.baseUrl}/api/public/galleries/alice-g1`);
    assert.equal(guestRes.status, 200);
    const guestData = (await guestRes.json()) as { gallery: { showPlatformAttribution: boolean } };
    assert.equal(guestData.gallery.showPlatformAttribution, true);

    // 6. Free user cannot enable workspace-level hidePlatformAttribution
    const attrRes = await fetch(`${h.baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidePlatformAttribution: true }),
    });
    assert.equal(attrRes.status, 403);
    assert.equal(((await attrRes.json()) as { code: string }).code, 'FREELANCER_FEATURE_REQUIRED');

    // 7. Archiving one published gallery frees a slot and lets the blocked draft publish!
    const boot = (await (
      await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
        headers: { Authorization: 'Bearer tok-alice' },
      })
    ).json()) as { galleries: Array<{ id: string; slug: string; status: string }> };
    const g1 = boot.galleries.find((g) => g.slug === 'alice-g1')!;
    const blockedDraft = boot.galleries.find((g) => g.status === 'draft')!;

    const archiveRes = await fetch(`${h.baseUrl}/api/workspace/galleries/${g1.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' }),
    });
    assert.equal(archiveRes.status, 200);

    const retryPublish = await fetch(`${h.baseUrl}/api/workspace/galleries/${blockedDraft.id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(retryPublish.status, 200);
  } finally {
    await h.close();
  }
});

test('Full Freelancer PayMongo test-mode flow: checkout, security rejections, webhook activation, idempotency, multi-tenant isolation, early renewal, and expiry preservation', async () => {
  const h = await createBillingTestServer('2026-05-01T08:00:00.000Z');
  try {
    // Initialize Alice and Bob on Free
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: '{}',
    });
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-bob', 'Content-Type': 'application/json' },
      body: '{}',
    });

    // Studio checkout must be rejected (Studio team features are Planned)
    const studioRes = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: 'studio', billingPeriod: 'monthly' }),
    });
    assert.equal(studioRes.status, 400);

    // Alice fills 3 Free galleries + 1 draft
    const fl1 = await h.createGalleryApi('tok-alice', { slug: 'fl-g1', eventName: 'FL 1', status: 'published' });
    const fl1MediaId = ((fl1.body.media as Array<{ id: string }>) || [])[0].id;
    await h.createGalleryApi('tok-alice', { slug: 'fl-g2', eventName: 'FL 2', status: 'published' });
    await h.createGalleryApi('tok-alice', { slug: 'fl-g3', eventName: 'FL 3', status: 'published' });
    const g4Draft = await h.createGalleryApi('tok-alice', { slug: 'fl-g4', eventName: 'FL 4', status: 'draft' });
    const g4Id = (g4Draft.body.gallery as { id: string }).id;

    // Submit a client favorite selection on fl-g1 to verify preservation after later expiry
    const favRes = await fetch(`${h.baseUrl}/api/public/galleries/fl-g1/favorites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guestName: 'Bride & Groom',
        mediaIds: [fl1MediaId],
        note: 'Love this shot!',
      }),
    });
    assert.equal(favRes.status, 201);

    // Alice starts Freelancer monthly checkout (₱299 = 29900 centavos)
    const checkoutRes = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        packageId: 'freelancer',
        billingPeriod: 'monthly',
        returnPath: `/editor/${g4Id}?resumePublish=1`,
      }),
    });
    assert.equal(checkoutRes.status, 201);
    const checkoutData = (await checkoutRes.json()) as {
      orderId: string;
      checkoutUrl: string;
      amountPhp: number;
      order: { checkoutSessionId: string; amountCentavos: number; status: string };
    };
    assert.equal(checkoutData.amountPhp, 299);
    assert.equal(checkoutData.order.amountCentavos, 29900);
    assert.equal(checkoutData.order.status, 'pending');

    // Direct order check / reconcile BEFORE payment NEVER grants access!
    const prematureReconcile = await fetch(
      `${h.baseUrl}/api/billing/orders/${checkoutData.orderId}/reconcile`,
      { method: 'POST', headers: { Authorization: 'Bearer tok-alice' } },
    );
    assert.equal(prematureReconcile.status, 200);
    const prematureBody = (await prematureReconcile.json()) as {
      order: { status: string };
      billing: { effectivePlanId: string };
    };
    assert.equal(prematureBody.order.status, 'pending');
    assert.equal(prematureBody.billing.effectivePlanId, 'free');

    // Bob cannot view or reconcile Alice's order (multi-tenant isolation)
    const bobSnooping = await fetch(`${h.baseUrl}/api/billing/orders/${checkoutData.orderId}`, {
      headers: { Authorization: 'Bearer tok-bob' },
    });
    assert.equal(bobSnooping.status, 403);

    // Tampered webhook signature is rejected (401)
    const paidPayload = makePaidWebhookEvent({
      eventId: 'evt_fl_paid_1',
      checkoutSessionId: checkoutData.order.checkoutSessionId,
      orderId: checkoutData.orderId,
      paymentId: 'pay_fl_1',
      amountCentavos: 29900,
    });
    const badSigRes = await h.sendSignedWebhook(paidPayload, { secret: 'wrong-secret' });
    assert.equal(badSigRes.status, 401);

    // Tampered amount (100 centavos instead of 29900) is rejected (400)
    const badAmountRes = await h.sendSignedWebhook(
      makePaidWebhookEvent({
        eventId: 'evt_fl_tampered_amt',
        checkoutSessionId: checkoutData.order.checkoutSessionId,
        orderId: checkoutData.orderId,
        paymentId: 'pay_fl_bad_amt',
        amountCentavos: 100,
      }),
    );
    assert.equal(badAmountRes.status, 400);

    // Live-mode event in test mode is rejected (400)
    const badLivemodeRes = await h.sendSignedWebhook(
      makePaidWebhookEvent({
        eventId: 'evt_fl_livemode',
        checkoutSessionId: checkoutData.order.checkoutSessionId,
        orderId: checkoutData.orderId,
        paymentId: 'pay_fl_live',
        amountCentavos: 29900,
        livemode: true,
      }),
    );
    assert.equal(badLivemodeRes.status, 400);

    // Valid signed webhook activates Freelancer!
    const okWebhook = await h.sendSignedWebhook(paidPayload);
    assert.equal(okWebhook.status, 200);
    const webhookJson = (await okWebhook.json()) as {
      received: boolean;
      idempotentDuplicate: boolean;
      orderId: string;
    };
    assert.equal(webhookJson.received, true);
    assert.equal(webhookJson.idempotentDuplicate, false);
    assert.equal(webhookJson.orderId, checkoutData.orderId);

    // Duplicate webhook replay is idempotent (does NOT extend accessEndDate twice!)
    const dupWebhook = await h.sendSignedWebhook(paidPayload);
    assert.equal(dupWebhook.status, 200);
    const dupJson = (await dupWebhook.json()) as { received: boolean; idempotentDuplicate: boolean };
    assert.equal(dupJson.received, true);
    assert.equal(dupJson.idempotentDuplicate, true);

    // Verify grantedAccessEndAt on authenticated order status is strictly 1 month (not 2!)
    const paidOrderRes = await fetch(`${h.baseUrl}/api/billing/orders/${checkoutData.orderId}`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(paidOrderRes.status, 200);
    const paidOrderBody = (await paidOrderRes.json()) as {
      order: { status: string; grantedAccessEndAt: string };
    };
    assert.equal(paidOrderBody.order.status, 'paid');
    assert.equal(paidOrderBody.order.grantedAccessEndAt, '2026-06-01T08:00:00.000Z');

    // Alice can now publish her 4th gallery and hide attribution!
    const pub4 = await fetch(`${h.baseUrl}/api/workspace/galleries/${g4Id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(pub4.status, 200);

    const hideAttr = await fetch(`${h.baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidePlatformAttribution: true }),
    });
    assert.equal(hideAttr.status, 200);
    const pubGuestFl = (await (await fetch(`${h.baseUrl}/api/public/galleries/fl-g1`)).json()) as {
      gallery: { showPlatformAttribution: boolean };
    };
    assert.equal(pubGuestFl.gallery.showPlatformAttribution, false);

    // Bob MUST still be strictly on Free (0 of 3)!
    const bobSummary = (await (
      await fetch(`${h.baseUrl}/api/billing/summary`, {
        headers: { Authorization: 'Bearer tok-bob' },
      })
    ).json()) as { billing: { effectivePlanId: string; activeGalleriesLimit: number } };
    assert.equal(bobSummary.billing.effectivePlanId, 'free');
    assert.equal(bobSummary.billing.activeGalleriesLimit, 3);

    // Canceled checkout leaves Alice's Freelancer access intact
    const cancelCheckout = (await (
      await fetch(`${h.baseUrl}/api/billing/checkout`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: 'freelancer', billingPeriod: 'monthly' }),
      })
    ).json()) as { orderId: string };
    const cancelRes = await fetch(`${h.baseUrl}/api/billing/orders/${cancelCheckout.orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(cancelRes.status, 200);
    const afterCancel = (await cancelRes.json()) as {
      order: { status: string };
      billing: { effectivePlanId: string; paidThroughAt: string };
    };
    assert.equal(afterCancel.order.status, 'canceled');
    assert.equal(afterCancel.billing.effectivePlanId, 'freelancer');
    assert.equal(afterCancel.billing.paidThroughAt, '2026-06-01T08:00:00.000Z');

    // Early renewal on May 15 (before June 1 expiry) extends from June 1 -> July 1 (NOT June 15!)
    h.setNow('2026-05-15T08:00:00.000Z');
    const renewCheckout = (await (
      await fetch(`${h.baseUrl}/api/billing/checkout`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: 'freelancer', billingPeriod: 'monthly' }),
      })
    ).json()) as { orderId: string; order: { checkoutSessionId: string } };

    // Simulate delayed webhook: mark PayMongo session paid and reconcile via API
    const renewSession = h.sessions.get(renewCheckout.order.checkoutSessionId)!;
    renewSession.paymentStatus = 'paid';
    renewSession.paymentId = 'pay_fl_renew_2';
    renewSession.paymentMethod = 'paymaya';
    renewSession.paidAt = '2026-05-15T08:01:00.000Z';

    const reconcileRes = await fetch(
      `${h.baseUrl}/api/billing/orders/${renewCheckout.orderId}/reconcile`,
      { method: 'POST', headers: { Authorization: 'Bearer tok-alice' } },
    );
    assert.equal(reconcileRes.status, 200);
    const reconcileBody = (await reconcileRes.json()) as {
      reconciled: boolean;
      order: { status: string; grantedAccessEndAt: string };
      billing: { paidThroughAt: string };
    };
    assert.equal(reconcileBody.reconciled, true);
    assert.equal(reconcileBody.order.status, 'paid');
    assert.equal(reconcileBody.billing.paidThroughAt, '2026-07-01T08:00:00.000Z');

    // Advance clock past July 1 -> Freelancer expires back to Free, preserves all 4 galleries & favorites, blocks 5th publish
    h.setNow('2026-07-02T09:00:00.000Z');
    const expiredBoot = (await (
      await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
        headers: { Authorization: 'Bearer tok-alice' },
      })
    ).json()) as {
      galleries: Array<{ slug: string; status: string }>;
      favorites: Array<{ guestName: string }>;
      billing: { effectivePlanId: string; isOverFreeLimitAfterExpiry: boolean; baseActiveGalleriesCount: number };
    };
    assert.equal(expiredBoot.billing.effectivePlanId, 'free');
    assert.equal(expiredBoot.billing.isOverFreeLimitAfterExpiry, true);
    assert.equal(expiredBoot.billing.baseActiveGalleriesCount, 4);
    assert.equal(expiredBoot.galleries.filter((g) => g.status === 'published').length, 4);
    assert.equal(expiredBoot.favorites.length, 1);
    assert.equal(expiredBoot.favorites[0].guestName, 'Bride & Groom');

    // 5th publish is blocked while over the 3-gallery Free limit
    const g5Blocked = await h.createGalleryApi('tok-alice', {
      slug: 'fl-g5',
      eventName: 'FL 5',
      status: 'published',
    });
    assert.equal(g5Blocked.status, 403);
    assert.equal(g5Blocked.body.code, 'ACTIVE_GALLERY_LIMIT_REACHED');
  } finally {
    await h.close();
  }
});

test('Event Pass (₱149, 60 days): binds strictly to 1 gallery, unlocks only that gallery & branding, and auto-archives ONLY that gallery at expiry while retaining settings/selections/orders', async () => {
  const h = await createBillingTestServer('2026-05-01T00:00:00.000Z');
  try {
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: '{}',
    });
    await fetch(`${h.baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-bob', 'Content-Type': 'application/json' },
      body: '{}',
    });

    // Alice uses all 3 Free active slots + creates Draft 4 & Draft 5
    await h.createGalleryApi('tok-alice', { slug: 'ep-g1', eventName: 'Free 1', status: 'published' });
    await h.createGalleryApi('tok-alice', { slug: 'ep-g2', eventName: 'Free 2', status: 'published' });
    await h.createGalleryApi('tok-alice', { slug: 'ep-g3', eventName: 'Free 3', status: 'published' });
    const g4Draft = await h.createGalleryApi('tok-alice', { slug: 'ep-debut', eventName: 'Carla Debut', status: 'draft' });
    const g5Draft = await h.createGalleryApi('tok-alice', { slug: 'ep-other', eventName: 'Extra Draft', status: 'draft' });
    const g4Id = (g4Draft.body.gallery as { id: string }).id;
    const g4MediaId = ((g4Draft.body.media as Array<{ id: string }>) || [])[0].id;
    const g5Id = (g5Draft.body.gallery as { id: string }).id;

    // Bob cannot buy an Event Pass bound to Alice's gallery (403)
    const bobHijack = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-bob', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        packageId: 'event-pass',
        billingPeriod: 'one_time_60d',
        galleryId: g4Id,
      }),
    });
    assert.equal(bobHijack.status, 403);

    // Alice buys Event Pass (₱149 = 14900 centavos) bound to g4Id
    const epCheckout = await fetch(`${h.baseUrl}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        packageId: 'event-pass',
        billingPeriod: 'one_time_60d',
        galleryId: g4Id,
      }),
    });
    assert.equal(epCheckout.status, 201);
    const epData = (await epCheckout.json()) as {
      orderId: string;
      amountPhp: number;
      order: { checkoutSessionId: string; galleryId: string };
    };
    assert.equal(epData.amountPhp, 149);
    assert.equal(epData.order.galleryId, g4Id);

    // Signed webhook activates the 60-day Event Pass
    const epWebhook = await h.sendSignedWebhook(
      makePaidWebhookEvent({
        eventId: 'evt_ep_paid_1',
        checkoutSessionId: epData.order.checkoutSessionId,
        orderId: epData.orderId,
        paymentId: 'pay_ep_1',
        amountCentavos: 14900,
      }),
    );
    assert.equal(epWebhook.status, 200);

    // Alice sets hidePlatformAttribution on Gallery 4 draft & publishes Gallery 4 -> succeeds!
    const patchDraft = await fetch(`${h.baseUrl}/api/workspace/galleries/${g4Id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draftConfig: {
          ...(g4Draft.body.gallery as { draftConfig: Record<string, unknown> }).draftConfig,
          hidePlatformAttribution: true,
        },
      }),
    });
    assert.equal(patchDraft.status, 200);

    const pub4 = await fetch(`${h.baseUrl}/api/workspace/galleries/${g4Id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(pub4.status, 200);

    // Gallery 5 (NOT bound to the Event Pass) is STILL blocked at 3/3 Free slots!
    const pub5 = await fetch(`${h.baseUrl}/api/workspace/galleries/${g5Id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(pub5.status, 403);
    assert.equal(((await pub5.json()) as { code: string }).code, 'ACTIVE_GALLERY_LIMIT_REACHED');

    // Gallery 4 public view has attribution removed (Freelancer tool unlocked on bound gallery),
    // while Free Gallery 1 still shows PaperGallery attribution!
    const pubG4 = (await (await fetch(`${h.baseUrl}/api/public/galleries/ep-debut`)).json()) as {
      gallery: { showPlatformAttribution: boolean };
    };
    assert.equal(pubG4.gallery.showPlatformAttribution, false);
    const pubG1 = (await (await fetch(`${h.baseUrl}/api/public/galleries/ep-g1`)).json()) as {
      gallery: { showPlatformAttribution: boolean };
    };
    assert.equal(pubG1.gallery.showPlatformAttribution, true);

    // Record a client favorite selection on the Event Pass gallery
    const epFav = await fetch(`${h.baseUrl}/api/public/galleries/ep-debut/favorites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guestName: 'Carla',
        mediaIds: [g4MediaId],
        note: 'Print this portrait',
      }),
    });
    assert.equal(epFav.status, 201);

    // Advance clock 61 days -> Event Pass expires!
    // ONLY Gallery 4 is auto-archived; Galleries 1-3 remain published; Gallery 4 settings, selections & order records remain preserved!
    h.setNow('2026-07-01T00:00:01.000Z');
    const afterExpiry = (await (
      await fetch(`${h.baseUrl}/api/workspace/bootstrap`, {
        headers: { Authorization: 'Bearer tok-alice' },
      })
    ).json()) as {
      galleries: Array<{ id: string; slug: string; status: string; draftConfig: { hidePlatformAttribution?: boolean } }>;
      favorites: Array<{ galleryId: string; guestName: string }>;
      billing: {
        activeEventPasses: unknown[];
        expiredEventPasses: Array<{ galleryId: string; status: string }>;
        orders: Array<{ id: string; status: string }>;
      };
    };

    const g4After = afterExpiry.galleries.find((g) => g.id === g4Id)!;
    assert.equal(g4After.status, 'archived');
    assert.equal(g4After.draftConfig.hidePlatformAttribution, true);

    // Galleries 1-3 stay published untouched
    assert.equal(
      afterExpiry.galleries.filter((g) => ['ep-g1', 'ep-g2', 'ep-g3'].includes(g.slug) && g.status === 'published').length,
      3,
    );
    // Selections and paid order records are retained
    assert.equal(afterExpiry.favorites.filter((f) => f.galleryId === g4Id).length, 1);
    assert.equal(afterExpiry.billing.activeEventPasses.length, 0);
    assert.equal(afterExpiry.billing.expiredEventPasses.length, 1);
    assert.equal(afterExpiry.billing.orders.some((o) => o.id === epData.orderId && o.status === 'paid'), true);

    // Public client link for the expired Event Pass gallery now reflects archived/unavailable state
    const pubG4Expired = await fetch(`${h.baseUrl}/api/public/galleries/ep-debut`);
    const pubG4ExpiredBody = (await pubG4Expired.json()) as { status: string };
    assert.equal(pubG4ExpiredBody.status, 'unavailable');
  } finally {
    await h.close();
  }
});
