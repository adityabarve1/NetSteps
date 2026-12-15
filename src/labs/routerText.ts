// Plain-English text and small conversions for the router and DHCP panels of
// the network builder. Pure TypeScript: no React, no clock. Everything here
// takes text a person typed or numbers the panels computed, so none of it
// throws, even for hostile values.

import { leaseRemaining, type Lease } from '@/netcore/dhcp';
import type { IgnoredRoute } from '@/netcore/routing';
import {
  ROUTER_INTERFACES,
  ifaceName,
  validateStaticRoute,
  type DhcpServerConfig,
} from '@/netcore/routerModel';

/** "8 min left", "8 min 30 s left", "59 s left". Junk and negative numbers read as 0. */
export function secondsLeftText(seconds: number): string {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  if (minutes === 0) return `${String(rest)} s left`;
  if (rest === 0) return `${String(minutes)} min left`;
  return `${String(minutes)} min ${String(rest)} s left`;
}

/** The read-only "Address from DHCP" line, for example "192.168.1.100 from 192.168.1.1, 8 min left". */
export function leaseLine(lease: Lease, now: number): string {
  return `${lease.ip} from ${lease.serverIp}, ${secondsLeftText(leaseRemaining(lease, now))}`;
}

/** The legend of an interface box: "eth0, cabled to PC1" or "eth1, not cabled". */
export function ifaceCaption(port: number, neighbour: string | undefined) {
  const name =
    Number.isInteger(port) && port >= 1 && port <= ROUTER_INTERFACES
      ? ifaceName(port)
      : `port ${String(port)}`;
  return neighbour === undefined
    ? `${name}, not cabled`
    : `${name}, cabled to ${neighbour}`;
}

/** Why a static route in the "ignored" list is not in the routing table. */
export function ignoredRouteMessage(ignored: IgnoredRoute): string {
  const { route, reason } = ignored;
  switch (reason) {
    case 'next-hop-not-connected':
      return `Next hop ${route.nextHop} is not on a network this router is connected to`;
    case 'host-bits-set':
      return `The destination ${route.dest} has host bits set for ${route.mask}. Use the network address.`;
    case 'interface-down':
      return `The interface for next hop ${route.nextHop} is down.`;
    default:
      return validateStaticRoute(route) ?? 'This route is not valid.';
  }
}

/**
 * The metric box: empty means "not given" (`undefined`), a whole number is
 * read as itself, anything else is `NaN` so the route validator complains.
 */
export function parseMetric(text: string): number | undefined {
  const t = text.trim();
  if (t === '') return undefined;
  if (!/^\d+$/.test(t)) return Number.NaN;
  const n = Number(t);
  return Number.isSafeInteger(n) ? n : Number.NaN;
}

/** What the DHCP server boxes hold while the learner types. */
export type DhcpDraft = {
  port: number | undefined;
  poolStart: string;
  poolEnd: string;
  gateway: string;
  dns: string;
  lease: string;
};

/** The setting the draft describes. A bad lease becomes `NaN` for the validator to refuse. */
export function draftToConfig(draft: DhcpDraft): DhcpServerConfig {
  const lease = draft.lease.trim();
  const config: DhcpServerConfig = {
    poolStart: draft.poolStart.trim(),
    poolEnd: draft.poolEnd.trim(),
    leaseSeconds: /^\d+$/.test(lease) ? Number(lease) : Number.NaN,
  };
  if (draft.port !== undefined) config.port = draft.port;
  if (draft.gateway.trim() !== '') config.gateway = draft.gateway.trim();
  if (draft.dns.trim() !== '') config.dns = draft.dns.trim();
  return config;
}
