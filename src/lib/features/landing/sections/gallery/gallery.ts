import composite from '../../assets/g0.webp';
import rehab from '../../assets/g1.webp';
import braces from '../../assets/g2.webp';
import beforeAfter from '../../assets/g3.webp';
import buildUp from '../../assets/g4.webp';
import dentist from '../../assets/g5.webp';
import logo from '../../assets/logo.webp';

// UNCONFIRMED: clinic must verify consent/accuracy before deploy (patient mouth photos)
// Photos with text baked into them carry no caption.
export const cards = [
  { key: 'composite', src: composite, tone: 'dark', captioned: null },
  { key: 'beforeAfter', src: beforeAfter, tone: 'grey', captioned: null },
  { key: 'braces', src: braces, tone: 'blue', captioned: null },
  { key: 'rehab', src: rehab, tone: null, captioned: 'rehab' },
  { key: 'buildUp', src: buildUp, tone: 'taupe', captioned: null },
  { key: 'dentist', src: dentist, tone: null, captioned: 'dentist' },
  { key: 'logo', src: logo, tone: 'logo', captioned: null }
] as const;

export const startCard = 3;

/** Seat of a card in the fan, from -3 (far left) to 3 (far right). 0 is the front. */
export const place = (index: number, front: number) => ((index - front + 10) % 7) - 3;
