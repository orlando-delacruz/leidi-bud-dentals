import { randomUUID } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Actions, PageServerLoad } from './$types';
import { monthStart } from '#lib/features/closures/month.ts';
import { localDateInZone } from '#lib/server/calendar.ts';
import {
  canAccessClosureBranch,
  loadClosureWorkspace,
  recordClosureMessenger,
  reopenClosure,
  saveClosure,
  type ClosureError
} from '#lib/server/closures.ts';
import {
  createClosureNotices,
  dispatchNotification,
  retryNotification,
  type DeliveryChannel,
  type DeliveryLocale
} from '#lib/server/delivery.ts';
import { createSimulatedDeliveryAdapter } from '#lib/server/simulated-delivery.ts';
import { createStaffAdminClient } from '#lib/server/staff.ts';
import { patientUpdateAction } from '#lib/server/appointment-notice-actions.ts';
import { loadReopeningUpdates } from '#lib/server/appointment-notices.ts';
import { isUuid, isValidIsoDate } from '#lib/server/scheduling.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.user || !locals.staff) {
    redirect(303, '/staff/login');
  }

  if (!locals.supabase) {
    return {
      branches: [],
      selectedBranch: null,
      date: '',
      closureId: null,
      visits: [],
      saved: '',
      saveKey: '',
      reopenKey: '',
      messengerKeys: {},
      unavailable: true,
      isOwner: locals.isOwner,
      today: '',
      openWeekdays: [] as number[],
      openDates: [] as string[],
      reopening: {},
      closedDates: [] as string[]
    };
  }

  const workspace = await loadClosureWorkspace(locals.supabase, {
    isOwner: locals.isOwner,
    branchIds: locals.branchIds,
    requestedBranchId: url.searchParams.get('branch')?.trim() ?? '',
    requestedDate: url.searchParams.get('date')?.trim() ?? '',
    saved: url.searchParams.get('saved')?.trim() ?? '',
    deliveryAdmin: createStaffAdminClient()
  });

  // The month view: the branch's clinic days and the dates already closed.
  const branch = workspace.selectedBranch;
  let openWeekdays: number[] = [];
  let closedDates: string[] = [];
  let openDates: string[] = [];

  if (branch && !workspace.unavailable) {
    const [hours, closures, oneDay] = await Promise.all([
      locals.supabase.from('branch_hours').select('weekday').eq('branch_id', branch.id),
      locals.supabase
        .from('closures')
        .select('local_date')
        .eq('branch_id', branch.id)
        .gte('local_date', monthStart(workspace.date))
        .lt('local_date', monthStart(workspace.date, 1)),
      locals.supabase
        .from('branch_date_hours')
        .select('local_date')
        .eq('branch_id', branch.id)
        .gte('local_date', monthStart(workspace.date))
        .lt('local_date', monthStart(workspace.date, 1))
    ]);
    openDates = (oneDay.data ?? []).map((row) => row.local_date as string);
    openWeekdays = [...new Set((hours.data ?? []).map((row) => row.weekday as number))];
    closedDates = (closures.data ?? []).map((row) => row.local_date as string);
  }

  const admin = createStaffAdminClient();
  const reopening =
    admin && branch && !workspace.closureId
      ? await loadReopeningUpdates(admin, branch.id, workspace.date, workspace.visits)
      : {};

  return {
    ...workspace,
    reopening,
    isOwner: locals.isOwner,
    today: localDateInZone(new Date(), branch?.timeZone ?? 'Asia/Manila'),
    openWeekdays,
    openDates,
    closedDates
  };
};

function read(form: FormData, key: string): string {
  return String(form.get(key) ?? '').trim();
}

function closureUrl(branchId: string, date: string, saved?: string): string {
  const params = new URLSearchParams();
  if (branchId) params.set('branch', branchId);
  if (date) params.set('date', date);
  if (saved) params.set('saved', saved);
  return `/staff/closures?${params.toString()}`;
}

function failure(action: string, formError: ClosureError) {
  if (formError === 'access_denied') return fail(403, { action, formError });
  if (formError === 'past_date') return fail(409, { action, formError });
  if (formError === 'already_closed') return fail(409, { action, formError });
  if (formError === 'not_found') return fail(404, { action, formError });
  return fail(503, { action, formError });
}

export const actions: Actions = {
  save: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'save', formError: 'sign_in_required' as const });
    }

    const form = await request.formData();
    const operationKey = read(form, 'operationKey');
    const branchId = read(form, 'branchId');
    const date = read(form, 'date');

    if (
      !isUuid(operationKey) ||
      !canAccessClosureBranch(branchId, locals.isOwner, locals.branchIds) ||
      !isValidIsoDate(date)
    ) {
      return fail(400, { action: 'save', formError: 'invalid' as const });
    }

    const result = await saveClosure(locals.supabase, operationKey, branchId, date);

    if (!result.ok) return failure('save', result.formError);

    redirect(303, closureUrl(branchId, date, 'closed'));
  },

  reopen: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'reopen', formError: 'sign_in_required' as const });
    }

    if (!locals.isOwner) {
      return fail(403, { action: 'reopen', formError: 'access_denied' as const });
    }

    const form = await request.formData();
    const operationKey = read(form, 'operationKey');
    const closureId = read(form, 'closureId');
    const branchId = read(form, 'branchId');
    const date = read(form, 'date');

    if (
      !isUuid(operationKey) ||
      !isUuid(closureId) ||
      !isValidIsoDate(date) ||
      !canAccessClosureBranch(branchId, locals.isOwner, locals.branchIds)
    ) {
      return fail(400, { action: 'reopen', formError: 'invalid' as const });
    }

    const result = await reopenClosure(locals.supabase, operationKey, closureId);

    if (!result.ok) return failure('reopen', result.formError);

    redirect(303, closureUrl(branchId, date, 'reopened'));
  },

  send: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'send', formError: 'sign_in_required' as const });
    }

    const admin = createStaffAdminClient();

    if (!admin) {
      return fail(503, { action: 'send', formError: 'unavailable' as const });
    }

    const form = await request.formData();
    const branchId = read(form, 'branchId');
    const date = read(form, 'date');
    const closureId = read(form, 'closureId');
    const channel = read(form, 'channel') as DeliveryChannel;
    const locale = read(form, 'locale') as DeliveryLocale;
    const appointmentIds = [
      ...new Set(
        form
          .getAll('appointmentId')
          .map((value) => String(value).trim())
          .filter((value) => isUuid(value))
      )
    ];

    if (
      !canAccessClosureBranch(branchId, locals.isOwner, locals.branchIds) ||
      !isValidIsoDate(date) ||
      !isUuid(closureId) ||
      !isUuid(branchId) ||
      (channel !== 'sms' && channel !== 'email') ||
      (locale !== 'en' && locale !== 'tl') ||
      appointmentIds.length === 0
    ) {
      return fail(400, { action: 'send', formError: 'invalid_selection' as const });
    }

    const closure = await loadActionClosure(locals.supabase, closureId);

    if (!closure || closure.branch_id !== branchId || closure.local_date !== date) {
      return fail(404, { action: 'send', formError: 'not_found' as const });
    }

    const eventId = randomUUID();

    let entries;

    try {
      const created = await createClosureNotices(admin, {
        eventId,
        closureId,
        branchId,
        actorUserId: locals.user.id,
        appointmentIds,
        channel,
        locale
      });
      entries = created.entries;
    } catch {
      return fail(503, { action: 'send', formError: 'unavailable' as const });
    }

    if (entries.length === 0) {
      return fail(400, { action: 'send', formError: 'invalid_selection' as const });
    }

    const adapter = createSimulatedDeliveryAdapter();

    for (const entry of entries) {
      if (!entry.notificationId || entry.status !== 'queued') continue;

      try {
        await dispatchNotification(admin, entry.notificationId, adapter);
      } catch {
        // The queued record remains visible; staff can refresh or retry safely.
      }
    }

    redirect(303, closureUrl(branchId, date, 'sent'));
  },

  sendUpdate: async (event) =>
    patientUpdateAction(event, 'reopening', 'send', (branchId, date) =>
      closureUrl(branchId, date, 'update')
    ),

  retryUpdate: async (event) =>
    patientUpdateAction(event, 'reopening', 'retry', (branchId, date) =>
      closureUrl(branchId, date, 'update')
    ),

  retry: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'retry', formError: 'sign_in_required' as const });
    }

    const admin = createStaffAdminClient();

    if (!admin) {
      return fail(503, { action: 'retry', formError: 'unavailable' as const });
    }

    const form = await request.formData();
    const notificationId = read(form, 'notificationId');
    const branchId = read(form, 'branchId');
    const date = read(form, 'date');

    if (
      !isUuid(notificationId) ||
      !isUuid(branchId) ||
      !isValidIsoDate(date) ||
      !canAccessClosureBranch(branchId, locals.isOwner, locals.branchIds)
    ) {
      return fail(400, { action: 'retry', formError: 'invalid_selection' as const });
    }

    const note = await admin
      .from('notifications')
      .select('id, impact_closure_id')
      .eq('id', notificationId)
      .maybeSingle();

    if (note.error) return fail(503, { action: 'retry', formError: 'unavailable' as const });

    const closureId = note.data?.impact_closure_id as string | null;

    if (!closureId) {
      return fail(404, { action: 'retry', formError: 'not_found' as const });
    }

    const closure = await loadActionClosure(locals.supabase, closureId);

    if (!closure || closure.branch_id !== branchId || closure.local_date !== date) {
      return fail(404, { action: 'retry', formError: 'not_found' as const });
    }

    const audited = await insertAudit(admin, {
      branchId,
      actorUserId: locals.user.id,
      operation: 'closure.notice_retry_requested',
      subjectId: notificationId
    });

    if (!audited) {
      return fail(503, { action: 'retry', formError: 'unavailable' as const });
    }

    const retried = await retryNotification(admin, notificationId);

    if (!retried.ok) {
      if (retried.reason === 'unknown_outcome') {
        return fail(409, { action: 'retry', formError: 'unknown_outcome' as const });
      }

      if (retried.reason === 'not_found') {
        return fail(404, { action: 'retry', formError: 'not_found' as const });
      }

      return fail(409, { action: 'retry', formError: 'not_retryable' as const });
    }

    try {
      await dispatchNotification(admin, notificationId, createSimulatedDeliveryAdapter());
    } catch {
      // The queue transition is saved; the result view reflects the next load.
    }

    redirect(303, closureUrl(branchId, date, 'retried'));
  },

  recordMessenger: async ({ request, locals }) => {
    if (!locals.user || !locals.staff || !locals.supabase) {
      return fail(401, { action: 'recordMessenger', formError: 'sign_in_required' as const });
    }

    const form = await request.formData();
    const operationKey = read(form, 'operationKey');
    const closureId = read(form, 'closureId');
    const appointmentId = read(form, 'appointmentId');
    const branchId = read(form, 'branchId');
    const date = read(form, 'date');

    if (
      !isUuid(operationKey) ||
      !isUuid(closureId) ||
      !isUuid(appointmentId) ||
      !isUuid(branchId) ||
      !isValidIsoDate(date) ||
      !canAccessClosureBranch(branchId, locals.isOwner, locals.branchIds)
    ) {
      return fail(400, { action: 'recordMessenger', formError: 'invalid_selection' as const });
    }

    const closure = await loadActionClosure(locals.supabase, closureId);

    if (!closure || closure.branch_id !== branchId || closure.local_date !== date) {
      return fail(404, { action: 'recordMessenger', formError: 'not_found' as const });
    }

    const result = await recordClosureMessenger(
      locals.supabase,
      operationKey,
      closureId,
      appointmentId
    );

    if (!result.ok) return failure('recordMessenger', result.formError);

    redirect(303, closureUrl(branchId, date, 'messenger'));
  }
};

async function loadActionClosure(
  supabase: SupabaseClient,
  closureId: string
): Promise<{ id: string; branch_id: string; local_date: string } | null> {
  const { data, error } = await supabase
    .from('closures')
    .select('id, branch_id, local_date')
    .eq('id', closureId)
    .maybeSingle();

  if (error) return null;
  return (data as { id: string; branch_id: string; local_date: string } | null) ?? null;
}

async function insertAudit(
  admin: SupabaseClient,
  input: {
    id?: string;
    branchId: string;
    actorUserId: string;
    operation: string;
    subjectId: string;
  }
): Promise<boolean> {
  const { error } = await admin.from('audit_events').insert({
    ...(input.id ? { id: input.id } : {}),
    branch_id: input.branchId,
    actor_user_id: input.actorUserId,
    actor_kind: 'staff',
    operation: input.operation,
    subject_id: input.subjectId
  });

  return !error;
}
