/** How far a card sits from the front one (-2 to 2). */
export const offset = (index: number, current: number, total: number) =>
  ((index - current + total + 2) % total) - 2;

export const step = (current: number, by: number, total: number) => (current + by + total) % total;

export const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('');
