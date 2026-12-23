import type { SupabaseClient } from '@supabase/supabase-js';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

export interface TestClinic {
  branchId: string;
  serviceId: string;
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function resetClinic(admin: SupabaseClient, clinic: TestClinic): Promise<void> {
  await cleanupClinic(admin, clinic);

  const branch = await admin.from('branches').insert({
    id: clinic.branchId,
    name: 'Test Branch',
    time_zone: 'Asia/Manila',
    active: true,
    start_spacing_minutes: 15,
    cleanup_minutes: 10
  });
  assertNoError(branch.error, 'insert test branch');

  const service = await admin.from('services').insert({
    id: clinic.serviceId,
    name_en: 'Test Cleaning',
    name_tl: 'Test Cleaning',
    duration_minutes: 30,
    active: true
  });
  assertNoError(service.error, 'insert test service');

  const offering = await admin.from('branch_services').insert({
    branch_id: clinic.branchId,
    service_id: clinic.serviceId,
    duration_minutes: 30,
    online_booking_enabled: true
  });
  assertNoError(offering.error, 'insert test branch service');

  const hours = await admin.from('branch_hours').insert(
    WEEKDAYS.map((weekday) => ({
      branch_id: clinic.branchId,
      weekday,
      open_local: '09:00',
      close_local: '17:00'
    }))
  );
  assertNoError(hours.error, 'insert test branch hours');
}

export async function cleanupClinic(admin: SupabaseClient, clinic: TestClinic): Promise<void> {
  const appointments = await admin
    .from('appointments')
    .select('id')
    .eq('branch_id', clinic.branchId);
  assertNoError(appointments.error, 'read test appointments');
  const appointmentIds = (appointments.data ?? []).map((row: { id: string }) => row.id);

  const closures = await admin.from('closures').select('id').eq('branch_id', clinic.branchId);
  assertNoError(closures.error, 'read test closures');
  const closureIds = (closures.data ?? []).map((row: { id: string }) => row.id);

  const events = await admin.from('audit_events').select('id').eq('branch_id', clinic.branchId);
  assertNoError(events.error, 'read test audit events');
  const eventIds = (events.data ?? []).map((row: { id: string }) => row.id);

  if (closureIds.length > 0) {
    const byClosure = await admin
      .from('notifications')
      .delete()
      .in('impact_closure_id', closureIds);
    assertNoError(byClosure.error, 'delete closure notifications');

    const impacts = await admin.from('closure_impacts').delete().in('closure_id', closureIds);
    assertNoError(impacts.error, 'delete closure impacts');
  }

  if (appointmentIds.length > 0) {
    const byAppointment = await admin
      .from('notifications')
      .delete()
      .in('impact_appointment_id', appointmentIds);
    assertNoError(byAppointment.error, 'delete appointment notifications');
  }

  if (eventIds.length > 0) {
    const byEvent = await admin.from('notifications').delete().in('event_id', eventIds);
    assertNoError(byEvent.error, 'delete event notifications');
  }

  const receiptRefs = [clinic.branchId, ...appointmentIds, ...closureIds];
  const receipts = await admin.from('operation_receipts').delete().in('result_ref', receiptRefs);
  assertNoError(receipts.error, 'delete test receipts');

  if (eventIds.length > 0) {
    const audit = await admin.from('audit_events').delete().in('id', eventIds);
    assertNoError(audit.error, 'delete test audit events');
  }

  if (closureIds.length > 0) {
    const removedClosures = await admin.from('closures').delete().in('id', closureIds);
    assertNoError(removedClosures.error, 'delete test closures');
  }

  if (appointmentIds.length > 0) {
    const removedAppointments = await admin.from('appointments').delete().in('id', appointmentIds);
    assertNoError(removedAppointments.error, 'delete test appointments');
  }

  const hours = await admin.from('branch_hours').delete().eq('branch_id', clinic.branchId);
  assertNoError(hours.error, 'delete test branch hours');

  const offerings = await admin.from('branch_services').delete().eq('branch_id', clinic.branchId);
  assertNoError(offerings.error, 'delete test branch services');

  const assignments = await admin.from('staff_branches').delete().eq('branch_id', clinic.branchId);
  assertNoError(assignments.error, 'delete test staff assignments');

  const branches = await admin.from('branches').delete().eq('id', clinic.branchId);
  assertNoError(branches.error, 'delete test branch');

  const services = await admin.from('services').delete().eq('id', clinic.serviceId);
  assertNoError(services.error, 'delete test service');
}
