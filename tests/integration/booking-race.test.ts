import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cleanupClinic, resetClinic, type TestClinic } from '../helpers/clinic.ts';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { addDays, localSlot, todayInManila } from '../helpers/time.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;

const clinic: TestClinic = {
  branchId: 'e0000000-0000-4000-8000-000000000001',
  serviceId: 'e0000000-0000-4000-8000-000000000002'
};

const today = todayInManila();
const requestRaceDate = addDays(today, 10);
const closureRaceDate = addDays(today, 11);

describeDb('booking race', () => {
  let admin!: SupabaseClient;
  let guest!: SupabaseClient;
  let staff!: SupabaseClient;
  let staffUserId: string | undefined;

  beforeAll(async () => {
    admin = createAdminClient();
    guest = createAnonClient();
    await resetClinic(admin, clinic);

    const email = `t012-${randomUUID()}@example.test`;
    const password = 'test-password-123456';
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });

    if (created.error || !created.data.user) {
      throw new Error(created.error?.message ?? 'Could not create the test staff user.');
    }

    staffUserId = created.data.user.id;

    const profile = await admin.from('staff_profiles').insert({
      user_id: staffUserId,
      role: 'owner',
      password_change_required: false,
      active: true
    });

    if (profile.error) throw new Error(profile.error.message);

    staff = createAnonClient();
    const signIn = await staff.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(signIn.error.message);
  }, 30000);

  afterAll(async () => {
    await cleanupClinic(admin, clinic);

    if (staffUserId) {
      const removed = await admin.auth.admin.deleteUser(staffUserId);
      if (removed.error) throw new Error(removed.error.message);
    }
  }, 30000);

  it('allows exactly one of two concurrent requests for one time', async () => {
    const startsAt = localSlot(requestRaceDate, 9);
    const input = {
      p_branch_id: clinic.branchId,
      p_service_id: clinic.serviceId,
      p_starts_at: startsAt,
      p_patient_name: 'Race Guest',
      p_patient_phone: '+639000000201',
      p_patient_email: null
    };

    const [first, second] = await Promise.all([
      guest.rpc('request_guest_appointment', {
        ...input,
        p_operation_key: 'e0000000-0000-4000-8000-000000000010'
      }),
      guest.rpc('request_guest_appointment', {
        ...input,
        p_operation_key: 'e0000000-0000-4000-8000-000000000011'
      })
    ]);

    const successes = [first, second].filter((result) => result.error === null);
    expect(successes).toHaveLength(1);

    const stored = await admin
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('branch_id', clinic.branchId)
      .eq('starts_at', startsAt);

    expect(stored.error).toBeNull();
    expect(stored.count).toBe(1);
  }, 20000);

  it('serializes a closure against a new request', async () => {
    const startsAt = localSlot(closureRaceDate, 9);
    const bookingKey = 'e0000000-0000-4000-8000-000000000012';
    const closureKey = 'e0000000-0000-4000-8000-000000000013';

    const [closure, booking] = await Promise.all([
      staff.rpc('save_closure', {
        p_operation_key: closureKey,
        p_branch_id: clinic.branchId,
        p_local_date: closureRaceDate
      }),
      guest.rpc('request_guest_appointment', {
        p_operation_key: bookingKey,
        p_branch_id: clinic.branchId,
        p_service_id: clinic.serviceId,
        p_starts_at: startsAt,
        p_patient_name: 'Closure Race Guest',
        p_patient_phone: '+639000000202',
        p_patient_email: null
      })
    ]);

    expect(closure.error).toBeNull();

    if (booking.error) {
      const stored = await admin
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('branch_id', clinic.branchId)
        .eq('starts_at', startsAt);

      expect(stored.error).toBeNull();
      expect(stored.count).toBe(0);
    } else {
      const impacts = await admin
        .from('closure_impacts')
        .select('appointment_id')
        .eq('closure_id', closure.data)
        .eq('appointment_id', booking.data);

      expect(impacts.error).toBeNull();
      expect(impacts.data).toHaveLength(1);
    }
  }, 20000);
});
