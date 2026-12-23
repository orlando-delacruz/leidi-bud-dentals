// Decorative gold curves behind the hero, mirrored left and right.
export const strands = Array.from({ length: 11 }, (_, k) => ({
  width: (1.2 + (k % 3) * 0.5).toFixed(1),
  d: `M-60 ${820 - k * 46}C${200 + k * 8} ${800 - k * 50} ${330 + k * 10} ${600 - k * 44} ${470 + k * 6} ${420 - k * 30}S640 ${120 - k * 16} ${760 + k * 4} ${-60 - k * 8}`
}));
