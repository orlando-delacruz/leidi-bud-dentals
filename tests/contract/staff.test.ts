import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import {
  cleanupStaffClinic,
  seedStaffClinic,
  type StaffClinicFixture
} from '../helpers/staff-clinic.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';
import { localSlot } from '../helpers/time.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;

const prefix = 't017c-';
const password = 'test-password-123';

describeDb('staff access contract', () => {
  let admin!: SupabaseClient;
  let fixture!: StaffClinicFixture;
  let owner!: SupabaseClient;
  let staffA!: SupabaseClient;
  let gate!: SupabaseClient;
  let inactive!: SupabaseClient;
  let outsider!: SupabaseClient;

  async function signIn(email: string): Promise<SupabaseClient> {
    const client = createAnonClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return client;
  }

  beforeAll(async () => {
    admin = createAdminClient();
    fixture = await seedStaffClinic(admin);

    const ownerUser = await createStaffUser(admin, {
      email: `${prefix}owner@example.test`,
      password,
      role: 'owner'
    });
    const staffAUser = await createStaffUser(admin, {
      email: `${prefix}staff-a@example.test`,
      password,
      role: 'staff',
      branchIds: [fixture.clinicA.branchId]
    });
    const gateUser = await createStaffUser(admin, {
      email: `${prefix}gate@example.test`,
      password,
      role: 'staff',
      gate: true,
      branchIds: [fixture.clinicA.branchId]
    });
    const inactiveUser = await createStaffUser(admin, {
      email: `${prefix}inactive@example.test`,
      password,
      role: 'staff',
      active: false,
      branchIds: [fixture.clinicA.branchId]
    });

    const outsiderEmail = `${prefix}outsider@example.test`;
    const outsiderUser = await admin.auth.admin.createUser({
      email: outsiderEmail,
      password,
      email_confirm: true
    });
    if (outsiderUser.error) throw new Error(outsiderUser.error.message);

    owner = await signIn(ownerUser.email);
    staffA = await signIn(staffAUser.email);
    gate = await signIn(gateUser.email);
    inactive = await signIn(inactiveUser.email);
    outsider = await signIn(outsiderEmail);
  }, 30000);

  afterAll(async () => {
    await cleanupStaffClinic(admin, fixture);
    await deleteUsersByPrefix(admin, prefix);
  }, 30000);

  it('gates a temporary-password staff member from clinic records', async () => {
    const profile = await gate.from('staff_profiles').select('user_id');
    expect(profile.error).toBeNull();
    expect(profile.data).toHaveLength(1);

    const appointments = await gate
      .from('appointments')
      .select('id', { count: 'exact', head: true });
    expect(appointments.error).toBeNull();
    expect(appointments.count).toBe(0);

    const closures = await gate.from('closures').select('id', { count: 'exact', head: true });
    expect(closures.error).toBeNull();
    expect(closures.count).toBe(0);
  });

  it('limits branch staff to their assigned branch records', async () => {
    const appointments = await staffA.from('appointments').select('id, branch_id');
    expect(appointments.error).toBeNull();
    expect(appointments.data).toHaveLength(1);
    expect(appointments.data?.[0].branch_id).toBe(fixture.clinicA.branchId);

    const closures = await staffA.from('closures').select('id, branch_id');
    expect(closures.error).toBeNull();
    expect(closures.data).toHaveLength(1);
    expect(closures.data?.[0].branch_id).toBe(fixture.clinicA.branchId);
  });

  it('rejects a direct appointment write even at the assigned branch', async () => {
    const inserted = await staffA.from('appointments').insert({
      id: randomUUID(),
      branch_id: fixture.clinicA.branchId,
      service_id: fixture.clinicA.serviceId,
      status: 'confirmed',
      starts_at: localSlot(fixture.monday, 11),
      ends_at: localSlot(fixture.monday, 11, 40),
      patient_name: 'Direct Write',
      patient_phone: '+639000000403',
      patient_email: null,
      source: 'staff'
    });

    expect(inserted.error).not.toBeNull();
    expect(inserted.error?.code).toBe('42501');
  });

  it('keeps branch configuration owner-only', async () => {
    const updateA = await staffA
      .from('branches')
      .update({ name: 'Staff Changed A' })
      .eq('id', fixture.clinicA.branchId)
      .select('id');

    expect(updateA.data ?? []).toHaveLength(0);

    const updateB = await staffA
      .from('branches')
      .update({ name: 'Staff Changed B' })
      .eq('id', fixture.clinicB.branchId)
      .select('id');

    expect(updateB.data ?? []).toHaveLength(0);
  });

  it('gives the owner every branch and configuration write', async () => {
    const appointments = await owner.from('appointments').select('id');
    expect(appointments.error).toBeNull();
    expect(appointments.data).toHaveLength(2);

    const closures = await owner.from('closures').select('id');
    expect(closures.error).toBeNull();
    expect(closures.data).toHaveLength(2);

    const updated = await owner
      .from('branches')
      .update({ name: 'Staff Test Branch A' })
      .eq('id', fixture.clinicA.branchId)
      .select('id');

    expect(updated.error).toBeNull();
    expect(updated.data).toHaveLength(1);
  });

  it('denies inactive and unregistered accounts', async () => {
    const inactiveAppointments = await inactive
      .from('appointments')
      .select('id', { count: 'exact', head: true });
    expect(inactiveAppointments.count).toBe(0);

    const outsiderAppointments = await outsider
      .from('appointments')
      .select('id', { count: 'exact', head: true });
    expect(outsiderAppointments.count).toBe(0);
  });

  it('serializes competing configuration writes into one complete schedule', async () => {
    const [first, second] = await Promise.all([
      owner.rpc('save_branch_timing', {
        p_operation_key: randomUUID(),
        p_branch_id: fixture.clinicB.branchId,
        p_start_spacing_minutes: 15,
        p_cleanup_minutes: 10,
        p_hours: [{ weekday: 2, open_local: '09:00', close_local: '17:00' }]
      }),
      owner.rpc('save_branch_timing', {
        p_operation_key: randomUUID(),
        p_branch_id: fixture.clinicB.branchId,
        p_start_spacing_minutes: 15,
        p_cleanup_minutes: 10,
        p_hours: [{ weekday: 2, open_local: '10:00', close_local: '18:00' }]
      })
    ]);

    expect(first.error).toBeNull();
    expect(second.error).toBeNull();

    const hours = await admin
      .from('branch_hours')
      .select('open_local, close_local')
      .eq('branch_id', fixture.clinicB.branchId);

    expect(hours.error).toBeNull();
    expect(hours.data).toHaveLength(1);
    expect(['09:00:00', '10:00:00']).toContain(hours.data?.[0].open_local);
  });
});
