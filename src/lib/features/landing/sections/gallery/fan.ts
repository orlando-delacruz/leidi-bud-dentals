/** The card in front when the page loads. */
export const startCard = 3;

/** Seat of a card counted from the front (0), wrapping around. Negative is to the left. */
export const place = (index: number, front: number, count: number) => {
  const half = count / 2;
  return ((((index - front + half) % count) + count) % count) - half;
};

// Sideways shift (%), depth (px) and turn (degrees) at seats 0 to 4.
const SHIFT = [0, 71, 135, 195, 230];
const DEPTH = [0, -245, -620, -980, -1250];
const TURN = [0, 45, 50, 50, 50];

/** Inline style of the card at a seat, which may be between two seats while moving. */
export function seatStyle(seat: number): string {
  const side = Math.sign(seat);
  const far = Math.min(Math.abs(seat), 4);
  const low = Math.min(Math.floor(far), 3);
  const at = (values: number[]) =>
    Number((values[low]! + (values[low + 1]! - values[low]!) * (far - low)).toFixed(2));
  // Gone by seat 4, so a card can cross to the other side unseen.
  const opacity = Math.max(0, Math.min(1, 4 - far));

  return [
    `--s: ${side * at(SHIFT)}`,
    `--caption: ${Math.max(0, 1 - far * 2).toFixed(2)}`,
    `transform: translateX(${side * at(SHIFT)}%) translateZ(${at(DEPTH)}px) rotateY(${-side * at(TURN)}deg)`,
    `opacity: ${opacity.toFixed(2)}`,
    `z-index: ${100 - Math.round(far * 10)}`,
    `pointer-events: ${opacity < 0.5 ? 'none' : 'auto'}`
  ].join('; ');
}
