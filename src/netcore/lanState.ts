// The shape of a clean `LanState`: an empty one, and a guard that turns
// anything else into a usable one. Pure TypeScript: no React, no I/O.

import type { LanState } from '@/netcore/lanFrames';

export function emptyLanState(): LanState {
  return {
    now: 0,
    macTables: {},
    arpCaches: {},
    natTables: {},
    dhcpClients: {},
    dhcpBindings: {},
    dhcpFallback: {},
  };
}

function isRecord(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

function isPlain(value: unknown): boolean {
  return isRecord(value) && !Array.isArray(value);
}

/** `record` itself when every value is an array, else a copy where each other value is `[]`. */
function arraysOnly<T>(
  record: Readonly<Record<string, T>>,
): Readonly<Record<string, T>> {
  if (Object.values(record).every((v) => Array.isArray(v))) return record;
  const copy: Record<string, T> = {};
  for (const [k, v] of Object.entries(record)) {
    copy[k] = Array.isArray(v) ? v : ([] as T);
  }
  return copy;
}

/** `record` itself when every value passes `keep`, else a copy without the other values. */
function only<T>(
  record: Readonly<Record<string, T>>,
  keep: (value: unknown) => boolean,
): Readonly<Record<string, T>> {
  if (Object.values(record).every(keep)) return record;
  return Object.fromEntries(Object.entries(record).filter(([, v]) => keep(v)));
}

/**
 * The largest clock a state may hold: a whole number of seconds, well inside
 * the safe-integer range so that `now + 1` and the table-expiry sums that the
 * engines make never overflow (`advanceClock` throws a RangeError past it).
 */
const MAX_NOW = 2 ** 52;

/** The state itself when it looks right, else a fresh empty one: hostile input never throws. */
export function usableState(s: LanState): LanState {
  const ok =
    isRecord(s) &&
    typeof (s.now as unknown) === 'number' &&
    Number.isSafeInteger(s.now) &&
    s.now >= 0 &&
    s.now <= MAX_NOW &&
    isRecord(s.macTables) &&
    isRecord(s.arpCaches);
  if (!ok) return emptyLanState();
  const macTables = arraysOnly(s.macTables);
  const arpCaches = arraysOnly(s.arpCaches);
  // a state saved before NAT existed has no natTables: that means none
  const natTables = isRecord(s.natTables) ? arraysOnly(s.natTables) : {};
  // the same for DHCP: a saved state without these records means none
  const dhcpClients = isPlain(s.dhcpClients)
    ? only(s.dhcpClients, isPlain)
    : {};
  const dhcpBindings = isPlain(s.dhcpBindings)
    ? arraysOnly(s.dhcpBindings)
    : {};
  const dhcpFallback = isPlain(s.dhcpFallback)
    ? only(s.dhcpFallback, (v) => v === true)
    : {};
  return macTables === s.macTables &&
    arpCaches === s.arpCaches &&
    natTables === s.natTables &&
    dhcpClients === s.dhcpClients &&
    dhcpBindings === s.dhcpBindings &&
    dhcpFallback === s.dhcpFallback
    ? s
    : {
        ...s,
        macTables,
        arpCaches,
        natTables,
        dhcpClients,
        dhcpBindings,
        dhcpFallback,
      };
}
