import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadScheduleSnapshot, parseSnapshotRange } from '#lib/server/schedule-snapshot.ts';
import { isUuid } from '#lib/server/scheduling.ts';

const headers = {
  'cache-control': 'private, no-store',
  vary: 'Cookie'
};

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.user || !locals.staff || !locals.supabase) {
    return json({ error: 'sign_in_required' }, { status: 401, headers });
  }

  const branchId = url.searchParams.get('branch')?.trim() ?? '';
  const date = url.searchParams.get('date')?.trim() ?? '';
  const from = url.searchParams.get('from')?.trim() || date;
  const to = url.searchParams.get('to')?.trim() || date;

  if (!isUuid(branchId)) {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  if (!locals.isOwner && !locals.branchIds.includes(branchId)) {
    return json({ error: 'access_denied' }, { status: 403, headers });
  }

  if (!parseSnapshotRange(from, to)) {
    return json({ error: 'invalid_request' }, { status: 400, headers });
  }

  const snapshot = await loadScheduleSnapshot(locals.supabase, { branchId, from, to });

  if (!snapshot) {
    return json({ error: 'not_found' }, { status: 404, headers });
  }

  return json(snapshot, { headers });
};
