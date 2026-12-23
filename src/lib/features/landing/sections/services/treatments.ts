import type { IconName } from '../../shared/lib/icons.ts';

const range = (from: number, to: number) =>
  ['ur', 'ul', 'll', 'lr'].flatMap((quadrant) =>
    Array.from({ length: to - from + 1 }, (_, index) => quadrant + (from + index))
  );

// Same order as copy.treatments.
export const areas: { icon: IconName; on: string[] }[] = [
  { icon: 'check', on: range(0, 7) },
  { icon: 'fill', on: [] },
  { icon: 'root', on: ['ll4'] },
  { icon: 'crown', on: ['ur3', 'ur4', 'ur5', 'll5'] },
  { icon: 'dent', on: [] },
  { icon: 'brace', on: [] },
  { icon: 'veneer', on: [] },
  { icon: 'white', on: range(0, 4) }
];

/** Indexes into areas and copy.treatments that change how the chart is drawn. */
export const chartView = {
  fills: 1,
  root: 2,
  crowns: 3,
  dentures: 4,
  braces: 5,
  veneers: 6,
  whitening: 7
} as const;

export const defaultTreatment = chartView.braces;
