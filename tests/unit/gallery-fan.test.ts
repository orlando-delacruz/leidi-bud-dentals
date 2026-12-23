import { describe, expect, it } from 'vitest';
import { place, seatStyle } from '../../src/lib/features/landing/sections/gallery/fan.ts';

describe('gallery fan', () => {
  it('seats cards around the front and wraps without end', () => {
    expect(place(3, 3, 8)).toBe(0);
    expect(place(4, 3, 8)).toBe(1);
    expect(place(2, 3, 8)).toBe(-1);
    expect(place(0, 7, 8)).toBe(1);
    expect(place(3, 3 + 8 * 100 + 0.5, 8)).toBe(-0.5);
    expect(place(3, 3 - 8 * 100 - 0.5, 8)).toBe(0.5);
  });

  it('keeps the design at whole seats and blends between them', () => {
    expect(seatStyle(1)).toContain('translateX(71%) translateZ(-245px) rotateY(-45deg)');
    expect(seatStyle(-2)).toContain('translateX(-135%) translateZ(-620px) rotateY(50deg)');
    expect(seatStyle(0.5)).toContain('translateX(35.5%) translateZ(-122.5px)');
  });

  it('hides a card where it changes sides', () => {
    expect(seatStyle(-4)).toContain('opacity: 0.00');
    expect(seatStyle(3)).toContain('opacity: 1.00');
  });
});
