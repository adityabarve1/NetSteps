// Handing out MAC addresses for devices the builder creates or repairs. Pure
// TypeScript: no React, no randomness, so the same network always gets the
// same addresses.

import { macForIndex, parseMac } from './mac';
import type { Device } from './network';

/** The documentation MAC with the lowest index (1 to 255) not in `taken`, or `null` when all 255 are used. */
export function lowestFreeMac(taken: ReadonlySet<string>): string | null {
  for (let n = 1; n <= 255; n += 1) {
    const mac = macForIndex(n);
    if (!taken.has(mac)) return mac;
  }
  return null;
}

/** Every value that parses as a MAC, in canonical form. Anything else is ignored. */
export function canonicalMacs(values: Iterable<unknown>): Set<string> {
  const result = new Set<string>();
  for (const v of values) {
    const parsed = typeof v === 'string' ? parseMac(v) : null;
    if (parsed !== null) result.add(parsed);
  }
  return result;
}

/**
 * Every MAC in use on `devices`, canonical: each device's own and every router
 * interface's. Interface MACs share the one pool with pcs and servers.
 */
export function networkMacs(devices: readonly Device[]): Set<string> {
  const values: unknown[] = [];
  for (const d of devices) {
    values.push(d.mac);
    const faces: unknown = d.interfaces;
    if (!Array.isArray(faces)) continue;
    for (const face of faces as unknown[]) {
      if (typeof face === 'object' && face !== null) {
        values.push((face as { mac?: unknown }).mac);
      }
    }
  }
  return canonicalMacs(values);
}
