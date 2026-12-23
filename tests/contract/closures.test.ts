import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cleanupClosureClinic,
  closurePhones,
  resetClosureClinic,
  type ClosureClinicFixture
} from '../helpers/closure-clinic.ts';
import { createAdminClient, createAnonClient, hasSupabaseEnv } from '../helpers/supabase.ts';
import { createStaffUser, deleteUsersByPrefix } from '../helpers/staff.ts';
import { localSlot } from '../helpers/time.ts';

const describeDb = hasSupabaseEnv ? describe : describe.skip;

const prefix = 't022c-';
const password = 'test-password-123';

describeDb('closure contract', () => {
  let admin!: SupabaseClient;
  let fixture!: ClosureClinicFixture;
  let owner!: SupabaseClient;
  let staffA!: SupabaseClient;
  let guest!: SupabaseClient;
  let ownerUserId = '';
  let staffAUserId = '';

  async function signIn(email: string): Promise<SupabaseClient> {
    const client = createAnonClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return client;
  }

  beforeAll(async () => {
    admin = createAdminClient();
    fixture = await resetClosureClinic(admin);
    guest = createAnonClient();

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

    ownerUserId = ownerUser.id;
    staffAUserId = staffUser.id;
    owner = await signIn(ownerUser.email);
    staffA = await signIn(staffUser.email);
  }, 30000);

  afterAll(async () => {
    await cleanupClosureClinic(admin);
    await deleteUsersByPrefix(admin, prefix);
  }, 30000);

  it('flags only affected visits, leaves statuses intact, and blocks new bookings', async () => {
    const availabilityBefore = await guest.rpc('get_available_slots', {
      p_branch_id: fixture.clinicA.branchId,
      p_service_id: fixture.clinicA.serviceId,
      p_local_date: fixture.dates.closure
    });
    expect(availabilityBefore.error).toBeNull();
    expect((availabilityBefore.data ?? []).length).toBeGreaterThan(0);

    const saved = await staffA.rpc('save_closure', {
      p_operation_key: randomUUID(),
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.closure
    });

    expect(saved.error).toBeNull();
    expect(typeof saved.data).toBe('string');

    const impacts = await admin
      .from('closure_impacts')
      .select('appointment_id')
      .eq('closure_id', saved.data);

    expect(impacts.error).toBeNull();

    const impactedIds = (impacts.data ?? [])
      .map((row: { appointment_id: string }) => row.appointment_id)
      .sort();

    const expectedIds = [
      fixture.closureAppointments.pending.id,
      fixture.closureAppointments.confirmed.id,
      fixture.closureAppointments.unknown.id,
      fixture.closureAppointments.unselected.id,
      fixture.closureAppointments.emailOnly.id
    ].sort();

    expect(impactedIds).toEqual(expectedIds);

    const statuses = await admin.from('appointments').select('id, status').in('id', expectedIds);

    expect(statuses.error).toBeNull();
    expect((statuses.data ?? []).map((row: { status: string }) => row.status).sort()).toEqual([
      'confirmed',
      'confirmed',
      'confirmed',
      'confirmed',
      'pending'
    ]);

    const availabilityAfter = await guest.rpc('get_available_slots', {
      p_branch_id: fixture.clinicA.branchId,
      p_service_id: fixture.clinicA.serviceId,
      p_local_date: fixture.dates.closure
    });

    expect(availabilityAfter.error).toBeNull();
    expect(availabilityAfter.data).toEqual([]);

    const booking = await guest.rpc('request_guest_appointment', {
      p_operation_key: randomUUID(),
      p_branch_id: fixture.clinicA.branchId,
      p_service_id: fixture.clinicA.serviceId,
      p_starts_at: `${fixture.dates.closure}T07:00:00.000Z`,
      p_patient_name: 'Closed Date Guest',
      p_patient_phone: '+639000000799',
      p_patient_email: null
    });

    expect(booking.error).not.toBeNull();

    const otherBranchClosures = await admin
      .from('closures')
      .select('id', { count: 'exact', head: true })
      .eq('branch_id', fixture.clinicB.branchId);

    expect(otherBranchClosures.count).toBe(0);

    const audit = await admin
      .from('audit_events')
      .select('id, operation, actor_user_id')
      .eq('subject_id', saved.data)
      .single();

    expect(audit.error).toBeNull();
    expect(audit.data).toMatchObject({
      operation: 'closure.created',
      actor_user_id: staffAUserId
    });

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

  it('returns the same closure for an unchanged retry and rejects changed content', async () => {
    const operationKey = randomUUID();
    const first = await staffA.rpc('save_closure', {
      p_operation_key: operationKey,
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.other
    });

    expect(first.error).toBeNull();

    const repeat = await staffA.rpc('save_closure', {
      p_operation_key: operationKey,
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.other
    });

    expect(repeat.error).toBeNull();
    expect(repeat.data).toBe(first.data);

    const changed = await staffA.rpc('save_closure', {
      p_operation_key: operationKey,
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.send
    });

    expect(changed.error).not.toBeNull();
    expect(changed.error?.code).toBe('23505');

    const count = await admin
      .from('closures')
      .select('id', { count: 'exact', head: true })
      .eq('branch_id', fixture.clinicA.branchId)
      .eq('local_date', fixture.dates.other);

    expect(count.count).toBe(1);
  });

  it('rejects a wrong-branch closure and a past closure date', async () => {
    const wrongBranch = await staffA.rpc('save_closure', {
      p_operation_key: randomUUID(),
      p_branch_id: fixture.clinicB.branchId,
      p_local_date: fixture.dates.send
    });

    expect(wrongBranch.error?.code).toBe('42501');

    const past = await staffA.rpc('save_closure', {
      p_operation_key: randomUUID(),
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.past
    });

    expect(past.error?.code).toBe('23514');
  });

  it('lets only the owner reopen and stops only queued closure notices', async () => {
    const emailAppointmentId = randomUUID();
    const deliveredAppointmentId = randomUUID();
    const extraAppointments = await admin.from('appointments').insert([
      {
        id: emailAppointmentId,
        branch_id: fixture.clinicA.branchId,
        service_id: fixture.clinicA.serviceId,
        status: 'confirmed',
        starts_at: localSlot(fixture.dates.reopen, 10),
        ends_at: localSlot(fixture.dates.reopen, 10, 40),
        patient_name: 'Reopen Email',
        patient_phone: null,
        patient_email: 'reopen-email@example.test',
        source: 'staff'
      },
      {
        id: deliveredAppointmentId,
        branch_id: fixture.clinicA.branchId,
        service_id: fixture.clinicA.serviceId,
        status: 'confirmed',
        starts_at: localSlot(fixture.dates.reopen, 11),
        ends_at: localSlot(fixture.dates.reopen, 11, 40),
        patient_name: 'Reopen Delivered',
        patient_phone: '+639000000706',
        patient_email: null,
        source: 'staff'
      }
    ]);

    expect(extraAppointments.error).toBeNull();

    const saved = await staffA.rpc('save_closure', {
      p_operation_key: randomUUID(),
      p_branch_id: fixture.clinicA.branchId,
      p_local_date: fixture.dates.reopen
    });

    expect(saved.error).toBeNull();
    const closureId = saved.data as string;

    const impact = await admin
      .from('closure_impacts')
      .select('appointment_id')
      .eq('closure_id', closureId)
      .eq('appointment_id', fixture.reopenAppointment.id)
      .single();

    expect(impact.error).toBeNull();
    expect(impact.data?.appointment_id).toBe(fixture.reopenAppointment.id);

    const event = await admin
      .from('audit_events')
      .select('id')
      .eq('subject_id', closureId)
      .eq('operation', 'closure.created')
      .single();

    expect(event.error).toBeNull();
    const eventId = event.data?.id as string;

    const queuedId = randomUUID();
    const acceptedId = randomUUID();
    const deliveredId = randomUUID();

    const inserted = await admin.from('notifications').insert([
      {
        id: queuedId,
        event_id: eventId,
        impact_closure_id: closureId,
        impact_appointment_id: fixture.reopenAppointment.id,
        audience: 'patient',
        channel: 'sms',
        status: 'queued',
        recipient_ref: 'queued-notice',
        destination: fixture.closureAppointments.pending.phone,
        template_locale: 'en',
        attempt_count: 0
      },
      {
        id: acceptedId,
        event_id: eventId,
        impact_closure_id: closureId,
        impact_appointment_id: emailAppointmentId,
        audience: 'patient',
        channel: 'email',
        status: 'accepted',
        recipient_ref: 'accepted-notice',
        destination: 'accepted@example.test',
        template_locale: 'en',
        attempt_count: 1,
        provider_ref: 'closure-accepted'
      },
      {
        id: deliveredId,
        event_id: eventId,
        impact_closure_id: closureId,
        impact_appointment_id: deliveredAppointmentId,
        audience: 'patient',
        channel: 'sms',
        status: 'delivered',
        recipient_ref: 'delivered-notice',
        destination: fixture.closureAppointments.confirmed.phone,
        template_locale: 'tl',
        attempt_count: 1,
        provider_ref: 'closure-delivered'
      }
    ]);

    expect(inserted.error).toBeNull();

    const staffReopen = await staffA.rpc('reopen_closure', {
      p_operation_key: randomUUID(),
      p_closure_id: closureId
    });

    expect(staffReopen.error?.code).toBe('42501');

    const ownerReopen = await owner.rpc('reopen_closure', {
      p_operation_key: randomUUID(),
      p_closure_id: closureId
    });

    expect(ownerReopen.error).toBeNull();
    expect(ownerReopen.data).toBe(closureId);

    const remaining = await admin
      .from('closures')
      .select('id', { count: 'exact', head: true })
      .eq('id', closureId);

    expect(remaining.count).toBe(0);

    const notices = await admin
      .from('notifications')
      .select('id, status')
      .in('id', [queuedId, acceptedId, deliveredId]);

    expect(notices.error).toBeNull();
    expect(
      Object.fromEntries(
        (notices.data ?? []).map((row: { id: string; status: string }) => [row.id, row.status])
      )
    ).toEqual({
      [queuedId]: 'skipped',
      [acceptedId]: 'accepted',
      [deliveredId]: 'delivered'
    });

    const reopenAudit = await admin
      .from('audit_events')
      .select('actor_user_id')
      .eq('subject_id', closureId)
      .eq('operation', 'closure.reopened')
      .single();

    expect(reopenAudit.error).toBeNull();
    expect(reopenAudit.data?.actor_user_id).toBe(ownerUserId);
  });

  it('deduplicates a notice per event, recipient, and channel', async () => {
    const closure = await admin
      .from('closures')
      .select('id')
      .eq('branch_id', fixture.clinicA.branchId)
      .eq('local_date', fixture.dates.closure)
      .single();

    expect(closure.error).toBeNull();
    const closureId = closure.data?.id as string;

    const event = await admin
      .from('audit_events')
      .select('id')
      .eq('subject_id', closureId)
      .eq('operation', 'closure.created')
      .single();

    expect(event.error).toBeNull();

    const input = {
      event_id: event.data?.id,
      impact_closure_id: closureId,
      impact_appointment_id: fixture.closureAppointments.pending.id,
      audience: 'patient',
      channel: 'sms',
      status: 'queued',
      recipient_ref: 'duplicate-recipient',
      destination: closurePhones.accepted,
      template_locale: 'en',
      attempt_count: 0
    };

    const first = await admin.from('notifications').insert({ id: randomUUID(), ...input });
    expect(first.error).toBeNull();

    const duplicate = await admin.from('notifications').insert({ id: randomUUID(), ...input });
    expect(duplicate.error?.code).toBe('23505');

    const otherChannel = await admin.from('notifications').insert({
      id: randomUUID(),
      ...input,
      channel: 'email',
      destination: 'duplicate@example.test'
    });
    expect(otherChannel.error).toBeNull();
  });
});
