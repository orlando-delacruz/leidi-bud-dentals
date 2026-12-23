import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export type DeliveryChannel = 'sms' | 'email';
export type DeliveryLocale = 'en' | 'tl';
export type NotificationStatus =
  'queued' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'unknown' | 'skipped';

export interface DeliveryMessage {
  notificationId: string;
  eventId: string;
  channel: DeliveryChannel;
  destination: string;
  locale: DeliveryLocale;
  attempt: number;
}

export type DeliveryProviderResult =
  | { status: 'accepted'; providerRef: string }
  | { status: 'failed'; failureCode: string }
  | { status: 'unknown'; providerRef?: string };

export interface DeliveryAdapter {
  send(message: DeliveryMessage): Promise<DeliveryProviderResult>;
}

export interface ClosureNoticeRequest {
  eventId: string;
  closureId: string;
  branchId: string;
  actorUserId: string | null;
  appointmentIds: string[];
  channel: DeliveryChannel;
  locale: DeliveryLocale;
}

export interface ClosureNoticeEntry {
  appointmentId: string;
  notificationId: string | null;
  status: NotificationStatus;
}

export type DispatchResult =
  | { status: 'accepted'; providerRef: string }
  | { status: 'delivered'; providerRef: string }
  | { status: 'failed'; failureCode: string }
  | { status: 'unknown'; providerRef: string | null }
  | { status: 'skipped'; reason: 'missing_destination' }
  | { status: 'already_sent'; notificationStatus: NotificationStatus }
  | { status: 'not_found' };

export type RetryResult =
  | { ok: true; status: 'queued' }
  | { ok: false; reason: 'not_found' | 'not_retryable' | 'unknown_outcome' };

export interface DeliveryReceiptInput {
  providerRef: string;
  status: 'accepted' | 'delivered' | 'failed' | 'unknown';
  failureCode?: string;
}

export type ReceiptResult =
  | { ok: true; status: NotificationStatus; changed: boolean }
  | { ok: false; reason: 'unknown_reference' | 'invalid_transition' };

export interface OwnerAlertInput {
  eventId: string;
  recipientRef: string;
  destination: string;
  locale: DeliveryLocale;
}

export function signDeliveryReceipt(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyDeliveryReceiptSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expected = signDeliveryReceipt(payload, secret);
  const received = signature.startsWith('sha256=') ? signature.slice(7) : signature;

  if (!/^[0-9a-f]{64}$/i.test(received)) return false;

  const expectedBuffer = Buffer.from(expected, 'hex');
  const receivedBuffer = Buffer.from(received, 'hex');

  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

interface NotificationRow {
  id: string;
  event_id: string;
  impact_closure_id: string | null;
  impact_appointment_id: string | null;
  channel: DeliveryChannel;
  status: NotificationStatus;
  destination: string | null;
  template_locale: DeliveryLocale;
  attempt_count: number;
  lease_expires_at: string | null;
  provider_ref: string | null;
}

export async function createClosureNotices(
  admin: SupabaseClient,
  input: ClosureNoticeRequest
): Promise<{ entries: ClosureNoticeEntry[] }> {
  const appointmentIds = [...new Set(input.appointmentIds)];

  if (appointmentIds.length === 0) {
    return { entries: [] };
  }

  const { data, error } = await admin.rpc('queue_closure_notices', {
    p_event_id: input.eventId,
    p_closure_id: input.closureId,
    p_branch_id: input.branchId,
    p_actor_user_id: input.actorUserId,
    p_appointment_ids: appointmentIds,
    p_channel: input.channel,
    p_locale: input.locale
  });

  if (error) throw new Error(error.message);

  return {
    entries: (
      (data ?? []) as Array<{
        appointment_id: string;
        notification_id: string | null;
        status: NotificationStatus;
      }>
    ).map((row) => ({
      appointmentId: row.appointment_id,
      notificationId: row.notification_id,
      status: row.status
    }))
  };
}

export async function dispatchNotification(
  admin: SupabaseClient,
  notificationId: string,
  adapter: DeliveryAdapter
): Promise<DispatchResult> {
  const notification = await loadNotification(admin, notificationId);

  if (!notification) return { status: 'not_found' };

  if (notification.status === 'skipped') {
    return { status: 'skipped', reason: 'missing_destination' };
  }

  if (notification.status === 'accepted' || notification.status === 'delivered') {
    return { status: 'already_sent', notificationStatus: notification.status };
  }

  if (notification.status === 'unknown') {
    return { status: 'already_sent', notificationStatus: 'unknown' };
  }

  if (notification.status === 'failed') {
    return { status: 'already_sent', notificationStatus: 'failed' };
  }

  if (notification.status === 'sending') {
    if (
      notification.lease_expires_at &&
      new Date(notification.lease_expires_at).getTime() > Date.now()
    ) {
      return { status: 'already_sent', notificationStatus: 'sending' };
    }

    const reconciled = await admin
      .from('notifications')
      .update({ status: 'unknown', lease_expires_at: null })
      .eq('id', notificationId)
      .eq('status', 'sending')
      .select('id');

    if (reconciled.error) throw new Error(reconciled.error.message);

    return { status: 'unknown', providerRef: null };
  }

  if (!notification.destination) {
    const skipped = await admin
      .from('notifications')
      .update({ status: 'skipped', lease_expires_at: null })
      .eq('id', notificationId)
      .eq('status', 'queued');

    if (skipped.error) throw new Error(skipped.error.message);

    return { status: 'skipped', reason: 'missing_destination' };
  }

  const attempt = notification.attempt_count + 1;
  const lease = new Date(Date.now() + 5 * 60_000).toISOString();

  const claim = await admin
    .from('notifications')
    .update({
      status: 'sending',
      attempt_count: attempt,
      lease_expires_at: lease
    })
    .eq('id', notificationId)
    .eq('status', 'queued')
    .eq('attempt_count', notification.attempt_count)
    .select('id')
    .maybeSingle();

  if (claim.error) throw new Error(claim.error.message);

  if (!claim.data) {
    const current = await loadNotification(admin, notificationId);
    if (!current) return { status: 'not_found' };
    if (current.status === 'unknown') {
      return { status: 'already_sent', notificationStatus: 'unknown' };
    }
    return { status: 'already_sent', notificationStatus: current.status };
  }

  let result: DeliveryProviderResult;

  try {
    result = await adapter.send({
      notificationId,
      eventId: notification.event_id,
      channel: notification.channel,
      destination: notification.destination,
      locale: notification.template_locale,
      attempt
    });
  } catch {
    result = { status: 'unknown' };
  }

  if (result.status === 'accepted') {
    const updated = await admin
      .from('notifications')
      .update({
        status: 'accepted',
        provider_ref: result.providerRef,
        lease_expires_at: null,
        failure_code: null
      })
      .eq('id', notificationId)
      .eq('status', 'sending');

    if (updated.error) throw new Error(updated.error.message);

    return { status: 'accepted', providerRef: result.providerRef };
  }

  if (result.status === 'failed') {
    const failureCode = result.failureCode.trim() || 'provider_failed';

    const updated = await admin
      .from('notifications')
      .update({
        status: 'failed',
        failure_code: failureCode,
        lease_expires_at: null,
        attempt_due_at: new Date().toISOString()
      })
      .eq('id', notificationId)
      .eq('status', 'sending');

    if (updated.error) throw new Error(updated.error.message);

    return { status: 'failed', failureCode };
  }

  const providerRef = result.providerRef ?? null;

  const updated = await admin
    .from('notifications')
    .update({
      status: 'unknown',
      provider_ref: providerRef,
      lease_expires_at: null
    })
    .eq('id', notificationId)
    .eq('status', 'sending');

  if (updated.error) throw new Error(updated.error.message);

  return { status: 'unknown', providerRef };
}

export async function retryNotification(
  admin: SupabaseClient,
  notificationId: string
): Promise<RetryResult> {
  const notification = await loadNotification(admin, notificationId);

  if (!notification) return { ok: false, reason: 'not_found' };

  if (notification.status === 'unknown') {
    return { ok: false, reason: 'unknown_outcome' };
  }

  if (notification.status !== 'failed') {
    return { ok: false, reason: 'not_retryable' };
  }

  const updated = await admin
    .from('notifications')
    .update({
      status: 'queued',
      failure_code: null,
      lease_expires_at: null,
      attempt_due_at: new Date().toISOString()
    })
    .eq('id', notificationId)
    .eq('status', 'failed')
    .select('id')
    .maybeSingle();

  if (updated.error) throw new Error(updated.error.message);

  return updated.data ? { ok: true, status: 'queued' } : { ok: false, reason: 'not_retryable' };
}

export async function recordDeliveryReceipt(
  admin: SupabaseClient,
  input: DeliveryReceiptInput
): Promise<ReceiptResult> {
  const providerRef = input.providerRef.trim();

  if (!providerRef) return { ok: false, reason: 'unknown_reference' };

  const found = await admin
    .from('notifications')
    .select('id, status, provider_ref')
    .eq('provider_ref', providerRef);

  if (found.error) throw new Error(found.error.message);

  const rows = found.data ?? [];

  if (rows.length === 0) return { ok: false, reason: 'unknown_reference' };
  if (rows.length > 1) return { ok: false, reason: 'invalid_transition' };

  const notification = rows[0] as { id: string; status: NotificationStatus };

  if (notification.status === input.status) {
    return { ok: true, status: notification.status, changed: false };
  }

  if (notification.status === 'delivered') {
    return { ok: false, reason: 'invalid_transition' };
  }

  const failureCode =
    input.status === 'failed' ? input.failureCode?.trim() || 'provider_failed' : null;

  const update: Record<string, unknown> = {
    status: input.status,
    provider_ref: providerRef
  };

  if (input.status === 'failed') update.failure_code = failureCode;
  if (input.status === 'unknown') update.lease_expires_at = null;
  if (input.status === 'accepted' || input.status === 'delivered') {
    update.lease_expires_at = null;
    update.failure_code = null;
  }

  const updated = await admin
    .from('notifications')
    .update(update)
    .eq('id', notification.id)
    .eq('status', notification.status)
    .select('status')
    .maybeSingle();

  if (updated.error) {
    if (updated.error.code === '23514' || updated.error.code === '23P01') {
      return { ok: false, reason: 'invalid_transition' };
    }
    throw new Error(updated.error.message);
  }

  if (!updated.data) return { ok: false, reason: 'invalid_transition' };

  return { ok: true, status: input.status, changed: true };
}

export async function queueOwnerAlert(
  admin: SupabaseClient,
  input: OwnerAlertInput
): Promise<{ id: string; created: boolean }> {
  const existing = await admin
    .from('notifications')
    .select('id')
    .eq('event_id', input.eventId)
    .eq('audience', 'owner')
    .eq('channel', 'sms')
    .limit(1)
    .maybeSingle();

  if (existing.error) throw new Error(existing.error.message);

  if (existing.data?.id) {
    return { id: existing.data.id as string, created: false };
  }

  const id = randomUUID();
  const inserted = await admin
    .from('notifications')
    .insert({
      id,
      event_id: input.eventId,
      audience: 'owner',
      channel: 'sms',
      status: 'queued',
      recipient_ref: input.recipientRef,
      destination: input.destination,
      template_locale: input.locale,
      attempt_count: 0,
      attempt_due_at: new Date().toISOString()
    })
    .select('id')
    .maybeSingle();

  if (inserted.error) {
    if (inserted.error.code === '23505') {
      const raced = await admin
        .from('notifications')
        .select('id')
        .eq('event_id', input.eventId)
        .eq('audience', 'owner')
        .eq('channel', 'sms')
        .limit(1)
        .maybeSingle();

      if (raced.error) throw new Error(inserted.error.message);
      if (raced.data?.id) {
        return { id: raced.data.id as string, created: false };
      }
    }

    throw new Error(inserted.error.message);
  }

  return { id: (inserted.data?.id as string) ?? id, created: true };
}

async function loadNotification(
  admin: SupabaseClient,
  notificationId: string
): Promise<NotificationRow | null> {
  const { data, error } = await admin
    .from('notifications')
    .select(
      'id, event_id, impact_closure_id, impact_appointment_id, channel, status, destination, template_locale, attempt_count, lease_expires_at, provider_ref'
    )
    .eq('id', notificationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as NotificationRow | null) ?? null;
}
