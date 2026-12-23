import { fail, redirect } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import { isUuid, isValidIsoDate } from './scheduling.ts';

export type AnswerAction = 'confirm' | 'decline' | 'cancel';

const procedures = {
  confirm: 'confirm_appointment',
  decline: 'decline_appointment',
  cancel: 'cancel_appointment'
} as const;

export function actionFailure(action: string, error: { code?: string }) {
  if (error.code === '42501') {
    return fail(403, { action, formError: 'access_denied' });
  }

  if (error.code === '23514' || error.code === '23P01') {
    return fail(409, { action, formError: 'conflict' });
  }

  if (error.code === 'P0002') {
    return fail(404, { action, formError: 'not_found' });
  }

  if (error.code === '23505') {
    return fail(409, { action, formError: 'duplicate' });
  }

  return fail(503, { action, formError: 'unavailable' });
}

/** Confirms, declines or cancels a visit, then returns to the page that asked. */
export async function answerAppointment(
  request: Request,
  locals: App.Locals,
  action: AnswerAction,
  back: (branchId: string, date: string) => string
) {
  if (!locals.user || !locals.staff || !locals.supabase) {
    return fail(401, { action, formError: 'sign_in_required' });
  }

  const form = await request.formData();
  const read = (key: string) => String(form.get(key) ?? '').trim();
  const appointmentId = read('appointmentId');
  const branchId = read('branchId');
  const date = read('date');

  if (
    !isUuid(appointmentId) ||
    !isUuid(branchId) ||
    !(locals.isOwner || locals.branchIds.includes(branchId)) ||
    !isValidIsoDate(date)
  ) {
    return fail(403, { action, formError: 'access_denied' });
  }

  const result = await locals.supabase.rpc(procedures[action], {
    p_operation_key: randomUUID(),
    p_appointment_id: appointmentId
  });

  if (result.error) return actionFailure(action, result.error);

  redirect(303, back(branchId, date));
}
