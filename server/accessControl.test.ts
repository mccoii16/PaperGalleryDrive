import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createApiApp } from './apiApp';
import { GalleryServerStore } from './store';
import type { VerifiedFirebaseToken } from './firebaseAuth';

interface TestHarness {
  baseUrl: string;
  store: GalleryServerStore;
  tokens: Record<string, VerifiedFirebaseToken>;
  close: () => Promise<void>;
}

async function createTestServer(): Promise<TestHarness> {
  const tmpFile = path.join(os.tmpdir(), `pg-rbac-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const store = new GalleryServerStore(tmpFile);

  const nowSec = Math.floor(Date.now() / 1000);
  const tokens: Record<string, VerifiedFirebaseToken> = {
    'tok-admin': {
      uid: 'uid-admin',
      email: 'martiligando@gmail.com',
      emailVerified: true,
      fullName: 'Paper Dreams Admin',
      signInProvider: 'google.com',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-client-a': {
      uid: 'uid-client-a',
      email: 'alice@example.com',
      emailVerified: true,
      fullName: 'Alice Client',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-client-b': {
      uid: 'uid-client-b',
      email: 'bob@example.com',
      emailVerified: true,
      fullName: 'Bob Guest',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-unverified-c': {
      uid: 'uid-client-c',
      email: 'clara@example.com',
      emailVerified: false,
      fullName: 'Clara Unverified',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
  };

  const app = createApiApp({
    store,
    tokenVerifier: async (raw) => (raw && tokens[raw] ? tokens[raw] : null),
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    store,
    tokens,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    },
  };
}

async function apiJson(
  baseUrl: string,
  pathname: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }
  return { res, json, text };
}

test('End-to-end RBAC, private-by-default gallery isolation, invitations, and live revocation', async () => {
  const harness = await createTestServer();
  try {
    const { baseUrl, tokens } = harness;

    // 1. Public site info leaks ZERO private gallery records
    const siteInfo = await apiJson(baseUrl, '/api/public/site-info');
    assert.equal(siteInfo.res.status, 200);
    assert.equal((siteInfo.json?.site as { businessName: string })?.businessName, 'Paper Dreams Cebu');
    assert.equal('galleries' in (siteInfo.json || {}), false);

    // 2. Unauthenticated requests to private/admin endpoints return 401 + private/no-store + noindex
    const anonEndpoints = [
      '/api/admin/bootstrap',
      '/api/admin/clients',
      '/api/client/galleries',
      '/api/public/galleries/cebu-garden-wedding',
      '/api/media/cebu-garden-wedding/m-wed-1/thumb',
    ];
    for (const ep of anonEndpoints) {
      const r = await apiJson(baseUrl, ep);
      assert.equal(r.res.status, 401, `Expected 401 on ${ep}`);
      assert.equal(r.res.headers.get('cache-control'), 'private, no-store, max-age=0');
      assert.equal(r.res.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(r.text.includes('Sophia & Mateo'), false, `Leaked gallery title on ${ep}`);
    }

    // 3. Admin authenticates and bootstraps workspace
    const adminSession = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-admin',
    });
    assert.equal(adminSession.res.status, 200);
    assert.equal((adminSession.json?.profile as { role: string })?.role, 'admin');

    const bootstrap = await apiJson(baseUrl, '/api/admin/bootstrap', { token: 'tok-admin' });
    assert.equal(bootstrap.res.status, 200);
    assert.ok(Array.isArray(bootstrap.json?.galleries) && bootstrap.json.galleries.length >= 2);

    // 4. Client A registers/syncs: strictly receives role='client', cannot escalate via PATCH /api/account/profile
    const clientASession = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-client-a',
      body: { fullName: 'Alice Client' },
    });
    assert.equal(clientASession.res.status, 200);
    assert.equal((clientASession.json?.profile as { role: string })?.role, 'client');

    const escalationAttempt = await apiJson(baseUrl, '/api/account/profile', {
      method: 'PATCH',
      token: 'tok-client-a',
      body: { fullName: 'Alice Updated', role: 'admin', status: 'disabled' },
    });
    assert.equal(escalationAttempt.res.status, 200);
    assert.equal((escalationAttempt.json?.profile as { role: string })?.role, 'client');
    assert.equal((escalationAttempt.json?.profile as { fullName: string })?.fullName, 'Alice Updated');

    // Client A cannot access admin routes (403)
    const clientAdminAttempt = await apiJson(baseUrl, '/api/admin/bootstrap', { token: 'tok-client-a' });
    assert.equal(clientAdminAttempt.res.status, 403);

    // Client A starts with zero galleries and gets 403 (zero metadata leaked) on any private gallery
    const clientAInitial = await apiJson(baseUrl, '/api/client/galleries', { token: 'tok-client-a' });
    assert.equal(clientAInitial.res.status, 200);
    assert.deepEqual(clientAInitial.json?.galleries, []);

    const clientADenied = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding', {
      token: 'tok-client-a',
    });
    assert.equal(clientADenied.res.status, 403);
    assert.equal(clientADenied.json?.state, 'forbidden');
    assert.equal(clientADenied.text.includes('Sophia & Mateo'), false);

    // 5. Admin grants Client A access to Gallery 1 (gal-cebu-wedding) by email
    const grantRes = await apiJson(baseUrl, '/api/admin/galleries/gal-cebu-wedding/access/grant', {
      method: 'POST',
      token: 'tok-admin',
      body: { email: 'alice@example.com' },
    });
    assert.equal(grantRes.res.status, 201);
    assert.equal(grantRes.json?.kind, 'membership');

    // Client A now sees ONLY Gallery 1 in /api/client/galleries
    const clientAGalleries = await apiJson(baseUrl, '/api/client/galleries', { token: 'tok-client-a' });
    assert.equal(clientAGalleries.res.status, 200);
    const listA = clientAGalleries.json?.galleries as Array<{ galleryId: string; slug: string; coverUrl: string }>;
    assert.equal(listA.length, 1);
    assert.equal(listA[0].slug, 'cebu-garden-wedding');

    // Client A can fetch Gallery 1 metadata & authenticated thumbnail proxy
    const gallery1Res = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding', {
      token: 'tok-client-a',
    });
    assert.equal(gallery1Res.res.status, 200);
    assert.equal(gallery1Res.json?.state, 'ready');
    const thumbUrl = (gallery1Res.json?.gallery as { media: Array<{ thumbUrl: string }> }).media[0].thumbUrl;
    assert.ok(thumbUrl.startsWith('/api/media/cebu-garden-wedding/'));
    assert.ok(thumbUrl.includes('mt='));

    const thumbFetch = await fetch(`${baseUrl}${thumbUrl}`);
    assert.equal(thumbFetch.status, 200);
    assert.equal(thumbFetch.headers.get('cache-control'), 'private, no-store, max-age=0');

    // Client A is STILL strictly denied access to Gallery 2 (maya-paolo-photobooth)
    const gallery2Denied = await apiJson(baseUrl, '/api/public/galleries/maya-paolo-photobooth', {
      token: 'tok-client-a',
    });
    assert.equal(gallery2Denied.res.status, 403);
    assert.equal(gallery2Denied.text.includes('Maya'), false);

    // 6. Pending Email Assignment: unverified Clara does NOT claim until emailVerified=true
    const pendingGrant = await apiJson(baseUrl, '/api/admin/galleries/gal-maya-photobooth/access/grant', {
      method: 'POST',
      token: 'tok-admin',
      body: { email: 'clara@example.com' },
    });
    assert.equal(pendingGrant.res.status, 201);
    assert.equal(pendingGrant.json?.kind, 'pending_assignment');

    const claraUnverifiedSync = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-unverified-c',
    });
    assert.equal(claraUnverifiedSync.res.status, 200);
    assert.equal(claraUnverifiedSync.json?.claimedCount, 0);

    const claraDeniedBeforeVerify = await apiJson(baseUrl, '/api/public/galleries/maya-paolo-photobooth', {
      token: 'tok-unverified-c',
    });
    assert.equal(claraDeniedBeforeVerify.res.status, 403);

    // Now Clara verifies her email -> sync automatically claims membership
    tokens['tok-unverified-c'] = { ...tokens['tok-unverified-c'], emailVerified: true };
    const claraVerifiedSync = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-unverified-c',
    });
    assert.equal(claraVerifiedSync.res.status, 200);
    assert.equal(claraVerifiedSync.json?.claimedCount, 1);

    const claraAllowedAfterVerify = await apiJson(baseUrl, '/api/public/galleries/maya-paolo-photobooth', {
      token: 'tok-unverified-c',
    });
    assert.equal(claraAllowedAfterVerify.res.status, 200);
    assert.equal(claraAllowedAfterVerify.json?.state, 'ready');

    // 7. Single-use invitation: Bob redeems once; Alice gets 410 (exhausted)
    const singleInvite = await apiJson(baseUrl, '/api/admin/galleries/gal-maya-photobooth/invitations', {
      method: 'POST',
      token: 'tok-admin',
      body: { invitationType: 'single_use', label: 'VIP Single Invite' },
    });
    assert.equal(singleInvite.res.status, 201);
    const singleToken = singleInvite.json?.token as string;
    const singleCode = singleInvite.json?.accessCode as string;
    assert.ok(singleToken && singleCode);

    // Preview leaks zero gallery details
    const previewRes = await apiJson(baseUrl, `/api/invitations/preview/${encodeURIComponent(singleToken)}`);
    assert.equal(previewRes.res.status, 200);
    assert.equal(previewRes.json?.valid, true);
    assert.equal(previewRes.text.includes('Maya'), false);

    // Bob redeems via access code
    const bobRedeem = await apiJson(baseUrl, '/api/invitations/redeem', {
      method: 'POST',
      token: 'tok-client-b',
      body: { accessCode: singleCode },
    });
    assert.equal(bobRedeem.res.status, 200);
    assert.equal(bobRedeem.json?.gallerySlug, 'maya-paolo-photobooth');

    // Alice tries to reuse exhausted single-use invitation -> 410
    const aliceReuse = await apiJson(baseUrl, '/api/invitations/redeem', {
      method: 'POST',
      token: 'tok-client-a',
      body: { token: singleToken },
    });
    assert.equal(aliceReuse.res.status, 410);

    // 8. Multi-use invitation with revocation vs membership revocation
    const multiInvite = await apiJson(baseUrl, '/api/admin/galleries/gal-cebu-wedding/invitations', {
      method: 'POST',
      token: 'tok-admin',
      body: { invitationType: 'multi_use', maxRedemptions: 5, label: 'Photobooth QR' },
    });
    assert.equal(multiInvite.res.status, 201);
    const multiToken = multiInvite.json?.token as string;
    const multiId = (multiInvite.json?.invitation as { id: string }).id;

    // Bob redeems multi-use invitation
    const bobMultiRedeem = await apiJson(baseUrl, '/api/invitations/redeem', {
      method: 'POST',
      token: 'tok-client-b',
      body: { token: multiToken },
    });
    assert.equal(bobMultiRedeem.res.status, 200);

    // Revoking invitation stops new redemptions (Clara blocked) while keeping Bob's existing membership
    const revokeLinkRes = await apiJson(baseUrl, `/api/admin/invitations/${encodeURIComponent(multiId)}/revoke`, {
      method: 'POST',
      token: 'tok-admin',
    });
    assert.equal(revokeLinkRes.res.status, 200);

    const claraRevokedInvite = await apiJson(baseUrl, '/api/invitations/redeem', {
      method: 'POST',
      token: 'tok-unverified-c',
      body: { token: multiToken },
    });
    assert.equal(claraRevokedInvite.res.status, 410);

    const bobStillAllowed = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding', {
      token: 'tok-client-b',
    });
    assert.equal(bobStillAllowed.res.status, 200);

    // Now revoke all memberships granted via that invitation -> Bob is immediately blocked!
    const revokeGrantedRes = await apiJson(
      baseUrl,
      `/api/admin/invitations/${encodeURIComponent(multiId)}/revoke-memberships`,
      { method: 'POST', token: 'tok-admin' },
    );
    assert.equal(revokeGrantedRes.res.status, 200);
    assert.equal(revokeGrantedRes.json?.revokedCount, 1);

    const bobBlockedAfterRevoke = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding', {
      token: 'tok-client-b',
    });
    assert.equal(bobBlockedAfterRevoke.res.status, 403);

    // 9. Immediate media revocation: revoking Alice's membership immediately invalidates her previously issued `mt` URL!
    const revokeAliceRes = await apiJson(
      baseUrl,
      '/api/admin/galleries/gal-cebu-wedding/access/revoke',
      { method: 'POST', token: 'tok-admin', body: { userId: 'uid-client-a' } },
    );
    assert.equal(revokeAliceRes.res.status, 200);

    const revokedThumbFetch = await fetch(`${baseUrl}${thumbUrl}`);
    assert.equal(revokedThumbFetch.status, 403, 'Previously issued media token must fail immediately after membership revocation');

    // 10. Disabling a client account immediately blocks access
    const disableClara = await apiJson(baseUrl, '/api/admin/clients/uid-client-c/status', {
      method: 'PATCH',
      token: 'tok-admin',
      body: { status: 'disabled' },
    });
    assert.equal(disableClara.res.status, 200);

    const disabledClaraAccess = await apiJson(baseUrl, '/api/public/galleries/maya-paolo-photobooth', {
      token: 'tok-unverified-c',
    });
    assert.equal(disabledClaraAccess.res.status, 403);

    // 11. Admin retains unrestricted access to any published gallery
    const adminGalleryView = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding', {
      token: 'tok-admin',
    });
    assert.equal(adminGalleryView.res.status, 200);
    assert.equal(adminGalleryView.json?.state, 'ready');
  } finally {
    await harness.close();
  }
});
