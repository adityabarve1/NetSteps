// The text that `ping` prints in the practice terminal. Pure TypeScript: it
// runs `lanPing` (lan.ts) four times and formats what each attempt reported,
// so nothing here touches a real network, a clock or a random number.
//
// What each outcome looks like (the Unix terminal imitates Linux iputils):
//  - no IP settings or no route: Windows "General failure." four times, Linux
//    one "Network is unreachable" line;
//  - ARP got no answer: "Destination host unreachable" four times (Windows
//    counts these replies as received; Linux counts them as errors);
//  - ARP was answered from an old cache entry but the echo got no reply:
//    Windows "Request timed out.", Linux prints nothing for a lost packet.

import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { emptyLanState, lanPing } from '@/netcore/lan';
import type { LanPingOutcome, LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import type { TerminalOs } from '@/netcore/terminal';

type Packet =
  | { kind: 'ok'; rttMs: number }
  | { kind: 'failed' }
  | { kind: 'unreachable' }
  | { kind: 'timeout' };

const PACKETS = 4;

function packetOf(outcome: LanPingOutcome, rttMs: number): Packet {
  switch (outcome) {
    case 'ok':
    case 'self':
      return { kind: 'ok', rttMs };
    case 'arp-failed':
      return { kind: 'unreachable' };
    case 'no-reply':
      return { kind: 'timeout' };
    default:
      // no-ip-config, no-route, and 0.0.0.0 (`bad-target`): nothing is sent.
      return { kind: 'failed' };
  }
}

const count = (packets: Packet[], kind: Packet['kind']): number =>
  packets.filter((p) => p.kind === kind).length;
const lossPercent = (received: number): number =>
  Math.round(((PACKETS - received) / PACKETS) * 100);
const rttsOf = (packets: Packet[]): number[] =>
  packets.flatMap((p) => (p.kind === 'ok' ? [p.rttMs] : []));

// Real Windows starts replies at TTL 128 (Linux and macOS at 64).
function windowsLines(
  target: string,
  from: string,
  packets: Packet[],
): string[] {
  const replies = packets.map((p) => {
    switch (p.kind) {
      case 'ok':
        return `Reply from ${target}: bytes=32 ${p.rttMs === 0 ? 'time<1ms' : `time=${String(p.rttMs)}ms`} TTL=128`;
      case 'failed':
        return 'PING: transmit failed. General failure.';
      case 'unreachable':
        return `Reply from ${from}: Destination host unreachable.`;
      case 'timeout':
        return 'Request timed out.';
    }
  });
  // Windows counts "Destination host unreachable" replies as received.
  const received = count(packets, 'ok') + count(packets, 'unreachable');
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

function unixLines(target: string, from: string, packets: Packet[]): string[] {
  // Nothing was sent, so there is no header either.
  if (packets.some((p) => p.kind === 'failed')) {
    return ['ping: connect: Network is unreachable'];
  }
  const replies = packets.flatMap((p, i) => {
    const n = String(i + 1);
    switch (p.kind) {
      case 'ok':
        return [
          `64 bytes from ${target}: icmp_seq=${n} ttl=64 time=${String(unixMs(p.rttMs))} ms`,
        ];
      case 'unreachable':
        return [`From ${from} icmp_seq=${n} Destination Host Unreachable`];
      default:
        // Linux prints nothing for a packet that got no answer.
        return [];
    }
  });
  const received = count(packets, 'ok');
  const errors = count(packets, 'unreachable');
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
 * canonical dotted form.
 */
export function pingLines(
  net: Network,
  host: Device,
  rawTarget: string,
  os: TerminalOs,
  lan: LanState = emptyLanState(),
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
  const ownIp = parseIPv4(host.ip ?? '');
  const from = ownIp === null ? target : formatIPv4(ownIp);
  const render = (packets: Packet[]): string[] =>
    os === 'windows'
      ? windowsLines(target, from, packets)
      : unixLines(target, from, packets);

  // 127.0.0.0/8 is loopback: every host can reach itself there, configured
  // or not, and no frame ever leaves, so the LAN state does not change.
  if (isLoopback(parsed)) {
    const same: Packet = { kind: 'ok', rttMs: 0 };
    return { lines: render(Array.from({ length: PACKETS }, () => same)) };
  }
  let state = lan;
  const packets: Packet[] = [];
  for (let i = 0; i < PACKETS; i += 1) {
    const result = lanPing(net, state, host.id, target);
    state = result.state;
    packets.push(packetOf(result.outcome, result.rttMs));
  }
  return { lines: render(packets), lan: state };
}
