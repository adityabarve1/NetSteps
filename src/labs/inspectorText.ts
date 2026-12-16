// Small pieces of text for the routing, NAT and DHCP inspectors. Pure
// TypeScript: no React, no clock. Every function takes numbers or records the
// inspectors already hold and never throws, even for junk values.

import { leaseTimes } from '@/netcore/dhcp';
import type { Lease } from '@/netcore/dhcp';
import { formatIPv4 } from '@/netcore/ipv4';
import type { NatProto } from '@/netcore/nat';

/** "4 min 0 s", "59 s". Junk and negative numbers read as 0 s; fractions round down. */
export function durationText(seconds: number): string {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return minutes === 0
    ? `${String(rest)} s`
    : `${String(minutes)} min ${String(rest)} s`;
}

/** A network as a table cell: "192.168.2.0/24". A malformed address shows as "?". */
export function networkText(dest: number, prefix: number): string {
  let address = '?';
  try {
    address = formatIPv4(dest);
  } catch {
    // a route with a broken destination still gets a row
  }
  return `${address}/${String(prefix)}`;
}

/**
 * One end of a NAT entry. A TCP or UDP end is "address:port"; an ICMP echo
 * has no ports, so its identifier is shown instead (and a remote end, which
 * has none, shows the address alone).
 */
export function endpointText(
  proto: NatProto,
  ip: string,
  port: number,
): string {
  if (proto !== 'icmp') return `${ip}:${String(port)}`;
  return port === 0 ? ip : `${ip} (echo id ${String(port)})`;
}

/**
 * The one line for a DHCP client: its lease and when it renews (or, once the
 * renewal time has passed without success, when the lease ends); a link-local
 * address when nobody answered; or "no address yet".
 */
export function clientLine(
  name: string,
  lease: Lease | undefined,
  now: number,
  linkLocal: string | null,
): string {
  if (lease === undefined) {
    return linkLocal === null
      ? `${name}: no address yet`
      : `${name}: no DHCP answer, using the link-local address ${linkLocal}`;
  }
  const base = `${name}: ${lease.ip} from ${lease.serverIp}`;
  const { t1, expiresAt } = leaseTimes(lease);
  const renewAt = lease.acquiredAt + t1;
  return renewAt > now
    ? `${base}, renews in ${durationText(renewAt - now)}`
    : `${base}, lease ends in ${durationText(expiresAt - now)}`;
}
