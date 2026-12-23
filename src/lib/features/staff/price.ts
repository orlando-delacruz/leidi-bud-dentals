/** The price guide shown to patients; staff can only view it here. */
export function priceLabel(min: number | null, max: number | null): string {
  if (min === null) return 'On request';
  const peso = (value: number) => `₱${value.toLocaleString('en-US')}`;
  return max !== null && max > min ? `${peso(min)} to ${peso(max)}` : peso(min);
}
