import type { SupabaseClient } from '@supabase/supabase-js';
import type { MessageLocale, UpdateKind } from '#lib/features/messages/templates.ts';
import {
  dispatchNotification,
  retryNotification,
  type DeliveryAdapter,
  type DeliveryChannel,
  type NotificationStatus
} from '#lib/server/delivery.ts';

export interface UpdateDelivery {
  notificationId: string;
  channel: DeliveryChannel;
  status: NotificationStatus;
}

export interface PatientUpdate {
  appointmentId: string;
  /** The change this update reports. A later change gets its own update. */
  eventId: string;
  kind: UpdateKind;
  deliveries: UpdateDelivery[];
}

const OPERATIONS: Record<string, UpdateKind> = {
  'appointment.created': 'confirmed',
  'appointment.confirmed': 'confirmed',
  'appointment.declined': 'declined',
  'appointment.cancelled': 'cancelled',
  'appointment.rescheduled': 'rescheduled'
};

const VALID_STATUS: Record<UpdateKind, string[]> = {
  confirmed: ['confirmed'],
  declined: ['declined'],
  cancelled: ['cancelled'],
  rescheduled: ['pending', 'confirmed'],
  reopened: ['pending', 'confirmed']
};

/** The latest change of each visit that the patient can be told about. */
export async function loadPatientUpdates(
  admin: SupabaseClient,
  visits: Array<{ id: string; status: string }>
): Promise<Record<string, PatientUpdate>> {
  if (visits.length === 0) return {};

  const { data, error } = await admin
    .from('audit_events')
    .select('id, operation, subject_id')
    .in(
      'subject_id',
      visits.map((visit) => visit.id)
    )
    .in('operation', Object.keys(OPERATIONS))
    .order('occurred_at', { ascending: false });

  if (error) return {};

  const status = new Map(visits.map((visit) => [visit.id, visit.status]));
  const seen = new Set<string>();
  const updates: PatientUpdate[] = [];

  for (const row of (data ?? []) as Array<{ id: string; operation: string; subject_id: string }>) {
    if (seen.has(row.subject_id)) continue;
    seen.add(row.subject_id);

    const kind = OPERATIONS[row.operation]!;

    if (VALID_STATUS[kind].includes(status.get(row.subject_id) ?? '')) {
      updates.push({ appointmentId: row.subject_id, eventId: row.id, kind, deliveries: [] });
    }
  }

  return withDeliveries(admin, updates);
}

/** Patients who were told about a closure of this date and still hold a visit on it. */
export async function loadReopeningUpdates(
  admin: SupabaseClient,
  branchId: string,
  date: string,
  visits: Array<{ id: string; status: string }>
): Promise<Record<string, PatientUpdate>> {
  if (visits.length === 0) return {};

  const [recipients, closure] = await Promise.all([
    admin
      .from('reopening_recipients')
      .select('event_id, appointment_id, audit_events(occurred_at)')
      .eq('branch_id', branchId)
      .eq('local_date', date)
      .in(
        'appointment_id',
        visits.map((visit) => visit.id)
      ),
    admin.from('closures').select('id').eq('branch_id', branchId).eq('local_date', date)
  ]);

  // A date closed again has nothing to announce.
  if (recipients.error || closure.error || (closure.data ?? []).length > 0) return {};

  const rows = (recipients.data ?? []) as unknown as Array<{
    event_id: string;
    appointment_id: string;
    audit_events: { occurred_at: string } | null;
  }>;
  rows.sort((a, b) =>
    (b.audit_events?.occurred_at ?? '').localeCompare(a.audit_events?.occurred_at ?? '')
  );

  const open = new Set(
    visits.filter((visit) => VALID_STATUS.reopened.includes(visit.status)).map((visit) => visit.id)
  );
  const updates = new Map<string, PatientUpdate>();

  for (const row of rows) {
    if (!open.has(row.appointment_id) || updates.has(row.appointment_id)) continue;

    updates.set(row.appointment_id, {
      appointmentId: row.appointment_id,
      eventId: row.event_id,
      kind: 'reopened',
      deliveries: []
    });
  }

  return withDeliveries(admin, [...updates.values()]);
}

async function withDeliveries(
  admin: SupabaseClient,
  updates: PatientUpdate[]
): Promise<Record<string, PatientUpdate>> {
  const result = Object.fromEntries(updates.map((update) => [update.appointmentId, update]));
  if (updates.length === 0) return result;

  const { data, error } = await admin
    .from('notifications')
    .select('id, event_id, recipient_ref, channel, status')
    .eq('audience', 'patient')
    .in(
      'event_id',
      updates.map((update) => update.eventId)
    );

  // Without the results, offering to send could repeat a message.
  if (error) return {};

  for (const row of (data ?? []) as Array<{
    id: string;
    event_id: string;
    recipient_ref: string;
    channel: DeliveryChannel;
    status: NotificationStatus;
  }>) {
    const update = result[row.recipient_ref];

    if (update?.eventId === row.event_id) {
      update.deliveries.push({ notificationId: row.id, channel: row.channel, status: row.status });
    }
  }

  return result;
}

/** Queues and sends one update on one channel. Sending it again does nothing. */
export async function sendPatientUpdate(
  admin: SupabaseClient,
  adapter: DeliveryAdapter,
  input: {
    update: PatientUpdate;
    channel: DeliveryChannel;
    locale: MessageLocale;
    phone: string | null;
    email: string | null;
  }
): Promise<boolean> {
  const { update, channel, locale } = input;
  const destination = (channel === 'sms' ? input.phone : input.email)?.trim() || null;

  const inserted = await admin.from('notifications').insert({
    event_id: update.eventId,
    audience: 'patient',
    channel,
    status: destination ? 'queued' : 'skipped',
    recipient_ref: update.appointmentId,
    destination,
    template_locale: locale,
    attempt_due_at: destination ? new Date().toISOString() : null
  });

  // 23505: this update already exists on this channel.
  if (inserted.error && inserted.error.code !== '23505') return false;

  const queued = await admin
    .from('notifications')
    .select('id')
    .eq('event_id', update.eventId)
    .eq('recipient_ref', update.appointmentId)
    .eq('channel', channel)
    .eq('status', 'queued')
    .maybeSingle();

  if (queued.error) return false;
  if (queued.data) await dispatchNotification(admin, queued.data.id as string, adapter);

  return true;
}

/** Sends a known failure again. */
export async function retryPatientUpdate(
  admin: SupabaseClient,
  adapter: DeliveryAdapter,
  update: PatientUpdate,
  notificationId: string
): Promise<boolean> {
  if (!update.deliveries.some((delivery) => delivery.notificationId === notificationId)) {
    return false;
  }

  const retried = await retryNotification(admin, notificationId);
  if (!retried.ok) return false;

  await dispatchNotification(admin, notificationId, adapter);
  return true;
}
