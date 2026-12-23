import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  recordDeliveryReceipt,
  verifyDeliveryReceiptSignature,
  type DeliveryReceiptInput
} from '#lib/server/delivery.ts';
import { config } from '#lib/server/env.ts';
import { createStaffAdminClient } from '#lib/server/staff.ts';

const headers = { 'cache-control': 'no-store' };
const STATUSES: DeliveryReceiptInput['status'][] = ['accepted', 'delivered', 'failed', 'unknown'];

export const POST: RequestHandler = async ({ request }) => {
  const secret = config.delivery.receiptSecret;

  if (!secret) {
    return json({ error: 'not_configured' }, { status: 503, headers });
  }

  const raw = await request.text();

  if (raw.length > 10_000) {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  const signature = request.headers.get('x-delivery-signature')?.trim() ?? '';

  if (!verifyDeliveryReceiptSignature(raw, signature, secret)) {
    return json({ error: 'invalid_signature' }, { status: 401, headers });
  }

  let body: unknown;

  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  const record = body as Record<string, unknown>;
  const providerRef = typeof record.providerRef === 'string' ? record.providerRef.trim() : '';
  const status = record.status;
  const failureCode = typeof record.failureCode === 'string' ? record.failureCode : undefined;

  if (!providerRef || !STATUSES.includes(status as DeliveryReceiptInput['status'])) {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  const admin = createStaffAdminClient();

  if (!admin) {
    return json({ error: 'unavailable' }, { status: 503, headers });
  }

  const result = await recordDeliveryReceipt(admin, {
    providerRef,
    status: status as DeliveryReceiptInput['status'],
    failureCode
  });

  if (!result.ok) {
    return json(
      { error: result.reason },
      { status: result.reason === 'unknown_reference' ? 404 : 409, headers }
    );
  }

  return json(result, { headers });
};
