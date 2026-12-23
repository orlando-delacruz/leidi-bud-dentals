import type { SupabaseClient } from '@supabase/supabase-js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FieldIssue = 'required' | 'invalid';

export interface AvailabilityQuery {
  branchId: string;
  serviceId: string;
  localDate: string;
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

export function isBookingDateWithinWindow(localDate: string, today: string, maxDays = 60): boolean {
  const target = parseIsoDate(localDate);
  const start = parseIsoDate(today);

  if (target === null || start === null || !Number.isInteger(maxDays) || maxDays < 0) {
    return false;
  }

  return target >= start && target <= start + maxDays * 86_400_000;
}

export function localDateForInstant(instant: string, timeZone: string): string | null {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return null;

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);

    const value = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '';

    const year = value('year');
    const month = value('month');
    const day = value('day');

    if (!year || !month || !day) return null;
    return `${year}-${month}-${day}`;
  } catch {
    return null;
  }
}

export function parseAvailabilityQuery(
  params: URLSearchParams
): { ok: true; query: AvailabilityQuery } | { ok: false; fields: Record<string, FieldIssue> } {
  const branch = params.get('branch')?.trim() ?? '';
  const service = params.get('service')?.trim() ?? '';
  const date = params.get('date')?.trim() ?? '';

  const fields: Record<string, FieldIssue> = {};

  if (!branch) fields.branch = 'required';
  else if (!isUuid(branch)) fields.branch = 'invalid';

  if (!service) fields.service = 'required';
  else if (!isUuid(service)) fields.service = 'invalid';

  if (!date) fields.date = 'required';
  else if (!isValidIsoDate(date)) fields.date = 'invalid';

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    query: { branchId: branch, serviceId: service, localDate: date }
  };
}

export async function getAvailableSlots(
  supabase: SupabaseClient,
  query: AvailabilityQuery,
  options: { onlineOnly?: boolean; excludeAppointmentId?: string | null } = {}
): Promise<{ ok: true; slots: string[] } | { ok: false }> {
  const { data, error } = await supabase.rpc('get_available_slots', {
    p_branch_id: query.branchId,
    p_service_id: query.serviceId,
    p_local_date: query.localDate,
    p_online_only: options.onlineOnly ?? true,
    p_exclude_appointment_id: options.excludeAppointmentId ?? null
  });

  if (error) return { ok: false };

  const rows = (data ?? []) as Array<{ starts_at: string }>;

  return {
    ok: true,
    slots: rows.map((row) => new Date(row.starts_at).toISOString())
  };
}

export async function getBranchTimeZone(
  supabase: SupabaseClient,
  branchId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('branches')
    .select('time_zone')
    .eq('id', branchId)
    .maybeSingle();

  if (error || !data || typeof data.time_zone !== 'string') return null;
  return data.time_zone;
}

function parseIsoDate(value: string): number | null {
  if (!ISO_DATE.test(value)) return null;

  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) return null;

  return new Date(time).toISOString().slice(0, 10) === value ? time : null;
}
