import { randomUUID } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  expirePendingAppointments,
  loadCalendarDay,
  loadCalendarOfferings,
  localDateInZone,
  localDateTimeToUtc
} from '#lib/server/calendar.ts';
import { actionFailure, answerAppointment } from '#lib/server/appointment-actions.ts';
import {
  isoWeekday,
  loadCalendarWeek,
  type WeekBranch,
  type WeekData
} from '#lib/server/calendar-week.ts';
import { patientUpdateAction } from '#lib/server/appointment-notice-actions.ts';
import { loadPatientUpdates } from '#lib/server/appointment-notices.ts';
import { createStaffAdminClient } from '#lib/server/staff.ts';
import { parseGuestBookingInput } from '#lib/server/bookings.ts';
import { isUuid, isValidIsoDate } from '#lib/server/scheduling.ts';

const emptyWeek: WeekData = { days: [], openTimes: [], closed: false };

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.user || !locals.staff) {
    redirect(303, '/staff/login');
  }

  if (!locals.supabase) {
    return {
      branches: [],
      selectedBranch: null,
      date: '',
      week: emptyWeek,
      appointments: [],
      offerings: [],
      updates: {},
      saved: '',
      unavailable: true
    };
  }

  const saved = url.searchParams.get('saved') ?? '';

  let branches: WeekBranch[] = [];

  if (locals.isOwner || locals.branchIds.length > 0) {
    let query = locals.supabase
      .from('branches')
      .select('id, name, time_zone, cleanup_minutes')
      .order('active', { ascending: false })
      .order('sort_order')
      .order('name');

    if (!locals.isOwner) {
      query = query.in('id', locals.branchIds);
    }

    const branchResult = await query;

    branches = branchResult.error
      ? []
      : (branchResult.data ?? []).map((branch) => ({
          id: branch.id as string,
          name: branch.name as string,
          timeZone: branch.time_zone as string,
          cleanupMinutes: branch.cleanup_minutes as number
        }));
  }

  const requestedBranch = url.searchParams.get('branch') ?? '';
  const requestedDate = url.searchParams.get('date') ?? '';
  const date = isValidIsoDate(requestedDate)
    ? requestedDate
    : localDateInZone(new Date(), branches[0]?.timeZone ?? 'Asia/Manila');

  let selectedBranch = branches.find((branch) => branch.id === requestedBranch) ?? null;

  if (!selectedBranch && branches.length > 0) {
    // With no branch chosen, open the one that sees patients on that day.
    const [weekly, oneDay] = await Promise.all([
      locals.supabase.from('branch_hours').select('branch_id').eq('weekday', isoWeekday(date)),
      locals.supabase.from('branch_date_hours').select('branch_id').eq('local_date', date)
    ]);
    const open = new Set(
      [...(weekly.data ?? []), ...(oneDay.data ?? [])].map((row) => row.branch_id)
    );
    selectedBranch = branches.find((branch) => open.has(branch.id)) ?? branches[0]!;
  }

  if (!selectedBranch) {
    return {
      branches,
      selectedBranch: null,
      date: '',
      week: emptyWeek,
      appointments: [],
      offerings: [],
      updates: {},
      saved: '',
      unavailable: false
    };
  }

  await expirePendingAppointments(locals.supabase);

  const calendar = await loadCalendarDay(locals.supabase, selectedBranch.id, date);
  const offerings = await loadCalendarOfferings(locals.supabase, selectedBranch.id);
  const lengths = offerings.filter((item) => item.active).map((item) => item.durationMinutes);
  const week = await loadCalendarWeek(
    locals.supabase,
    branches,
    selectedBranch,
    date,
    lengths.length > 0 ? Math.min(...lengths) : null
  );

  const admin = createStaffAdminClient();
  const updates = admin ? await loadPatientUpdates(admin, calendar?.appointments ?? []) : {};

  return {
    branches,
    selectedBranch,
    date,
    week,
    updates,
    appointments: calendar?.appointments ?? [],
    offerings,
    saved,
    unavailable: false
  };
};

function read(form: FormData, key: string): string {
  return String(form.get(key) ?? '').trim();
}

function canAccessBranch(locals: App.Locals, branchId: string): boolean {
  return locals.isOwner || locals.branchIds.includes(branchId);
}

function calendarUrl(branchId: string, date: string, saved?: string): string {
  const params = new URLSearchParams();
  if (branchId) params.set('branch', branchId);
  if (date) params.set('date', date);
  if (saved) params.set('saved', saved);
  return `/staff/appointments?${params.toString()}`;
}

async function branchTimeZone(locals: App.Locals, branchId: string): Promise<string | null> {
  if (!locals.supabase) return null;

  const { data, error } = await locals.supabase
    .from('branches')
    .select('time_zone')
    .eq('id', branchId)
    .maybeSingle();

  if (error || !data) return null;
  return data.time_zone;
}

export const actions: Actions = {
  refresh: async ({ request, locals }) => {
    if (!locals.user || !locals.staff) {
      return fail(401, { action: 'refresh', formError: 'sign_in_required' });
    }

    const form = await request.formData();
    const branchId = read(form, 'branch');
    const date = read(form, 'date');

    if (branchId && !isUuid(branchId)) {
      return fail(400, { action: 'refresh', formError: 'invalid_request' });
    }

    if (date && !isValidIsoDate(date)) {
      return fail(400, { action: 'refresh', formError: 'invalid_request' });
    }

    redirect(303, calendarUrl(branchId, date));
  },

  create: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'create', formError: 'sign_in_required' });
    }

    const form = await request.formData();
    const branchId = read(form, 'branchId');
    const serviceId = read(form, 'serviceId');
    const date = read(form, 'date');
    const time = read(form, 'time');

    if (!canAccessBranch(locals, branchId) || !isUuid(serviceId) || !isValidIsoDate(date)) {
      return fail(403, { action: 'create', formError: 'access_denied' });
    }

    const timeZone = await branchTimeZone(locals, branchId);
    const startsAt = timeZone ? localDateTimeToUtc(date, time, timeZone) : null;

    if (!startsAt) {
      return fail(400, { action: 'create', fields: { time: 'invalid' } });
    }

    const parsed = parseGuestBookingInput({
      operationKey: randomUUID(),
      branchId,
      serviceId,
      startsAt,
      patientName: read(form, 'name'),
      patientPhone: read(form, 'phone'),
      patientEmail: read(form, 'email')
    });

    if (!parsed.ok) {
      return fail(400, { action: 'create', fields: parsed.fields });
    }

    const result = await locals.supabase.rpc('create_staff_appointment', {
      p_operation_key: parsed.value.operationKey,
      p_branch_id: parsed.value.branchId,
      p_service_id: parsed.value.serviceId,
      p_starts_at: parsed.value.startsAt,
      p_patient_name: parsed.value.patientName,
      p_patient_phone: parsed.value.patientPhone,
      p_patient_email: parsed.value.patientEmail
    });

    if (result.error) return actionFailure('create', result.error);

    redirect(303, calendarUrl(branchId, date, 'create'));
  },

  confirm: async ({ request, locals }) => {
    return answerAppointment(request, locals, 'confirm', (branchId, date) =>
      calendarUrl(branchId, date, 'confirm')
    );
  },

  decline: async ({ request, locals }) => {
    return answerAppointment(request, locals, 'decline', (branchId, date) =>
      calendarUrl(branchId, date, 'decline')
    );
  },

  cancel: async ({ request, locals }) => {
    return answerAppointment(request, locals, 'cancel', (branchId, date) =>
      calendarUrl(branchId, date, 'cancel')
    );
  },

  sendUpdate: async (event) =>
    patientUpdateAction(event, 'visit', 'send', (branchId, date) =>
      calendarUrl(branchId, date, 'update')
    ),

  retryUpdate: async (event) =>
    patientUpdateAction(event, 'visit', 'retry', (branchId, date) =>
      calendarUrl(branchId, date, 'update')
    ),

  reschedule: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'reschedule', formError: 'sign_in_required' });
    }

    const form = await request.formData();
    const appointmentId = read(form, 'appointmentId');
    const branchId = read(form, 'branchId');
    const serviceId = read(form, 'serviceId');
    const date = read(form, 'date');
    const time = read(form, 'time');

    if (
      !isUuid(appointmentId) ||
      !canAccessBranch(locals, branchId) ||
      !isUuid(serviceId) ||
      !isValidIsoDate(date)
    ) {
      return fail(403, { action: 'reschedule', formError: 'access_denied' });
    }

    const timeZone = await branchTimeZone(locals, branchId);
    const startsAt = timeZone ? localDateTimeToUtc(date, time, timeZone) : null;

    if (!startsAt) {
      return fail(400, { action: 'reschedule', fields: { time: 'invalid' } });
    }

    const result = await locals.supabase.rpc('reschedule_appointment', {
      p_operation_key: randomUUID(),
      p_appointment_id: appointmentId,
      p_branch_id: branchId,
      p_service_id: serviceId,
      p_starts_at: startsAt
    });

    if (result.error) return actionFailure('reschedule', result.error);

    redirect(303, calendarUrl(branchId, date, 'reschedule'));
  }
};
