import { fail } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import type { Actions, PageServerLoad } from './$types';
import { requestGuestBooking } from '#lib/server/bookings.ts';
import { emptyClinic, loadPublicClinic } from '#lib/server/public-clinic.ts';

function read(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value : '';
}

export const load: PageServerLoad = async ({ locals, url }) => {
  const clinic = locals.supabase ? await loadPublicClinic(locals.supabase) : emptyClinic;

  const requestedBranch = url.searchParams.get('branch') ?? '';
  const initialBranch = clinic.branches.some((branch) => branch.id === requestedBranch)
    ? requestedBranch
    : '';

  return { ...clinic, initialBranch, operationKey: randomUUID() };
};

export const actions: Actions = {
  request: async ({ request, locals }) => {
    const form = await request.formData();
    const values = {
      branch: read(form, 'branch'),
      service: read(form, 'service'),
      date: read(form, 'date'),
      time: read(form, 'time'),
      name: read(form, 'name'),
      phone: read(form, 'phone'),
      email: read(form, 'email'),
      note: read(form, 'note')
    };

    if (!locals.supabase) {
      return fail(503, { code: 'server_error' as const, values });
    }

    const result = await requestGuestBooking(locals.supabase, {
      operationKey: read(form, 'operationKey'),
      branchId: values.branch,
      serviceId: values.service,
      startsAt: values.time,
      patientName: values.name,
      patientPhone: values.phone,
      patientEmail: values.email,
      patientNote: values.note
    });

    if (result.ok) {
      return { success: true as const, appointmentId: result.appointmentId };
    }

    if (result.code === 'invalid_input') {
      return fail(400, { code: 'invalid_input' as const, fields: result.fields, values });
    }

    if (result.code === 'unavailable') {
      return fail(409, { code: 'unavailable' as const, slots: result.slots, values });
    }

    if (result.code === 'operation_mismatch') {
      return fail(409, { code: 'operation_mismatch' as const, values });
    }

    return fail(503, { code: 'server_error' as const, values });
  }
};
