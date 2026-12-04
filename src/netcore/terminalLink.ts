// The link-layer parts of the practice terminal: `ipconfig /all`, `getmac`,
// `ifconfig` and `ip link`. Pure TypeScript: it only formats what the in-memory
// `Device` and `Network` hold. The Unix terminal imitates Linux (net-tools
// `ifconfig`, iproute2 `ip`); macOS differences are taught in lesson text.

import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import {
  indexDevices,
  liveCables,
  safeNetwork,
  validMac,
} from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

export type IpSettings = { ip: string; mask: string; gateway: string | null };

// A made-up GUID: real adapters have one, and this one is not anyone's.
const TRANSPORT = String.raw`\Device\Tcpip_{7C3A1F52-9E4B-4D8A-B1C6-2F0E5D9A8B34}`;
const ZERO_LINK_MAC = '00:00:00:00:00:00';

/** The device's usable IPv4 settings, or `null` when it has none. */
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

/** True when the device has a cable to a neighbour that can answer. */
export function hasCable(rawNet: Network, host: Device): boolean {
  const net = safeNetwork(rawNet);
  return liveCables(net, indexDevices(net), host.id).length > 0;
}

/** `ifconfig`, Linux net-tools style: the address, mask and MAC of `eth0`. */
export function ifconfigLines(net: Network, host: Device): string[] {
  const settings = settingsOf(host);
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

/** `ipconfig /all` (Windows). */
export function ipconfigAllLines(net: Network, host: Device): string[] {
  const name = typeof (host.name as unknown) === 'string' ? host.name : host.id;
  const mac = validMac(host);
  const settings = hasCable(net, host) ? settingsOf(host) : null;
  const lines = [
    'Windows IP Configuration',
    '',
    `   Host Name . . . . . . . . . . . . : ${name}`,
    '',
    'Ethernet adapter Ethernet:',
    '',
  ];
  if (settings === null) {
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
  lines.push('   DHCP Enabled. . . . . . . . . . . : No');
  if (settings !== null) {
    lines.push(
      `   IPv4 Address. . . . . . . . . . . : ${settings.ip}(Preferred)`,
      `   Subnet Mask . . . . . . . . . . . : ${settings.mask}`,
      `   Default Gateway . . . . . . . . . : ${settings.gateway ?? ''}`,
    );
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
