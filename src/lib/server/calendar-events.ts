import type { SupabaseClient } from '@supabase/supabase-js';
import { calendarTopic } from '#lib/features/calendar/calendar-signal.ts';
import { isUuid } from '#lib/server/scheduling.ts';

export interface CalendarRealtimeAccess {
  topic: string;
  accessToken: string;
  expiresAt: number;
}

export function canAccessCalendarBranch(
  branchId: string,
  isOwner: boolean,
  branchIds: string[]
): boolean {
  return isUuid(branchId) && (isOwner || branchIds.includes(branchId));
}

export async function createCalendarRealtimeAccess(
  supabase: SupabaseClient,
  branchId: string
): Promise<CalendarRealtimeAccess | null> {
  if (!isUuid(branchId)) return null;

  const { data, error } = await supabase.auth.getSession();
  const session = data.session;

  if (error || !session?.access_token) return null;

  return {
    topic: calendarTopic(branchId),
    accessToken: session.access_token,
    expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + 300
  };
}
