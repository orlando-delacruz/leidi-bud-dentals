import type { SupabaseClient } from '@supabase/supabase-js';
import { localDateInZone } from '#lib/server/calendar.ts';
import { isValidIsoDate } from '#lib/server/scheduling.ts';

export interface ConfigurationBranch {
  id: string;
  name: string;
  timeZone: string;
  active: boolean;
  startSpacingMinutes: number;
  cleanupMinutes: number;
}

export interface ConfigurationService {
  id: string;
  nameEn: string;
  nameTl: string;
  durationMinutes: number;
  active: boolean;
  groupId: string | null;
  priceMin: number | null;
  priceMax: number | null;
}

export interface ConfigurationOffering {
  branchId: string;
  serviceId: string;
  durationMinutes: number;
  onlineBookingEnabled: boolean;
}

export interface ConfigurationHours {
  id: string;
  weekday: number;
  openLocal: string;
  closeLocal: string;
}

export interface ConfigurationData {
  branches: ConfigurationBranch[];
  services: ConfigurationService[];
  groups: Array<{ id: string; name: string }>;
  offerings: ConfigurationOffering[];
}

export interface HourWindowInput {
  weekday: number;
  openLocal: string;
  closeLocal: string;
}

export type ConfigurationResult =
  | { ok: true }
  | {
      ok: false;
      code: 'access_denied' | 'invalid' | 'conflict' | 'overlap' | 'unavailable';
      fields?: Record<string, string>;
    }
  | { ok: false; code: 'visits'; conflicts: string[] };

const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

export async function loadConfiguration(
  supabase: SupabaseClient
): Promise<ConfigurationData | null> {
  const [branchesResult, servicesResult, offeringsResult, groupsResult] = await Promise.all([
    supabase
      .from('branches')
      .select('id, name, time_zone, active, start_spacing_minutes, cleanup_minutes')
      .order('name'),
    supabase
      .from('services')
      .select('id, name_en, name_tl, duration_minutes, active, group_id, price_min, price_max')
      .order('sort_order')
      .order('name_en'),
    supabase
      .from('branch_services')
      .select('branch_id, service_id, duration_minutes, online_booking_enabled'),
    supabase.from('service_groups').select('id, name_en').order('sort_order')
  ]);

  if (branchesResult.error || servicesResult.error || offeringsResult.error || groupsResult.error) {
    return null;
  }

  return {
    branches: (
      (branchesResult.data ?? []) as Array<{
        id: string;
        name: string;
        time_zone: string;
        active: boolean;
        start_spacing_minutes: number;
        cleanup_minutes: number;
      }>
    ).map((branch) => ({
      id: branch.id,
      name: branch.name,
      timeZone: branch.time_zone,
      active: branch.active,
      startSpacingMinutes: branch.start_spacing_minutes,
      cleanupMinutes: branch.cleanup_minutes
    })),
    services: (
      (servicesResult.data ?? []) as Array<{
        id: string;
        name_en: string;
        name_tl: string;
        duration_minutes: number;
        active: boolean;
        group_id: string | null;
        price_min: number | null;
        price_max: number | null;
      }>
    ).map((service) => ({
      id: service.id,
      nameEn: service.name_en,
      nameTl: service.name_tl,
      durationMinutes: service.duration_minutes,
      active: service.active,
      groupId: service.group_id,
      priceMin: service.price_min,
      priceMax: service.price_max
    })),
    groups: ((groupsResult.data ?? []) as Array<{ id: string; name_en: string }>).map((group) => ({
      id: group.id,
      name: group.name_en
    })),
    offerings: (
      (offeringsResult.data ?? []) as Array<{
        branch_id: string;
        service_id: string;
        duration_minutes: number;
        online_booking_enabled: boolean;
      }>
    ).map((offering) => ({
      branchId: offering.branch_id,
      serviceId: offering.service_id,
      durationMinutes: offering.duration_minutes,
      onlineBookingEnabled: offering.online_booking_enabled
    }))
  };
}

export async function loadBranchHours(
  supabase: SupabaseClient,
  branchId: string
): Promise<ConfigurationHours[]> {
  const { data, error } = await supabase
    .from('branch_hours')
    .select('id, weekday, open_local, close_local')
    .eq('branch_id', branchId)
    .order('weekday')
    .order('open_local');

  if (error) return [];

  return (
    (data ?? []) as Array<{
      id: string;
      weekday: number;
      open_local: string;
      close_local: string;
    }>
  ).map((hours) => ({
    id: hours.id,
    weekday: hours.weekday,
    openLocal: hours.open_local.slice(0, 5),
    closeLocal: hours.close_local.slice(0, 5)
  }));
}

export interface OneDayHours {
  date: string;
  windows: Array<{ openLocal: string; closeLocal: string }>;
}

/** Upcoming one-day schedules of a branch, soonest first. */
export async function loadOneDayHours(
  supabase: SupabaseClient,
  branchId: string,
  today: string
): Promise<OneDayHours[]> {
  const { data, error } = await supabase
    .from('branch_date_hours')
    .select('local_date, open_local, close_local')
    .eq('branch_id', branchId)
    .gte('local_date', today)
    .order('local_date')
    .order('open_local');

  if (error) return [];

  const days = new Map<string, OneDayHours>();

  for (const row of (data ?? []) as Array<{
    local_date: string;
    open_local: string;
    close_local: string;
  }>) {
    const day = days.get(row.local_date) ?? { date: row.local_date, windows: [] };
    day.windows.push({
      openLocal: row.open_local.slice(0, 5),
      closeLocal: row.close_local.slice(0, 5)
    });
    days.set(row.local_date, day);
  }

  return [...days.values()];
}

/** Replaces one date's hours; no windows restores the weekly hours. */
export async function saveOneDayHours(
  supabase: SupabaseClient,
  input: {
    operationKey: string;
    branchId: string;
    date: string;
    windows: Array<{ openLocal: string; closeLocal: string }>;
  }
): Promise<ConfigurationResult> {
  if (
    !isValidIsoDate(input.date) ||
    input.windows.some(
      (window) =>
        !TIME.test(window.openLocal) ||
        !TIME.test(window.closeLocal) ||
        window.openLocal >= window.closeLocal
    )
  ) {
    return { ok: false, code: 'invalid', fields: { oneDay: 'invalid' } };
  }

  const { error } = await supabase.rpc('save_date_hours', {
    p_operation_key: input.operationKey,
    p_branch_id: input.branchId,
    p_local_date: input.date,
    p_hours: input.windows.map((window) => ({
      open_local: window.openLocal,
      close_local: window.closeLocal
    }))
  });

  if (!error) return { ok: true };

  if (error.code === VISIT_CONFLICT) return visitConflict(error.details);
  if (error.code === '23P01') return { ok: false, code: 'overlap', fields: { oneDay: 'overlap' } };
  if (error.code === '23514') return { ok: false, code: 'invalid', fields: { oneDay: 'past' } };

  return mapWriteError(error);
}

export async function saveBranchDetails(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  actorUserId: string,
  input: { branchId: string; name: string; timeZone: string; active: boolean }
): Promise<ConfigurationResult> {
  const name = input.name.trim();
  const timeZone = input.timeZone.trim();
  const fields: Record<string, string> = {};

  if (!name) fields.name = 'required';
  if (!timeZone) fields.timeZone = 'required';

  if (Object.keys(fields).length > 0) {
    return { ok: false, code: 'invalid', fields };
  }

  const { data, error } = await supabase
    .from('branches')
    .update({ name, time_zone: timeZone, active: input.active })
    .eq('id', input.branchId)
    .select('id');

  if (error) {
    return mapWriteError(error);
  }

  if ((data ?? []).length === 0) {
    return { ok: false, code: 'access_denied' };
  }

  if (!(await audit(admin, actorUserId, 'branch.updated', input.branchId, input.branchId))) {
    return { ok: false, code: 'unavailable' };
  }

  return { ok: true };
}

export async function saveBranchTiming(
  supabase: SupabaseClient,
  input: {
    operationKey: string;
    branchId: string;
    startSpacingMinutes: number;
    cleanupMinutes: number;
    hours: HourWindowInput[];
  }
): Promise<ConfigurationResult> {
  const fields: Record<string, string> = {};

  if (input.startSpacingMinutes <= 0 || !Number.isInteger(input.startSpacingMinutes)) {
    fields.spacing = 'invalid';
  }
  if (input.cleanupMinutes < 0 || !Number.isInteger(input.cleanupMinutes)) {
    fields.cleanup = 'invalid';
  }

  const hours = input.hours.map((window) => ({
    weekday: window.weekday,
    open_local: window.openLocal,
    close_local: window.closeLocal
  }));

  if (
    hours.length === 0 ||
    hours.some(
      (window) =>
        !Number.isInteger(window.weekday) ||
        window.weekday < 1 ||
        window.weekday > 7 ||
        !TIME.test(window.open_local) ||
        !TIME.test(window.close_local)
    )
  ) {
    fields.hours = 'invalid';
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, code: 'invalid', fields };
  }

  const { error } = await supabase.rpc('save_branch_timing', {
    p_operation_key: input.operationKey,
    p_branch_id: input.branchId,
    p_start_spacing_minutes: input.startSpacingMinutes,
    p_cleanup_minutes: input.cleanupMinutes,
    p_hours: hours
  });

  if (!error) return { ok: true };

  if (error.code === VISIT_CONFLICT) return visitConflict(error.details);

  if (error.code === '23P01') {
    return { ok: false, code: 'overlap', fields: { hours: 'overlap' } };
  }

  if (error.code === '23514') {
    return { ok: false, code: 'conflict', fields: { hours: 'conflict' } };
  }

  return mapWriteError(error);
}

export async function saveService(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  actorUserId: string,
  input: {
    id: string | null;
    nameEn: string;
    nameTl: string;
    durationMinutes: number;
    active: boolean;
  }
): Promise<ConfigurationResult> {
  const nameEn = input.nameEn.trim();
  const nameTl = input.nameTl.trim();
  const fields: Record<string, string> = {};

  if (!nameEn) fields.nameEn = 'required';
  if (!nameTl) fields.nameTl = 'required';
  if (input.durationMinutes <= 0 || !Number.isInteger(input.durationMinutes)) {
    fields.durationMinutes = 'invalid';
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, code: 'invalid', fields };
  }

  const values = {
    name_en: nameEn,
    name_tl: nameTl,
    duration_minutes: input.durationMinutes,
    active: input.active
  };

  const result = input.id
    ? await supabase.from('services').update(values).eq('id', input.id).select('id')
    : await supabase.from('services').insert(values).select('id').single();

  if (result.error) {
    return mapWriteError(result.error);
  }

  const subjectId = Array.isArray(result.data)
    ? (result.data[0]?.id ?? input.id)
    : (result.data?.id ?? input.id);

  if (!subjectId) {
    return { ok: false, code: 'unavailable' };
  }

  if (!(await audit(admin, actorUserId, 'service.saved', subjectId, null))) {
    return { ok: false, code: 'unavailable' };
  }

  return { ok: true };
}

export async function saveOffering(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  actorUserId: string,
  input: {
    branchId: string;
    serviceId: string;
    durationMinutes: number;
    onlineBookingEnabled: boolean;
  }
): Promise<ConfigurationResult> {
  if (input.durationMinutes <= 0 || !Number.isInteger(input.durationMinutes)) {
    return { ok: false, code: 'invalid', fields: { durationMinutes: 'invalid' } };
  }

  const { data, error } = await supabase
    .from('branch_services')
    .upsert(
      {
        branch_id: input.branchId,
        service_id: input.serviceId,
        duration_minutes: input.durationMinutes,
        online_booking_enabled: input.onlineBookingEnabled
      },
      { onConflict: 'branch_id,service_id' }
    )
    .select('branch_id');

  if (error) {
    return mapWriteError(error);
  }

  if ((data ?? []).length === 0) {
    return { ok: false, code: 'access_denied' };
  }

  if (!(await audit(admin, actorUserId, 'offering.saved', input.serviceId, input.branchId))) {
    return { ok: false, code: 'unavailable' };
  }

  return { ok: true };
}

// Raised by the database when saved visits would no longer fit the new settings.
const VISIT_CONFLICT = 'LB001';

function visitConflict(details: string | undefined): ConfigurationResult {
  try {
    const ids: unknown = JSON.parse(details ?? '[]');
    return { ok: false, code: 'visits', conflicts: Array.isArray(ids) ? ids.map(String) : [] };
  } catch {
    return { ok: false, code: 'visits', conflicts: [] };
  }
}

export interface ConflictingVisit {
  id: string;
  branchId: string;
  branchName: string;
  date: string;
  startsAt: string;
  timeZone: string;
  patientName: string;
  serviceName: string;
}

export async function loadConflictingVisits(
  supabase: SupabaseClient,
  ids: string[]
): Promise<ConflictingVisit[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('id, branch_id, starts_at, patient_name, services(name_en), branches(name, time_zone)')
    .in('id', ids)
    .order('starts_at');

  if (error) return [];

  type One<T> = T | T[] | null;
  const one = <T>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

  return (
    (data ?? []) as unknown as Array<{
      id: string;
      branch_id: string;
      starts_at: string;
      patient_name: string;
      services: One<{ name_en: string }>;
      branches: One<{ name: string; time_zone: string }>;
    }>
  ).map((visit) => {
    const branch = one(visit.branches);
    const timeZone = branch?.time_zone ?? 'Asia/Manila';

    return {
      id: visit.id,
      branchId: visit.branch_id,
      branchName: branch?.name ?? 'Branch',
      date: localDateInZone(new Date(visit.starts_at), timeZone),
      startsAt: visit.starts_at,
      timeZone,
      patientName: visit.patient_name,
      serviceName: one(visit.services)?.name_en ?? 'Service'
    };
  });
}

function mapWriteError(error: { code?: string; details?: string }): ConfigurationResult {
  const { code } = error;

  if (code === VISIT_CONFLICT) return visitConflict(error.details);
  if (code === '42501') return { ok: false, code: 'access_denied' };

  if (code === '23514') {
    return { ok: false, code: 'invalid', fields: { timeZone: 'invalid' } };
  }

  return { ok: false, code: 'unavailable' };
}

async function audit(
  admin: SupabaseClient,
  actorUserId: string,
  operation: string,
  subjectId: string,
  branchId: string | null
): Promise<boolean> {
  const { error } = await admin.from('audit_events').insert({
    branch_id: branchId,
    actor_user_id: actorUserId,
    actor_kind: 'staff',
    operation,
    subject_id: subjectId
  });

  return !error;
}
