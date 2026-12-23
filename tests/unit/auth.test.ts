import { describe, expect, it } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import {
  applyPrivateCache,
  createSupabaseServerClient,
  decideAccess,
  isOwnerPath,
  isStaffPath,
  needsPrivateCache
} from '#lib/server/auth.ts';
import { parseConfig } from '#lib/server/config.ts';
import type { StaffSession } from '#lib/types.ts';

function staff(role: 'owner' | 'staff' = 'staff', gate = false): StaffSession {
  return {
    profile: {
      user_id: 'user-1',
      role,
      password_change_required: gate,
      active: true
    },
    branchIds: [],
    isOwner: role === 'owner'
  };
}

const base = {
  appEnv: 'local' as const,
  demoAllowedUserIds: [],
  userId: null,
  staff: null
};

describe('route classification', () => {
  it('treats public availability as public', () => {
    expect(isStaffPath('/api/availability')).toBe(false);
  });

  it('treats calendar endpoints as staff-only', () => {
    expect(isStaffPath('/api/calendar')).toBe(true);
  });

  it('treats owner settings as owner-only', () => {
    expect(isOwnerPath('/staff/settings')).toBe(true);
  });
});

describe('server client', () => {
  it('refuses to create a client without Supabase settings', () => {
    const cookies = { getAll: () => [], set: () => {} } as unknown as Cookies;

    expect(createSupabaseServerClient(cookies, parseConfig({}))).toBeNull();
  });
});

describe('decideAccess', () => {
  it('allows public pages without a session', () => {
    expect(decideAccess({ ...base, pathname: '/' })).toEqual({ type: 'allow' });
  });

  it('redirects a signed-out staff page to login', () => {
    expect(decideAccess({ ...base, pathname: '/staff/calendar' })).toEqual({
      type: 'redirect',
      location: '/staff/login'
    });
  });

  it('returns 401 for a signed-out staff API', () => {
    expect(decideAccess({ ...base, pathname: '/api/calendar' })).toEqual({
      type: 'error',
      status: 401
    });
  });

  it('denies a signed-in account without a staff profile', () => {
    expect(decideAccess({ ...base, pathname: '/staff/calendar', userId: 'user-1' })).toEqual({
      type: 'error',
      status: 403
    });
  });

  it('redirects gated staff to the password page', () => {
    expect(
      decideAccess({
        ...base,
        pathname: '/staff/calendar',
        userId: 'user-1',
        staff: staff('staff', true)
      })
    ).toEqual({ type: 'redirect', location: '/staff/password' });
  });

  it('allows the password page while the gate is active', () => {
    expect(
      decideAccess({
        ...base,
        pathname: '/staff/password',
        userId: 'user-1',
        staff: staff('staff', true)
      })
    ).toEqual({ type: 'allow' });
  });

  it('denies owner pages to non-owner staff', () => {
    expect(
      decideAccess({
        ...base,
        pathname: '/staff/settings',
        userId: 'user-1',
        staff: staff('staff')
      })
    ).toEqual({ type: 'error', status: 403 });
  });

  it('allows owner pages to the owner', () => {
    expect(
      decideAccess({
        ...base,
        pathname: '/staff/settings',
        userId: 'user-1',
        staff: staff('owner')
      })
    ).toEqual({ type: 'allow' });
  });

  it('redirects demo visitors before sign-in', () => {
    expect(
      decideAccess({
        ...base,
        appEnv: 'demo',
        pathname: '/',
        userId: null
      })
    ).toEqual({ type: 'redirect', location: '/staff/login' });
  });

  it('denies uninvited demo users', () => {
    expect(
      decideAccess({
        ...base,
        appEnv: 'demo',
        pathname: '/',
        userId: 'user-1',
        demoAllowedUserIds: []
      })
    ).toEqual({ type: 'error', status: 403 });
  });

  it('allows invited demo users', () => {
    expect(
      decideAccess({
        ...base,
        appEnv: 'demo',
        pathname: '/',
        userId: 'user-1',
        demoAllowedUserIds: ['user-1']
      })
    ).toEqual({ type: 'allow' });
  });

  it('allows the demo login page before sign-in', () => {
    expect(decideAccess({ ...base, appEnv: 'demo', pathname: '/staff/login' })).toEqual({
      type: 'allow'
    });
  });
});

describe('private response caching', () => {
  it('marks authenticated responses private', () => {
    expect(needsPrivateCache('/', 'local', true)).toBe(true);
  });

  it('leaves anonymous public responses cacheable', () => {
    expect(needsPrivateCache('/api/availability', 'local', false)).toBe(false);
  });

  it('keeps the offline shell cacheable for signed-in staff', () => {
    expect(needsPrivateCache('/offline', 'local', true)).toBe(false);
  });

  it('marks every demo response private', () => {
    expect(needsPrivateCache('/', 'demo', false)).toBe(true);
  });

  it('sets no-store and varies on the cookie', () => {
    const headers = new Headers();
    applyPrivateCache(headers);
    expect(headers.get('cache-control')).toBe('private, no-store');
    expect(headers.get('vary')).toBe('Cookie');
  });
});
