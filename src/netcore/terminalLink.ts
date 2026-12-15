// The link-layer parts of the practice terminal: `ipconfig`, `ipconfig /all`,
// `getmac`, `ifconfig` and `ip link`. Pure TypeScript: it only formats what the
// in-memory `Device`, `Network` and `LanState` hold. The Unix terminal imitates
// Linux (net-tools `ifconfig`, iproute2 `ip`); macOS differences are taught in
// lesson text.

import { leaseIn } from '@/netcore/dhcpExchange';
import type { Lease } from '@/netcore/dhcp';
import { hostConfig } from '@/netcore/hostConfig';
import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import {
  indexDevices,
  liveCables,
  safeNetwork,
  validMac,
} from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

export type IpSettings = { ip: string; mask: string; gateway: string | null };

/** The settings a host really uses, and where they came from. */
export type HostView = IpSettings & {
  source: 'static' | 'dhcp' | 'link-local';
  dns?: string;
};

// A made-up GUID: real adapters have one, and this one is not anyone's.
const TRANSPORT = String.raw`\Device\Tcpip_{7C3A1F52-9E4B-4D8A-B1C6-2F0E5D9A8B34}`;
const ZERO_LINK_MAC = '00:00:00:00:00:00';
const PLAIN_HEAD = [
  'Windows IP Configuration',
  '',
  'Ethernet adapter Ethernet:',
  '',
];

/** The device's typed IPv4 settings, or `null` when it has none. */
export function settingsOf(host: Device): IpSettings | null {
  const ip = parseIPv4(host.ip ?? '');
  const mask = parseMask(host.mask ?? '');
  if (ip === null || mask === null) return null;
  const gateway = parseIPv4(host.gateway ?? '');
  return {
    ip: formatIPv4(ip),
    mask: formatIPv4(mask),
    gateway: gateway === null ? null : formatIPv4(gateway),
  };
}

/**
 * The settings the host uses right now. A host set to DHCP ignores its typed
 * fields: it uses its lease, or a link-local address after a failed attempt,
 * or nothing. Any other host uses what was typed (as in Phase 2).
 */
export function settingsFor(
  net: Network,
  host: Device,
  lan: LanState,
): HostView | null {
  if (host.dhcp !== true) {
    const typed = settingsOf(host);
    return typed === null ? null : { ...typed, source: 'static' };
  }
  const c = hostConfig(net, lan, host);
  if (c === null) return null;
  return {
    ip: c.ip,
    mask: c.mask,
    gateway: c.gateway ?? null,
    source: c.source,
    ...(c.dns === undefined ? {} : { dns: c.dns }),
  };
}

/** The host's lease, when it is a DHCP client that holds one. */
export function leaseOfHost(host: Device, lan: LanState): Lease | null {
  return host.dhcp === true ? leaseIn(lan, host.id) : null;
}

/** True when the device has a cable to a neighbour that can answer. */
export function hasCable(rawNet: Network, host: Device): boolean {
  const net = safeNetwork(rawNet);
  return liveCables(net, indexDevices(net), host.id).length > 0;
}

/** `ifconfig`, Linux net-tools style: the address, mask and MAC of `eth0`. */
export function ifconfigLines(
  net: Network,
  host: Device,
  lan: LanState = emptyLanState(),
): string[] {
  const settings = settingsFor(net, host, lan);
  const running = hasCable(net, host);
  const mac = validMac(host);
  const lines =
    settings === null
      ? ['eth0: flags=4099<UP,BROADCAST,MULTICAST>  mtu 1500']
      : [
          running
            ? 'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500'
            : 'eth0: flags=4099<UP,BROADCAST,MULTICAST>  mtu 1500',
          `        inet ${settings.ip}  netmask ${settings.mask}`,
        ];
  if (mac !== null) {
    lines.push(
      `        ether ${formatMac(mac, 'unix')}  txqueuelen 1000  (Ethernet)`,
    );
  }
  return lines;
}

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
// The practice clock starts at an invented fixed moment: Monday 7 December
// 2026, 09:00:00. Real `ipconfig` prints the machine's locale and clock.
const CLOCK_START_MS = Date.UTC(2026, 11, 7, 9, 0, 0);

/** A clock reading in seconds as Windows prints a lease time (English locale). */
function clockText(seconds: number): string {
  const at = new Date(CLOCK_START_MS + seconds * 1000);
  const hours = at.getUTCHours();
  const two = (n: number): string => String(n).padStart(2, '0');
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${DAYS[at.getUTCDay()] ?? ''}, ${MONTHS[at.getUTCMonth()] ?? ''} ${String(at.getUTCDate())}, ${String(at.getUTCFullYear())} ${String(hour12)}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** `ipconfig` (Windows), the short form. */
export function ipconfigLines(
  net: Network,
  host: Device,
  lan: LanState = emptyLanState(),
): string[] {
  const cabled = hasCable(net, host);
  const view = cabled ? settingsFor(net, host, lan) : null;
  if (view === null) {
    // A DHCP client with a cable and no address yet is not "disconnected".
    return host.dhcp === true && cabled
      ? [...PLAIN_HEAD]
      : [
          ...PLAIN_HEAD,
          '   Media State . . . . . . . . . . . : Media disconnected',
        ];
  }
  const lines = [
    ...PLAIN_HEAD,
    view.source === 'link-local'
      ? `   Autoconfiguration IPv4 Address. . : ${view.ip}`
      : `   IPv4 Address. . . . . . . . . . . : ${view.ip}`,
    `   Subnet Mask . . . . . . . . . . . : ${view.mask}`,
  ];
  if (view.gateway !== null) {
    lines.push(`   Default Gateway . . . . . . . . . : ${view.gateway}`);
  }
  return lines;
}

/** The adapter block after `ipconfig /release`: nothing but an empty gateway. */
export function releasedLines(): string[] {
  return [...PLAIN_HEAD, '   Default Gateway . . . . . . . . . : '];
}

/** `ipconfig /all` (Windows). */
export function ipconfigAllLines(
  net: Network,
  host: Device,
  lan: LanState = emptyLanState(),
): string[] {
  const name = typeof (host.name as unknown) === 'string' ? host.name : host.id;
  const mac = validMac(host);
  const cabled = hasCable(net, host);
  const view = cabled ? settingsFor(net, host, lan) : null;
  const dhcp = host.dhcp === true;
  const lease = leaseOfHost(host, lan);
  const lines = [
    'Windows IP Configuration',
    '',
    `   Host Name . . . . . . . . . . . . : ${name}`,
    '',
    'Ethernet adapter Ethernet:',
    '',
  ];
  if (view === null && !(dhcp && cabled)) {
    lines.push('   Media State . . . . . . . . . . . : Media disconnected');
  }
  lines.push(
    '   Description . . . . . . . . . . . : Practice Ethernet Adapter',
  );
  if (mac !== null) {
    lines.push(
      `   Physical Address. . . . . . . . . : ${formatMac(mac, 'windows')}`,
    );
  }
  lines.push(`   DHCP Enabled. . . . . . . . . . . : ${dhcp ? 'Yes' : 'No'}`);
  if (dhcp) {
    lines.push('   Autoconfiguration Enabled . . . . : Yes');
  }
  if (view === null) return lines;
  lines.push(
    view.source === 'link-local'
      ? `   Autoconfiguration IPv4 Address. . : ${view.ip}(Preferred)`
      : `   IPv4 Address. . . . . . . . . . . : ${view.ip}(Preferred)`,
    `   Subnet Mask . . . . . . . . . . . : ${view.mask}`,
  );
  if (lease !== null && view.source === 'dhcp') {
    lines.push(
      `   Lease Obtained. . . . . . . . . . : ${clockText(lease.acquiredAt)}`,
      `   Lease Expires . . . . . . . . . . : ${clockText(lease.acquiredAt + lease.leaseSeconds)}`,
    );
  }
  lines.push(`   Default Gateway . . . . . . . . . : ${view.gateway ?? ''}`);
  if (lease !== null && view.source === 'dhcp') {
    lines.push(`   DHCP Server . . . . . . . . . . . : ${lease.serverIp}`);
    if (view.dns !== undefined) {
      lines.push(`   DNS Servers . . . . . . . . . . . : ${view.dns}`);
    }
  }
  return lines;
}

/** `getmac` (Windows). */
export function getmacLines(net: Network, host: Device): string[] {
  const mac = validMac(host);
  const address = mac === null ? 'N/A' : formatMac(mac, 'windows');
  return [
    '',
    'Physical Address    Transport Name',
    '=================== ==========================================================',
    `${address.padEnd(17)}   ${hasCable(net, host) ? TRANSPORT : 'Media disconnected'}`,
  ];
}

/** `ip link` (Linux iproute2). */
export function ipLinkLines(net: Network, host: Device): string[] {
  const mac = validMac(host);
  const address = mac === null ? ZERO_LINK_MAC : formatMac(mac, 'unix');
  const up = hasCable(net, host);
  return [
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000',
    `    link/loopback ${ZERO_LINK_MAC} brd ${ZERO_LINK_MAC}`,
    up
      ? '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000'
      : '2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN mode DEFAULT group default qlen 1000',
    `    link/ether ${address} brd ff:ff:ff:ff:ff:ff`,
  ];
}
