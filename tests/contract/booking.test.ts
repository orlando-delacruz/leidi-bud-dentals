import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cleanupClinic, resetClinic, type TestClinic } from '../helpers/clinic.ts';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { addDays, localSlot, todayInManila } from '../helpers/time.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;

const clinic: TestClinic = {
  branchId: 'd0000000-0000-4000-8000-000000000001',
  serviceId: 'd0000000-0000-4000-8000-000000000002'
};

const today = todayInManila();
const availabilityDate = addDays(today, 7);
const closureDate = addDays(today, 8);
const bookingDate = addDays(today, 9);
const changedPayloadDate = addDays(today, 10);

describeDb('booking contract', () => {
  let admin!: SupabaseClient;
  let guest!: SupabaseClient;

  beforeAll(async () => {
    admin = createAdminClient();
    guest = createAnonClient();
    await resetClinic(admin, clinic);
  }, 20000);

  afterAll(async () => {
    await cleanupClinic(admin, clinic);
  }, 20000);

  it('returns eligible slots in branch-local time', async () => {
    const { data, error } = await guest.rpc('get_available_slots', {
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_local_date: availabilityDate
    });

    expect(error).toBeNull();

    const slots = (data ?? []).map((row: { starts_at: string }) =>
      new Date(row.starts_at).toISOString()
    );

    expect(slots[0]).toBe(localSlot(availabilityDate, 9));
    expect(slots[1]).toBe(localSlot(availabilityDate, 9, 15));
  });

  it('returns no slots for a closed date', async () => {
    const closureId = 'd0000000-0000-4000-8000-000000000003';
    const inserted = await admin.from('closures').insert({
      id: closureId,
      branch_id: clinic.branchId,
      local_date: closureDate
    });
    expect(inserted.error).toBeNull();

    const { data, error } = await guest.rpc('get_available_slots', {
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_local_date: closureDate
    });

    expect(error).toBeNull();
    expect(data).toEqual([]);

    const removed = await admin.from('closures').delete().eq('id', closureId);
    expect(removed.error).toBeNull();
  });

  it('starts a guest request pending and replays the same key', async () => {
    const operationKey = 'd0000000-0000-4000-8000-000000000004';
    const startsAt = localSlot(bookingDate, 9);
    const input = {
      p_operation_key: operationKey,
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_starts_at: startsAt,
      p_patient_name: 'Contract Guest',
      p_patient_phone: '+639000000101',
      p_patient_email: null
    };

    const first = await guest.rpc('request_guest_appointment', input);
    expect(first.error).toBeNull();
    expect(typeof first.data).toBe('string');

    const stored = await admin
      .from('appointments')
      .select('status, source')
      .eq('id', first.data)
      .single();

    expect(stored.error).toBeNull();
    expect(stored.data).toEqual({ status: 'pending', source: 'guest' });

    const repeat = await guest.rpc('request_guest_appointment', input);
    expect(repeat.error).toBeNull();
    expect(repeat.data).toBe(first.data);

    const audit = await admin
      .from('audit_events')
      .select('id')
      .eq('operation', 'appointment.requested')
      .eq('subject_id', first.data)
      .single();

    expect(audit.error).toBeNull();

    const alert = await admin
      .from('notifications')
      .select('audience, channel, impact_closure_id, impact_appointment_id')
      .eq('event_id', audit.data?.id);

    expect(alert.error).toBeNull();
    expect(alert.data).toEqual([
      {
        audience: 'owner',
        channel: 'sms',
        impact_closure_id: null,
        impact_appointment_id: null
      }
    ]);
  });

  it('rejects a changed payload and a taken time', async () => {
    const operationKey = 'd0000000-0000-4000-8000-000000000005';
    const startsAt = localSlot(changedPayloadDate, 9);
    const input = {
      p_operation_key: operationKey,
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_starts_at: startsAt,
      p_patient_name: 'Contract Guest Two',
      p_patient_phone: '+639000000102',
      p_patient_email: null
    };

    const first = await guest.rpc('request_guest_appointment', input);
    expect(first.error).toBeNull();

    const changed = await guest.rpc('request_guest_appointment', {
      ...input,
      p_starts_at: localSlot(changedPayloadDate, 9, 15)
    });

    expect(changed.error).not.toBeNull();
    expect(changed.error?.code).toBe('23505');

    const taken = await guest.rpc('request_guest_appointment', {
      ...input,
      p_operation_key: 'd0000000-0000-4000-8000-000000000006'
    });

    expect(taken.error).not.toBeNull();
  });

  it('requires a message for a choice that asks for one, and keeps it', async () => {
    await admin.from('services').update({ requires_note: true }).eq('id', clinic.serviceId);
    const input = {
      p_operation_key: 'd0000000-0000-4000-8000-000000000007',
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_starts_at: localSlot(changedPayloadDate, 13),
      p_patient_name: 'Contract Guest Three',
      p_patient_phone: '+639000000103',
      p_patient_email: null
    };

    const missing = await guest.rpc('request_guest_appointment', input);
    expect(missing.error?.code).toBe('22004');

    const sent = await guest.rpc('request_guest_appointment', {
      ...input,
      p_patient_note: '  Do you do implants?  '
    });
    expect(sent.error).toBeNull();

    const saved = await admin
      .from('appointments')
      .select('patient_note')
      .eq('id', sent.data)
      .single();
    expect(saved.data?.patient_note).toBe('Do you do implants?');

    await admin.from('services').update({ requires_note: false }).eq('id', clinic.serviceId);
  });
});
