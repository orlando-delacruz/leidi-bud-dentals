import type { Cookies } from '@sveltejs/kit';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppConfig, AppEnvironment } from '#lib/server/config.ts';
import type { StaffProfile, StaffSession } from '#lib/types.ts';

export const PRIVATE_CACHE_CONTROL = 'private, no-store';

const AUTH_PATHS = ['/staff/login', '/staff/logout', '/auth/callback'];
const OWNER_PATHS = ['/staff/team', '/staff/settings'];
const STAFF_API_PREFIXES = ['/api/calendar', '/api/schedule-snapshot', '/api/staff'];

function matches(pathname: string, paths: string[]): boolean {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function isAuthPath(pathname: string): boolean {
  return matches(pathname, AUTH_PATHS);
}

export function isPasswordPath(pathname: string): boolean {
  return pathname === '/staff/password';
}

export function isOwnerPath(pathname: string): boolean {
  return matches(pathname, OWNER_PATHS);
}

export function isStaffPath(pathname: string): boolean {
  return (
    pathname === '/staff' || pathname.startsWith('/staff/') || matches(pathname, STAFF_API_PREFIXES)
  );
}

export function createSupabaseServerClient(
  cookies: Cookies,
  config: AppConfig
): SupabaseClient | null {
  const url = config.supabase.url;
  const key = config.supabase.publishableKey;

  if (!url || !key) return null;

  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          cookies.set(name, value, { ...options, path: '/' });
        }
      }
    }
  });
}

export async function loadStaffSession(
  supabase: SupabaseClient,
  userId: string
): Promise<StaffSession | null> {
  const { data: profile, error } = await supabase
    .from('staff_profiles')
    .select('user_id, role, password_change_required, active')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !profile || !profile.active) return null;

  const { data: assignments, error: assignmentError } = await supabase
    .from('staff_branches')
    .select('branch_id')
    .eq('user_id', userId);

  if (assignmentError) return null;

  const staffProfile = profile as StaffProfile;

  return {
    profile: staffProfile,
    branchIds: (assignments ?? []).map((row: { branch_id: string }) => row.branch_id),
    isOwner: staffProfile.role === 'owner'
  };
}

export interface AccessInput {
  pathname: string;
  appEnv: AppEnvironment;
  demoAllowedUserIds: string[];
  userId: string | null;
  staff: StaffSession | null;
}

export type AccessDecision =
  { type: 'allow' } | { type: 'redirect'; location: string } | { type: 'error'; status: 401 | 403 };

export function decideAccess(input: AccessInput): AccessDecision {
  const { pathname, appEnv, demoAllowedUserIds, userId, staff } = input;
  const isApi = pathname.startsWith('/api/');

  if (isAuthPath(pathname)) return { type: 'allow' };

  if (appEnv === 'demo') {
    if (!userId) {
      return isApi
        ? { type: 'error', status: 401 }
        : { type: 'redirect', location: '/staff/login' };
    }

    if (!demoAllowedUserIds.includes(userId)) {
      return { type: 'error', status: 403 };
    }
  }

  if (!isStaffPath(pathname) && !isOwnerPath(pathname)) {
    return { type: 'allow' };
  }

  if (!userId) {
    return isApi ? { type: 'error', status: 401 } : { type: 'redirect', location: '/staff/login' };
  }

  if (!staff) {
    return { type: 'error', status: 403 };
  }

  if (staff.profile.password_change_required && !isPasswordPath(pathname)) {
    return isApi
      ? { type: 'error', status: 403 }
      : { type: 'redirect', location: '/staff/password' };
  }

  if (isOwnerPath(pathname) && !staff.isOwner) {
    return { type: 'error', status: 403 };
  }

  return { type: 'allow' };
}

export function needsPrivateCache(
  pathname: string,
  appEnv: AppEnvironment,
  hasUser: boolean
): boolean {
  // The offline schedule shell is public and contains no server-rendered
  // patient data; its local IndexedDB record is cleared on sign-out.
  if (pathname === '/offline') return false;

  return hasUser || appEnv === 'demo' || isStaffPath(pathname) || isOwnerPath(pathname);
}

export function applyPrivateCache(headers: Headers): void {
  headers.set('cache-control', PRIVATE_CACHE_CONTROL);

  const vary = headers.get('vary');
  if (!vary) {
    headers.set('vary', 'Cookie');
  } else if (!/\bCookie\b/i.test(vary)) {
    headers.set('vary', `${vary}, Cookie`);
  }
}
