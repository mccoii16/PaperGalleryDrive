import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPayMongoSignatureHeader,
  parsePayMongoCheckoutSessionResponse,
  parsePayMongoWebhookEvent,
  verifyPayMongoSignature,
} from './paymongo';
import {
  SERVER_PLAN_CATALOG,
  calculatePrepaidAccessEndDate,
  resolvePrepaidOffer,
} from '../shared/planCatalog';

test('PayMongo webhook signature verification validates test/live signatures with raw body and rejects tampering', () => {
  const secret = 'whsk_test_secret_1234567890';
  const rawBody = JSON.stringify({
    data: {
      id: 'evt_test_001',
      attributes: {
        type: 'checkout_session.payment.paid',
        livemode: false,
      },
    },
  });
  const nowSec = 1_770_000_000;

  const validHeader = buildPayMongoSignatureHeader({
    rawBody,
    webhookSecret: secret,
    mode: 'test',
    timestampSeconds: nowSec,
  });

  // Valid test signature passes
  assert.deepEqual(
    verifyPayMongoSignature({
      rawBody,
      signatureHeader: validHeader,
      webhookSecret: secret,
      mode: 'test',
      nowEpochSeconds: nowSec,
    }),
    { ok: true, timestamp: nowSec },
  );

  // Mode mismatch (test signature verified against live mode) fails
  const liveMismatch = verifyPayMongoSignature({
    rawBody,
    signatureHeader: validHeader,
    webhookSecret: secret,
    mode: 'live',
    nowEpochSeconds: nowSec,
  });
  assert.equal(liveMismatch.ok, false);

  // Tampered payload fails
  const tampered = verifyPayMongoSignature({
    rawBody: rawBody.replace('evt_test_001', 'evt_test_999'),
    signatureHeader: validHeader,
    webhookSecret: secret,
    mode: 'test',
    nowEpochSeconds: nowSec,
  });
  assert.equal(tampered.ok, false);

  // Wrong webhook secret fails
  const wrongSecret = verifyPayMongoSignature({
    rawBody,
    signatureHeader: validHeader,
    webhookSecret: 'whsk_test_wrong_secret',
    mode: 'test',
    nowEpochSeconds: nowSec,
  });
  assert.equal(wrongSecret.ok, false);

  // Replay outside tolerance window fails
  const expiredReplay = verifyPayMongoSignature({
    rawBody,
    signatureHeader: validHeader,
    webhookSecret: secret,
    mode: 'test',
    nowEpochSeconds: nowSec + 600,
    toleranceSeconds: 300,
  });
  assert.equal(expiredReplay.ok, false);

  // Missing header fails
  const missing = verifyPayMongoSignature({
    rawBody,
    signatureHeader: undefined,
    webhookSecret: secret,
    mode: 'test',
    nowEpochSeconds: nowSec,
  });
  assert.equal(missing.ok, false);

  // Live signature works in live mode
  const liveSecret = 'whsk_live_secret_abcdef';
  const liveHeader = buildPayMongoSignatureHeader({
    rawBody,
    webhookSecret: liveSecret,
    mode: 'live',
    timestampSeconds: nowSec,
  });
  assert.equal(
    verifyPayMongoSignature({
      rawBody,
      signatureHeader: liveHeader,
      webhookSecret: liveSecret,
      mode: 'live',
      nowEpochSeconds: nowSec,
    }).ok,
    true,
  );
});

test('parsePayMongoWebhookEvent extracts checkout_session.payment.paid details accurately', () => {
  const payload = {
    data: {
      id: 'evt_abc123',
      type: 'event',
      attributes: {
        type: 'checkout_session.payment.paid',
        livemode: false,
        data: {
          id: 'cs_test_9876',
          type: 'checkout_session',
          attributes: {
            reference_number: 'ord_pg_123',
            metadata: {
              order_id: 'ord_pg_123',
              workspace_uid: 'uid-alice',
              package_id: 'freelancer',
            },
            payments: [
              {
                id: 'pay_test_789',
                attributes: {
                  amount: 29900,
                  currency: 'PHP',
                  status: 'paid',
                  source: { type: 'gcash' },
                },
              },
            ],
          },
        },
      },
    },
  };

  const parsed = parsePayMongoWebhookEvent(payload);
  assert.ok(parsed);
  assert.equal(parsed.eventId, 'evt_abc123');
  assert.equal(parsed.eventType, 'checkout_session.payment.paid');
  assert.equal(parsed.livemode, false);
  assert.equal(parsed.checkoutSessionId, 'cs_test_9876');
  assert.equal(parsed.paymentId, 'pay_test_789');
  assert.equal(parsed.orderId, 'ord_pg_123');
  assert.equal(parsed.amountCentavos, 29900);
  assert.equal(parsed.currency, 'PHP');
  assert.equal(parsed.outcome, 'paid');
  assert.equal(parsed.paymentMethod, 'gcash');
  assert.equal(parsed.metadata.order_id, 'ord_pg_123');
});

test('parsePayMongoCheckoutSessionResponse determines paid state safely', () => {
  const unpaid = parsePayMongoCheckoutSessionResponse({
    data: {
      id: 'cs_unpaid',
      attributes: {
        checkout_url: 'https://checkout.paymongo.com/cs_unpaid',
        livemode: false,
        status: 'active',
        reference_number: 'ord_1',
        payments: [],
        line_items: [{ amount: 29900, currency: 'PHP', quantity: 1 }],
      },
    },
  });
  assert.ok(unpaid);
  assert.equal(unpaid.paymentStatus, 'unpaid');

  const paid = parsePayMongoCheckoutSessionResponse({
    data: {
      id: 'cs_paid',
      attributes: {
        checkout_url: 'https://checkout.paymongo.com/cs_paid',
        livemode: false,
        status: 'active',
        reference_number: 'ord_1',
        payments: [
          {
            id: 'pay_1',
            attributes: {
              amount: 14900,
              currency: 'PHP',
              status: 'paid',
              source: { type: 'paymaya' },
            },
          },
        ],
      },
    },
  });
  assert.ok(paid);
  assert.equal(paid.paymentStatus, 'paid');
  assert.equal(paid.paymentId, 'pay_1');
  assert.equal(paid.amountCentavos, 14900);
  assert.equal(paid.paymentMethod, 'paymaya');
});

test('Server plan catalog resolves exact PHP centavos, disables Studio checkout, and clamps prepaid dates', () => {
  const flMonthly = resolvePrepaidOffer('freelancer', 'monthly');
  assert.ok(flMonthly);
  assert.equal(flMonthly.amountPhp, 299);
  assert.equal(flMonthly.amountCentavos, 29900);
  assert.equal(flMonthly.ctaLabel, 'Pay ₱299 for one month');
  assert.equal(flMonthly.checkoutEnabled, true);

  const flAnnual = resolvePrepaidOffer('freelancer', 'annual');
  assert.ok(flAnnual);
  assert.equal(flAnnual.amountPhp, 2990);
  assert.equal(flAnnual.amountCentavos, 299000);
  assert.equal(flAnnual.ctaLabel, 'Pay ₱2,990 for one year');
  assert.equal(flAnnual.checkoutEnabled, true);

  const eventPass = resolvePrepaidOffer('event-pass', 'one_time_60d');
  assert.ok(eventPass);
  assert.equal(eventPass.amountPhp, 149);
  assert.equal(eventPass.amountCentavos, 14900);
  assert.equal(eventPass.ctaLabel, 'Pay ₱149 for 60 days');
  assert.equal(eventPass.checkoutEnabled, true);

  const studio = resolvePrepaidOffer('studio', 'monthly');
  assert.ok(studio);
  assert.equal(studio.amountCentavos, 69900);
  assert.equal(studio.checkoutEnabled, false);
  assert.equal(SERVER_PLAN_CATALOG.studio.checkoutEnabled, false);

  // Month-end clamping: Jan 31 -> Feb 28 (non-leap year)
  assert.equal(
    calculatePrepaidAccessEndDate('2026-01-31T10:00:00.000Z', 'monthly'),
    '2026-02-28T10:00:00.000Z',
  );
  // Annual: May 1, 2026 -> May 1, 2027
  assert.equal(
    calculatePrepaidAccessEndDate('2026-05-01T10:00:00.000Z', 'annual'),
    '2027-05-01T10:00:00.000Z',
  );
  // 60-day Event Pass
  assert.equal(
    calculatePrepaidAccessEndDate('2026-05-01T00:00:00.000Z', 'one_time_60d'),
    '2026-06-30T00:00:00.000Z',
  );
});
