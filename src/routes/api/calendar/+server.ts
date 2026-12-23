import type { RequestHandler } from './$types';
import { expirePendingAppointments, loadCalendarDay } from '#lib/server/calendar.ts';
import { isUuid, isValidIsoDate } from '#lib/server/scheduling.ts';

const noStore = { 'cache-control': 'no-store' };

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.supabase) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  if (!locals.user || !locals.staff) {
    return Response.json({ error: 'sign_in_required' }, { status: 401, headers: noStore });
  }

  const branchId = url.searchParams.get('branch')?.trim() ?? '';
  const date = url.searchParams.get('date')?.trim() ?? '';

  if (!isUuid(branchId) || !isValidIsoDate(date)) {
    return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
  }

  if (!locals.isOwner && !locals.branchIds.includes(branchId)) {
    return Response.json({ error: 'access_denied' }, { status: 403, headers: noStore });
  }

  await expirePendingAppointments(locals.supabase);

  const calendar = await loadCalendarDay(locals.supabase, branchId, date);

  if (!calendar) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  return Response.json(
    {
      branch: calendar.branch,
      date,
      appointments: calendar.appointments
    },
    { headers: noStore }
  );
};
