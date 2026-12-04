import { describe, expect, it } from 'vitest';
import { PHONE_CONTENT_WIDTH_PX, minSvgFontSize } from '@/sim/svgScale';

describe('minSvgFontSize', () => {
  it('scales the pixel size into viewBox units for a phone', () => {
    expect(PHONE_CONTENT_WIDTH_PX).toBe(288);
    expect(minSvgFontSize(12, 380)).toBeCloseTo(15.8333, 4);
  });

  it('is the identity when the drawing renders at its own width', () => {
    expect(minSvgFontSize(12, 288)).toBe(12);
  });

  it('accepts an explicit rendered width', () => {
    expect(minSvgFontSize(12, 600, 1100)).toBeCloseTo(6.5455, 4);
  });

  it.each([
    0,
    -1,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])('throws a RangeError for %s in any position', (bad) => {
    expect(() => minSvgFontSize(bad, 380)).toThrow(RangeError);
    expect(() => minSvgFontSize(12, bad)).toThrow(RangeError);
    expect(() => minSvgFontSize(12, 380, bad)).toThrow(RangeError);
  });
});
