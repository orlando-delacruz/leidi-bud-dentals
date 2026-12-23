import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { completePasswordGate, createStaffAdminClient, staffHomePath } from '#lib/server/staff.ts';

export const load: PageServerLoad = ({ locals }) => {
  if (!locals.user || !locals.staffSession) {
    redirect(303, '/staff/login');
  }

  if (!locals.staffSession.profile.password_change_required) {
    redirect(303, staffHomePath(locals.staffSession.isOwner));
  }
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.user || !locals.staffSession) {
      return fail(401, { formError: 'session_expired' as const });
    }

    if (!locals.supabase) {
      return fail(503, { formError: 'temporarily_unavailable' as const });
    }

    if (!locals.staffSession.profile.password_change_required) {
      redirect(303, staffHomePath(locals.staffSession.isOwner));
    }

    const form = await request.formData();
    const newPassword = String(form.get('newPassword') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');
    const fields: Record<string, string> = {};

    if (newPassword.length < 8) fields.newPassword = 'short';
    if (confirmPassword !== newPassword) fields.confirmPassword = 'mismatch';

    if (Object.keys(fields).length > 0) {
      return fail(400, { fields });
    }

    const updated = await locals.supabase.auth.updateUser({ password: newPassword });

    if (updated.error) {
      return fail(400, { formError: 'password_rejected' as const });
    }

    const admin = createStaffAdminClient();

    if (!admin) {
      return fail(503, { formError: 'temporarily_unavailable' as const });
    }

    const cleared = await completePasswordGate(admin, locals.user.id);

    if (!cleared) {
      return fail(503, { formError: 'gate_retry' as const });
    }

    redirect(303, staffHomePath(locals.staffSession.isOwner));
  }
};
