// The practice terminal's command interpreter. Pure TypeScript: it reads the
// in-memory `Network` it is given and returns text. It never touches the real
// network, runs nothing, and never throws. Anything it does not understand
// (including shell characters such as `;` or `|`) is just text.

import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import {
  ipNeighLines,
  unixArpLines,
  windowsArpLines,
} from '@/netcore/terminalArp';
import {
  getmacLines,
  ifconfigLines,
  ipLinkLines,
  ipconfigAllLines,
  hasCable,
  settingsOf,
} from '@/netcore/terminalLink';
import { pingLines } from '@/netcore/terminalPing';

export type TerminalOs = 'windows' | 'unix';

/** `lan` is present only when the command changed it (today: `ping`). */
export type CommandResult = {
  lines: string[];
  clear?: boolean;
  lan?: LanState;
};

// Longest command line the terminal will look at, after whitespace is tidied.
const MAX_INPUT_LENGTH = 200;

const PING_USAGE = 'Usage: ping <ip-address>';
const ARP_USAGE = 'This practice terminal supports "arp -a".';
const IP_USAGE = 'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }';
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

function ipconfig(net: Network, host: Device, args: string[]): CommandResult {
  if (args.length === 1 && args[0] === '/all') {
    return say(...ipconfigAllLines(net, host));
  }
  if (args.length > 0) {
    return say(
      'This practice terminal supports "ipconfig" and "ipconfig /all".',
    );
  }
  const head = [
    'Windows IP Configuration',
    '',
    'Ethernet adapter Ethernet:',
    '',
  ];
  const settings = hasCable(net, host) ? settingsOf(host) : null;
  if (settings === null) {
    return say(
      ...head,
      '   Media State . . . . . . . . . . . : Media disconnected',
    );
  }
  const lines = [
    ...head,
    `   IPv4 Address. . . . . . . . . . . : ${settings.ip}`,
    `   Subnet Mask . . . . . . . . . . . : ${settings.mask}`,
  ];
  if (settings.gateway !== null) {
    lines.push(`   Default Gateway . . . . . . . . . : ${settings.gateway}`);
  }
  return say(...lines);
}

function help(os: TerminalOs): CommandResult {
  const windows = os === 'windows';
  return say(
    'Commands you can use in this practice terminal:',
    '  help      Show this list',
    ...(windows
      ? [
          "  ipconfig  Show this computer's IP settings (ipconfig /all shows more)",
          "  getmac    Show this computer's MAC address",
          '  arp       Show the ARP cache: arp -a',
        ]
      : [
          "  ifconfig  Show this computer's IP and MAC settings",
          '  ip        Show the link or the ARP cache: ip link, ip neigh',
          '  arp       Show the ARP cache: arp -a',
        ]),
    '  ping      Check whether another device answers: ping <ip-address>',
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

function ping(
  net: Network,
  host: Device,
  args: string[],
  os: TerminalOs,
  lan: LanState,
): CommandResult {
  const target = args[0];
  // Flags (-n, -c, /?) are out of scope for this phase.
  if (args.length !== 1 || target === undefined) return say(PING_USAGE);
  if (target.startsWith('-') || (os === 'windows' && target.startsWith('/'))) {
    return say(PING_USAGE);
  }
  return pingLines(net, host, target, os, lan);
}

function arp(
  host: Device,
  args: string[],
  os: TerminalOs,
  lan: LanState,
): CommandResult {
  if (args.length !== 1 || args[0] !== '-a') return say(ARP_USAGE);
  return say(
    ...(os === 'windows'
      ? windowsArpLines(host, lan)
      : unixArpLines(host, lan)),
  );
}

/** `ip link` and `ip neigh`, the two iproute2 objects this terminal knows. */
function ip(
  net: Network,
  host: Device,
  args: string[],
  lan: LanState,
): CommandResult {
  const [object, ...rest] = args;
  if (object === undefined) return say(IP_USAGE);
  if (object !== 'link' && object !== 'neigh') {
    return say(`Object "${object}" is unknown, try "ip help".`);
  }
  const [extra] = rest;
  if (extra !== undefined && (extra !== 'show' || rest.length > 1)) {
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
 * only when the command changed it (`ping`).
 *
 * Rules, each pinned by a test: non-string and blank input give no lines; an
 * unknown device gives "No such device."; a switch has no command line;
 * input over 200 characters or with control characters gets a per-OS "bad
 * input" message; the command name is case-insensitive but options are
 * matched exactly; words are split on runs of whitespace; `clear`/`cls`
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
  const state = lan ?? emptyLanState();

  if (command === 'help') return help(os);
  if (command === 'ping') return ping(net, host, args, os, state);
  if (command === 'arp') return arp(host, args, os, state);
  if (command === (windows ? 'cls' : 'clear'))
    return { lines: [], clear: true };
  if (windows && command === 'ipconfig') return ipconfig(net, host, args);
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
      : say(...ifconfigLines(net, host));
  }
  if (!windows && command === 'ip') return ip(net, host, args, state);
  return notFound(name, os);
}
