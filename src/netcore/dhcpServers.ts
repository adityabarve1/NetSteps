// Who is a DHCP server on the network, and which addresses are spoken for.
// Pure TypeScript: no React, no clock, no randomness, no I/O. Never throws.
//
// A router serves the subnet of the interface named by `dhcpServer.port`; a
// server (a `server` device with a static address) serves its own subnet. A
// pc, a switch, a client (`dhcp: true`), a router with no usable interface
// and a setting that fails `validateDhcpServer` never serve.

import type { ServerRules } from '@/netcore/dhcp';
import { hostConfig } from '@/netcore/hostConfig';
import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import { isRouter, unicastMac, validMac } from '@/netcore/lanEndpoints';
import type { Run } from '@/netcore/lanResolve';
import { ifacesOf } from '@/netcore/network';
import type { DhcpServerConfig } from '@/netcore/routerModel';
import { validateDhcpServer } from '@/netcore/routerModel';

export type ServerInfo = {
  id: string;
  /** Its address on the served subnet, dotted. */
  ip: string;
  /** The subnet mask, dotted. */
  mask: string;
  /** The MAC it sends from (the interface MAC for a router). */
  mac: string;
  /** The router interface that serves the pool (absent for a server device). */
  port?: number;
  config: DhcpServerConfig;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The address and mask as dotted quads, or null unless both parse and the address is not 0.0.0.0. */
function dotted(
  ip: unknown,
  mask: unknown,
): { ip: string; mask: string } | null {
  const ipN = typeof ip === 'string' ? parseIPv4(ip) : null;
  const maskN = typeof mask === 'string' ? parseMask(mask) : null;
  if (ipN === null || ipN === 0 || maskN === null) return null;
  return { ip: formatIPv4(ipN), mask: formatIPv4(maskN) };
}

/** The DHCP server that device `id` is, or null when it is not one right now. */
export function serverInfo(run: Run, id: string): ServerInfo | null {
  const d = run.byId.get(id);
  const config: unknown = d?.dhcpServer;
  if (d === undefined || !isRecord(config)) return null;
  const settings = config as DhcpServerConfig;

  if (isRouter(d)) {
    const iface = ifacesOf(run.net, id).find((i) => i.port === settings.port);
    const mac = unicastMac(iface?.mac);
    const owner = dotted(iface?.ip, iface?.mask);
    if (iface === undefined || mac === null || owner === null) return null;
    if (validateDhcpServer(settings, owner.ip, owner.mask) !== null)
      return null;
    return { id, ...owner, mac, port: iface.port, config: settings };
  }

  if (d.kind !== 'server' || d.dhcp === true) return null;
  const cfg = hostConfig(run.net, run.state, d);
  const mac = validMac(d);
  const owner = cfg === null ? null : dotted(cfg.ip, cfg.mask);
  if (mac === null || owner === null) return null;
  if (validateDhcpServer(settings, owner.ip, owner.mask) !== null) return null;
  return { id, ...owner, mac, config: settings };
}

/** The pool rules of `info`, with the addresses typed into other devices kept out of the pool. */
export function rulesOf(run: Run, info: ServerInfo): ServerRules {
  return { config: info.config, staticIps: staticIps(run) };
}

/**
 * Every address a device was configured with by hand: pcs and servers that do
 * not obtain theirs automatically, and every router interface.
 */
export function staticIps(run: Run): Set<string> {
  const found = new Set<string>();
  const add = (ip: unknown): void => {
    const n = typeof ip === 'string' ? parseIPv4(ip) : null;
    if (n !== null && n !== 0) found.add(formatIPv4(n));
  };
  for (const d of run.byId.values()) {
    if (isRouter(d)) {
      const stored: unknown = d.interfaces;
      for (const i of Array.isArray(stored) ? (stored as unknown[]) : []) {
        if (isRecord(i)) add(i.ip);
      }
    } else if ((d.kind === 'pc' || d.kind === 'server') && d.dhcp !== true) {
      add(d.ip);
    }
  }
  return found;
}
