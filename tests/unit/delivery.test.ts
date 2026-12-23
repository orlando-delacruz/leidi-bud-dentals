import { describe, expect, it } from 'vitest';
import {
  signDeliveryReceipt,
  verifyDeliveryReceiptSignature,
  type DeliveryMessage
} from '#lib/server/delivery.ts';
import {
  createSimulatedDeliveryAdapter,
  SIMULATED_FAILED_ONCE_DESTINATION,
  SIMULATED_UNKNOWN_DESTINATION
} from '#lib/server/simulated-delivery.ts';

describe('delivery receipt signatures', () => {
  it('accepts the matching signature with or without the sha256 prefix', () => {
    const payload = '{"providerRef":"message-1","status":"delivered"}';
    const secret = 'receipt-secret';
    const signature = signDeliveryReceipt(payload, secret);

    expect(verifyDeliveryReceiptSignature(payload, signature, secret)).toBe(true);
    expect(verifyDeliveryReceiptSignature(payload, `sha256=${signature}`, secret)).toBe(true);
  });

  it('rejects a changed payload, wrong secret, or malformed signature', () => {
    const payload = '{"providerRef":"message-1","status":"delivered"}';
    const secret = 'receipt-secret';
    const signature = signDeliveryReceipt(payload, secret);

    expect(verifyDeliveryReceiptSignature(`${payload} `, signature, secret)).toBe(false);
    expect(verifyDeliveryReceiptSignature(payload, signature, 'other-secret')).toBe(false);
    expect(verifyDeliveryReceiptSignature(payload, 'not-a-signature', secret)).toBe(false);
  });
});

describe('simulated delivery adapter', () => {
  const base: DeliveryMessage = {
    notificationId: '00000000-0000-4000-8000-000000000001',
    eventId: '00000000-0000-4000-8000-000000000002',
    channel: 'sms',
    destination: '+639000000701',
    locale: 'en',
    attempt: 1
  };

  it('accepts an ordinary SMS with a unique provider reference', async () => {
    const adapter = createSimulatedDeliveryAdapter();
    const result = await adapter.send(base);

    expect(result.status).toBe('accepted');
    if (result.status === 'accepted') {
      expect(result.providerRef).toContain(base.notificationId);
      expect(result.providerRef).toContain('1');
    }
  });

  it('fails the first attempt once and accepts the retry', async () => {
    const adapter = createSimulatedDeliveryAdapter();
    const first = await adapter.send({
      ...base,
      destination: SIMULATED_FAILED_ONCE_DESTINATION
    });

    expect(first).toEqual({
      status: 'failed',
      failureCode: 'simulated_provider_timeout'
    });

    const retry = await adapter.send({
      ...base,
      destination: SIMULATED_FAILED_ONCE_DESTINATION,
      attempt: 2
    });

    expect(retry.status).toBe('accepted');
  });

  it('reports an uncertain outcome with a reconciliation reference', async () => {
    const adapter = createSimulatedDeliveryAdapter();
    const result = await adapter.send({
      ...base,
      destination: SIMULATED_UNKNOWN_DESTINATION
    });

    expect(result.status).toBe('unknown');
    if (result.status === 'unknown') {
      expect(result.providerRef).toContain(base.notificationId);
    }
  });
});
