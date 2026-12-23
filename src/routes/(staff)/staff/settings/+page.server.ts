import { randomUUID } from 'node:crypto';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  loadBranchHours,
  loadConfiguration,
  loadConflictingVisits,
  loadOneDayHours,
  saveOneDayHours,
  saveBranchDetails,
  saveBranchTiming,
  saveOffering,
  saveService,
  type ConfigurationResult,
  type HourWindowInput
} from '#lib/server/configuration.ts';
import { createStaffAdminClient } from '#lib/server/staff.ts';
import { localDateInZone } from '#lib/server/calendar.ts';

const emptyConfiguration = {
  branches: [],
  services: [],
  groups: [],
  offerings: [],
  hours: [],
  oneDayHours: [],
  today: '',
  selectedBranchId: null,
  unavailable: true
};

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.isOwner) error(403, 'Owner access is required.');

  if (!locals.supabase) return emptyConfiguration;

  const configuration = await loadConfiguration(locals.supabase);
  if (!configuration) return emptyConfiguration;

  const requested = url.searchParams.get('branch') ?? '';
  const selected =
    configuration.branches.find((branch) => branch.id === requested) ??
    configuration.branches[0] ??
    null;

  const hours = selected ? await loadBranchHours(locals.supabase, selected.id) : [];
  const today = localDateInZone(new Date(), selected?.timeZone ?? 'Asia/Manila');
  const oneDayHours = selected ? await loadOneDayHours(locals.supabase, selected.id, today) : [];

  return {
    ...configuration,
    hours,
    oneDayHours,
    today,
    selectedBranchId: selected?.id ?? null,
    unavailable: false
  };
};

function parseHours(raw: FormDataEntryValue | null): HourWindowInput[] | null {
  if (typeof raw !== 'string') return null;

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) return null;

    return parsed.map((window) => ({
      weekday: Number(window?.weekday),
      openLocal: String(window?.openLocal ?? ''),
      closeLocal: String(window?.closeLocal ?? '')
    }));
  } catch {
    return null;
  }
}

async function actionFailure(
  action: string,
  result: ConfigurationResult,
  supabase: NonNullable<App.Locals['supabase']>
) {
  if (result.ok) return { action };

  if (result.code === 'visits') {
    const conflicts = await loadConflictingVisits(supabase, result.conflicts);
    return fail(409, { action, formError: 'visits', conflicts });
  }

  if (result.code === 'invalid' || result.code === 'conflict' || result.code === 'overlap') {
    return fail(400, { action, fields: result.fields ?? {} });
  }

  if (result.code === 'access_denied') {
    return fail(403, { action, formError: 'access_denied' });
  }

  return fail(503, { action, formError: 'unavailable' });
}

export const actions: Actions = {
  saveBranch: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user || !locals.supabase) {
      return fail(403, { action: 'branch', formError: 'access_denied' });
    }

    const admin = createStaffAdminClient();
    if (!admin) return fail(503, { action: 'branch', formError: 'unavailable' });

    const form = await request.formData();
    const result = await saveBranchDetails(locals.supabase, admin, locals.user.id, {
      branchId: String(form.get('branchId') ?? ''),
      name: String(form.get('name') ?? ''),
      timeZone: String(form.get('timeZone') ?? ''),
      active: form.get('active') === 'on'
    });

    return actionFailure('branch', result, locals.supabase);
  },

  saveTiming: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user || !locals.supabase) {
      return fail(403, { action: 'timing', formError: 'access_denied' });
    }

    const admin = createStaffAdminClient();
    if (!admin) return fail(503, { action: 'timing', formError: 'unavailable' });

    const form = await request.formData();
    const hours = parseHours(form.get('hours'));

    if (!hours) {
      return fail(400, { action: 'timing', fields: { hours: 'invalid' } });
    }

    const result = await saveBranchTiming(locals.supabase, {
      operationKey: randomUUID(),
      branchId: String(form.get('branchId') ?? ''),
      startSpacingMinutes: Number(form.get('spacing') ?? 0),
      cleanupMinutes: Number(form.get('cleanup') ?? 0),
      hours
    });

    return actionFailure('timing', result, locals.supabase);
  },

  saveOneDay: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user || !locals.supabase) {
      return fail(403, { action: 'oneDay', formError: 'access_denied' });
    }

    const form = await request.formData();
    const windows = parseHours(form.get('windows'));

    if (!windows) {
      return fail(400, { action: 'oneDay', fields: { oneDay: 'invalid' } });
    }

    const result = await saveOneDayHours(locals.supabase, {
      operationKey: randomUUID(),
      branchId: String(form.get('branchId') ?? ''),
      date: String(form.get('date') ?? ''),
      windows
    });

    return actionFailure('oneDay', result, locals.supabase);
  },

  saveService: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user || !locals.supabase) {
      return fail(403, { action: 'service', formError: 'access_denied' });
    }

    const admin = createStaffAdminClient();
    if (!admin) return fail(503, { action: 'service', formError: 'unavailable' });

    const form = await request.formData();
    const id = String(form.get('serviceId') ?? '').trim() || null;

    const result = await saveService(locals.supabase, admin, locals.user.id, {
      id,
      nameEn: String(form.get('nameEn') ?? ''),
      nameTl: String(form.get('nameTl') ?? ''),
      durationMinutes: Number(form.get('durationMinutes') ?? 0),
      active: form.get('active') === 'on'
    });

    return actionFailure('service', result, locals.supabase);
  },

  saveOffering: async ({ request, locals }) => {
    if (!locals.isOwner || !locals.user || !locals.supabase) {
      return fail(403, { action: 'offering', formError: 'access_denied' });
    }

    const admin = createStaffAdminClient();
    if (!admin) return fail(503, { action: 'offering', formError: 'unavailable' });

    const form = await request.formData();
    const result = await saveOffering(locals.supabase, admin, locals.user.id, {
      branchId: String(form.get('branchId') ?? ''),
      serviceId: String(form.get('serviceId') ?? ''),
      durationMinutes: Number(form.get('durationMinutes') ?? 0),
      onlineBookingEnabled: form.get('onlineBookingEnabled') === 'on'
    });

    return actionFailure('offering', result, locals.supabase);
  }
};
