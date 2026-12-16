// The layer 3 engine, part 1: carrying ONE IP packet hop by hop. Pure
// TypeScript: no React, no clock, no randomness, no I/O.
//
// A packet is sent as an Ethernet frame to the next hop's MAC (found with ARP).
// Whoever accepts it decides: a host keeps it if the address is its own; a
// router decides with `decideForward` and, when it forwards, builds a NEW frame
// (its exit interface MAC as source, the next hop's MAC as destination).
// `ipEngine.ts` uses this to send the request, the reply and any ICMP error.

import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import { hostConfig } from '@/netcore/hostConfig';
import { isEndpoint, isRouter, unicastMac } from '@/netcore/lanEndpoints';
import { liveCables, validMac } from '@/netcore/lanFrames';
import { pathTo, resolveMac, send } from '@/netcore/lanResolve';
import type { Run, Talker } from '@/netcore/lanResolve';
import type { Delivery } from '@/netcore/lanFrames';
import { ifacesOf } from '@/netcore/network';
import type { Device } from '@/netcore/network';
import { buildRoutingTable, lookupRoute } from '@/netcore/routing';
import {
  arrivalIp,
  decideForward,
  errorFor,
  ttlOf,
} from '@/netcore/routerForward';
import type { ErrorSpec, IpPayload, NatSeam } from '@/netcore/routerForward';

export type RouteHop = {
  device: string;
  inIp?: string;
  inPort?: number;
  outPort?: number;
  nextHop?: string;
  ttlIn: number;
  ttlOut?: number;
  action:
    | 'originate'
    | 'forward'
    | 'deliver'
    | 'ttl-exceeded'
    | 'no-route'
    | 'arp-failed'
    | 'nat-translate'
    | 'nat-drop';
};

/** More frames than this in one ping ends it: a safety net, loops stop far sooner. */
export const MAX_FRAMES = 512;

export type Walk = Run & {
  /** Devices the request crossed (only while `tracking`). */
  path: string[];
  hops: RouteHop[];
  /** True while the packet being carried is the echo request: only it fills `path` and `hops`. */
  tracking: boolean;
  nat: NatSeam;
};

/** A pc or server with a usable address, mask and MAC. */
export type HostInfo = Talker & { mask: number; gateway: number | null };

export type Terminal =
  | { end: 'host'; hostId: string; payload: IpPayload }
  | {
      end: 'router';
      routerId: string;
      ownIp: string;
      answers: boolean;
      payload: IpPayload;
    }
  | {
      end: 'failed';
      kind: 'ttl-exceeded' | 'no-route' | 'arp-failed';
      /** The device that gave up: a router, or the sender itself (`atOrigin`). */
      where: string;
      atOrigin: boolean;
      error: ErrorSpec | null;
      payload: IpPayload;
    }
  | { end: 'lost' }
  | { end: 'capped' };

type Sent = { delivery: Delivery; from: string; payload: IpPayload };

/** The settings a pc or server really uses (typed, or from its lease). 0.0.0.0 is no address. */
export function hostInfo(w: Run, d: Device | undefined): HostInfo | null {
  if (d === undefined || !isEndpoint(d)) return null;
  const cfg = hostConfig(w.net, w.state, d);
  const mac = validMac(d);
  const ip = cfg === null ? null : parseIPv4(cfg.ip);
  const mask = cfg === null ? null : parseMask(cfg.mask);
  if (cfg === null || mac === null || ip === null || ip === 0) return null;
  if (mask === null) return null;
  const gateway = cfg.gateway === undefined ? null : parseIPv4(cfg.gateway);
  return { id: d.id, ip, mac, mask, gateway };
}

/** Who answers ARP: a host as itself, a router interface as its address on the arrival interface. */
function peerOf(w: Run) {
  return (id: string, arrivedPort: number | undefined): Talker | null => {
    const d = w.byId.get(id);
    if (d === undefined) return null;
    if (!isRouter(d)) return hostInfo(w, d);
    const i = ifacesOf(w.net, id).find((x) => x.port === arrivedPort);
    const mac = unicastMac(i?.mac);
    const ip = parseIPv4(i?.ip ?? '');
    if (i === undefined || mac === null || ip === null || ip === 0) return null;
    if (parseMask(i.mask ?? '') === null) return null;
    return { id, ip, mac, port: i.port };
  };
}

/** Whose MAC a host asks for: the target on its own subnet, else a usable gateway. */
function hostNextHop(h: HostInfo, target: number): number | null {
  if (sameSubnet(h.ip, target, h.mask)) return target;
  const gw = h.gateway;
  if (gw === null || gw === h.ip || !sameSubnet(h.ip, gw, h.mask)) return null;
  return gw;
}

function failedAt(
  where: string,
  kind: 'no-route' | 'arp-failed',
  payload: IpPayload,
): Terminal {
  return { end: 'failed', kind, where, atOrigin: true, error: null, payload };
}

function transmit(
  w: Walk,
  from: string,
  port: number | undefined,
  dstMac: string,
  srcMac: string,
  payload: IpPayload,
): Sent {
  const frame = ethernetFrame(dstMac, srcMac, ETHERTYPE.ipv4, payload);
  return { delivery: send(w, from, frame, port), from, payload };
}

/** A host sends `payload`: to the target itself on its subnet, else to its gateway. */
export function sendFromHost(
  w: Walk,
  h: HostInfo,
  payload: IpPayload,
): Sent | Terminal {
  const dst = parseIPv4(payload.dstIp);
  const note = (action: RouteHop['action'], nextHop?: number): void => {
    if (!w.tracking) return;
    const hop: RouteHop = { device: h.id, ttlIn: ttlOf(payload), action };
    if (nextHop !== undefined) hop.nextHop = formatIPv4(nextHop);
    w.hops.push(hop);
  };
  const hop =
    dst === null || liveCables(w.net, w.byId, h.id).length === 0
      ? null
      : hostNextHop(h, dst);
  if (hop === null) {
    note('no-route');
    return failedAt(h.id, 'no-route', payload);
  }
  const mac = resolveMac(w, h, hop, peerOf(w));
  if (mac === null) {
    note('arp-failed', hop);
    return failedAt(h.id, 'arp-failed', payload);
  }
  note('originate', hop);
  return transmit(w, h.id, undefined, mac, h.mac, payload);
}

/** Send `payload` from router interface `exitPort` to `nextHop`; null when nobody answers ARP. */
function sendVia(
  w: Walk,
  routerId: string,
  exitPort: number,
  nextHop: number,
  payload: IpPayload,
): Sent | null {
  const i = ifacesOf(w.net, routerId).find((x) => x.port === exitPort);
  const ip = parseIPv4(i?.ip ?? '');
  const mac = unicastMac(i?.mac);
  if (i === undefined || ip === null || mac === null) return null;
  const asker: Talker = { id: routerId, ip, mac, port: exitPort };
  const next = resolveMac(w, asker, nextHop, peerOf(w));
  if (next === null) return null;
  return transmit(w, routerId, exitPort, next, mac, payload);
}

/** A router sends a packet of its own (an echo reply or an ICMP error): route it like any other. */
export function sendFromRouter(
  w: Walk,
  routerId: string,
  payload: IpPayload,
): Sent | Terminal {
  const dst = parseIPv4(payload.dstIp);
  const route =
    dst === null
      ? null
      : lookupRoute(buildRoutingTable(w.net, routerId).routes, dst);
  const lost = (kind: 'no-route' | 'arp-failed'): Terminal => ({
    end: 'failed',
    kind,
    where: routerId,
    atOrigin: true,
    error: null,
    payload,
  });
  if (dst === null || route === null) return lost('no-route');
  const sent = sendVia(w, routerId, route.port, route.nextHop ?? dst, payload);
  return sent ?? lost('arp-failed');
}

/** Let the devices that accepted `sent` handle it: one step of the packet's journey. */
function receive(w: Walk, sent: Sent): Sent | Terminal {
  const { payload } = sent;
  const dst = parseIPv4(payload.dstIp);
  for (const id of sent.delivery.trace.deliveredTo) {
    const d = w.byId.get(id);
    if (d === undefined) continue;
    const reach = (): void => {
      if (w.tracking) {
        w.path.push(...pathTo(sent.delivery.parent, sent.from, id).slice(1));
      }
    };
    if (!isRouter(d)) {
      const h = hostInfo(w, d);
      if (h?.ip !== dst) continue;
      reach();
      if (w.tracking) {
        w.hops.push({
          device: id,
          inIp: formatIPv4(h.ip),
          inPort: 1,
          ttlIn: ttlOf(payload),
          action: 'deliver',
        });
      }
      return { end: 'host', hostId: id, payload };
    }
    reach();
    const port = sent.delivery.arrivedOn.get(id) ?? 0;
    const inIp = arrivalIp(w.net, id, port) ?? undefined;
    const { decision, state } = decideForward(
      w.net,
      w.state,
      id,
      port,
      payload,
      w.nat,
    );
    w.state = state;
    const hop = (h: Omit<RouteHop, 'device' | 'inIp' | 'inPort'>): void => {
      if (!w.tracking) return;
      const full: RouteHop = { device: id, inPort: port, ...h };
      if (inIp !== undefined) full.inIp = inIp;
      w.hops.push(full);
    };
    const ttlIn = ttlOf(payload);
    if (decision.action === 'local') {
      hop({ ttlIn, action: 'deliver' });
      return {
        end: 'router',
        routerId: id,
        ownIp: decision.ownIp,
        answers: decision.answers,
        payload,
      };
    }
    if (decision.action === 'nat-drop') {
      hop({ ttlIn, action: 'nat-drop' });
      return { end: 'lost' };
    }
    if (decision.action === 'forward') {
      const next = sendVia(
        w,
        id,
        decision.exitPort,
        decision.nextHop,
        decision.payload,
      );
      const nextHop = formatIPv4(decision.nextHop);
      if (next === null) {
        hop({
          ttlIn,
          outPort: decision.exitPort,
          nextHop,
          action: 'arp-failed',
        });
        const error = errorFor(w.net, id, port, payload, 'dest-unreachable', 1);
        return {
          end: 'failed',
          kind: 'arp-failed',
          where: id,
          atOrigin: false,
          error,
          payload,
        };
      }
      hop({
        ttlIn,
        ttlOut: decision.ttlOut,
        outPort: decision.exitPort,
        nextHop,
        action: decision.translated ? 'nat-translate' : 'forward',
      });
      return next;
    }
    hop({ ttlIn, action: decision.action });
    return {
      end: 'failed',
      kind: decision.action,
      where: id,
      atOrigin: false,
      error: decision.error,
      payload,
    };
  }
  return { end: 'lost' };
}

/** Carry a packet from its first send until something ends its journey. */
export function drive(w: Walk, start: Sent | Terminal): Terminal {
  let current = start;
  for (;;) {
    if ('end' in current) return current;
    if (w.traces.length > MAX_FRAMES) return { end: 'capped' };
    current = receive(w, current);
  }
}
