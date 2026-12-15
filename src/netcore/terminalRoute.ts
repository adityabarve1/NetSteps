// `route print` (Windows) and `ip route` (Linux iproute2) for the practice
// terminal. Pure TypeScript: it only formats the routes a host has, which are
// built from its own settings (a pc or server has no routing table of its
// own: a connected network and, with a gateway, a default route).
//
// Differences from a real machine, on purpose:
//  - Real `route print` also prints an `IPv6 Route Table`; the simulator
//    shows only the IPv4 table, and one adapter.
//  - The metrics (25, 281, 331) and the layout follow the example in
//    Microsoft's `route print` documentation; real values vary by adapter
//    speed. The column widths are to be re-measured against a real capture
//    (Q10).
//  - Real Linux adds `proto dhcp` and `metric` for NetworkManager or
//    systemd-networkd leases; the simulator uses metric 100, a common value.

import { maskToPrefix } from '@/netcore/cidr';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import type { LanState } from '@/netcore/lan';
import { validMac } from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';
import { hasCable, settingsFor } from '@/netcore/terminalLink';
import type { HostView } from '@/netcore/terminalLink';

const RULE = '='.repeat(75);
const HEADER =
  'Network Destination        Netmask          Gateway       Interface  Metric';
const LOOPBACK = '127.0.0.1';
const ALL_ONES = '255.255.255.255';
const ON_LINK = 'On-link';

const row = (dest: string, mask: string, via: string, own: string, m: number) =>
  `${dest.padStart(17)}${mask.padStart(17)}${via.padStart(17)}${own.padStart(16)}${String(m).padStart(7)}`;

/** The view when the host is cabled and has settings, else null. */
function viewOf(net: Network, host: Device, lan: LanState): HostView | null {
  return hasCable(net, host) ? settingsFor(net, host, lan) : null;
}

/** The gateway as a usable default route: inside the host's own subnet only. */
function defaultGateway(view: HostView): string | null {
  const ip = parseIPv4(view.ip);
  const mask = parseMask(view.mask);
  const gateway = view.gateway === null ? null : parseIPv4(view.gateway);
  if (ip === null || mask === null || gateway === null) return null;
  return sameSubnet(ip, gateway, mask) ? formatIPv4(gateway) : null;
}

function interfaceList(host: Device): string[] {
  const mac = validMac(host);
  const label = 'Practice Ethernet Adapter';
  return [
    mac === null
      ? `  4...........................${label}`
      : `  4...${formatMac(mac, 'unix').replace(/:/g, ' ')} ......${label}`,
    '  1...........................Software Loopback Interface 1',
  ];
}

/** `route print` (Windows): the IPv4 route table of the host. */
export function routePrintLines(
  net: Network,
  host: Device,
  lan: LanState,
): string[] {
  const view = viewOf(net, host, lan);
  const ip = view === null ? null : parseIPv4(view.ip);
  const mask = view === null ? null : parseMask(view.mask);
  const rows: string[] = [];
  if (view !== null && ip !== null && mask !== null) {
    const gateway = defaultGateway(view);
    if (gateway !== null) {
      rows.push(row('0.0.0.0', '0.0.0.0', gateway, view.ip, 25));
    }
  }
  rows.push(
    row('127.0.0.0', '255.0.0.0', ON_LINK, LOOPBACK, 331),
    row(LOOPBACK, ALL_ONES, ON_LINK, LOOPBACK, 331),
    row('127.255.255.255', ALL_ONES, ON_LINK, LOOPBACK, 331),
  );
  if (view !== null && ip !== null && mask !== null) {
    const network = formatIPv4((ip & mask) >>> 0);
    const broadcast = formatIPv4((ip | ~mask) >>> 0);
    rows.push(
      row(network, view.mask, ON_LINK, view.ip, 281),
      row(view.ip, ALL_ONES, ON_LINK, view.ip, 281),
      row(broadcast, ALL_ONES, ON_LINK, view.ip, 281),
    );
  }
  rows.push(row('224.0.0.0', '240.0.0.0', ON_LINK, LOOPBACK, 331));
  if (view !== null) {
    rows.push(row('224.0.0.0', '240.0.0.0', ON_LINK, view.ip, 281));
  }
  rows.push(row(ALL_ONES, ALL_ONES, ON_LINK, LOOPBACK, 331));
  if (view !== null) {
    rows.push(row(ALL_ONES, ALL_ONES, ON_LINK, view.ip, 281));
  }
  return [
    RULE,
    'Interface List',
    ...interfaceList(host),
    RULE,
    '',
    'IPv4 Route Table',
    RULE,
    'Active Routes:',
    HEADER,
    ...rows,
    RULE,
    'Persistent Routes:',
    '  None',
  ];
}

/** `ip route` (Linux): the default route and the connected network. */
export function ipRouteLines(
  net: Network,
  host: Device,
  lan: LanState,
): string[] {
  const view = viewOf(net, host, lan);
  const ip = view === null ? null : parseIPv4(view.ip);
  const mask = view === null ? null : parseMask(view.mask);
  const prefix = mask === null ? null : maskToPrefix(mask);
  if (view === null || ip === null || mask === null || prefix === null) {
    return [];
  }
  const network = formatIPv4((ip & mask) >>> 0);
  if (view.source === 'link-local') {
    // Real systems that self-assign an address add this route with a high metric.
    return [
      `${network}/${String(prefix)} dev eth0 proto kernel scope link src ${view.ip} metric 1000`,
    ];
  }
  const dhcp = view.source === 'dhcp';
  const tail = dhcp ? ` src ${view.ip} metric 100` : '';
  const lines: string[] = [];
  const gateway = defaultGateway(view);
  if (gateway !== null) {
    lines.push(
      `default via ${gateway} dev eth0${dhcp ? ` proto dhcp${tail}` : ''}`,
    );
  }
  lines.push(
    `${network}/${String(prefix)} dev eth0 proto kernel scope link src ${view.ip}${dhcp ? ' metric 100' : ''}`,
  );
  return lines;
}
