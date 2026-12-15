// The practice terminal's command interpreter. Pure TypeScript: it reads the
// in-memory `Network` it is given and returns text. It never touches the real
// network, runs nothing, and never throws. Anything it does not understand
// (including shell characters such as `;` or `|`) is just text.
//
// The commands live beside this file: terminalLink (ipconfig, ifconfig, ip
// link, getmac), terminalArp, terminalPing, terminalTrace, terminalRoute,
// terminalAddr and terminalDhcp. This file only parses the line and
// dispatches.

import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import { usableState } from '@/netcore/lanFrames';
import type { Device, Network } from '@/netcore/network';
import { ipAddrLines } from '@/netcore/terminalAddr';
import {
  ipNeighLines,
  unixArpLines,
  windowsArpLines,
} from '@/netcore/terminalArp';
import { dhclientCommand, ipconfigCommand } from '@/netcore/terminalDhcp';
import {
  getmacLines,
  ifconfigLines,
  ipLinkLines,
} from '@/netcore/terminalLink';
import { pingCommand } from '@/netcore/terminalPing';
import { ipRouteLines, routePrintLines } from '@/netcore/terminalRoute';
import { traceCommand } from '@/netcore/terminalTrace';

export type TerminalOs = 'windows' | 'unix';

/** `lan` is present only when the command changed it (ping, trace, DHCP commands). */
export type CommandResult = {
  lines: string[];
  clear?: boolean;
  lan?: LanState;
};

// Longest command line the terminal will look at, after whitespace is tidied.
const MAX_INPUT_LENGTH = 200;

const ARP_USAGE = 'This practice terminal supports "arp -a".';
const IP_USAGE = 'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }';
const ADDR_USAGE = 'This practice terminal only shows addresses: ip addr.';
const ROUTE_USAGE = 'This practice terminal only shows routes: ip route.';
const ROUTE_PRINT_USAGE =
  'This practice terminal supports plain "route print". Changing routes is done in the builder.';
const NSLOOKUP_STUB =
  'This practice terminal has no DNS yet. DNS arrives in Level 6, so use an IP address with ping and tracert.';
const NO_SUCH_DEVICE = 'No such device.';
// A switch has no IP stack and so no command line. The labs only offer a
// terminal on a pc or a server, so this is a safety net.
const NO_COMMAND_LINE =
  'This device has no command line. Open a terminal on a PC or a server.';
const BAD_INPUT: Record<TerminalOs, string> = {
  windows: 'The syntax of the command is incorrect.',
  unix: 'bash: syntax error: input is too long or has invalid characters',
};

const say = (...lines: string[]): CommandResult => ({ lines });

/** True for the C0 and C1 control characters (tab and newline are collapsed earlier). */
function hasControlCharacter(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

function help(os: TerminalOs): CommandResult {
  const windows = os === 'windows';
  return say(
    'Commands you can use in this practice terminal:',
    '  help      Show this list',
    ...(windows
      ? [
          "  ipconfig  Show or renew this computer's IP settings: ipconfig /all, /renew, /release",
          "  getmac    Show this computer's MAC address",
          '  arp       Show the ARP cache: arp -a',
          '  route     Show the routing table: route print',
        ]
      : [
          "  ifconfig  Show this computer's IP and MAC settings",
          '  ip        Show links, addresses, routes or the ARP cache: ip link, ip addr, ip route, ip neigh',
          '  arp       Show the ARP cache: arp -a',
        ]),
    '  ping      Check whether another device answers: ping <ip-address>',
    ...(windows
      ? ['  tracert   Show the routers on the way: tracert <ip-address>']
      : [
          '  traceroute  Show the routers on the way: traceroute <ip-address>',
          '  dhclient  Ask for an address from a DHCP server: dhclient -v, dhclient -r',
        ]),
    '  nslookup  Look up a name (DNS comes in Level 6)',
    windows ? '  cls       Clear the screen' : '  clear     Clear the screen',
  );
}

function notFound(name: string, os: TerminalOs): CommandResult {
  return say(
    os === 'windows'
      ? `'${name}' is not recognized as an internal or external command, operable program or batch file.`
      : `${name}: command not found`,
  );
}

function arp(
  host: Device,
  args: string[],
  os: TerminalOs,
  lan: LanState,
): CommandResult {
  // Windows accepts `-A` as well as `-a`; Linux options are case-sensitive.
  const option = os === 'windows' ? args[0]?.toLowerCase() : args[0];
  if (args.length !== 1 || option !== '-a') return say(ARP_USAGE);
  return say(
    ...(os === 'windows'
      ? windowsArpLines(host, lan)
      : unixArpLines(host, lan)),
  );
}

/** The iproute2 objects this terminal knows: link, neigh, addr (a, address) and route (r). */
function ip(
  net: Network,
  host: Device,
  args: string[],
  lan: LanState,
): CommandResult {
  const [object, ...rest] = args;
  if (object === undefined) return say(IP_USAGE);
  const isAddr = object === 'addr' || object === 'address' || object === 'a';
  const isRoute = object === 'route' || object === 'r';
  if (!isAddr && !isRoute && object !== 'link' && object !== 'neigh') {
    return say(`Object "${object}" is unknown, try "ip help".`);
  }
  const [extra] = rest;
  const plain = extra === undefined || (extra === 'show' && rest.length === 1);
  if (isAddr)
    return say(...(plain ? ipAddrLines(net, host, lan) : [ADDR_USAGE]));
  if (isRoute) {
    return say(...(plain ? ipRouteLines(net, host, lan) : [ROUTE_USAGE]));
  }
  if (!plain) {
    return say(`Command "${extra}" is unknown, try "ip ${object} help".`);
  }
  return say(
    ...(object === 'link' ? ipLinkLines(net, host) : ipNeighLines(host, lan)),
  );
}

/**
 * Run one typed command line on the device `hostId` of `net`. `lan` is the
 * LAN state (MAC tables, ARP caches, clock) the command starts from; without
 * it the command starts from an empty one. The result carries the new `lan`
 * only when the command changed it (`ping`, `tracert`/`traceroute`, `ipconfig
 * /renew` and `/release`, `dhclient`).
 *
 * Rules, each pinned by a test: non-string and blank input give no lines; an
 * unknown device gives "No such device."; a switch or router has no command line;
 * input over 200 characters or with control characters gets a per-OS "bad
 * input" message; the command name is case-insensitive and so are the
 * options of the Windows commands `ipconfig`, `arp` and `route`; all other
 * options (Linux, and `ping -i`) are matched exactly; words are split on runs of whitespace; `clear`/`cls`
 * return `{ lines: [], clear: true }`. Commands from the other OS are "not
 * found". Never throws, never mutates.
 */
export function runCommand(
  net: Network,
  hostId: string,
  input: string,
  os: TerminalOs,
  lan?: LanState,
): CommandResult {
  if (typeof (input as unknown) !== 'string') return say();
  const text = input.trim().replace(/\s+/g, ' ');
  if (text === '') return say();

  const host = net.devices.find((d) => d.id === hostId);
  if (host === undefined) return say(NO_SUCH_DEVICE);
  if (host.kind === 'switch' || host.kind === 'router') {
    return say(NO_COMMAND_LINE);
  }
  if (text.length > MAX_INPUT_LENGTH || hasControlCharacter(text)) {
    return say(BAD_INPUT[os]);
  }

  const [name = '', ...args] = text.split(' ');
  const command = name.toLowerCase();
  const windows = os === 'windows';
  const state = usableState(lan ?? emptyLanState());
  // Windows accepts options in any case (C1); Linux options stay exact.
  const winArgs = args.map((a) => a.toLowerCase());

  if (command === 'help') return help(os);
  if (command === 'ping') return pingCommand(net, host, args, os, state);
  if (command === 'arp') return arp(host, args, os, state);
  if (command === 'nslookup') return say(NSLOOKUP_STUB);
  if (command === (windows ? 'cls' : 'clear'))
    return { lines: [], clear: true };
  if (windows && command === 'ipconfig') {
    return ipconfigCommand(net, host, winArgs, state);
  }
  if (windows && command === 'route') {
    return winArgs.length === 1 && winArgs[0] === 'print'
      ? say(...routePrintLines(net, host, state))
      : say(ROUTE_PRINT_USAGE);
  }
  if (command === (windows ? 'tracert' : 'traceroute')) {
    return traceCommand(net, host, args, os, state);
  }
  if (!windows && command === 'dhclient') {
    return dhclientCommand(net, host, args, state);
  }
  if (windows && command === 'getmac') {
    return args.length > 0
      ? say('This practice terminal supports plain "getmac", with no options.')
      : say(...getmacLines(net, host));
  }
  if (!windows && command === 'ifconfig') {
    return args.length > 0
      ? say(
          'This practice terminal only supports plain "ifconfig", with no options.',
        )
      : say(...ifconfigLines(net, host, state));
  }
  if (!windows && command === 'ip') return ip(net, host, args, state);
  return notFound(name, os);
}
