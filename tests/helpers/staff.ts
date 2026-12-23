import type { SupabaseClient } from '@supabase/supabase-js';

export interface StaffUserOptions {
  email: string;
  password: string;
  role: 'owner' | 'staff';
  gate?: boolean;
  active?: boolean;
  branchIds?: string[];
}

export interface CreatedStaffUser {
  id: string;
  email: string;
  password: string;
}

export async function createStaffUser(
  admin: SupabaseClient,
  options: StaffUserOptions
): Promise<CreatedStaffUser> {
  const created = await admin.auth.admin.createUser({
    email: options.email,
    password: options.password,
    email_confirm: true
  });

  if (created.error || !created.data.user) {
    throw new Error(created.error?.message ?? 'Could not create the staff user.');
  }

  const userId = created.data.user.id;

  const profile = await admin.from('staff_profiles').insert({
    user_id: userId,
    role: options.role,
    password_change_required: options.gate ?? false,
    active: options.active ?? true
  });

  if (profile.error) {
    await admin.auth.admin.deleteUser(userId);
    throw new Error(profile.error.message);
  }

  if (options.branchIds?.length) {
    const assignments = await admin.from('staff_branches').insert(
      options.branchIds.map((branchId) => ({
        user_id: userId,
        branch_id: branchId
      }))
    );

    if (assignments.error) {
      await admin.auth.admin.deleteUser(userId);
      throw new Error(assignments.error.message);
    }
  }

  return { id: userId, email: options.email, password: options.password };
}

export async function deleteUsersByPrefix(
  admin: SupabaseClient,
  emailPrefix: string
): Promise<void> {
  const listed = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listed.error) throw new Error(listed.error.message);

  for (const user of listed.data.users) {
    if (!user.email?.startsWith(emailPrefix)) continue;

    const events = await admin.from('audit_events').select('id').eq('actor_user_id', user.id);

    if (events.error) throw new Error(events.error.message);

    const eventIds = (events.data ?? []).map((row: { id: string }) => row.id);

    if (eventIds.length > 0) {
      const notifications = await admin.from('notifications').delete().in('event_id', eventIds);

      if (notifications.error) throw new Error(notifications.error.message);

      const audit = await admin.from('audit_events').delete().in('id', eventIds);
      if (audit.error) throw new Error(audit.error.message);
    }

    const removed = await admin.auth.admin.deleteUser(user.id);
    if (removed.error) throw new Error(removed.error.message);
  }
}
