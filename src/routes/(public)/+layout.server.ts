import type { LayoutServerLoad } from './$types';
import { LOCALE_COOKIE, type Locale } from '#lib/features/locale/locale.ts';
import { emptyContact, loadClinicContact } from '#lib/server/public-clinic.ts';

export const load: LayoutServerLoad = async ({ cookies, locals, setHeaders }) => {
  setHeaders({ vary: 'Cookie' });

  const saved = cookies.get(LOCALE_COOKIE);
  const locale: Locale = saved === 'tl' ? 'tl' : 'en';
  const contact = locals.supabase ? await loadClinicContact(locals.supabase) : emptyContact;

  return { locale, contact };
};
