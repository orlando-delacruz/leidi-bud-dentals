import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  canAccessCalendarBranch,
  createCalendarRealtimeAccess
} from '#lib/server/calendar-events.ts';

const privateHeaders = {
  'cache-control': 'private, no-store',
  vary: 'Cookie'
};

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.user || !locals.staff || !locals.supabase) {
    return json({ error: 'sign_in_required' }, { status: 401, headers: privateHeaders });
  }

  const branchId = url.searchParams.get('branch')?.trim() ?? '';

  if (!canAccessCalendarBranch(branchId, locals.isOwner, locals.branchIds)) {
    return json({ error: 'access_denied' }, { status: 403, headers: privateHeaders });
  }

  const access = await createCalendarRealtimeAccess(locals.supabase, branchId);

  if (!access) {
    return json({ error: 'unavailable' }, { status: 503, headers: privateHeaders });
  }

  // Realtime needs the staff member's current JWT to join the private channel.
  // This branch-gated response carries no patient data and must never be cached.
  return json(access, { headers: privateHeaders });
};
