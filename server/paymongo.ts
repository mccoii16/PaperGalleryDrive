import crypto from 'node:crypto';
import type { PayMongoMode } from '../src/types/gallery.js';

export interface PayMongoConfigStatus {
  mode: PayMongoMode;
  configured: boolean;
  webhookConfigured: boolean;
  paymentMethods: string[];
  missingEnvVars: string[];
}

export interface CreateCheckoutSessionInput {
  orderId: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  packageId: string;
  billingPeriod: string;
  galleryId?: string;
  lineItemName: string;
  lineItemDescription: string;
  amountCentavos: number;
  currency: 'PHP';
  successUrl: string;
  cancelUrl: string;
  referenceNumber: string;
}

export interface CreatedCheckoutSession {
  checkoutSessionId: string;
  checkoutUrl: string;
  mode: PayMongoMode;
  paymentMethods: string[];
}

export interface RetrievedCheckoutSession {
  checkoutSessionId: string;
  livemode: boolean;
  status: string;
  paymentStatus: 'paid' | 'unpaid' | 'expired' | 'failed';
  paymentId: string | null;
  amountCentavos: number | null;
  currency: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  metadata: Record<string, string>;
}

export interface ParsedPayMongoWebhookEvent {
  eventId: string;
  eventType: string;
  livemode: boolean;
  checkoutSessionId: string | null;
  paymentId: string | null;
  orderId: string | null;
  amountCentavos: number | null;
  currency: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  metadata: Record<string, string>;
  outcome: 'paid' | 'failed' | 'ignored';
}

export interface PayMongoAdapter {
  getConfigStatus(): PayMongoConfigStatus;
  getWebhookSecretForActiveMode(): string | null;
  createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CreatedCheckoutSession>;
  retrieveCheckoutSession(checkoutSessionId: string): Promise<RetrievedCheckoutSession>;
}

const DEFAULT_PAYMENT_METHODS = ['gcash', 'paymaya', 'card', 'qrph', 'grab_pay'];
const ALLOWED_PAYMENT_METHODS = new Set([
  'gcash',
  'paymaya',
  'card',
  'qrph',
  'grab_pay',
  'dob',
  'dob_ubp',
  'billease',
  'brankas_bdo',
  'brankas_landbank',
  'brankas_metrobank',
]);

export function resolvePayMongoMode(): PayMongoMode {
  const raw = (process.env.PAYMONGO_MODE || 'test').trim().toLowerCase();
  return raw === 'live' ? 'live' : 'test';
}

export function resolvePayMongoPaymentMethods(): string[] {
  const raw = (process.env.PAYMONGO_PAYMENT_METHODS || '').trim();
  if (!raw) return [...DEFAULT_PAYMENT_METHODS];
  const parsed = raw
    .split(',')
    .map((m) => m.trim().toLowerCase())
    .filter((m) => ALLOWED_PAYMENT_METHODS.has(m));
  return parsed.length > 0 ? parsed : [...DEFAULT_PAYMENT_METHODS];
}

export function getPayMongoEnvCredentials(mode: PayMongoMode = resolvePayMongoMode()): {
  mode: PayMongoMode;
  secretKey: string | null;
  webhookSecret: string | null;
  missingEnvVars: string[];
} {
  const secretVar = mode === 'live' ? 'PAYMONGO_LIVE_SECRET_KEY' : 'PAYMONGO_TEST_SECRET_KEY';
  const webhookVar = mode === 'live' ? 'PAYMONGO_LIVE_WEBHOOK_SECRET' : 'PAYMONGO_TEST_WEBHOOK_SECRET';

  const secretKey = (process.env[secretVar] || '').trim() || null;
  const webhookSecret = (process.env[webhookVar] || '').trim() || null;

  const missingEnvVars: string[] = [];
  if (!secretKey) missingEnvVars.push(secretVar);
  if (!webhookSecret) missingEnvVars.push(webhookVar);

  // Guard against accidentally putting a live key in test mode or vice versa
  if (secretKey) {
    if (mode === 'test' && secretKey.startsWith('sk_live_')) {
      throw new Error('PAYMONGO_TEST_SECRET_KEY cannot contain a live key while PAYMONGO_MODE=test.');
    }
    if (mode === 'live' && secretKey.startsWith('sk_test_')) {
      throw new Error('PAYMONGO_LIVE_SECRET_KEY cannot contain a test key while PAYMONGO_MODE=live.');
    }
  }

  return { mode, secretKey, webhookSecret, missingEnvVars };
}

/**
 * Verifies the `Paymongo-Signature` header (`t=<ts>,te=<test_sig>,li=<live_sig>`)
 * using HMAC-SHA256 over `${timestamp}.${rawBody}` with constant-time comparison.
 */
export function verifyPayMongoSignature(params: {
  signatureHeader: string | undefined | null;
  rawBody: string;
  webhookSecret: string;
  mode: PayMongoMode;
  nowEpochSeconds?: number;
  toleranceSeconds?: number;
}): { ok: true; timestamp: number } | { ok: false; reason: string } {
  const { signatureHeader, rawBody, webhookSecret, mode } = params;
  const toleranceSeconds =
    typeof params.toleranceSeconds === 'number' && params.toleranceSeconds > 0
      ? params.toleranceSeconds
      : 300;
  const nowSec =
    typeof params.nowEpochSeconds === 'number'
      ? params.nowEpochSeconds
      : Math.floor(Date.now() / 1000);

  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { ok: false, reason: 'Missing Paymongo-Signature header.' };
  }
  if (!webhookSecret) {
    return { ok: false, reason: 'PayMongo webhook secret is not configured.' };
  }

  const parts = new Map<string, string>();
  for (const segment of signatureHeader.split(',')) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = segment.slice(0, eqIdx).trim();
    const val = segment.slice(eqIdx + 1).trim();
    if (key) parts.set(key, val);
  }

  const timestampStr = parts.get('t') || '';
  const timestamp = Number.parseInt(timestampStr, 10);
  if (!timestampStr || !Number.isFinite(timestamp) || timestamp <= 0) {
    return { ok: false, reason: 'Malformed timestamp in Paymongo-Signature header.' };
  }

  if (Math.abs(nowSec - timestamp) > toleranceSeconds) {
    return { ok: false, reason: 'Webhook signature timestamp is outside the allowed tolerance window.' };
  }

  const expectedSigKey = mode === 'live' ? 'li' : 'te';
  const providedSigHex = parts.get(expectedSigKey) || '';
  if (!providedSigHex || !/^[0-9a-f]+$/i.test(providedSigHex)) {
    return {
      ok: false,
      reason: `Missing ${expectedSigKey} signature for PayMongo ${mode} mode.`,
    };
  }

  const computedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestampStr}.${rawBody}`, 'utf8')
    .digest('hex');

  const providedBuf = Buffer.from(providedSigHex.toLowerCase(), 'utf8');
  const computedBuf = Buffer.from(computedHex.toLowerCase(), 'utf8');

  if (providedBuf.length !== computedBuf.length) {
    return { ok: false, reason: 'Webhook signature verification failed.' };
  }

  if (!crypto.timingSafeEqual(providedBuf, computedBuf)) {
    return { ok: false, reason: 'Webhook signature verification failed.' };
  }

  return { ok: true, timestamp };
}

/**
 * Helper to generate a valid Paymongo-Signature header for unit & integration tests.
 */
export function buildPayMongoSignatureHeader(params: {
  rawBody: string;
  webhookSecret: string;
  mode: PayMongoMode;
  timestampSeconds?: number;
}): string {
  const ts = params.timestampSeconds ?? Math.floor(Date.now() / 1000);
  const sig = crypto
    .createHmac('sha256', params.webhookSecret)
    .update(`${ts}.${params.rawBody}`, 'utf8')
    .digest('hex');
  return params.mode === 'live' ? `t=${ts},te=,li=${sig}` : `t=${ts},te=${sig},li=`;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function normalizeStringMetadata(raw: unknown): Record<string, string> {
  const rec = asRecord(raw);
  if (!rec) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (v !== undefined && v !== null) {
      out[k] = String(v);
    }
  }
  return out;
}

/**
 * Parses PayMongo webhook JSON payloads (`checkout_session.payment.paid`, `payment.paid`, `payment.failed`).
 */
export function parsePayMongoWebhookEvent(payload: unknown): ParsedPayMongoWebhookEvent | null {
  const root = asRecord(payload);
  const eventData = asRecord(root?.data);
  const eventAttrs = asRecord(eventData?.attributes);
  if (!eventData || !eventAttrs) return null;

  const eventId = typeof eventData.id === 'string' ? eventData.id : '';
  const eventType = typeof eventAttrs.type === 'string' ? eventAttrs.type : '';
  const livemode = Boolean(eventAttrs.livemode);
  const resource = asRecord(eventAttrs.data);
  const resourceAttrs = asRecord(resource?.attributes);

  if (!eventId || !eventType || !resource || !resourceAttrs) return null;

  if (eventType === 'checkout_session.payment.paid') {
    const checkoutSessionId = typeof resource.id === 'string' ? resource.id : null;
    const metadata = normalizeStringMetadata(resourceAttrs.metadata);
    const payments = Array.isArray(resourceAttrs.payments) ? resourceAttrs.payments : [];
    const firstPaid =
      payments
        .map((p) => asRecord(p))
        .find((p) => {
          const attrs = asRecord(p?.attributes);
          return attrs?.status === 'paid';
        }) || asRecord(payments[0]);

    const firstPaidAttrs = asRecord(firstPaid?.attributes);
    const sourceRec = asRecord(firstPaidAttrs?.source);
    const lineItems = Array.isArray(resourceAttrs.line_items) ? resourceAttrs.line_items : [];
    const firstLineItem = asRecord(lineItems[0]);

    const amountCentavos =
      typeof firstPaidAttrs?.amount === 'number'
        ? firstPaidAttrs.amount
        : typeof firstLineItem?.amount === 'number'
          ? firstLineItem.amount
          : null;
    const currency =
      typeof firstPaidAttrs?.currency === 'string'
        ? firstPaidAttrs.currency.toUpperCase()
        : typeof firstLineItem?.currency === 'string'
          ? firstLineItem.currency.toUpperCase()
          : null;
    const paymentId = typeof firstPaid?.id === 'string' ? firstPaid.id : null;
    const paymentMethod =
      typeof sourceRec?.type === 'string'
        ? sourceRec.type
        : typeof resourceAttrs.payment_method_used === 'string'
          ? resourceAttrs.payment_method_used
          : null;
    const paidAtUnix = typeof firstPaidAttrs?.paid_at === 'number' ? firstPaidAttrs.paid_at : null;

    return {
      eventId,
      eventType,
      livemode,
      checkoutSessionId,
      paymentId,
      orderId: metadata.order_id || (typeof resourceAttrs.reference_number === 'string' ? resourceAttrs.reference_number : null),
      amountCentavos,
      currency,
      paymentMethod,
      paidAt: paidAtUnix ? new Date(paidAtUnix * 1000).toISOString() : new Date().toISOString(),
      metadata,
      outcome: 'paid',
    };
  }

  if (eventType === 'payment.paid' || eventType === 'payment.failed') {
    const paymentId = typeof resource.id === 'string' ? resource.id : null;
    const metadata = normalizeStringMetadata(resourceAttrs.metadata);
    const sourceRec = asRecord(resourceAttrs.source);
    const amountCentavos = typeof resourceAttrs.amount === 'number' ? resourceAttrs.amount : null;
    const currency =
      typeof resourceAttrs.currency === 'string' ? resourceAttrs.currency.toUpperCase() : null;
    const paymentMethod = typeof sourceRec?.type === 'string' ? sourceRec.type : null;
    const paidAtUnix = typeof resourceAttrs.paid_at === 'number' ? resourceAttrs.paid_at : null;

    return {
      eventId,
      eventType,
      livemode,
      checkoutSessionId: metadata.checkout_session_id || null,
      paymentId,
      orderId: metadata.order_id || null,
      amountCentavos,
      currency,
      paymentMethod,
      paidAt: paidAtUnix ? new Date(paidAtUnix * 1000).toISOString() : null,
      metadata,
      outcome: eventType === 'payment.paid' ? 'paid' : 'failed',
    };
  }

  return {
    eventId,
    eventType,
    livemode,
    checkoutSessionId: typeof resource.id === 'string' ? resource.id : null,
    paymentId: null,
    orderId: normalizeStringMetadata(resourceAttrs.metadata).order_id || null,
    amountCentavos: null,
    currency: null,
    paymentMethod: null,
    paidAt: null,
    metadata: normalizeStringMetadata(resourceAttrs.metadata),
    outcome: 'ignored',
  };
}

/**
 * Parses PayMongo GET /v1/checkout_sessions/:id responses for delayed-webhook reconciliation.
 */
export function parsePayMongoCheckoutSessionResponse(
  payload: unknown,
): RetrievedCheckoutSession | null {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const attrs = asRecord(data?.attributes);
  if (!data || !attrs || typeof data.id !== 'string') return null;

  const metadata = normalizeStringMetadata(attrs.metadata);
  const payments = Array.isArray(attrs.payments) ? attrs.payments : [];
  const paidPayment = payments
    .map((p) => asRecord(p))
    .find((p) => asRecord(p?.attributes)?.status === 'paid');
  const failedPayment = payments
    .map((p) => asRecord(p))
    .find((p) => asRecord(p?.attributes)?.status === 'failed');

  const status = typeof attrs.status === 'string' ? attrs.status.toLowerCase() : 'active';
  let paymentStatus: RetrievedCheckoutSession['paymentStatus'] = 'unpaid';
  if (paidPayment || attrs.payment_intent && asRecord(asRecord(attrs.payment_intent)?.attributes)?.status === 'succeeded') {
    paymentStatus = 'paid';
  } else if (status === 'expired') {
    paymentStatus = 'expired';
  } else if (failedPayment) {
    paymentStatus = 'failed';
  }

  const paidAttrs = asRecord(paidPayment?.attributes);
  const sourceRec = asRecord(paidAttrs?.source);
  const paidAtUnix = typeof paidAttrs?.paid_at === 'number' ? paidAttrs.paid_at : null;

  return {
    checkoutSessionId: data.id,
    livemode: Boolean(attrs.livemode),
    status,
    paymentStatus,
    paymentId: typeof paidPayment?.id === 'string' ? paidPayment.id : null,
    amountCentavos: typeof paidAttrs?.amount === 'number' ? paidAttrs.amount : null,
    currency: typeof paidAttrs?.currency === 'string' ? paidAttrs.currency.toUpperCase() : null,
    paymentMethod:
      typeof sourceRec?.type === 'string'
        ? sourceRec.type
        : typeof attrs.payment_method_used === 'string'
          ? attrs.payment_method_used
          : null,
    paidAt: paidAtUnix ? new Date(paidAtUnix * 1000).toISOString() : null,
    metadata,
  };
}

export function createEnvPayMongoAdapter(): PayMongoAdapter {
  const API_BASE = 'https://api.paymongo.com/v1';

  return {
    getConfigStatus(): PayMongoConfigStatus {
      const mode = resolvePayMongoMode();
      const paymentMethods = resolvePayMongoPaymentMethods();
      try {
        const creds = getPayMongoEnvCredentials(mode);
        return {
          mode,
          configured: Boolean(creds.secretKey),
          webhookConfigured: Boolean(creds.webhookSecret),
          paymentMethods,
          missingEnvVars: creds.missingEnvVars,
        };
      } catch {
        return {
          mode,
          configured: false,
          webhookConfigured: false,
          paymentMethods,
          missingEnvVars:
            mode === 'live'
              ? ['PAYMONGO_LIVE_SECRET_KEY', 'PAYMONGO_LIVE_WEBHOOK_SECRET']
              : ['PAYMONGO_TEST_SECRET_KEY', 'PAYMONGO_TEST_WEBHOOK_SECRET'],
        };
      }
    },

    getWebhookSecretForActiveMode(): string | null {
      const mode = resolvePayMongoMode();
      return getPayMongoEnvCredentials(mode).webhookSecret;
    },

    async createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CreatedCheckoutSession> {
      const mode = resolvePayMongoMode();
      const creds = getPayMongoEnvCredentials(mode);
      if (!creds.secretKey) {
        throw new Error(
          `PayMongo ${mode} checkout is not configured on the server. Set ${
            mode === 'live' ? 'PAYMONGO_LIVE_SECRET_KEY' : 'PAYMONGO_TEST_SECRET_KEY'
          } in your server environment.`,
        );
      }

      const paymentMethods = resolvePayMongoPaymentMethods();
      const authHeader = `Basic ${Buffer.from(`${creds.secretKey}:`, 'utf8').toString('base64')}`;

      const metadata: Record<string, string> = {
        order_id: input.orderId,
        workspace_owner_uid: input.ownerUid,
        package_id: input.packageId,
        billing_period: input.billingPeriod,
        mode,
      };
      if (input.galleryId) {
        metadata.gallery_id = input.galleryId;
      }

      const body = {
        data: {
          attributes: {
            billing: {
              name: input.ownerName || 'Piclaya Photographer',
              email: input.ownerEmail,
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            description: input.lineItemDescription,
            line_items: [
              {
                currency: input.currency,
                amount: input.amountCentavos,
                description: input.lineItemDescription,
                name: input.lineItemName,
                quantity: 1,
              },
            ],
            payment_method_types: paymentMethods,
            reference_number: input.referenceNumber,
            success_url: input.successUrl,
            cancel_url: input.cancelUrl,
            metadata,
          },
        },
      };

      const res = await fetch(`${API_BASE}/checkout_sessions`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
      });

      const json = (await res.json().catch(() => ({}))) as {
        data?: { id?: string; attributes?: { checkout_url?: string } };
        errors?: Array<{ detail?: string; code?: string }>;
      };

      if (!res.ok || !json.data?.id || !json.data.attributes?.checkout_url) {
        const detail = json.errors?.[0]?.detail || `PayMongo checkout creation failed (${res.status}).`;
        throw new Error(detail);
      }

      return {
        checkoutSessionId: json.data.id,
        checkoutUrl: json.data.attributes.checkout_url,
        mode,
        paymentMethods,
      };
    },

    async retrieveCheckoutSession(checkoutSessionId: string): Promise<RetrievedCheckoutSession> {
      const mode = resolvePayMongoMode();
      const creds = getPayMongoEnvCredentials(mode);
      if (!creds.secretKey) {
        throw new Error(`PayMongo ${mode} secret key is not configured.`);
      }

      const authHeader = `Basic ${Buffer.from(`${creds.secretKey}:`, 'utf8').toString('base64')}`;
      const res = await fetch(
        `${API_BASE}/checkout_sessions/${encodeURIComponent(checkoutSessionId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: authHeader,
            Accept: 'application/json',
          },
        },
      );

      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        throw new Error(`Unable to retrieve PayMongo checkout session (${res.status}).`);
      }

      const parsed = parsePayMongoCheckoutSessionResponse(json);
      if (!parsed) {
        throw new Error('Unexpected PayMongo checkout session payload.');
      }
      return parsed;
    },
  };
}
