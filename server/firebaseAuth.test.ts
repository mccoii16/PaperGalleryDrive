import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyFirebaseIdTokenWithPem } from './firebaseAuth';

function signJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKeyPem: string,
): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${h}.${p}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign(privateKeyPem).toString('base64url');
  return `${signingInput}.${sig}`;
}

test('verifyFirebaseIdTokenWithPem validates RS256 signature, issuer, audience, and expiry', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const now = Math.floor(Date.now() / 1000);
  const projectId = 'pdc-gallery';

  const validToken = signJwt(
    { alg: 'RS256', kid: 'key-1', typ: 'JWT' },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: 'uid-client-1',
      iat: now - 10,
      exp: now + 3600,
      auth_time: now - 10,
      email: 'Client@Example.com',
      email_verified: true,
      name: 'Client Example',
    },
    privateKey,
  );

  const verified = verifyFirebaseIdTokenWithPem(validToken, publicKey, projectId, now);
  assert.ok(verified);
  assert.equal(verified?.uid, 'uid-client-1');
  assert.equal(verified?.email, 'client@example.com');
  assert.equal(verified?.emailVerified, true);
  assert.equal(verified?.fullName, 'Client Example');

  // Expired token rejected
  const expiredToken = signJwt(
    { alg: 'RS256', kid: 'key-1' },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: 'uid-client-1',
      iat: now - 7200,
      exp: now - 300,
      email: 'client@example.com',
    },
    privateKey,
  );
  assert.equal(verifyFirebaseIdTokenWithPem(expiredToken, publicKey, projectId, now), null);

  // Wrong audience rejected
  const wrongAud = signJwt(
    { alg: 'RS256', kid: 'key-1' },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: 'other-project',
      sub: 'uid-client-1',
      iat: now - 10,
      exp: now + 3600,
      email: 'client@example.com',
    },
    privateKey,
  );
  assert.equal(verifyFirebaseIdTokenWithPem(wrongAud, publicKey, projectId, now), null);

  // Tampered payload rejected
  const parts = validToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: 'uid-admin-spoof',
      iat: now - 10,
      exp: now + 3600,
      email: 'martiligando@gmail.com',
      email_verified: true,
    }),
  ).toString('base64url');
  const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
  assert.equal(verifyFirebaseIdTokenWithPem(tamperedToken, publicKey, projectId, now), null);

  // Malformed token rejected
  assert.equal(verifyFirebaseIdTokenWithPem('not-a-jwt', publicKey, projectId, now), null);
});
