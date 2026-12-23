import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import type { User } from '@supabase/supabase-js';
import {
  applyPrivateCache,
  createSupabaseServerClient,
  decideAccess,
  isStaffPath,
  loadStaffSession,
  needsPrivateCache
} from '#lib/server/auth.ts';
import { config } from '#lib/server/env.ts';

export const handle: Handle = async ({ event, resolve }) => {
  const supabase = createSupabaseServerClient(event.cookies, config);
  const hasAuthCookie = event.cookies.getAll().some(({ name }) => name.includes('-auth-token'));
  const needsSession = hasAuthCookie || isStaffPath(event.url.pathname) || config.appEnv === 'demo';

  let user: User | null = null;

  if (supabase && needsSession) {
    const { data, error: authError } = await supabase.auth.getUser();
    if (!authError) user = data.user;
  }

  const staff = user && supabase ? await loadStaffSession(supabase, user.id) : null;

  event.locals.supabase = supabase;
  event.locals.user = user;
  event.locals.staff = staff?.profile ?? null;
  event.locals.staffSession = staff;
  event.locals.branchIds = staff?.branchIds ?? [];
  event.locals.isOwner = staff?.isOwner ?? false;
  event.locals.appEnv = config.appEnv;

  const decision = decideAccess({
    pathname: event.url.pathname,
    appEnv: config.appEnv,
    demoAllowedUserIds: config.demoAllowedUserIds,
    userId: user?.id ?? null,
    staff
  });

  if (decision.type === 'redirect') {
    redirect(303, decision.location);
  }

  if (decision.type === 'error') {
    if (event.url.pathname.startsWith('/api/')) {
      return new Response(
        JSON.stringify({
          error: decision.status === 401 ? 'sign_in_required' : 'access_denied'
        }),
        {
          status: decision.status,
          headers: {
            'cache-control': 'no-store',
            'content-type': 'application/json'
          }
        }
      );
    }

    error(decision.status, decision.status === 401 ? 'Sign in required' : 'Access denied');
  }

  const response = await resolve(event);

  if (needsPrivateCache(event.url.pathname, config.appEnv, Boolean(user))) {
    applyPrivateCache(response.headers);
  }

  return response;
};
