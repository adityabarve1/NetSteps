// The IP settings a pc or server is really using. Pure TypeScript: no React,
// no I/O. Never throws.
//
// A pc or server that is set to "obtain an address automatically"
// (`dhcp: true`) ignores its typed `ip`, `mask` and `gateway`: what it uses
// comes from a lease. Task 10 adds `LanState.dhcpClients` (one lease per
// client id); until then no lease exists and a DHCP client has no
// configuration at all.

import { parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import { getOwn } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import type { Device, Network } from '@/netcore/network';

export type HostConfig = {
  ip: string;
  mask: string;
  gateway?: string;
  dns?: string;
  source: 'static' | 'dhcp' | 'link-local';
};

type Settings = { ip: string; mask: string; gateway?: string; dns?: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** `ip` and `mask` must parse; `gateway` is kept only when it is a host address inside the subnet. */
function settings(raw: {
  ip?: unknown;
  mask?: unknown;
  gateway?: unknown;
  dns?: unknown;
}): Settings | null {
  const ip = text(raw.ip);
  const mask = text(raw.mask);
  const ipN = ip === undefined ? null : parseIPv4(ip);
  const maskN = mask === undefined ? null : parseMask(mask);
  if (
    ip === undefined ||
    mask === undefined ||
    ipN === null ||
    maskN === null
  ) {
    return null;
  }
  const result: Settings = { ip, mask };
  const gateway = text(raw.gateway);
  const gatewayN = gateway === undefined ? null : parseIPv4(gateway);
  if (gateway !== undefined && gatewayN !== null) {
    if (sameSubnet(ipN, gatewayN, maskN)) result.gateway = gateway;
  }
  const dns = text(raw.dns);
  if (dns !== undefined && parseIPv4(dns) !== null) result.dns = dns;
  return result;
}

/** The lease of client `id`, read without trusting its shape. */
function leaseOf(lan: LanState, id: string): unknown {
  const clients: unknown = isRecord(lan)
    ? (lan as { dhcpClients?: unknown }).dhcpClients
    : undefined;
  return isRecord(clients)
    ? getOwn(clients as Readonly<Record<string, unknown>>, id)
    : undefined;
}

/**
 * The effective settings of pc or server `d`: from its lease when
 * `d.dhcp === true` (no lease: `null`), else its typed `ip` and `mask` (both
 * must parse; a `gateway` outside the subnet is dropped). Routers, switches and
 * anything unusable give `null`: routers use their interfaces.
 */
export function hostConfig(
  _net: Network,
  lan: LanState,
  d: Device,
): HostConfig | null {
  if (!isRecord(d) || (d.kind !== 'pc' && d.kind !== 'server')) return null;
  if (d.dhcp === true) {
    const lease = leaseOf(lan, d.id);
    const s = isRecord(lease) ? settings(lease) : null;
    return s === null ? null : { ...s, source: 'dhcp' };
  }
  const s = settings(d);
  return s === null ? null : { ...s, source: 'static' };
}
