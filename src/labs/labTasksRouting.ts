// Lab goals that read routed state: reachability through routers, installed
// routes, NAT entries and DHCP leases. Pure TypeScript: no React. Every helper
// names devices the way the lab text does (case-insensitive) and returns false
// for anything unknown, malformed or no longer true; none of them throws.

import { parseCidr } from '@/netcore/cidr';
import { leaseRemaining } from '@/netcore/dhcp';
import { hostConfig } from '@/netcore/hostConfig';
import { ipPing } from '@/netcore/ipEngine';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  emptyLanState,
  getOwn,
  safeNetwork,
  usableState,
} from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { natExpire } from '@/netcore/nat';
import { ifacesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { buildRoutingTable } from '@/netcore/routing';

function byName(net: Network, name: string): Device | undefined {
  if (typeof (name as unknown) !== 'string') return undefined;
  const wanted = name.toLowerCase();
  return net.devices.find(
    (d) => typeof d.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

const isHost = (d: Device | undefined): d is Device =>
  d !== undefined && (d.kind === 'pc' || d.kind === 'server');

/**
 * The state a goal looks at: expired leases are gone (a lease that ran out
 * counts as no lease even if the clock moved without the engine noticing).
 */
function fresh(lan: LanState): LanState {
  const state = usableState(lan);
  const dhcpClients = Object.fromEntries(
    Object.entries(state.dhcpClients).filter(
      ([, lease]) => leaseRemaining(lease, state.now) > 0,
    ),
  );
  return { ...state, dhcpClients };
}

/** The addresses a device answers to right now: a host's settings, a router's cabled interfaces. */
function addressesOf(net: Network, lan: LanState, d: Device): string[] {
  if (d.kind === 'router') {
    return ifacesOf(net, d.id).flatMap((i) =>
      i.ip !== undefined && parseIPv4(i.ip) !== null ? [i.ip] : [],
    );
  }
  const cfg = hostConfig(net, lan, d);
  return cfg === null ? [] : [cfg.ip];
}

/**
 * How many devices answer to `ip` right now: computers and servers by their
 * effective settings (a DHCP client by its lease, never by what is typed in
 * the box) and cabled router interfaces. Pass `lan` to count leases; without
 * it a DHCP client holds no address. Text that is not an address gives 0.
 */
export function ipOwners(net: Network, ip: string, lan?: LanState): number {
  const wanted = parseIPv4(ip);
  if (wanted === null) return 0;
  const safe = safeNetwork(net);
  const state = fresh(lan ?? emptyLanState());
  return safe.devices.filter((d) =>
    addressesOf(safe, state, d).some((a) => parseIPv4(a) === wanted),
  ).length;
}

/**
 * True when the device called `fromName` (a computer or server) gets an echo
 * reply from the device called `toName`, over a real path between two
 * different devices, with the engine as the judge (`ipPing`, never `lanPing`).
 * The ping runs on a throw-away copy of `lan` with no MAC, ARP or NAT history,
 * so earlier traffic cannot help; leases do count, expired ones do not. False
 * when either address is held by more than one device. With `viaRouter` the
 * path must also cross a router, so a direct cable never counts.
 */
export function canReach(
  net: Network,
  lan: LanState,
  fromName: string,
  toName: string,
  opts: { viaRouter?: boolean } = {},
): boolean {
  try {
    const safe = safeNetwork(net);
    const from = byName(safe, fromName);
    const to = byName(safe, toName);
    if (!isHost(from) || to === undefined || from.id === to.id) return false;
    const state: LanState = {
      ...fresh(lan),
      macTables: {},
      arpCaches: {},
      natTables: {},
    };
    const source = hostConfig(safe, state, from);
    if (source === null || ipOwners(safe, source.ip, state) !== 1) return false;
    const routers = new Set(
      safe.devices.filter((d) => d.kind === 'router').map((d) => d.id),
    );
    return addressesOf(safe, state, to).some((target) => {
      if (ipOwners(safe, target, state) !== 1) return false;
      const result = ipPing(safe, state, from.id, target);
      return (
        result.outcome === 'ok' &&
        result.path.length >= 2 &&
        result.path.at(-1) === to.id &&
        (opts.viaRouter !== true || result.path.some((id) => routers.has(id)))
      );
    });
  } catch {
    return false;
  }
}

/**
 * True when the routing table of the router called `routerName` holds exactly
 * that network and prefix (`destCidr` like `192.168.2.0/24`) and, when `viaIp`
 * is given, with that next hop. A route the router ignores does not count.
 */
export function routeInstalled(
  net: Network,
  routerName: string,
  destCidr: string,
  viaIp?: string,
): boolean {
  try {
    const safe = safeNetwork(net);
    const router = byName(safe, routerName);
    const dest = parseCidr(destCidr);
    const via = viaIp === undefined ? undefined : parseIPv4(viaIp);
    if (router?.kind !== 'router' || dest === null || via === null) {
      return false;
    }
    return buildRoutingTable(safe, router.id).routes.some(
      (r) =>
        r.dest === dest.address &&
        r.prefix === dest.prefix &&
        (via === undefined || r.nextHop === via),
    );
  } catch {
    return false;
  }
}

/**
 * True when NAT is on at the router called `routerName` and its table holds
 * an unexpired entry whose inside address is the CURRENT address of the host
 * called `hostName` and whose outside address is the router's CURRENT address
 * on its outside interface.
 */
export function natTranslated(
  net: Network,
  lan: LanState,
  routerName: string,
  hostName: string,
): boolean {
  try {
    const safe = safeNetwork(net);
    const router = byName(safe, routerName);
    const host = byName(safe, hostName);
    if (router?.kind !== 'router' || !isHost(host)) return false;
    const nat = router.nat;
    if (nat === undefined) return false;
    const state = fresh(lan);
    const inside = hostConfig(safe, state, host)?.ip;
    const outside = ifacesOf(safe, router.id).find(
      (i) => i.port === nat.outsidePort,
    )?.ip;
    if (inside === undefined || outside === undefined) return false;
    const table = natExpire(
      getOwn(state.natTables, router.id) ?? [],
      state.now,
    );
    return table.some((e) => e.insideIp === inside && e.outsideIp === outside);
  } catch {
    return false;
  }
}

/**
 * True when the computer or server called `clientName` is set to obtain an
 * address automatically and holds an unexpired lease issued by the DHCP server
 * called `serverName`, under that server's CURRENT address. A typed address,
 * even one that equals the first address of the pool, never counts.
 */
export function hasLease(
  net: Network,
  lan: LanState,
  clientName: string,
  serverName: string,
): boolean {
  try {
    const safe = safeNetwork(net);
    const client = byName(safe, clientName);
    const server = byName(safe, serverName);
    if (!isHost(client) || client.dhcp !== true) return false;
    if (server?.dhcpServer === undefined) return false;
    if (server.kind !== 'router' && !isHost(server)) return false;
    const state = fresh(lan);
    const lease = getOwn(state.dhcpClients, client.id);
    return (
      lease?.serverId === server.id &&
      addressesOf(safe, state, server).includes(lease.serverIp)
    );
  } catch {
    return false;
  }
}
