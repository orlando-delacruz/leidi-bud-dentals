import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
  email: locals.user?.email ?? null,
  role: locals.staff?.role ?? null,
  isOwner: locals.isOwner
});
