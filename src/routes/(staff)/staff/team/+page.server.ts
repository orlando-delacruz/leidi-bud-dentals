import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createStaffAccount, createStaffAdminClient, listTeam } from '#lib/server/staff.ts';

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.isOwner) error(403, 'Owner access is required.');

  const admin = createStaffAdminClient();

  if (!admin) {
    return { branches: [], members: [], unavailable: true };
  }

  const team = await listTeam(admin);
  return { ...team, unavailable: false };
};

export const actions: Actions = {
  create: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user) {
      return fail(403, { formError: 'access_denied' as const });
    }

    const admin = createStaffAdminClient();

    if (!admin) {
      return fail(503, { formError: 'temporarily_unavailable' as const });
    }

    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const branchIds = form
      .getAll('branches')
      .filter((value): value is string => typeof value === 'string');
    const values = { email, branchIds };
    const fields: Record<string, string> = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'invalid';
    if (password.length < 8) fields.password = 'short';
    if (branchIds.length === 0) fields.branches = 'required';

    if (Object.keys(fields).length > 0) {
      return fail(400, { fields, values });
    }

    const branches = await admin.from('branches').select('id').in('id', branchIds);

    if (branches.error || (branches.data ?? []).length !== branchIds.length) {
      return fail(400, { fields: { branches: 'invalid' }, values });
    }

    const result = await createStaffAccount(admin, {
      email,
      password,
      branchIds,
      actorUserId: locals.user.id
    });

    if (!result.ok) {
      if (result.code === 'email_unavailable') {
        return fail(400, { fields: { email: 'exists' }, values });
      }

      return fail(503, { formError: 'setup_failed' as const, values });
    }

    return { success: true as const, createdEmail: email };
  }
};
