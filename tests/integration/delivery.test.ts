import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cleanupClosureClinic,
  resetClosureClinic,
  type ClosureClinicFixture
} from '../helpers/closure-clinic.ts';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';
import { addDays, localSlot, todayInManila } from '../helpers/time.ts';
import {
  createClosureNotices,
  dispatchNotification,
  queueOwnerAlert,
  recordDeliveryReceipt,
  retryNotification,
  type DeliveryAdapter,
  type DeliveryMessage
} from '#lib/server/delivery.ts';
import {
  createSimulatedDeliveryAdapter,
  SIMULATED_FAILED_ONCE_DESTINATION
} from '#lib/server/simulated-delivery.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;
const ownerPrefix = 't025-delivery-';
const ownerPassword = 'test-password-123';

interface ClosureSetup {
  closureId: string;
  eventId: string;
}

describeDb('delivery integration', () => {
  let admin!: SupabaseClient;
  let owner!: SupabaseClient;
  let fixture!: ClosureClinicFixture;

  async function makeClosure(date: string, appointmentIds: string[]): Promise<ClosureSetup> {
    const closureId = randomUUID();

    const closure = await admin.from('closures').insert({
      id: closureId,
      branch_id: fixture.clinicA.branchId,
      local_date: date
    });

    if (closure.error) throw new Error(closure.error.message);

    if (appointmentIds.length > 0) {
      const impacts = await admin.from('closure_impacts').insert(
        appointmentIds.map((appointmentId) => ({
          closure_id: closureId,
          appointment_id: appointmentId
        }))
      );

      if (impacts.error) throw new Error(impacts.error.message);
    }

    return { closureId, eventId: await makeEvent(closureId) };
  }

  async function makeEvent(closureId: string): Promise<string> {
    const eventId = randomUUID();
    const event = await admin.from('audit_events').insert({
      id: eventId,
      branch_id: fixture.clinicA.branchId,
      actor_user_id: null,
      actor_kind: 'system',
      operation: 'closure.notice',
      subject_id: closureId
    });

    if (event.error) throw new Error(event.error.message);
    return eventId;
  }

  function appointmentRow(
    id: string,
    date: string,
    hour: number,
    status: 'pending' | 'confirmed' | 'cancelled',
    phone: string
  ) {
    return {
      id,
      branch_id: fixture.clinicA.branchId,
      service_id: fixture.clinicA.serviceId,
      status,
      starts_at: localSlot(date, hour),
      ends_at: localSlot(date, hour, 40),
      patient_name: `Delivery ${status}`,
      patient_phone: phone,
      patient_email: null,
      source: status === 'pending' ? 'guest' : 'staff'
    };
  }

  function countingAdapter(
    adapter: DeliveryAdapter
  ): DeliveryAdapter & { sent: DeliveryMessage[] } {
    const sent: DeliveryMessage[] = [];

    return {
      sent,
      async send(message) {
        sent.push(message);
        return adapter.send(message);
      }
    };
  }

  beforeAll(async () => {
    admin = createAdminClient();
    fixture = await resetClosureClinic(admin);

    const created = await createStaffUser(admin, {
      email: `${ownerPrefix}owner@example.test`,
      password: ownerPassword,
      role: 'owner'
    });

    owner = createAnonClient();
    const signedIn = await owner.auth.signInWithPassword({
      email: created.email,
      password: ownerPassword
    });

    if (signedIn.error) throw new Error(signedIn.error.message);
  }, 30000);

  afterAll(async () => {
    await cleanupClosureClinic(admin);
    await deleteUsersByPrefix(admin, ownerPrefix);
  }, 30000);

  function notificationIdFor(
    entries: Array<{ appointmentId: string; notificationId: string | null }>,
    appointmentId: string
  ): string {
    const entry = entries.find((item) => item.appointmentId === appointmentId);
    if (!entry?.notificationId) throw new Error(`Missing notice for ${appointmentId}.`);
    return entry.notificationId;
  }

  it('creates notices only for selected visits and keeps missing contacts visible', async () => {
    const selected = [
      fixture.closureAppointments.pending.id,
      fixture.closureAppointments.confirmed.id,
      fixture.closureAppointments.unknown.id,
      fixture.closureAppointments.emailOnly.id
    ];

    const setup = await makeClosure(fixture.dates.closure, [
      ...selected,
      fixture.closureAppointments.unselected.id
    ]);

    const created = await createClosureNotices(admin, {
      eventId: setup.eventId,
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: selected,
      channel: 'sms',
      locale: 'en'
    });

    expect(created.entries).toHaveLength(4);
    expect(
      Object.fromEntries(created.entries.map((entry) => [entry.appointmentId, entry.status]))
    ).toEqual({
      [fixture.closureAppointments.pending.id]: 'queued',
      [fixture.closureAppointments.confirmed.id]: 'queued',
      [fixture.closureAppointments.unknown.id]: 'queued',
      [fixture.closureAppointments.emailOnly.id]: 'skipped'
    });

    const unselected = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('impact_appointment_id', fixture.closureAppointments.unselected.id);

    expect(unselected.count).toBe(0);

    const adapter = createSimulatedDeliveryAdapter();

    const pendingResult = await dispatchNotification(
      admin,
      notificationIdFor(created.entries, fixture.closureAppointments.pending.id),
      adapter
    );
    expect(['accepted', 'delivered']).toContain(pendingResult.status);

    const failedResult = await dispatchNotification(
      admin,
      notificationIdFor(created.entries, fixture.closureAppointments.confirmed.id),
      adapter
    );
    expect(failedResult.status).toBe('failed');

    const unknownResult = await dispatchNotification(
      admin,
      notificationIdFor(created.entries, fixture.closureAppointments.unknown.id),
      adapter
    );
    expect(unknownResult.status).toBe('unknown');

    const repeatEvent = await makeEvent(setup.closureId);
    const repeated = await createClosureNotices(admin, {
      eventId: repeatEvent,
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: selected,
      channel: 'sms',
      locale: 'en'
    });

    expect(
      Object.fromEntries(repeated.entries.map((entry) => [entry.appointmentId, entry.status]))
    ).toEqual({
      [fixture.closureAppointments.pending.id]: 'accepted',
      [fixture.closureAppointments.confirmed.id]: 'failed',
      [fixture.closureAppointments.unknown.id]: 'unknown',
      [fixture.closureAppointments.emailOnly.id]: 'skipped'
    });

    const selectedCount = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('impact_closure_id', setup.closureId);

    expect(selectedCount.count).toBe(4);
  }, 30000);

  it('retries a known failure once and ignores replayed successful sends', async () => {
    const setup = await makeClosure(fixture.dates.reopen, [fixture.reopenAppointment.id]);
    const created = await createClosureNotices(admin, {
      eventId: setup.eventId,
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [fixture.reopenAppointment.id],
      channel: 'sms',
      locale: 'en'
    });

    const notificationId = created.entries[0].notificationId as string;
    const adapter = countingAdapter(createSimulatedDeliveryAdapter());

    const failed = await dispatchNotification(admin, notificationId, adapter);
    expect(failed.status).toBe('failed');

    const retried = await retryNotification(admin, notificationId);
    expect(retried).toEqual({ ok: true, status: 'queued' });

    const accepted = await dispatchNotification(admin, notificationId, adapter);
    expect(['accepted', 'delivered']).toContain(accepted.status);
    expect(adapter.sent).toHaveLength(2);

    const repeat = await dispatchNotification(admin, notificationId, adapter);
    expect(repeat.status).toBe('already_sent');
    expect(adapter.sent).toHaveLength(2);

    const noSecondRetry = await retryNotification(admin, notificationId);
    expect(noSecondRetry.ok).toBe(false);

    const stored = await admin
      .from('notifications')
      .select('status, attempt_count, provider_ref')
      .eq('id', notificationId)
      .single();

    expect(stored.error).toBeNull();
    expect(stored.data?.status).toBe('accepted');
    expect(stored.data?.attempt_count).toBe(2);
    expect(typeof stored.data?.provider_ref).toBe('string');

    const delivered = await recordDeliveryReceipt(admin, {
      providerRef: stored.data?.provider_ref as string,
      status: 'delivered'
    });
    expect(delivered).toMatchObject({ ok: true, status: 'delivered', changed: true });

    const replay = await recordDeliveryReceipt(admin, {
      providerRef: stored.data?.provider_ref as string,
      status: 'delivered'
    });
    expect(replay).toMatchObject({ ok: true, status: 'delivered', changed: false });

    const unknownReference = await recordDeliveryReceipt(admin, {
      providerRef: 'missing-provider-reference',
      status: 'delivered'
    });
    expect(unknownReference.ok).toBe(false);
  }, 30000);

  it('keeps an uncertain outcome out of retries until reconciliation', async () => {
    const setup = await makeClosure(fixture.dates.other, [
      fixture.closureAppointments.otherDate.id
    ]);
    const created = await createClosureNotices(admin, {
      eventId: setup.eventId,
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [fixture.closureAppointments.otherDate.id],
      channel: 'sms',
      locale: 'en'
    });

    const notificationId = created.entries[0].notificationId as string;
    const adapter = createSimulatedDeliveryAdapter();

    const uncertain = await dispatchNotification(admin, notificationId, adapter);
    expect(uncertain.status).toBe('unknown');

    const blockedRetry = await retryNotification(admin, notificationId);
    expect(blockedRetry).toEqual({ ok: false, reason: 'unknown_outcome' });

    const stored = await admin
      .from('notifications')
      .select('status, provider_ref')
      .eq('id', notificationId)
      .single();

    expect(stored.data?.status).toBe('unknown');
    expect(typeof stored.data?.provider_ref).toBe('string');

    const reconciled = await recordDeliveryReceipt(admin, {
      providerRef: stored.data?.provider_ref as string,
      status: 'delivered'
    });

    expect(reconciled).toMatchObject({ ok: true, status: 'delivered' });

    const stillBlocked = await retryNotification(admin, notificationId);
    expect(stillBlocked.ok).toBe(false);
  }, 30000);

  it('serializes overlapping closure sends into one notice', async () => {
    const setup = await makeClosure(fixture.dates.send, [fixture.sendAppointments.pending.id]);
    const eventA = await makeEvent(setup.closureId);
    const eventB = await makeEvent(setup.closureId);
    const request = {
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [fixture.sendAppointments.pending.id],
      channel: 'sms' as const,
      locale: 'en' as const
    };

    const [first, second] = await Promise.all([
      createClosureNotices(admin, { ...request, eventId: eventA }),
      createClosureNotices(admin, { ...request, eventId: eventB })
    ]);

    expect(first.entries).toHaveLength(1);
    expect(second.entries).toHaveLength(1);
    expect(first.entries[0].notificationId).toBe(second.entries[0].notificationId);

    const count = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('impact_closure_id', setup.closureId)
      .eq('impact_appointment_id', fixture.sendAppointments.pending.id)
      .eq('channel', 'sms');

    expect(count.error).toBeNull();
    expect(count.count).toBe(1);
  }, 30000);

  it('skips cancelled, moved, and already-started visits when queueing', async () => {
    const date = addDays(todayInManila(), 20);
    const pastDate = addDays(todayInManila(), -2);
    const eligibleId = randomUUID();
    const cancelledId = randomUUID();
    const movedId = randomUUID();
    const startedId = randomUUID();

    const inserted = await admin
      .from('appointments')
      .insert([
        appointmentRow(eligibleId, date, 9, 'confirmed', '+639000000801'),
        appointmentRow(cancelledId, date, 10, 'cancelled', '+639000000802'),
        appointmentRow(movedId, date, 11, 'confirmed', '+639000000803'),
        appointmentRow(startedId, pastDate, 9, 'confirmed', '+639000000804')
      ]);

    expect(inserted.error).toBeNull();

    const closureId = randomUUID();
    const pastClosureId = randomUUID();
    const closures = await admin.from('closures').insert([
      { id: closureId, branch_id: fixture.clinicA.branchId, local_date: date },
      { id: pastClosureId, branch_id: fixture.clinicA.branchId, local_date: pastDate }
    ]);

    expect(closures.error).toBeNull();

    const impacts = await admin.from('closure_impacts').insert([
      { closure_id: closureId, appointment_id: eligibleId },
      { closure_id: closureId, appointment_id: cancelledId },
      { closure_id: closureId, appointment_id: movedId },
      { closure_id: pastClosureId, appointment_id: startedId }
    ]);

    expect(impacts.error).toBeNull();

    // The visit moved after the impact was recorded. History stays, but the
    // notice must not follow it to another branch.
    const moved = await admin
      .from('appointments')
      .update({
        branch_id: fixture.clinicB.branchId,
        service_id: fixture.clinicB.serviceId,
        starts_at: localSlot(date, 12),
        ends_at: localSlot(date, 12, 40)
      })
      .eq('id', movedId);

    expect(moved.error).toBeNull();

    const queued = await createClosureNotices(admin, {
      eventId: await makeEvent(closureId),
      closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [eligibleId, cancelledId, movedId],
      channel: 'sms',
      locale: 'en'
    });

    expect(queued.entries.map((entry) => entry.appointmentId)).toEqual([eligibleId]);

    const pastQueued = await createClosureNotices(admin, {
      eventId: await makeEvent(pastClosureId),
      closureId: pastClosureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [startedId],
      channel: 'sms',
      locale: 'en'
    });

    expect(pastQueued.entries).toEqual([]);

    const skipped = await admin
      .from('notifications')
      .select('impact_appointment_id')
      .in('impact_appointment_id', [cancelledId, movedId, startedId]);

    expect(skipped.error).toBeNull();
    expect(skipped.data).toEqual([]);
  }, 30000);

  it('stops a queued closure notice when the branch reopens', async () => {
    const date = addDays(todayInManila(), 21);
    const appointmentId = randomUUID();
    const inserted = await admin
      .from('appointments')
      .insert(appointmentRow(appointmentId, date, 9, 'confirmed', '+639000000805'));

    expect(inserted.error).toBeNull();

    const setup = await makeClosure(date, [appointmentId]);
    const created = await createClosureNotices(admin, {
      eventId: setup.eventId,
      closureId: setup.closureId,
      branchId: fixture.clinicA.branchId,
      actorUserId: null,
      appointmentIds: [appointmentId],
      channel: 'sms',
      locale: 'en'
    });

    const notificationId = created.entries[0].notificationId as string;
    expect(notificationId).toBeTruthy();

    const reopened = await owner.rpc('reopen_closure', {
      p_operation_key: randomUUID(),
      p_closure_id: setup.closureId
    });

    expect(reopened.error).toBeNull();

    const stored = await admin
      .from('notifications')
      .select('status, impact_closure_id')
      .eq('id', notificationId)
      .single();

    expect(stored.error).toBeNull();
    expect(stored.data?.status).toBe('skipped');

    const adapter = countingAdapter(createSimulatedDeliveryAdapter());
    const dispatched = await dispatchNotification(admin, notificationId, adapter);

    expect(dispatched.status).toBe('skipped');
    expect(adapter.sent).toHaveLength(0);
  }, 30000);

  it('creates one owner alert per event even after that alert fails', async () => {
    const eventId = randomUUID();
    const event = await admin.from('audit_events').insert({
      id: eventId,
      branch_id: fixture.clinicA.branchId,
      actor_user_id: null,
      actor_kind: 'system',
      operation: 'appointment.confirmed',
      subject_id: fixture.closureAppointments.pending.id
    });

    expect(event.error).toBeNull();

    const first = await queueOwnerAlert(admin, {
      eventId,
      recipientRef: 'owner',
      destination: '+639000000700',
      locale: 'en'
    });

    expect(first.created).toBe(true);

    const repeat = await queueOwnerAlert(admin, {
      eventId,
      recipientRef: 'owner',
      destination: '+639000000700',
      locale: 'en'
    });

    expect(repeat).toEqual({ id: first.id, created: false });

    const failed = await admin
      .from('notifications')
      .update({ status: 'failed', failure_code: 'provider_timeout' })
      .eq('id', first.id);

    expect(failed.error).toBeNull();

    const afterFailure = await queueOwnerAlert(admin, {
      eventId,
      recipientRef: 'owner',
      destination: '+639000000700',
      locale: 'en'
    });

    expect(afterFailure).toEqual({ id: first.id, created: false });

    const alerts = await admin
      .from('notifications')
      .select('audience, channel, impact_closure_id, impact_appointment_id, destination')
      .eq('event_id', eventId);

    expect(alerts.error).toBeNull();
    expect(alerts.data).toHaveLength(1);
    expect(alerts.data?.[0]).toEqual({
      audience: 'owner',
      channel: 'sms',
      impact_closure_id: null,
      impact_appointment_id: null,
      destination: '+639000000700'
    });
  }, 30000);

  it('creates one owner alert intent for every required audit event', async () => {
    const operations = [
      'appointment.requested',
      'appointment.cancelled',
      'appointment.rescheduled',
      'closure.created'
    ];
    const eventIds: string[] = [];

    for (const operation of operations) {
      const id = randomUUID();
      const event = await admin.from('audit_events').insert({
        id,
        branch_id: fixture.clinicA.branchId,
        actor_user_id: null,
        actor_kind: 'system',
        operation,
        subject_id: randomUUID()
      });

      expect(event.error).toBeNull();
      eventIds.push(id);
    }

    const alerts = await admin
      .from('notifications')
      .select('event_id, audience, channel, impact_closure_id, impact_appointment_id')
      .in('event_id', eventIds);

    expect(alerts.error).toBeNull();
    expect(alerts.data).toHaveLength(4);

    for (const alert of alerts.data ?? []) {
      expect(alert.audience).toBe('owner');
      expect(alert.channel).toBe('sms');
      expect(alert.impact_closure_id).toBeNull();
      expect(alert.impact_appointment_id).toBeNull();
    }
  });

  it('alerts the owner once when a patient closure notice fails and never loops', async () => {
    const setup = await makeClosure(fixture.dates.past, [fixture.closureAppointments.past.id]);
    const notificationId = randomUUID();
    const patientNotice = await admin.from('notifications').insert({
      id: notificationId,
      event_id: setup.eventId,
      impact_closure_id: setup.closureId,
      impact_appointment_id: fixture.closureAppointments.past.id,
      audience: 'patient',
      channel: 'sms',
      status: 'queued',
      recipient_ref: 'failed-patient-notice',
      destination: SIMULATED_FAILED_ONCE_DESTINATION,
      template_locale: 'en',
      attempt_count: 0,
      attempt_due_at: new Date().toISOString()
    });

    expect(patientNotice.error).toBeNull();

    const failed = await dispatchNotification(
      admin,
      notificationId,
      createSimulatedDeliveryAdapter()
    );

    expect(failed.status).toBe('failed');

    const failureEvent = await admin
      .from('audit_events')
      .select('id')
      .eq('operation', 'notification.failed')
      .eq('subject_id', notificationId)
      .single();

    expect(failureEvent.error).toBeNull();

    const alerts = await admin
      .from('notifications')
      .select('id, audience, channel, impact_closure_id, impact_appointment_id')
      .eq('event_id', failureEvent.data?.id);

    expect(alerts.error).toBeNull();
    expect(alerts.data).toHaveLength(1);
    expect(alerts.data?.[0]).toMatchObject({
      audience: 'owner',
      channel: 'sms',
      impact_closure_id: null,
      impact_appointment_id: null
    });

    const ownerAlertId = alerts.data?.[0].id as string;
    const ownerFailed = await admin
      .from('notifications')
      .update({ status: 'failed', failure_code: 'owner_provider_timeout' })
      .eq('id', ownerAlertId);

    expect(ownerFailed.error).toBeNull();

    const noLoop = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', failureEvent.data?.id);

    expect(noLoop.count).toBe(1);
  });
});
