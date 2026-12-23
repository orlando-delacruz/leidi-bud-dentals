import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  loadPatientUpdates,
  retryPatientUpdate,
  sendPatientUpdate
} from '../../src/lib/server/appointment-notices.ts';
import {
  createSimulatedDeliveryAdapter,
  SIMULATED_FAILED_ONCE_DESTINATION
} from '../../src/lib/server/simulated-delivery.ts';

const url = process.env.PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

describe.skipIf(!url || !secret)('appointment updates', () => {
  const admin = createClient(url!, secret!, { auth: { persistSession: false } });
  const adapter = createSimulatedDeliveryAdapter();
  const branchId = randomUUID();
  const serviceId = randomUUID();
  const appointmentId = randomUUID();
  const visit = { id: appointmentId, status: 'cancelled' };
  const contact = { phone: SIMULATED_FAILED_ONCE_DESTINATION, email: null };
  const load = async () => (await loadPatientUpdates(admin, [visit]))[appointmentId]!;

  beforeAll(async () => {
    const steps = [
      () =>
        admin.from('branches').insert({
          id: branchId,
          name: 'Notice Branch',
          time_zone: 'Asia/Manila',
          active: false,
          start_spacing_minutes: 15,
          cleanup_minutes: 10
        }),
      () =>
        admin
          .from('services')
          .insert({ id: serviceId, name_en: 'Notice', name_tl: 'Notice', duration_minutes: 30 }),
      () =>
        admin.from('appointments').insert({
          id: appointmentId,
          branch_id: branchId,
          service_id: serviceId,
          status: 'cancelled',
          starts_at: '2027-02-01T01:00:00Z',
          ends_at: '2027-02-01T01:40:00Z',
          patient_name: 'Notice Patient',
          patient_phone: contact.phone,
          source: 'staff'
        }),
      () =>
        admin.from('audit_events').insert({
          branch_id: branchId,
          actor_kind: 'system',
          operation: 'appointment.cancelled',
          subject_id: appointmentId
        })
    ];

    for (const step of steps) {
      const { error } = await step();
      if (error) throw new Error(error.message);
    }
  });

  afterAll(async () => {
    const events = await admin.from('audit_events').select('id').eq('subject_id', appointmentId);
    const ids = (events.data ?? []).map((row) => row.id);
    await admin.from('notifications').delete().in('event_id', ids);
    await admin.from('audit_events').delete().in('id', ids);
    await admin.from('appointments').delete().eq('id', appointmentId);
    await admin.from('services').delete().eq('id', serviceId);
    await admin.from('branches').delete().eq('id', branchId);
  });

  it('records a missing contact without sending', async () => {
    const update = await load();
    await sendPatientUpdate(admin, adapter, {
      update,
      channel: 'email',
      locale: 'en',
      ...contact
    });

    expect((await load()).deliveries).toMatchObject([{ channel: 'email', status: 'skipped' }]);
  });

  it('retries a known failure and never resends a success', async () => {
    const send = async () =>
      sendPatientUpdate(admin, adapter, {
        update: await load(),
        channel: 'sms',
        locale: 'tl',
        ...contact
      });
    const sms = async () => (await load()).deliveries.filter((item) => item.channel === 'sms');

    await send();
    const failed = await sms();
    expect(failed).toMatchObject([{ status: 'failed' }]);

    expect(await retryPatientUpdate(admin, adapter, await load(), failed[0]!.notificationId)).toBe(
      true
    );
    expect(await sms()).toMatchObject([{ status: 'accepted' }]);

    await send();
    expect(await sms()).toMatchObject([{ status: 'accepted' }]);
    expect(await sms()).toHaveLength(1);
    expect(await retryPatientUpdate(admin, adapter, await load(), failed[0]!.notificationId)).toBe(
      false
    );
  });
});
