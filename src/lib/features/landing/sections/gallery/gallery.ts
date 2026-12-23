import composite from '../../assets/g0.webp';
import rehab from '../../assets/g1.webp';
import braces from '../../assets/g2.webp';
import beforeAfter from '../../assets/g3.webp';
import buildUp from '../../assets/g4.webp';
import child from '../../assets/child.webp';
import smilePair from '../../assets/smile-pair.webp';
import elder from '../../assets/elder.webp';

// UNCONFIRMED: clinic must verify consent/accuracy before deploy (patient photos, one of a child)
// Photos with text baked into them carry no caption. `whole` shows the full picture, uncropped.
export const cards = [
  { key: 'composite', src: composite, tone: 'dark', captioned: null },
  { key: 'beforeAfter', src: beforeAfter, tone: 'grey', captioned: null },
  { key: 'braces', src: braces, tone: 'blue', captioned: null },
  { key: 'rehab', src: rehab, tone: null, captioned: 'rehab' },
  { key: 'buildUp', src: buildUp, tone: 'taupe', captioned: null },
  { key: 'child', src: child, tone: 'taupe', captioned: null, whole: true },
  { key: 'smilePair', src: smilePair, tone: 'taupe', captioned: null, whole: true },
  { key: 'elder', src: elder, tone: 'dark', captioned: null, whole: true }
] as const;
