// `tracert` (Windows) and `traceroute` (Linux) for the practice terminal. Pure
// TypeScript: it runs `traceRoute` (traceroute.ts) on the in-memory network and
// formats the rows. It never touches a real network.
//
// Differences from a real machine, on purpose:
//  - Real Linux `traceroute` sends UDP probes to port 33434 and up and ends on
//    an ICMP "port unreachable"; real Windows `tracert` sends ICMP echo. The
//    simulator sends echo for both, and the lesson says so.
//  - There is no reverse DNS in the simulator, so `traceroute` prints each
//    address twice, as `address (address)`, where a real one prints a name.
//  - Times are the simulator's one millisecond per cable, not measured.
//  - The three probes of a row are sent one after another and each advances
//    the practice clock by one second.

import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import type { CommandResult, TerminalOs } from '@/netcore/terminal';
import { settingsFor } from '@/netcore/terminalLink';
import { traceRoute } from '@/netcore/traceroute';
import type { TraceProbe, TraceRow } from '@/netcore/traceroute';

type Answer = Exclude<TraceProbe, { kind: 'timeout' }>;

const isUnreachable = (p: TraceProbe): p is Answer => p.kind === 'unreachable';
const isAnswer = (p: TraceProbe): p is Answer =>
  p.kind === 'reply' || p.kind === 'time-exceeded';

const message = (name: string): string =>
  `This practice terminal supports "${name} <ip-address>". Use an IP address; names need DNS, which comes in Level 6.`;

const say = (lines: string[], lan?: LanState): CommandResult =>
  lan === undefined ? { lines } : { lines, lan };

function windowsRow(row: TraceRow): string {
  const n = String(row.ttl).padStart(3);
  const refused = row.probes.find(isUnreachable);
  if (refused !== undefined) {
    const what = refused.text === 'host' ? 'host' : 'net';
    return `${n}  ${refused.from}  reports: Destination ${what} unreachable.`;
  }
  const cells = row.probes.map((p) =>
    p.kind === 'timeout'
      ? `${'*'.padStart(6)}   `
      : `${(p.rttMs < 1 ? '<1' : String(p.rttMs)).padStart(6)} ms`,
  );
  const answer = row.probes.find(isAnswer);
  return `${n}${cells.join('')}  ${answer === undefined ? 'Request timed out.' : answer.from}`;
}

function windowsTrace(
  target: string,
  rows: string[],
  state: LanState,
): CommandResult {
  return say(
    [
      '',
      `Tracing route to ${target} over a maximum of 30 hops`,
      '',
      ...rows,
      '',
      'Trace complete.',
    ],
    state,
  );
}

// A trace to yourself takes a fraction of a millisecond; 0.05 ms is typical.
const unixMs = (rttMs: number): string => (rttMs > 0 ? rttMs : 0.05).toFixed(3);

function unixRow(row: TraceRow): string {
  let last = '';
  const parts = row.probes.map((p) => {
    if (p.kind === 'timeout') return ' *';
    const flag =
      p.kind === 'unreachable' ? (p.text === 'host' ? ' !H' : ' !N') : '';
    const who = p.from === last ? '' : ` ${p.from} (${p.from})`;
    last = p.from;
    return `${who}  ${unixMs(p.rttMs)} ms${flag}`;
  });
  return `${String(row.ttl).padStart(2)} ${parts.join('')}`;
}

/** `tracert <ip>` (Windows) or `traceroute <ip>` (Linux). */
export function traceCommand(
  net: Network,
  host: Device,
  args: string[],
  os: TerminalOs,
  lan: LanState,
): CommandResult {
  const windows = os === 'windows';
  const [raw] = args;
  const parsed = args.length === 1 && raw !== undefined ? parseIPv4(raw) : null;
  if (parsed === null)
    return say([message(windows ? 'tracert' : 'traceroute')]);
  const target = formatIPv4(parsed);
  const r = traceRoute(net, lan, host.id, target);
  const failed =
    r.outcome === 'no-route' ||
    r.outcome === 'no-ip-config' ||
    r.outcome === 'bad-target';

  if (!windows) {
    if (failed) return say(['connect: Network is unreachable'], r.state);
    return say(
      [
        `traceroute to ${target} (${target}), 30 hops max, 60 byte packets`,
        ...r.rows.map(unixRow),
      ],
      r.state,
    );
  }
  if (r.outcome === 'no-route') {
    const own = settingsFor(net, host, lan)?.ip ?? '';
    return windowsTrace(
      target,
      [`  1  ${own}  reports: Destination net unreachable.`],
      r.state,
    );
  }
  if (failed) return windowsTrace(target, ['  1  General failure.'], r.state);
  return windowsTrace(target, r.rows.map(windowsRow), r.state);
}
