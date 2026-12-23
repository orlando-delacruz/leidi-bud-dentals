import { getContext, setContext } from 'svelte';
import type { ClinicContact } from '#lib/server/public-clinic.ts';

const CONTACT = Symbol('clinic-contact');

export function setContact(contact: ClinicContact): void {
  setContext(CONTACT, contact);
}

/** The clinic's phone, email and links, from the database. */
export function useContact(): ClinicContact {
  return getContext<ClinicContact>(CONTACT);
}

export const telHref = (phone: string) => 'tel:' + phone.replace(/\s/g, '').replace(/^0/, '+63');

export const directionsHref = (mapCode: string, name: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mapCode} ${name} Batangas`)}`;
