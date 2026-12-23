import type { SupabaseClient } from '@supabase/supabase-js';
import type { OpenHours } from '#lib/features/clinic/format.ts';

export interface PublicBranch {
  id: string;
  name: string;
  timeZone: string;
  addressEn: string;
  addressTl: string;
  mapCode: string;
  hours: OpenHours[];
  /** Dates with one-day hours, which may open a normally closed day. */
  oneDayDates: string[];
}

export interface PublicOffering {
  branchId: string;
  serviceId: string;
  durationMinutes: number;
  nameEn: string;
  nameTl: string;
  groupId: string;
  subgroupEn: string;
  subgroupTl: string;
  descriptionEn: string;
  descriptionTl: string;
  priceMin: number | null;
  priceMax: number | null;
  requiresNote: boolean;
}

export interface PublicGroup {
  id: string;
  nameEn: string;
  nameTl: string;
}

export interface PublicClinic {
  branches: PublicBranch[];
  groups: PublicGroup[];
  offerings: PublicOffering[];
}

export interface ClinicContact {
  phone: string;
  email: string;
  messengerUrl: string;
  facebookUrl: string;
  instagramUrl: string;
}

export const emptyClinic: PublicClinic = { branches: [], groups: [], offerings: [] };

export const emptyContact: ClinicContact = {
  phone: '',
  email: '',
  messengerUrl: '',
  facebookUrl: '',
  instagramUrl: ''
};

interface BranchRow {
  id: string;
  name: string;
  time_zone: string;
  address_en: string | null;
  address_tl: string | null;
  map_code: string | null;
  branch_hours: Array<{ weekday: number; open_local: string; close_local: string }> | null;
  branch_date_hours: Array<{ local_date: string }> | null;
}

interface ServiceRow {
  name_en: string;
  name_tl: string;
  group_id: string | null;
  subgroup_en: string | null;
  subgroup_tl: string | null;
  description_en: string | null;
  description_tl: string | null;
  price_min: number | null;
  price_max: number | null;
  sort_order: number;
  requires_note: boolean;
}

interface OfferingRow {
  branch_id: string;
  service_id: string;
  duration_minutes: number;
  services: ServiceRow | ServiceRow[] | null;
}

/** Services without a group (added by staff) are listed under this one. */
const FALLBACK_GROUP = 'others';

export async function loadPublicClinic(supabase: SupabaseClient): Promise<PublicClinic> {
  const [branchesResult, groupsResult, offeringsResult] = await Promise.all([
    supabase
      .from('branches')
      .select(
        'id, name, time_zone, address_en, address_tl, map_code, branch_hours(weekday, open_local, close_local), branch_date_hours(local_date)'
      )
      .eq('active', true)
      .order('sort_order')
      .order('name'),
    supabase.from('service_groups').select('id, name_en, name_tl').order('sort_order'),
    supabase
      .from('branch_services')
      .select(
        'branch_id, service_id, duration_minutes, services(name_en, name_tl, group_id, subgroup_en, subgroup_tl, description_en, description_tl, price_min, price_max, sort_order, requires_note)'
      )
      .eq('online_booking_enabled', true)
  ]);

  const branches = ((branchesResult.data ?? []) as BranchRow[]).map((branch) => ({
    id: branch.id,
    name: branch.name,
    timeZone: branch.time_zone,
    addressEn: branch.address_en ?? '',
    addressTl: branch.address_tl ?? branch.address_en ?? '',
    mapCode: branch.map_code ?? '',
    oneDayDates: (branch.branch_date_hours ?? []).map((entry) => entry.local_date),
    hours: (branch.branch_hours ?? []).map((entry) => ({
      weekday: entry.weekday,
      open: entry.open_local,
      close: entry.close_local
    }))
  }));

  const groups = (
    (groupsResult.data ?? []) as Array<{ id: string; name_en: string; name_tl: string }>
  ).map((group) => ({ id: group.id, nameEn: group.name_en, nameTl: group.name_tl }));

  const offerings = ((offeringsResult.data ?? []) as OfferingRow[])
    .flatMap((row) => {
      const service = Array.isArray(row.services) ? row.services[0] : row.services;
      return service ? [{ row, service }] : [];
    })
    .sort(
      (a, b) =>
        a.service.sort_order - b.service.sort_order ||
        a.service.name_en.localeCompare(b.service.name_en)
    )
    .map(({ row, service }) => ({
      branchId: row.branch_id,
      serviceId: row.service_id,
      durationMinutes: row.duration_minutes,
      nameEn: service.name_en,
      nameTl: service.name_tl,
      groupId: service.group_id ?? FALLBACK_GROUP,
      subgroupEn: service.subgroup_en ?? '',
      subgroupTl: service.subgroup_tl ?? '',
      descriptionEn: service.description_en ?? '',
      descriptionTl: service.description_tl ?? '',
      priceMin: service.price_min,
      priceMax: service.price_max,
      requiresNote: service.requires_note
    }));

  return { branches, groups, offerings };
}

export async function loadClinicContact(supabase: SupabaseClient): Promise<ClinicContact> {
  const { data } = await supabase
    .from('clinic_profile')
    .select('phone, email, messenger_url, facebook_url, instagram_url')
    .maybeSingle();

  if (!data) return emptyContact;

  return {
    phone: data.phone ?? '',
    email: data.email ?? '',
    messengerUrl: data.messenger_url ?? '',
    facebookUrl: data.facebook_url ?? '',
    instagramUrl: data.instagram_url ?? ''
  };
}
