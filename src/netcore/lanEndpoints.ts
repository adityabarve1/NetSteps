// Who owns a MAC at layer 2. Pure TypeScript: no React, no I/O.
//
// A pc or server owns one MAC. A router owns one per interface and counts as
// an endpoint on each of them: it accepts a frame addressed to the interface
// the frame arrived on (or to everyone) and never forwards at layer 2.

import { isMulticast, parseMac } from '@/netcore/mac';
import type { Device } from '@/netcore/network';

export function isEndpoint(d: Device): boolean {
  return d.kind === 'pc' || d.kind === 'server';
}

export function isRouter(d: Device): boolean {
  return d.kind === 'router';
}

/** `mac` in canonical form, or null unless it is a valid unicast address. */
export function unicastMac(mac: unknown): string | null {
  const canonical = typeof mac === 'string' ? parseMac(mac) : null;
  return canonical !== null && !isMulticast(canonical) ? canonical : null;
}

/** The device's MAC in canonical form, or null unless it is a valid unicast address. */
export function validMac(d: Device): string | null {
  return unicastMac(d.mac);
}

/**
 * A router's interfaces that have a valid unicast MAC, by port (the first
 * record of a port wins). Anything that is not a router, and a router whose
 * `interfaces` is missing or malformed, gives `[]`.
 */
export function ifaceMacs(d: Device): { port: number; mac: string }[] {
  const stored: unknown = d.interfaces;
  if (!isRouter(d) || !Array.isArray(stored)) return [];
  const result: { port: number; mac: string }[] = [];
  for (const record of stored as unknown[]) {
    if (typeof record !== 'object' || record === null) continue;
    const { port, mac: raw } = record as { port?: unknown; mac?: unknown };
    const mac = unicastMac(raw);
    if (typeof port !== 'number' || !Number.isInteger(port) || mac === null) {
      continue;
    }
    if (!result.some((r) => r.port === port)) result.push({ port, mac });
  }
  return result;
}

/** True when a frame sent to this device can be received: an endpoint with a MAC, or a router with at least one interface MAC. */
export function hasMac(d: Device): boolean {
  return isRouter(d) ? ifaceMacs(d).length > 0 : validMac(d) !== null;
}
