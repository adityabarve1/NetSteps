// `arp -a` (Windows and Linux net-tools) and `ip neigh` (Linux iproute2) for
// the practice terminal. Pure TypeScript: it only formats the ARP cache the
// device holds in the `LanState` it is given.

import { ARP_CACHE_SECONDS } from '@/netcore/arp';
import type { ArpCache } from '@/netcore/arp';
import { getOwn, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { formatMac, parseMac } from '@/netcore/mac';
import type { Device } from '@/netcore/network';
import { settingsOf } from '@/netcore/terminalLink';

/** An entry younger than this is `REACHABLE` in `ip neigh`, older is `STALE`. */
export const NEIGH_STALE_SECONDS = 30;

type Fresh = { ip: string; mac: string; age: number };

/** The device's cache entries that have not expired, sorted by IP as stored. */
function freshEntries(host: Device, rawState: LanState): Fresh[] {
  const state = usableState(rawState);
  const raw: unknown = getOwn(state.arpCaches, host.id);
  if (!Array.isArray(raw)) return [];
  const cache = raw as ArpCache;
  const out: Fresh[] = [];
  for (const e of cache) {
    const mac = typeof e.mac === 'string' ? parseMac(e.mac) : null;
    const age = state.now - e.learnedAt;
    if (mac !== null && typeof e.ip === 'string' && age < ARP_CACHE_SECONDS) {
      out.push({ ip: e.ip, mac, age });
    }
  }
  return out;
}

const PAD = 22;

/** Windows `arp -a`. */
export function windowsArpLines(host: Device, state: LanState): string[] {
  const settings = settingsOf(host);
  const entries = freshEntries(host, state);
  if (settings === null || entries.length === 0) {
    return ['No ARP Entries Found.'];
  }
  return [
    `Interface: ${settings.ip} --- 0x4`,
    '  Internet Address      Physical Address      Type',
    ...entries.map(
      (e) =>
        `  ${e.ip.padEnd(PAD)}${formatMac(e.mac, 'windows-arp').padEnd(PAD)}dynamic`,
    ),
  ];
}

/** Linux net-tools `arp -a`: one line per entry, nothing when the cache is empty. */
export function unixArpLines(host: Device, state: LanState): string[] {
  return freshEntries(host, state).map(
    (e) => `? (${e.ip}) at ${formatMac(e.mac, 'unix')} [ether] on eth0`,
  );
}

/** Linux iproute2 `ip neigh`. */
export function ipNeighLines(host: Device, state: LanState): string[] {
  return freshEntries(host, state).map(
    (e) =>
      `${e.ip} dev eth0 lladdr ${formatMac(e.mac, 'unix')} ${e.age < NEIGH_STALE_SECONDS ? 'REACHABLE' : 'STALE'}`,
  );
}
