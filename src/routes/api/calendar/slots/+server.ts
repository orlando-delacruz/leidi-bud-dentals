import type { RequestHandler } from './$types';
import { canAccessCalendarBranch } from '#lib/server/calendar-events.ts';
import { getAvailableSlots, isUuid, parseAvailabilityQuery } from '#lib/server/scheduling.ts';

const noStore = { 'cache-control': 'no-store' };

/** Open start times for staff, including services that are not offered online. */
export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.supabase) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  if (!locals.user || !locals.staff) {
    return Response.json({ error: 'sign_in_required' }, { status: 401, headers: noStore });
  }

  const parsed = parseAvailabilityQuery(url.searchParams);
  const exclude = url.searchParams.get('exclude');

  if (!parsed.ok || (exclude !== null && !isUuid(exclude))) {
    return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
  }

  if (!canAccessCalendarBranch(parsed.query.branchId, locals.isOwner, locals.branchIds)) {
    return Response.json({ error: 'access_denied' }, { status: 403, headers: noStore });
  }

  const availability = await getAvailableSlots(locals.supabase, parsed.query, {
    onlineOnly: false,
    excludeAppointmentId: exclude
  });

  if (!availability.ok) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  return Response.json({ slots: availability.slots }, { headers: noStore });
};
