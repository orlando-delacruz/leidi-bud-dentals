import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cleanupClinic, type TestClinic } from './clinic.ts';
import { addDays, localSlot, nextWeekday, todayInManila } from './time.ts';

export interface StaffClinicFixture {
  clinicA: TestClinic;
  clinicB: TestClinic;
  monday: string;
  tuesday: string;
  appointmentAId: string;
  appointmentBId: string;
  patientA: string;
  patientB: string;
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function seedStaffClinic(admin: SupabaseClient): Promise<StaffClinicFixture> {
  const clinicA: TestClinic = {
    branchId: randomUUID(),
    serviceId: randomUUID()
  };
  const clinicB: TestClinic = {
    branchId: randomUUID(),
    serviceId: randomUUID()
  };

  const today = todayInManila();
  const monday = nextWeekday(addDays(today, 1), 1);
  const tuesday = nextWeekday(addDays(today, 1), 2);
  const closureDate = addDays(monday, 3);
  const appointmentAId = randomUUID();
  const appointmentBId = randomUUID();

  const branches = await admin.from('branches').insert([
    {
      id: clinicA.branchId,
      name: 'Staff Test Branch A',
      time_zone: 'Asia/Manila',
      active: true,
      start_spacing_minutes: 15,
      cleanup_minutes: 10
    },
    {
      id: clinicB.branchId,
      name: 'Staff Test Branch B',
      time_zone: 'Asia/Manila',
      active: true,
      start_spacing_minutes: 15,
      cleanup_minutes: 10
    }
  ]);
  assertNoError(branches.error, 'insert staff test branches');

  const services = await admin.from('services').insert([
    {
      id: clinicA.serviceId,
      name_en: 'Staff Cleaning A',
      name_tl: 'Staff Cleaning A',
      duration_minutes: 30,
      active: true
    },
    {
      id: clinicB.serviceId,
      name_en: 'Staff Cleaning B',
      name_tl: 'Staff Cleaning B',
      duration_minutes: 30,
      active: true
    }
  ]);
  assertNoError(services.error, 'insert staff test services');

  const offerings = await admin.from('branch_services').insert([
    {
      branch_id: clinicA.branchId,
      service_id: clinicA.serviceId,
      duration_minutes: 30,
      online_booking_enabled: true
    },
    {
      branch_id: clinicB.branchId,
      service_id: clinicB.serviceId,
      duration_minutes: 30,
      online_booking_enabled: true
    }
  ]);
  assertNoError(offerings.error, 'insert staff test offerings');

  const hours = await admin.from('branch_hours').insert([
    {
      branch_id: clinicA.branchId,
      weekday: 1,
      open_local: '09:00',
      close_local: '17:00'
    },
    {
      branch_id: clinicB.branchId,
      weekday: 2,
      open_local: '09:00',
      close_local: '17:00'
    }
  ]);
  assertNoError(hours.error, 'insert staff test hours');

  const appointments = await admin.from('appointments').insert([
    {
      id: appointmentAId,
      branch_id: clinicA.branchId,
      service_id: clinicA.serviceId,
      status: 'confirmed',
      starts_at: localSlot(monday, 9),
      ends_at: localSlot(monday, 9, 40),
      patient_name: 'Staff Patient A',
      patient_phone: '+639000000401',
      patient_email: null,
      source: 'staff'
    },
    {
      id: appointmentBId,
      branch_id: clinicB.branchId,
      service_id: clinicB.serviceId,
      status: 'confirmed',
      starts_at: localSlot(tuesday, 10, 30),
      ends_at: localSlot(tuesday, 11, 10),
      patient_name: 'Staff Patient B',
      patient_phone: '+639000000402',
      patient_email: null,
      source: 'staff'
    }
  ]);
  assertNoError(appointments.error, 'insert staff test appointments');

  const closures = await admin.from('closures').insert([
    {
      id: randomUUID(),
      branch_id: clinicA.branchId,
      local_date: closureDate
    },
    {
      id: randomUUID(),
      branch_id: clinicB.branchId,
      local_date: closureDate
    }
  ]);
  assertNoError(closures.error, 'insert staff test closures');

  return {
    clinicA,
    clinicB,
    monday,
    tuesday,
    appointmentAId,
    appointmentBId,
    patientA: 'Staff Patient A',
    patientB: 'Staff Patient B'
  };
}

export async function cleanupStaffClinic(
  admin: SupabaseClient,
  fixture: StaffClinicFixture
): Promise<void> {
  await cleanupClinic(admin, fixture.clinicA);
  await cleanupClinic(admin, fixture.clinicB);
}
