// Where the builder puts things: the canvas box and the starting spots for new
// devices. Pure TypeScript: no React, no clock, no randomness.

import type { Network } from '@/netcore/network';

/** Canvas size and the box a device centre may sit in (the icon and its label hang around the centre). */
export const CANVAS = {
  width: 480,
  height: 400,
  minX: 52,
  maxX: 428,
  minY: 36,
  maxY: 340,
} as const;

function clamp(value: number, min: number, max: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return min;
  return Math.round(Math.min(max, Math.max(min, value)));
}

/** Clamp a point into the canvas. NaN goes to the top-left limit. */
export function clampPosition(x: number, y: number): { x: number; y: number } {
  return {
    x: clamp(x, CANVAS.minX, CANVAS.maxX),
    y: clamp(y, CANVAS.minY, CANVAS.maxY),
  };
}

// Starting spots, taken in order. Up to EIGHT devices is the promise: for any
// count from 3 to 8, no device boxes overlap and no cable between two devices
// runs behind a third (the layout test measures both). A box 100px wide and
// tall with 45px of cable clearance cannot hold more than that without a
// cable behind something, so spots 9 to 12 are only kept 100px apart (their
// boxes may touch). The 8-device layout needs the canvas to be 400 tall; the
// old 340 could place 7 devices cleanly but never 8.
const SLOTS: readonly { x: number; y: number }[] = [
  { x: 124, y: 68 },
  { x: 348, y: 304 },
  { x: 76, y: 268 },
  { x: 404, y: 104 },
  { x: 184, y: 332 },
  { x: 288, y: 36 },
  { x: 52, y: 164 },
  { x: 428, y: 204 },
  { x: 148, y: 192 },
  { x: 216, y: 108 },
  { x: 236, y: 240 },
  { x: 304, y: 156 },
];
const SLOT_CLEARANCE = 40;

/** The first starting spot with no device close by, so new devices never pile up. */
export function nextFreePosition(net: Network): { x: number; y: number } {
  for (const { x, y } of SLOTS) {
    const taken = net.devices.some(
      (d) => Math.hypot(d.x - x, d.y - y) < SLOT_CLEARANCE,
    );
    if (!taken) return { x, y };
  }
  return SLOTS[0] ?? { x: CANVAS.minX, y: CANVAS.minY };
}
