import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addLocalDays, localDateInZone, localDateTimeToUtc } from '#lib/server/calendar.ts';
import { isUuid, isValidIsoDate } from '#lib/server/scheduling.ts';

export interface ClosureBranch {
  id: string;
  name: string;
  timeZone: string;
}

export interface ClosureVisit {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string | null;
  patientEmail: string | null;
  source: string;
  serviceNameEn: string;
  serviceNameTl: string;
  messengerRecordedAt: string | null;
  delivery: ClosureDelivery | null;
}

export type ClosureDeliveryStatus =
  'queued' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'unknown' | 'skipped';

export interface ClosureDelivery {
  notificationId: string;
  channel: 'sms' | 'email';
  status: ClosureDeliveryStatus;
  attemptCount: number;
  failureCode: string | null;
}

export interface ClosureWorkspace {
  branches: ClosureBranch[];
  selectedBranch: ClosureBranch | null;
  date: string;
  closureId: string | null;
  visits: ClosureVisit[];
  saved: string;
  saveKey: string;
  reopenKey: string;
  messengerKeys: Record<string, string>;
  unavailable: boolean;
}

interface AppointmentRow {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string;
  patient_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  source: string;
  services:
    { name_en: string; name_tl: string } | Array<{ name_en: string; name_tl: string }> | null;
}

export function canAccessClosureBranch(
  branchId: string,
  isOwner: boolean,
  branchIds: string[]
): boolean {
  return isUuid(branchId) && (isOwner || branchIds.includes(branchId));
}

export async function loadClosureWorkspace(
  supabase: SupabaseClient,
  options: {
    isOwner: boolean;
    branchIds: string[];
    requestedBranchId: string;
    requestedDate: string;
    saved: string;
    deliveryAdmin: SupabaseClient | null;
  }
): Promise<ClosureWorkspace> {
  // Open branches first, matching the calendar.
  let query = supabase
    .from('branches')
    .select('id, name, time_zone')
    .order('active', { ascending: false })
    .order('sort_order')
    .order('name');

  if (!options.isOwner) {
    query = query.in('id', options.branchIds);
  }

  const branchResult = await query;

  if (branchResult.error) {
    return emptyWorkspace(true);
  }

  const branches = (
    (branchResult.data ?? []) as Array<{
      id: string;
      name: string;
      time_zone: string;
    }>
  ).map((branch) => ({
    id: branch.id,
    name: branch.name,
    timeZone: branch.time_zone
  }));

  const selectedBranch =
    branches.find((branch) => branch.id === options.requestedBranchId) ?? branches[0] ?? null;

  if (!selectedBranch) {
    return { ...emptyWorkspace(false), branches, saved: options.saved };
  }

  const date = isValidIsoDate(options.requestedDate)
    ? options.requestedDate
    : localDateInZone(new Date(), selectedBranch.timeZone);

  const closureResult = await supabase
    .from('closures')
    .select('id, branch_id, local_date')
    .eq('branch_id', selectedBranch.id)
    .eq('local_date', date)
    .maybeSingle();

  if (closureResult.error) {
    return {
      ...emptyWorkspace(true),
      branches,
      selectedBranch,
      date,
      saved: options.saved
    };
  }

  const closureId = closureResult.data?.id ?? null;
  const visits = closureId
    ? await loadImpactedVisits(supabase, options.deliveryAdmin, closureId)
    : await loadProspectiveVisits(supabase, selectedBranch, date);

  return {
    branches,
    selectedBranch,
    date,
    closureId,
    visits,
    saved: options.saved,
    saveKey: randomUUID(),
    reopenKey: randomUUID(),
    messengerKeys: Object.fromEntries(visits.map((visit) => [visit.id, randomUUID()])),
    unavailable: false
  };
}

export type ClosureWriteResult =
  { ok: true; closureId: string } | { ok: false; formError: ClosureError };

export type ClosureError =
  'access_denied' | 'past_date' | 'already_closed' | 'not_found' | 'unavailable';

export async function saveClosure(
  supabase: SupabaseClient,
  operationKey: string,
  branchId: string,
  localDate: string
): Promise<ClosureWriteResult> {
  const result = await supabase.rpc('save_closure', {
    p_operation_key: operationKey,
    p_branch_id: branchId,
    p_local_date: localDate
  });

  if (!result.error) {
    return { ok: true, closureId: String(result.data) };
  }

  return { ok: false, formError: mapClosureError(result.error.code) };
}

export async function reopenClosure(
  supabase: SupabaseClient,
  operationKey: string,
  closureId: string
): Promise<ClosureWriteResult> {
  const result = await supabase.rpc('reopen_closure', {
    p_operation_key: operationKey,
    p_closure_id: closureId
  });

  if (!result.error) {
    return { ok: true, closureId: String(result.data) };
  }

  return { ok: false, formError: mapClosureError(result.error.code) };
}

export async function recordClosureMessenger(
  supabase: SupabaseClient,
  operationKey: string,
  closureId: string,
  appointmentId: string
): Promise<ClosureWriteResult> {
  const result = await supabase.rpc('record_closure_messenger', {
    p_operation_key: operationKey,
    p_closure_id: closureId,
    p_appointment_id: appointmentId
  });

  if (!result.error) {
    return { ok: true, closureId: String(result.data) };
  }

  return { ok: false, formError: mapClosureError(result.error.code) };
}

function mapClosureError(code: string | undefined): ClosureError {
  if (code === '42501') return 'access_denied';
  if (code === '23514') return 'past_date';
  if (code === '22P02') return 'not_found';
  if (code === 'P0002') return 'not_found';
  if (code === '23505') return 'already_closed';
  return 'unavailable';
}

async function loadImpactedVisits(
  supabase: SupabaseClient,
  deliveryAdmin: SupabaseClient | null,
  closureId: string
): Promise<ClosureVisit[]> {
  const { data, error } = await supabase
    .from('closure_impacts')
    .select(
      'appointment_id, messenger_recorded_at, appointments!inner(id, status, starts_at, ends_at, patient_name, patient_phone, patient_email, source, services(name_en, name_tl))'
    )
    .eq('closure_id', closureId);

  if (error) return [];

  const deliveries = deliveryAdmin
    ? await loadDeliveries(deliveryAdmin, closureId)
    : new Map<string, ClosureDelivery>();

  const rows = (data ?? []) as Array<{
    messenger_recorded_at: string | null;
    appointments: AppointmentRow | AppointmentRow[] | null;
  }>;

  return rows
    .map((row) => {
      const appointment = Array.isArray(row.appointments) ? row.appointments[0] : row.appointments;
      if (!appointment) return null;
      return {
        ...toVisit(appointment, row.messenger_recorded_at),
        delivery: deliveries.get(appointment.id) ?? null
      };
    })
    .filter((visit): visit is ClosureVisit => visit !== null)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

async function loadDeliveries(
  admin: SupabaseClient,
  closureId: string
): Promise<Map<string, ClosureDelivery>> {
  const { data, error } = await admin
    .from('notifications')
    .select('id, impact_appointment_id, channel, status, attempt_count, failure_code')
    .eq('impact_closure_id', closureId);

  if (error) return new Map();

  const priority: Record<ClosureDeliveryStatus, number> = {
    accepted: 0,
    delivered: 0,
    unknown: 1,
    failed: 2,
    sending: 3,
    queued: 4,
    skipped: 5
  };

  const deliveries = new Map<string, ClosureDelivery>();

  for (const row of (data ?? []) as Array<{
    id: string;
    impact_appointment_id: string | null;
    channel: 'sms' | 'email';
    status: ClosureDeliveryStatus;
    attempt_count: number;
    failure_code: string | null;
  }>) {
    if (!row.impact_appointment_id) continue;

    const next: ClosureDelivery = {
      notificationId: row.id,
      channel: row.channel,
      status: row.status,
      attemptCount: row.attempt_count,
      failureCode: row.failure_code
    };
    const current = deliveries.get(row.impact_appointment_id);

    if (!current || priority[next.status] < priority[current.status]) {
      deliveries.set(row.impact_appointment_id, next);
    }
  }

  return deliveries;
}

async function loadProspectiveVisits(
  supabase: SupabaseClient,
  branch: ClosureBranch,
  date: string
): Promise<ClosureVisit[]> {
  const start = localDateTimeToUtc(date, '00:00', branch.timeZone);
  const end = localDateTimeToUtc(addLocalDays(date, 1), '00:00', branch.timeZone);

  if (!start || !end) return [];

  const { data, error } = await supabase
    .from('appointments')
    .select(
      'id, status, starts_at, ends_at, patient_name, patient_phone, patient_email, source, services(name_en, name_tl)'
    )
    .eq('branch_id', branch.id)
    .in('status', ['pending', 'confirmed'])
    .gte('starts_at', start)
    .lt('starts_at', end)
    .gt('starts_at', new Date().toISOString())
    .order('starts_at');

  if (error) return [];

  return ((data ?? []) as AppointmentRow[]).map((appointment) => toVisit(appointment, null));
}

function toVisit(appointment: AppointmentRow, messengerRecordedAt: string | null): ClosureVisit {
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
    source: appointment.source,
    serviceNameEn: service?.name_en ?? 'Service',
    serviceNameTl: service?.name_tl ?? 'Service',
    messengerRecordedAt,
    delivery: null
  };
}

function emptyWorkspace(unavailable: boolean): ClosureWorkspace {
  return {
    branches: [],
    selectedBranch: null,
    date: '',
    closureId: null,
    visits: [],
    saved: '',
    saveKey: '',
    reopenKey: '',
    messengerKeys: {},
    unavailable
  };
}
