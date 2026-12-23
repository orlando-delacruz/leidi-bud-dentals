import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from '#lib/server/env.ts';

export interface TeamBranch {
  id: string;
  name: string;
  active: boolean;
}

export interface TeamMember {
  userId: string;
  email: string | null;
  role: 'owner' | 'staff';
  passwordChangeRequired: boolean;
  active: boolean;
  branchIds: string[];
  branchNames: string[];
}

export interface TeamData {
  branches: TeamBranch[];
  members: TeamMember[];
}

export interface CreateStaffInput {
  email: string;
  password: string;
  branchIds: string[];
  actorUserId: string;
}

export type CreateStaffResult =
  { ok: true; userId: string } | { ok: false; code: 'email_unavailable' | 'setup_failed' };

export function createStaffAdminClient(): SupabaseClient | null {
  const url = config.supabase.url;
  const secret = config.supabase.secretKey;

  if (!url || !secret) return null;

  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function staffHomePath(isOwner: boolean): string {
  return isOwner ? '/staff/team' : '/staff/appointments';
}

export async function listTeam(admin: SupabaseClient): Promise<TeamData> {
  const [branchesResult, profilesResult, assignmentsResult, usersResult] = await Promise.all([
    admin.from('branches').select('id, name, active').order('name'),
    admin
      .from('staff_profiles')
      .select('user_id, role, password_change_required, active')
      .order('user_id', { ascending: true }),
    admin.from('staff_branches').select('user_id, branch_id'),
    admin.auth.admin.listUsers({ perPage: 1000 })
  ]);

  const branches = branchesResult.error
    ? []
    : ((branchesResult.data ?? []) as TeamBranch[]).map((branch) => ({
        id: branch.id,
        name: branch.name,
        active: branch.active
      }));

  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  const emails = new Map(
    usersResult.error
      ? []
      : (usersResult.data.users ?? []).map((user) => [user.id, user.email ?? null])
  );

  const assignments = new Map<string, string[]>();
  for (const assignment of (assignmentsResult.data ?? []) as Array<{
    user_id: string;
    branch_id: string;
  }>) {
    const current = assignments.get(assignment.user_id) ?? [];
    current.push(assignment.branch_id);
    assignments.set(assignment.user_id, current);
  }

  const members = profilesResult.error
    ? []
    : (
        (profilesResult.data ?? []) as Array<{
          user_id: string;
          role: 'owner' | 'staff';
          password_change_required: boolean;
          active: boolean;
        }>
      )
        .map((profile) => {
          const branchIds = assignments.get(profile.user_id) ?? [];

          return {
            userId: profile.user_id,
            email: emails.get(profile.user_id) ?? null,
            role: profile.role,
            passwordChangeRequired: profile.password_change_required,
            active: profile.active,
            branchIds,
            branchNames: branchIds
              .map((branchId) => branchNames.get(branchId))
              .filter((name): name is string => Boolean(name))
          };
        })
        .sort((a, b) => (a.email ?? '').localeCompare(b.email ?? ''));

  return { branches, members };
}

export async function createStaffAccount(
  admin: SupabaseClient,
  input: CreateStaffInput
): Promise<CreateStaffResult> {
  const created = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true
  });

  if (created.error || !created.data.user) {
    return { ok: false, code: 'email_unavailable' };
  }

  const userId = created.data.user.id;

  const profile = await admin.from('staff_profiles').insert({
    user_id: userId,
    role: 'staff',
    password_change_required: true,
    active: true
  });

  if (profile.error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, code: 'setup_failed' };
  }

  const assignments = await admin.from('staff_branches').insert(
    input.branchIds.map((branchId) => ({
      user_id: userId,
      branch_id: branchId
    }))
  );

  if (assignments.error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, code: 'setup_failed' };
  }

  const audit = await admin.from('audit_events').insert({
    branch_id: null,
    actor_user_id: input.actorUserId,
    actor_kind: 'staff',
    operation: 'staff.created',
    subject_id: userId
  });

  if (audit.error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, code: 'setup_failed' };
  }

  return { ok: true, userId };
}

export async function completePasswordGate(
  admin: SupabaseClient,
  userId: string
): Promise<boolean> {
  const audit = await admin.from('audit_events').insert({
    branch_id: null,
    actor_user_id: userId,
    actor_kind: 'staff',
    operation: 'staff.password_changed',
    subject_id: userId
  });

  if (audit.error) return false;

  const updated = await admin
    .from('staff_profiles')
    .update({ password_change_required: false })
    .eq('user_id', userId)
    .select('user_id');

  if (updated.error) return false;
  return (updated.data ?? []).length === 1;
}
