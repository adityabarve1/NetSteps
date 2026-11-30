// Handing out MAC addresses for devices the builder creates or repairs. Pure
// TypeScript: no React, no randomness, so the same network always gets the
// same addresses.

import { macForIndex, parseMac } from './mac';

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
