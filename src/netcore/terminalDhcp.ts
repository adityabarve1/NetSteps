// `ipconfig` and its DHCP options (Windows), and `dhclient` (Linux ISC), for
// the practice terminal. Pure TypeScript: every command runs inside the
// simulator's engine on the in-memory `Network`; nothing here touches a real
// adapter or a real DHCP server.
//
// Differences from a real machine, on purpose:
//  - Real `dhclient` needs administrator rights, and most desktop Linux
//    systems let NetworkManager or systemd-networkd manage DHCP instead. No
//    lesson asks a learner to run it on a real computer.
//  - The banner and the wording follow ISC dhclient 4.4.1 as remembered by
//    the author; they are to be checked against a real capture (Q10).
//  - The transaction id is a fixed made-up number derived from the MAC (real
//    clients pick a random one), so a learner can compare runs.
//  - After a failed lease request a real dhclient keeps retrying in the
//    background; the simulator makes one attempt and stops.

import { leaseTimes } from '@/netcore/dhcp';
import { dhcpAcquire, dhcpRelease, dhcpRenew } from '@/netcore/dhcpExchange';
import type { LanState } from '@/netcore/lan';
import { validMac } from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';
import type { CommandResult } from '@/netcore/terminal';
import {
  ipconfigAllLines,
  ipconfigLines,
  leaseOfHost,
  releasedLines,
} from '@/netcore/terminalLink';

const IPCONFIG_USAGE =
  'This practice terminal supports "ipconfig", "ipconfig /all", "ipconfig /renew" and "ipconfig /release".';
const NO_ADAPTER =
  'The operation failed as no adapter is in the state permissible for this operation.';
const TIMED_OUT =
  'An error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.';
const DHCLIENT_USAGE =
  'This practice terminal supports "dhclient", "dhclient -v" and "dhclient -r".';
const DHCLIENT_STATIC =
  'dhclient: this computer has a fixed address. Tick "Obtain an address automatically" in the builder first.';

const say = (lines: string[], lan?: LanState): CommandResult =>
  lan === undefined ? { lines } : { lines, lan };

function renew(net: Network, host: Device, lan: LanState): CommandResult {
  if (host.dhcp !== true) return say([NO_ADAPTER]);
  if (leaseOfHost(host, lan) === null) {
    const r = dhcpAcquire(net, lan, host.id);
    return say(
      r.outcome === 'bound' ? ipconfigLines(net, host, r.state) : [TIMED_OUT],
      r.state,
    );
  }
  const r = dhcpRenew(net, lan, host.id);
  // A server that cannot be reached leaves the lease alone; it times out. A NAK
  // restarts DISCOVER inside dhcpRenew, so the block shows the new address.
  if (r.outcome === 'renewed' || r.outcome === 'nak') {
    return say(ipconfigLines(net, host, r.state), r.state);
  }
  return say([TIMED_OUT], r.state);
}

function release(net: Network, host: Device, lan: LanState): CommandResult {
  if (host.dhcp !== true) return say([NO_ADAPTER]);
  const r = dhcpRelease(net, lan, host.id);
  return say(
    r.outcome === 'released' ? releasedLines() : ipconfigLines(net, host, lan),
    r.state,
  );
}

/**
 * `ipconfig`, `/all`, `/renew` and `/release`. The caller passes the options
 * already lower-cased: Windows accepts any case.
 */
export function ipconfigCommand(
  net: Network,
  host: Device,
  args: string[],
  lan: LanState,
): CommandResult {
  if (args.length === 0) return say(ipconfigLines(net, host, lan));
  const [option] = args;
  if (args.length === 1 && option === '/all') {
    return say(ipconfigAllLines(net, host, lan));
  }
  if (args.length === 1 && option === '/renew') return renew(net, host, lan);
  if (args.length === 1 && option === '/release') {
    return release(net, host, lan);
  }
  return say([IPCONFIG_USAGE]);
}

const BANNER = [
  'Internet Systems Consortium DHCP Client 4.4.1',
  'Copyright 2004-2018 Internet Systems Consortium.',
  'All rights reserved.',
  'For info, please visit https://www.isc.org/software/dhcp/',
  '',
];

/** A made-up transaction id from the last four bytes of the MAC (see the header note). */
function xidOf(mac: string | null): string {
  const bytes = (mac ?? '00:00:00:00:00:00')
    .split(':')
    .slice(2)
    .map((h) => parseInt(h, 16));
  const word = bytes.reduce((acc, b) => acc * 256 + b, 0);
  return `0x${((word ^ 0x007d492d) >>> 0).toString(16).padStart(8, '0')}`;
}

function discover(xid: string, interval: number): string {
  return `DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval ${String(interval)} (xid=${xid})`;
}

function dhclientAcquire(
  net: Network,
  host: Device,
  lan: LanState,
  verbose: boolean,
): CommandResult {
  const mac = validMac(host);
  const xid = xidOf(mac);
  const card = mac === null ? '00:00:00:00:00:00' : formatMac(mac, 'unix');
  const opening = [
    ...BANNER,
    `Listening on LPF/eth0/${card}`,
    `Sending on   LPF/eth0/${card}`,
    'Sending on   Socket/fallback',
  ];
  const r = dhcpAcquire(net, lan, host.id);
  if (r.outcome !== 'bound' || r.lease === undefined) {
    const giveUp = [
      'No DHCPOFFERS received.',
      'No working leases in persistent database - sleeping.',
    ];
    return say(
      verbose
        ? [...opening, discover(xid, 3), discover(xid, 6), ...giveUp]
        : giveUp,
      r.state,
    );
  }
  const { ip, serverIp } = r.lease;
  return say(
    verbose
      ? [
          ...opening,
          discover(xid, 3),
          `DHCPOFFER of ${ip} from ${serverIp}`,
          `DHCPREQUEST for ${ip} on eth0 to 255.255.255.255 port 67 (xid=${xid})`,
          `DHCPACK of ${ip} from ${serverIp} (xid=${xid})`,
          `bound to ${ip} -- renewal in ${String(Math.floor(leaseTimes(r.lease).t1))} seconds.`,
        ]
      : [],
    r.state,
  );
}

/** `dhclient`, `dhclient -v` and `dhclient -r` (options are case-sensitive on Linux). */
export function dhclientCommand(
  net: Network,
  host: Device,
  args: string[],
  lan: LanState,
): CommandResult {
  const [option] = args;
  const known =
    args.length === 0 ||
    (args.length === 1 && (option === '-v' || option === '-r'));
  if (!known) return say([DHCLIENT_USAGE]);
  if (host.dhcp !== true) return say([DHCLIENT_STATIC]);
  if (option === '-r') {
    return say([], dhcpRelease(net, lan, host.id).state);
  }
  return dhclientAcquire(net, host, lan, option === '-v');
}
