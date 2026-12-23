import type { PublicBranch } from '#lib/server/public-clinic.ts';

// Map art only. Addresses, hours and map codes come from the database.
// UNCONFIRMED: clinic must verify before deploy (pin locations).
export const spots = [
  { name: 'San Juan', id: 'sanJuan', at: [588.6, 301.4], wall: '#e3d3ae', front: '#f6ecd4' },
  { name: 'Rosario', id: 'rosario', at: [280.7, 262.5], wall: '#d6b877', front: '#ecdfc2' }
] as const;

/** Map point shown when no branch is zoomed in. */
export const overview = [435, 300] as const;

export type Spot = (typeof spots)[number];

export function findBranch(branches: PublicBranch[], name: string): PublicBranch | undefined {
  return branches.find((item) => item.name.toLowerCase().includes(name.toLowerCase()));
}
