import type { PageServerLoad } from './$types';
import { emptyClinic, loadPublicClinic } from '#lib/server/public-clinic.ts';

// The footer lists the branches.
export const load: PageServerLoad = async ({ locals }) =>
  locals.supabase ? loadPublicClinic(locals.supabase) : emptyClinic;
