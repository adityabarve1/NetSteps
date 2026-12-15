// `ip addr` (Linux iproute2) for the practice terminal. Pure TypeScript: it
// only formats what the in-memory `Device`, `Network` and `LanState` hold.
//
// Differences from a real machine, on purpose:
//  - `ip addr` does not print `mode DEFAULT`; that word is part of `ip link`
//    only (the Phase 2 `ip link` lines keep it). To be checked against a real
//    capture (Q10).
//  - Real systems often build the IPv6 link-local address from a random
//    stable identifier (RFC 7217) instead of the MAC. The simulator always
//    uses the modified EUI-64 of the MAC (RFC 4291), so a learner can check
//    the maths.
//  - Real kernels show a DHCP lease in `valid_lft`/`preferred_lft` seconds;
//    the simulator computes them from the lease and the practice clock.

import { leaseRemaining } from '@/netcore/dhcp';
import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import { formatIPv6, linkLocalFromMac } from '@/netcore/ipv6';
import type { LanState } from '@/netcore/lan';
import { validMac } from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';
import { maskToPrefix } from '@/netcore/cidr';
import { hasCable, leaseOfHost, settingsFor } from '@/netcore/terminalLink';

const ZERO_LINK_MAC = '00:00:00:00:00:00';
const FOREVER = '       valid_lft forever preferred_lft forever';

/** Lines for the `inet` address of eth0, or none when the host has no usable address. */
function inetLines(net: Network, host: Device, lan: LanState): string[] {
  const view = settingsFor(net, host, lan);
  const ip = view === null ? null : parseIPv4(view.ip);
  const mask = view === null ? null : parseMask(view.mask);
  const prefix = mask === null ? null : maskToPrefix(mask);
  if (view === null || ip === null || mask === null || prefix === null) {
    return [];
  }
  const broadcast = formatIPv4((ip | ~mask) >>> 0);
  const head = `    inet ${view.ip}/${String(prefix)} brd ${broadcast} scope`;
  if (view.source === 'link-local') {
    return [`${head} link eth0`, FOREVER];
  }
  const lease = leaseOfHost(host, lan);
  if (lease !== null) {
    const left = `${String(leaseRemaining(lease, lan.now))}sec`;
    return [
      `${head} global dynamic eth0`,
      `       valid_lft ${left} preferred_lft ${left}`,
    ];
  }
  return [`${head} global eth0`, FOREVER];
}

/** `ip addr` and its aliases: lo, then eth0 with its IPv4 and IPv6 addresses. */
export function ipAddrLines(
  net: Network,
  host: Device,
  lan: LanState,
): string[] {
  const mac = validMac(host);
  const up = hasCable(net, host);
  const v6 = mac === null ? null : linkLocalFromMac(mac);
  return [
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
    `    link/loopback ${ZERO_LINK_MAC} brd ${ZERO_LINK_MAC}`,
    '    inet 127.0.0.1/8 scope host lo',
    FOREVER,
    '    inet6 ::1/128 scope host',
    FOREVER,
    up
      ? '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000'
      : '2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN group default qlen 1000',
    `    link/ether ${mac === null ? ZERO_LINK_MAC : formatMac(mac, 'unix')} brd ff:ff:ff:ff:ff:ff`,
    ...inetLines(net, host, lan),
    ...(v6 === null
      ? []
      : [`    inet6 ${formatIPv6(v6)}/64 scope link`, FOREVER]),
  ];
}
