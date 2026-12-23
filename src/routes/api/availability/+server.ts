import type { RequestHandler } from './$types';
import { getAvailableSlots, parseAvailabilityQuery } from '#lib/server/scheduling.ts';

const noStore = { 'cache-control': 'no-store' };

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.supabase) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  const parsed = parseAvailabilityQuery(url.searchParams);
  if (!parsed.ok) {
    return Response.json(
      { error: 'invalid_request', fields: parsed.fields },
      { status: 400, headers: noStore }
    );
  }

  const availability = await getAvailableSlots(locals.supabase, parsed.query);

  if (!availability.ok) {
    return Response.json({ error: 'service_unavailable' }, { status: 503, headers: noStore });
  }

  return Response.json({ slots: availability.slots }, { headers: noStore });
};
