import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cleanupClosureClinic,
  closureNames,
  closurePhones,
  resetClosureClinic,
  type ClosureClinicFixture
} from '../helpers/closure-clinic.ts';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';
import { loadScheduleSnapshot, parseSnapshotRange } from '#lib/server/schedule-snapshot.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;

const prefix = 't027c-';
const password = 'test-password-123';

describeDb('schedule snapshot contract', () => {
  let admin!: SupabaseClient;
  let fixture!: ClosureClinicFixture;
  let owner!: SupabaseClient;
  let staffA!: SupabaseClient;

  async function signIn(email: string): Promise<SupabaseClient> {
    const client = createAnonClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return client;
  }

  beforeAll(async () => {
    admin = createAdminClient();
    fixture = await resetClosureClinic(admin);

    const ownerUser = await createStaffUser(admin, {
      email: `${prefix}owner@example.test`,
      password,
      role: 'owner'
    });
    const staffUser = await createStaffUser(admin, {
      email: `${prefix}staff@example.test`,
      password,
      role: 'staff',
      branchIds: [fixture.clinicA.branchId]
    });

    owner = await signIn(ownerUser.email);
    staffA = await signIn(staffUser.email);
  }, 30000);

  afterAll(async () => {
    await cleanupClosureClinic(admin);
    await deleteUsersByPrefix(admin, prefix);
  }, 30000);

  it('returns only de-identified dated schedule fields', async () => {
    const snapshot = await loadScheduleSnapshot(staffA, {
      branchId: fixture.clinicA.branchId,
      from: fixture.dates.closure,
      to: fixture.dates.closure
    });

    expect(snapshot).not.toBeNull();
    expect(snapshot?.days).toHaveLength(1);
    expect(snapshot?.generatedAt).toBeTruthy();
    expect(snapshot?.branch.name).toBe('Closure Test Branch A');
    expect(snapshot?.days[0].date).toBe(fixture.dates.closure);

    const ids = snapshot?.days[0].appointments.map((appointment) => appointment.id).sort();
    const expected = [
      fixture.closureAppointments.pending.id,
      fixture.closureAppointments.confirmed.id,
      fixture.closureAppointments.unknown.id,
      fixture.closureAppointments.unselected.id,
      fixture.closureAppointments.emailOnly.id
    ].sort();

    expect(ids).toEqual(expected);
    expect(
      snapshot?.days[0].appointments.every(
        (appointment) => appointment.status === 'pending' || appointment.status === 'confirmed'
      )
    ).toBe(true);

    const serialized = JSON.stringify(snapshot);

    for (const name of Object.values(closureNames)) {
      expect(serialized).not.toContain(name);
    }

    for (const phone of Object.values(closurePhones)) {
      expect(serialized).not.toContain(phone);
    }

    expect(serialized).not.toContain('patient_phone');
    expect(serialized).not.toContain('patient_email');
  });

  it('keeps snapshot reads inside the staff branch scope and lets the owner read any branch', async () => {
    const staffB = await loadScheduleSnapshot(staffA, {
      branchId: fixture.clinicB.branchId,
      from: fixture.dates.closure,
      to: fixture.dates.closure
    });

    expect(staffB?.days[0].appointments).toEqual([]);

    const ownerB = await loadScheduleSnapshot(owner, {
      branchId: fixture.clinicB.branchId,
      from: fixture.dates.closure,
      to: fixture.dates.closure
    });

    expect(ownerB).not.toBeNull();
    expect(ownerB?.branch.id).toBe(fixture.clinicB.branchId);
  });

  it('supports a short date range and rejects oversized or inverted ranges', async () => {
    const snapshot = await loadScheduleSnapshot(staffA, {
      branchId: fixture.clinicA.branchId,
      from: fixture.dates.closure,
      to: fixture.dates.send
    });

    expect(snapshot?.days).toHaveLength(2);
    expect(snapshot?.days[1].date).toBe(fixture.dates.send);

    expect(parseSnapshotRange(fixture.dates.send, fixture.dates.closure)).toBeNull();
    expect(parseSnapshotRange(fixture.dates.closure, '2099-01-01')).toBeNull();
  });
});
