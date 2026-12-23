import { areas, chartView } from './treatments.ts';

/* Where each tooth flies in from. Right side values; the left side mirrors x and r. */
const upper = [
  [-13, -149],
  [-51, -141],
  [-86, -123],
  [-113, -99],
  [-130, -75],
  [-142, -50],
  [-148, -25],
  [-150, -7]
];
const lower = [
  [-8, 150],
  [-34, 146],
  [-68, 134],
  [-100, 112],
  [-122, 87],
  [-138, 58],
  [-147, 30],
  [-150, 8]
];
const turn = [-20, -29, -38, -47, -56, -65, -74, -83];

export function scatter(key: string): string {
  const index = Number(key.slice(2));
  const [x, y] = (key[0] === 'u' ? upper : lower)[index]!;
  const side = key[1] === 'r' ? 1 : -1;
  return `--x: ${x! * side}; --y: ${y}; --i: ${index}; --r: ${turn[index]! * side}`;
}

export function toothLook(key: string, selected: number) {
  const on = areas[selected]!.on.includes(key);
  const whitening = selected === chartView.whitening;
  const hidden = selected === chartView.dentures && (key === 'll7' || key === 'lr7');
  return {
    opacity: hidden ? 0 : 1,
    fill: on ? (whitening ? '#ffffff' : '#8fdbe5') : whitening ? '#f0dba6' : '#fbf4e0',
    stroke: on ? '#14798a' : '#a89058'
  };
}
