import { cleanupClinic, type TestClinic } from './clinic.ts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, localSlot, todayInManila } from './time.ts';

// Demo delivery uses these destinations for deterministic outcomes:
// accepted succeeds, failedOnce fails the first attempt then succeeds, and
// unknown reports an uncertain provider result. T024 implements the adapter.
export const closurePhones = {
  accepted: '+639000000701',
  failedOnce: '+639000000702',
  unknown: '+639000000703',
  unselected: '+639000000704',
  other: '+639000000705'
} as const;

export const closureNames = {
  pending: 'Closure Pending',
  confirmed: 'Closure Confirmed',
  unknown: 'Closure Unknown',
  unselected: 'Closure Unselected',
  emailOnly: 'Closure Email Only',
  cancelled: 'Closure Cancelled',
  otherBranch: 'Closure Other Branch',
  otherDate: 'Closure Other Date',
  past: 'Closure Past',
  reopen: 'Closure Reopen'
} as const;

export const closureClinicA: TestClinic = {
  branchId: 'c1000000-0000-4000-8000-000000000001',
  serviceId: 'c1000000-0000-4000-8000-000000000003'
};

export const closureClinicB: TestClinic = {
  branchId: 'c1000000-0000-4000-8000-000000000002',
  serviceId: 'c1000000-0000-4000-8000-000000000004'
};

export interface ClosureAppointment {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  status: 'pending' | 'confirmed' | 'cancelled';
  date: string;
  hour: number;
}

export interface ClosureClinicFixture {
  clinicA: TestClinic;
  clinicB: TestClinic;
  dates: {
    closure: string;
    send: string;
    reopen: string;
    other: string;
    past: string;
  };
  closureAppointments: {
    pending: ClosureAppointment;
    confirmed: ClosureAppointment;
    unknown: ClosureAppointment;
    unselected: ClosureAppointment;
    emailOnly: ClosureAppointment;
    cancelled: ClosureAppointment;
    otherBranch: ClosureAppointment;
    otherDate: ClosureAppointment;
    past: ClosureAppointment;
  };
  sendAppointments: {
    pending: ClosureAppointment;
    confirmed: ClosureAppointment;
    unknown: ClosureAppointment;
    unselected: ClosureAppointment;
    emailOnly: ClosureAppointment;
  };
  reopenAppointment: ClosureAppointment;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

function appointment(
  id: string,
  name: string,
  status: ClosureAppointment['status'],
  date: string,
  hour: number,
  options: { phone?: string | null; email?: string | null } = {}
): ClosureAppointment {
  return {
    id,
    name,
    phone: options.phone === undefined ? closurePhones.accepted : options.phone,
    email: options.email ?? null,
    status,
    date,
    hour
  };
}

export async function resetClosureClinic(admin: SupabaseClient): Promise<ClosureClinicFixture> {
  await cleanupClinic(admin, closureClinicA);
  await cleanupClinic(admin, closureClinicB);

  const today = todayInManila();
  const closureDate = addDays(today, 7);
  const sendDate = addDays(today, 8);
  const reopenDate = addDays(today, 9);
  const otherDate = addDays(today, 10);
  const pastDate = addDays(today, -1);

  const branches = await admin.from('branches').insert([
    {
      id: closureClinicA.branchId,
      name: 'Closure Test Branch A',
      time_zone: 'Asia/Manila',
      active: true,
      start_spacing_minutes: 15,
      cleanup_minutes: 10
    },
    {
      id: closureClinicB.branchId,
      name: 'Closure Test Branch B',
      time_zone: 'Asia/Manila',
      active: true,
      start_spacing_minutes: 15,
      cleanup_minutes: 10
    }
  ]);
  assertNoError(branches.error, 'insert closure branches');

  const services = await admin.from('services').insert([
    {
      id: closureClinicA.serviceId,
      name_en: 'Closure Cleaning A',
      name_tl: 'Closure Cleaning A',
      duration_minutes: 30,
      active: true
    },
    {
      id: closureClinicB.serviceId,
      name_en: 'Closure Cleaning B',
      name_tl: 'Closure Cleaning B',
      duration_minutes: 30,
      active: true
    }
  ]);
  assertNoError(services.error, 'insert closure services');

  const offerings = await admin.from('branch_services').insert([
    {
      branch_id: closureClinicA.branchId,
      service_id: closureClinicA.serviceId,
      duration_minutes: 30,
      online_booking_enabled: true
    },
    {
      branch_id: closureClinicB.branchId,
      service_id: closureClinicB.serviceId,
      duration_minutes: 30,
      online_booking_enabled: true
    }
  ]);
  assertNoError(offerings.error, 'insert closure offerings');

  const hours = await admin.from('branch_hours').insert(
    WEEKDAYS.map((weekday) => ({
      branch_id: closureClinicA.branchId,
      weekday,
      open_local: '09:00',
      close_local: '17:00'
    }))
  );
  assertNoError(hours.error, 'insert closure hours');

  const closureAppointments = {
    pending: appointment(
      'c2000000-0000-4000-8000-000000000001',
      closureNames.pending,
      'pending',
      closureDate,
      9
    ),
    confirmed: appointment(
      'c2000000-0000-4000-8000-000000000002',
      closureNames.confirmed,
      'confirmed',
      closureDate,
      10,
      { phone: closurePhones.failedOnce }
    ),
    unknown: appointment(
      'c2000000-0000-4000-8000-000000000003',
      closureNames.unknown,
      'confirmed',
      closureDate,
      11,
      { phone: closurePhones.unknown }
    ),
    unselected: appointment(
      'c2000000-0000-4000-8000-000000000004',
      closureNames.unselected,
      'confirmed',
      closureDate,
      12,
      { phone: closurePhones.unselected }
    ),
    emailOnly: appointment(
      'c2000000-0000-4000-8000-000000000005',
      closureNames.emailOnly,
      'confirmed',
      closureDate,
      13,
      { phone: null, email: 'closure-email-only@example.test' }
    ),
    cancelled: appointment(
      'c2000000-0000-4000-8000-000000000006',
      closureNames.cancelled,
      'cancelled',
      closureDate,
      14
    ),
    otherBranch: appointment(
      'c2000000-0000-4000-8000-000000000007',
      closureNames.otherBranch,
      'confirmed',
      closureDate,
      9,
      { phone: closurePhones.other }
    ),
    otherDate: appointment(
      'c2000000-0000-4000-8000-000000000008',
      closureNames.otherDate,
      'confirmed',
      otherDate,
      9,
      { phone: closurePhones.unknown }
    ),
    past: appointment(
      'c2000000-0000-4000-8000-000000000009',
      closureNames.past,
      'pending',
      pastDate,
      9,
      { phone: closurePhones.other }
    )
  };

  const sendAppointments = {
    pending: appointment(
      'c3000000-0000-4000-8000-000000000001',
      closureNames.pending,
      'pending',
      sendDate,
      9
    ),
    confirmed: appointment(
      'c3000000-0000-4000-8000-000000000002',
      closureNames.confirmed,
      'confirmed',
      sendDate,
      10,
      { phone: closurePhones.failedOnce }
    ),
    unknown: appointment(
      'c3000000-0000-4000-8000-000000000003',
      closureNames.unknown,
      'confirmed',
      sendDate,
      11,
      { phone: closurePhones.unknown }
    ),
    unselected: appointment(
      'c3000000-0000-4000-8000-000000000004',
      closureNames.unselected,
      'confirmed',
      sendDate,
      12,
      { phone: closurePhones.unselected }
    ),
    emailOnly: appointment(
      'c3000000-0000-4000-8000-000000000005',
      closureNames.emailOnly,
      'confirmed',
      sendDate,
      13,
      { phone: null, email: 'closure-send-email@example.test' }
    )
  };

  const reopenAppointment = appointment(
    'c4000000-0000-4000-8000-000000000001',
    closureNames.reopen,
    'confirmed',
    reopenDate,
    9,
    { phone: closurePhones.failedOnce }
  );

  const rows = [
    ...Object.values(closureAppointments).map((item) =>
      appointmentRow(
        item,
        item === closureAppointments.otherBranch ? closureClinicB : closureClinicA
      )
    ),
    ...Object.values(sendAppointments).map((item) => appointmentRow(item, closureClinicA)),
    appointmentRow(reopenAppointment, closureClinicA)
  ];

  const inserted = await admin.from('appointments').insert(rows);
  assertNoError(inserted.error, 'insert closure appointments');

  return {
    clinicA: closureClinicA,
    clinicB: closureClinicB,
    dates: {
      closure: closureDate,
      send: sendDate,
      reopen: reopenDate,
      other: otherDate,
      past: pastDate
    },
    closureAppointments: {
      ...closureAppointments,
      otherBranch: closureAppointments.otherBranch,
      otherDate: closureAppointments.otherDate,
      past: closureAppointments.past
    },
    sendAppointments,
    reopenAppointment
  };
}

export async function cleanupClosureClinic(admin: SupabaseClient): Promise<void> {
  await cleanupClinic(admin, closureClinicA);
  await cleanupClinic(admin, closureClinicB);
}

function appointmentRow(item: ClosureAppointment, clinic: TestClinic) {
  return {
    id: item.id,
    branch_id: clinic.branchId,
    service_id: clinic.serviceId,
    status: item.status,
    starts_at: localSlot(item.date, item.hour),
    ends_at: localSlot(item.date, item.hour, 30),
    patient_name: item.name,
    patient_phone: item.phone,
    patient_email: item.email,
    source: item.status === 'pending' ? 'guest' : 'staff'
  };
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}
