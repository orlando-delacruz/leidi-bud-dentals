import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadStaffSession } from '#lib/server/auth.ts';
import { staffHomePath } from '#lib/server/staff.ts';

export const load: PageServerLoad = ({ locals }) => {
  if (locals.user && locals.staffSession) {
    redirect(
      303,
      locals.staffSession.profile.password_change_required
        ? '/staff/password'
        : staffHomePath(locals.staffSession.isOwner)
    );
  }
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { formError: 'invalid_credentials' as const, email });
    }

    if (!locals.supabase) {
      return fail(503, { formError: 'temporarily_unavailable' as const, email });
    }

    const { data, error } = await locals.supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data.user) {
      return fail(400, { formError: 'invalid_credentials' as const, email });
    }

    const staff = await loadStaffSession(locals.supabase, data.user.id);

    if (!staff) {
      await locals.supabase.auth.signOut();
      return fail(403, { formError: 'access_denied' as const, email });
    }

    redirect(
      303,
      staff.profile.password_change_required ? '/staff/password' : staffHomePath(staff.isOwner)
    );
  }
};
