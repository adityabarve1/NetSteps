// The text that `ping` prints in the practice terminal. Pure TypeScript: it
// runs `ipPing` (ipEngine.ts) four times and formats what each attempt
// reported, so nothing here touches a real network, a clock or a random number.
//
// What each outcome looks like (the Unix terminal imitates Linux iputils):
//  - no IP settings or no route: Windows "General failure." four times, Linux
//    one "Network is unreachable" line;
//  - ARP got no answer: "Destination host unreachable" four times (Windows
//    counts these replies as received; Linux counts them as errors);
//  - ARP was answered from an old cache entry but the echo got no reply:
//    Windows "Request timed out.", Linux prints nothing for a lost packet;
//  - a router answered with an ICMP error: Windows "Reply from <router>:
//    Destination net unreachable." (also counted as received), Linux
//    "From <router> icmp_seq=N Destination Net Unreachable" (an error).
//
// Differences from a real machine: every host in the simulation sends and
// answers with the TTL of the terminal's OS (Windows 128, Linux 64), and the
// `-i` / `-t` flag sets that TTL for the request and for the reply it
// triggers. A real reply starts from its own default TTL.

import { ipPing } from '@/netcore/ipEngine';
import type { IpPingResult } from '@/netcore/ipEngine';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import type { CommandResult, TerminalOs } from '@/netcore/terminal';
import { settingsFor } from '@/netcore/terminalLink';

type Refusal = 'host' | 'net' | 'ttl';

type Packet =
  | { kind: 'ok'; rttMs: number; ttl: number }
  | { kind: 'failed' }
  | { kind: 'refused'; what: Refusal; from: string }
  | { kind: 'timeout' };

const PACKETS = 4;
const INITIAL_TTL: Record<TerminalOs, number> = { windows: 128, unix: 64 };

function packetOf(r: IpPingResult, initialTtl: number, own: string): Packet {
  switch (r.outcome) {
    case 'ok':
      return { kind: 'ok', rttMs: r.rttMs, ttl: r.replyTtl ?? initialTtl };
    case 'self':
      return { kind: 'ok', rttMs: r.rttMs, ttl: initialTtl };
    case 'arp-failed':
      return { kind: 'refused', what: 'host', from: own };
    case 'ttl-exceeded':
    case 'net-unreachable':
    case 'host-unreachable': {
      if (r.errorFrom === undefined) return { kind: 'timeout' };
      const what =
        r.outcome === 'ttl-exceeded'
          ? 'ttl'
          : r.outcome === 'net-unreachable'
            ? 'net'
            : 'host';
      return { kind: 'refused', what, from: r.errorFrom };
    }
    case 'no-reply':
      return { kind: 'timeout' };
    default:
      // no-ip-config, no-route, and 0.0.0.0 (`bad-target`): nothing is sent.
      return { kind: 'failed' };
  }
}

const WINDOWS_REFUSAL: Record<Refusal, string> = {
  host: 'Destination host unreachable.',
  net: 'Destination net unreachable.',
  ttl: 'TTL expired in transit.',
};
const UNIX_REFUSAL: Record<Refusal, string> = {
  host: 'Destination Host Unreachable',
  net: 'Destination Net Unreachable',
  ttl: 'Time to live exceeded',
};

const count = (packets: Packet[], kind: Packet['kind']): number =>
  packets.filter((p) => p.kind === kind).length;
const lossPercent = (received: number): number =>
  Math.round(((PACKETS - received) / PACKETS) * 100);
const rttsOf = (packets: Packet[]): number[] =>
  packets.flatMap((p) => (p.kind === 'ok' ? [p.rttMs] : []));

function windowsLines(target: string, packets: Packet[]): string[] {
  const replies = packets.map((p) => {
    switch (p.kind) {
      case 'ok':
        return `Reply from ${target}: bytes=32 ${p.rttMs === 0 ? 'time<1ms' : `time=${String(p.rttMs)}ms`} TTL=${String(p.ttl)}`;
      case 'failed':
        return 'PING: transmit failed. General failure.';
      case 'refused':
        return `Reply from ${p.from}: ${WINDOWS_REFUSAL[p.what]}`;
      case 'timeout':
        return 'Request timed out.';
    }
  });
  // Windows counts "Destination host unreachable" replies as received.
  const received = count(packets, 'ok') + count(packets, 'refused');
  const lines = [
    `Pinging ${target} with 32 bytes of data:`,
    ...replies,
    '',
    `Ping statistics for ${target}:`,
    `    Packets: Sent = ${String(PACKETS)}, Received = ${String(received)}, Lost = ${String(PACKETS - received)} (${String(lossPercent(received))}% loss),`,
  ];
  const rtts = rttsOf(packets);
  if (rtts.length > 0) {
    const sum = rtts.reduce((a, b) => a + b, 0);
    lines.push(
      'Approximate round trip times in milli-seconds:',
      `    Minimum = ${String(Math.min(...rtts))}ms, Maximum = ${String(Math.max(...rtts))}ms, Average = ${String(Math.round(sum / rtts.length))}ms`,
    );
  }
  return lines;
}

// A ping to yourself takes a fraction of a millisecond; 0.05 ms is typical.
const unixMs = (rttMs: number): number => (rttMs > 0 ? rttMs : 0.05);

function unixLines(target: string, packets: Packet[]): string[] {
  // Nothing was sent, so there is no header either.
  if (packets.some((p) => p.kind === 'failed')) {
    return ['ping: connect: Network is unreachable'];
  }
  const replies = packets.flatMap((p, i) => {
    const n = String(i + 1);
    switch (p.kind) {
      case 'ok':
        return [
          `64 bytes from ${target}: icmp_seq=${n} ttl=${String(p.ttl)} time=${String(unixMs(p.rttMs))} ms`,
        ];
      case 'refused':
        return [`From ${p.from} icmp_seq=${n} ${UNIX_REFUSAL[p.what]}`];
      default:
        // Linux prints nothing for a packet that got no answer.
        return [];
    }
  });
  const received = count(packets, 'ok');
  const errors = count(packets, 'refused');
  const lines = [
    `PING ${target} (${target}) 56(84) bytes of data.`,
    ...replies,
    '',
    `--- ${target} ping statistics ---`,
    `${String(PACKETS)} packets transmitted, ${String(received)} received${errors > 0 ? `, +${String(errors)} errors` : ''}, ${String(lossPercent(received))}% packet loss, time 3004ms`,
  ];
  const times = rttsOf(packets).map(unixMs);
  if (times.length > 0) {
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const mdev = Math.sqrt(
      times.reduce((a, b) => a + (b - avg) ** 2, 0) / times.length,
    );
    const fmt = (t: number): string => t.toFixed(3);
    lines.push(
      `rtt min/avg/max/mdev = ${fmt(Math.min(...times))}/${fmt(avg)}/${fmt(Math.max(...times))}/${fmt(mdev)} ms`,
    );
  }
  return lines;
}

const isLoopback = (ip: number): boolean => Math.floor(ip / 16777216) === 127;

export type PingRun = { lines: string[]; lan?: LanState };

/**
 * The output of `ping <rawTarget>` run on `host`, and the LAN state after it
 * (four pings of one second each; none for loopback). `rawTarget` is one word,
 * exactly as typed. An unparseable target is a "could not find host" message
 * (the user's text is echoed as typed); a valid address is echoed in its
 * canonical dotted form. `ttl` (1 to 255) replaces the OS default.
 */
export function pingLines(
  net: Network,
  host: Device,
  rawTarget: string,
  os: TerminalOs,
  lan: LanState = emptyLanState(),
  ttl: number = INITIAL_TTL[os],
): PingRun {
  const parsed = parseIPv4(rawTarget);
  if (parsed === null) {
    return {
      lines:
        os === 'windows'
          ? [
              `Ping request could not find host ${rawTarget}. Please check the name and try again.`,
            ]
          : [`ping: ${rawTarget}: Name or service not known`],
    };
  }
  const target = formatIPv4(parsed);
  const own = settingsFor(net, host, lan)?.ip ?? target;
  const render = (packets: Packet[]): string[] =>
    os === 'windows'
      ? windowsLines(target, packets)
      : unixLines(target, packets);

  // 127.0.0.0/8 is loopback: every host can reach itself there, configured
  // or not, and no frame ever leaves, so the LAN state does not change.
  if (isLoopback(parsed)) {
    const same: Packet = { kind: 'ok', rttMs: 0, ttl: INITIAL_TTL[os] };
    return { lines: render(Array.from({ length: PACKETS }, () => same)) };
  }
  let state = lan;
  const packets: Packet[] = [];
  for (let i = 0; i < PACKETS; i += 1) {
    const result = ipPing(net, state, host.id, target, { ttl });
    state = result.state;
    packets.push(packetOf(result, INITIAL_TTL[os], own));
  }
  return { lines: render(packets), lan: state };
}

const PING_USAGE = 'Usage: ping <ip-address>';
const LINUX_INTERVAL =
  'This practice terminal supports "ping -t <ttl> <ip>" on Linux.';

/**
 * `ping <ip>`, or with the TTL flag: Windows `ping -i <1-255> <ip>`, Linux
 * `ping -t <1-255> <ip>`. Linux `-i` is the interval between packets (not a
 * TTL), so it gets its own explanation. Other flags (`-n`, `-c`, `/?`) are out
 * of scope and get the usage line. The flag letter is exact in both systems.
 */
export function pingCommand(
  net: Network,
  host: Device,
  args: string[],
  os: TerminalOs,
  lan: LanState,
): CommandResult {
  const windows = os === 'windows';
  if (!windows && args[0] === '-i') return { lines: [LINUX_INTERVAL] };
  const flagged = args[0] === (windows ? '-i' : '-t');
  const target = flagged ? args[2] : args[0];
  const value = flagged ? args[1] : undefined;
  if (args.length !== (flagged ? 3 : 1) || target === undefined) {
    return { lines: [PING_USAGE] };
  }
  if (target.startsWith('-') || (windows && target.startsWith('/'))) {
    return { lines: [PING_USAGE] };
  }
  let ttl: number | undefined;
  if (flagged) {
    ttl = value !== undefined && /^\d{1,3}$/.test(value) ? Number(value) : 0;
    if (ttl < 1 || ttl > 255) return { lines: [PING_USAGE] };
  }
  return pingLines(net, host, target, os, lan, ttl);
}
