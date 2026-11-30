/** Phone content width in CSS px: a 320px screen minus the 16px gutters. */
export const PHONE_CONTENT_WIDTH_PX = 288;

function assertPositiveFinite(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `${name} must be a finite number above 0, got ${String(value)}`,
    );
  }
}

/**
 * The font size, in viewBox units, that renders at least `minPx` CSS pixels
 * when a drawing `viewBoxWidth` units wide is shown `renderedWidthPx` wide
 * (default: the narrowest phone). Throws RangeError for any argument that is
 * not finite or not above 0.
 */
export function minSvgFontSize(
  minPx: number,
  viewBoxWidth: number,
  renderedWidthPx: number = PHONE_CONTENT_WIDTH_PX,
): number {
  assertPositiveFinite('minPx', minPx);
  assertPositiveFinite('viewBoxWidth', viewBoxWidth);
  assertPositiveFinite('renderedWidthPx', renderedWidthPx);
  return (minPx * viewBoxWidth) / renderedWidthPx;
}
