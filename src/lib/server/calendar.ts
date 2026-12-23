import type { SupabaseClient } from '@supabase/supabase-js';

export interface CalendarBranch {
  id: string;
  name: string;
  timeZone: string;
}

export interface CalendarAppointment {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string | null;
  patientEmail: string | null;
  patientNote: string | null;
  source: string;
  serviceId: string;
  serviceNameEn: string;
  serviceNameTl: string;
}

export interface CalendarDay {
  branch: CalendarBranch;
  appointments: CalendarAppointment[];
}

export interface CalendarOffering {
  serviceId: string;
  nameEn: string;
  nameTl: string;
  durationMinutes: number;
  onlineBookingEnabled: boolean;
  active: boolean;
}

export function localDateInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function addLocalDays(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function localDateTimeToUtc(
  localDate: string,
  localTime: string,
  timeZone: string
): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  const timeMatch = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(localTime);

  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (hour > 23 || minute > 59) return null;

  const guess = Date.UTC(year, month - 1, day, hour, minute);

  if (new Date(guess).toISOString().slice(0, 10) !== localDate) {
    return null;
  }

  let utc = guess - zoneOffsetMs(timeZone, new Date(guess));
  utc = guess - zoneOffsetMs(timeZone, new Date(utc));

  return new Date(utc).toISOString();
}

export async function expirePendingAppointments(supabase: SupabaseClient): Promise<void> {
  await supabase.rpc('expire_pending_appointments');
}

export async function loadCalendarDay(
  supabase: SupabaseClient,
  branchId: string,
  localDate: string
): Promise<CalendarDay | null> {
  const branchResult = await supabase
    .from('branches')
    .select('id, name, time_zone')
    .eq('id', branchId)
    .maybeSingle();

  if (branchResult.error || !branchResult.data) return null;

  const branch: CalendarBranch = {
    id: branchResult.data.id,
    name: branchResult.data.name,
    timeZone: branchResult.data.time_zone
  };

  const start = localDateTimeToUtc(localDate, '00:00', branch.timeZone);
  const end = localDateTimeToUtc(addLocalDays(localDate, 1), '00:00', branch.timeZone);

  if (!start || !end) return null;

  const { data, error } = await supabase
    .from('appointments')
    .select(
      'id, status, starts_at, ends_at, patient_name, patient_phone, patient_email, patient_note, source, service_id, services(name_en, name_tl)'
    )
    .eq('branch_id', branchId)
    .gte('starts_at', start)
    .lt('starts_at', end)
    .order('starts_at');

  if (error) return null;

  const appointments = (
    (data ?? []) as Array<{
      id: string;
      status: string;
      starts_at: string;
      ends_at: string;
      patient_name: string;
      patient_phone: string | null;
      patient_email: string | null;
      patient_note: string | null;
      source: string;
      service_id: string;
      services:
        { name_en: string; name_tl: string } | Array<{ name_en: string; name_tl: string }> | null;
    }>
  ).map((appointment) => {
    const service = Array.isArray(appointment.services)
      ? appointment.services[0]
      : appointment.services;

    return {
      id: appointment.id,
      status: appointment.status,
      startsAt: appointment.starts_at,
      endsAt: appointment.ends_at,
      patientName: appointment.patient_name,
      patientPhone: appointment.patient_phone,
      patientEmail: appointment.patient_email,
      patientNote: appointment.patient_note,
      source: appointment.source,
      serviceId: appointment.service_id,
      serviceNameEn: service?.name_en ?? 'Service',
      serviceNameTl: service?.name_tl ?? 'Service'
    };
  });

  return { branch, appointments };
}

export async function loadCalendarOfferings(
  supabase: SupabaseClient,
  branchId: string
): Promise<CalendarOffering[]> {
  const { data, error } = await supabase
    .from('branch_services')
    .select(
      'service_id, duration_minutes, online_booking_enabled, services(name_en, name_tl, active)'
    )
    .eq('branch_id', branchId);

  if (error) return [];

  return (
    (data ?? []) as Array<{
      service_id: string;
      duration_minutes: number;
      online_booking_enabled: boolean;
      services:
        | { name_en: string; name_tl: string; active: boolean }
        | Array<{ name_en: string; name_tl: string; active: boolean }>
        | null;
    }>
  ).flatMap((offering) => {
    const service = Array.isArray(offering.services) ? offering.services[0] : offering.services;

    if (!service) return [];

    return [
      {
        serviceId: offering.service_id,
        nameEn: service.name_en,
        nameTl: service.name_tl,
        durationMinutes: offering.duration_minutes,
        onlineBookingEnabled: offering.online_booking_enabled,
        active: service.active
      }
    ];
  });
}

function zoneOffsetMs(timeZone: string, date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return (
    Date.UTC(
      value('year'),
      value('month') - 1,
      value('day'),
      value('hour'),
      value('minute'),
      value('second')
    ) - date.getTime()
  );
}
