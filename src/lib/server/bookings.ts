import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getAvailableSlots,
  getBranchTimeZone,
  isUuid,
  localDateForInstant,
  type FieldIssue
} from '#lib/server/scheduling.ts';

export interface GuestBookingDraft {
  operationKey: string;
  branchId: string;
  serviceId: string;
  startsAt: string;
  patientName: string;
  patientPhone?: string | null;
  patientEmail?: string | null;
  patientNote?: string | null;
}

export interface GuestBookingInput {
  operationKey: string;
  branchId: string;
  serviceId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string | null;
  patientEmail: string | null;
  patientNote?: string;
}

export type GuestBookingResult =
  | { ok: true; appointmentId: string }
  | { ok: false; code: 'invalid_input'; fields: Record<string, FieldIssue> }
  | { ok: false; code: 'unavailable'; slots: string[] }
  | { ok: false; code: 'operation_mismatch' }
  | { ok: false; code: 'server_error' };

export function parseGuestBookingInput(
  draft: GuestBookingDraft
): { ok: true; value: GuestBookingInput } | { ok: false; fields: Record<string, FieldIssue> } {
  const operationKey = draft.operationKey.trim();
  const branchId = draft.branchId.trim();
  const serviceId = draft.serviceId.trim();
  const startsAt = draft.startsAt.trim();
  const name = draft.patientName.trim();
  const phoneRaw = draft.patientPhone?.trim() ?? '';
  const email = draft.patientEmail?.trim() ?? '';
  const phone = phoneRaw.replace(/[\s()-]/g, '');
  const note = draft.patientNote?.trim() ?? '';

  const fields: Record<string, FieldIssue> = {};

  if (!isUuid(operationKey)) fields.operationKey = 'invalid';
  if (!isUuid(branchId)) fields.branch = 'invalid';
  if (!isUuid(serviceId)) fields.service = 'invalid';

  if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
    fields.time = startsAt ? 'invalid' : 'required';
  }

  if (!name) fields.name = 'required';
  if (note.length > 300) fields.note = 'invalid';

  const phoneValid = phone === '' || /^\+?[0-9]{7,15}$/.test(phone);
  const emailValid = email === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!phoneValid) fields.phone = 'invalid';
  if (!emailValid) fields.email = 'invalid';

  if (!phone && !email) {
    fields.contact = 'required';
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      operationKey,
      branchId,
      serviceId,
      startsAt,
      patientName: name,
      patientPhone: phone || null,
      patientEmail: email || null,
      ...(note ? { patientNote: note } : {})
    }
  };
}

export async function requestGuestBooking(
  supabase: SupabaseClient,
  draft: GuestBookingDraft
): Promise<GuestBookingResult> {
  const parsed = parseGuestBookingInput(draft);
  if (!parsed.ok) {
    return { ok: false, code: 'invalid_input', fields: parsed.fields };
  }

  const input = parsed.value;
  const { data, error } = await supabase.rpc('request_guest_appointment', {
    p_operation_key: input.operationKey,
    p_branch_id: input.branchId,
    p_service_id: input.serviceId,
    p_starts_at: input.startsAt,
    p_patient_name: input.patientName,
    p_patient_phone: input.patientPhone,
    p_patient_email: input.patientEmail,
    ...(input.patientNote ? { p_patient_note: input.patientNote } : {})
  });

  if (!error && typeof data === 'string') {
    return { ok: true, appointmentId: data };
  }

  if (error?.code === '22004') {
    return { ok: false, code: 'invalid_input', fields: { note: 'required' } };
  }

  if (error?.code === '23505') {
    return { ok: false, code: 'operation_mismatch' };
  }

  if (error?.code === '23514' || error?.code === '23P01') {
    return {
      ok: false,
      code: 'unavailable',
      slots: await refreshedSlots(supabase, input)
    };
  }

  return { ok: false, code: 'server_error' };
}

async function refreshedSlots(
  supabase: SupabaseClient,
  input: GuestBookingInput
): Promise<string[]> {
  const timeZone = await getBranchTimeZone(supabase, input.branchId);
  if (!timeZone) return [];

  const localDate = localDateForInstant(input.startsAt, timeZone);
  if (!localDate) return [];

  const availability = await getAvailableSlots(supabase, {
    branchId: input.branchId,
    serviceId: input.serviceId,
    localDate
  });

  return availability.ok ? availability.slots : [];
}
