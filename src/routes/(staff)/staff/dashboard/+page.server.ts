import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { answerAppointment, type AnswerAction } from '#lib/server/appointment-actions.ts';
import { expirePendingAppointments } from '#lib/server/calendar.ts';
import { loadDashboard } from '#lib/server/dashboard.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.user || !locals.staff) {
    redirect(303, '/staff/login');
  }

  const saved = url.searchParams.get('saved') ?? '';

  if (!locals.supabase) return { dashboard: null, saved };

  await expirePendingAppointments(locals.supabase);

  return {
    dashboard: await loadDashboard(locals.supabase, {
      isOwner: locals.isOwner,
      branchIds: locals.branchIds
    }),
    saved
  };
};

const answer = (action: AnswerAction) => (event: { request: Request; locals: App.Locals }) =>
  answerAppointment(event.request, event.locals, action, () => `/staff/dashboard?saved=${action}`);

export const actions: Actions = {
  confirm: answer('confirm'),
  decline: answer('decline')
};
