import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import {
  loadPatientUpdates,
  loadReopeningUpdates,
  retryPatientUpdate,
  sendPatientUpdate,
  type PatientUpdate
} from '#lib/server/appointment-notices.ts';
import { localDateInZone } from '#lib/server/calendar.ts';
import { isUuid } from '#lib/server/scheduling.ts';
import { createSimulatedDeliveryAdapter } from '#lib/server/simulated-delivery.ts';
import { createStaffAdminClient } from '#lib/server/staff.ts';

/** Sends or retries one patient update from the calendar or a reopened date. */
export async function patientUpdateAction(
  { request, locals }: Pick<RequestEvent, 'request' | 'locals'>,
  source: 'visit' | 'reopening',
  mode: 'send' | 'retry',
  back: (branchId: string, date: string) => string
) {
  const action = 'update';
  const failed = (status: number) => fail(status, { action, formError: 'unavailable' as const });

  if (!locals.user || !locals.staff || !locals.supabase) return failed(401);

  const admin = createStaffAdminClient();
  if (!admin) return failed(503);

  const form = await request.formData();
  const read = (key: string) => String(form.get(key) ?? '').trim();
  const appointmentId = read('appointmentId');
  if (!isUuid(appointmentId)) return failed(400);

  // Row access rules only return visits of the signed-in staff member's branches.
  const found = await locals.supabase
    .from('appointments')
    .select('id, branch_id, status, starts_at, patient_phone, patient_email, branches(time_zone)')
    .eq('id', appointmentId)
    .maybeSingle();

  if (found.error || !found.data) return failed(404);

  const visit = found.data;
  const branch = Array.isArray(visit.branches) ? visit.branches[0] : visit.branches;
  const date = localDateInZone(new Date(visit.starts_at), branch?.time_zone ?? 'Asia/Manila');
  const updates: Record<string, PatientUpdate> =
    source === 'visit'
      ? await loadPatientUpdates(admin, [visit])
      : await loadReopeningUpdates(admin, visit.branch_id, date, [visit]);
  const update = updates[appointmentId];

  // The visit changed since the page was loaded.
  if (!update || update.eventId !== read('eventId')) return failed(409);

  const adapter = createSimulatedDeliveryAdapter();

  if (mode === 'retry') {
    const notificationId = read('notificationId');
    if (!(await retryPatientUpdate(admin, adapter, update, notificationId))) return failed(409);
  } else {
    const channel = read('channel');
    const locale = read('locale');

    if ((channel !== 'sms' && channel !== 'email') || (locale !== 'en' && locale !== 'tl')) {
      return failed(400);
    }

    const sent = await sendPatientUpdate(admin, adapter, {
      update,
      channel,
      locale,
      phone: visit.patient_phone,
      email: visit.patient_email
    });

    if (!sent) return failed(503);
  }

  redirect(303, back(visit.branch_id, date));
}
