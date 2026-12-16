// `traceRoute`: ping with a growing TTL. Pure TypeScript: no React, no clock,
// no randomness, no I/O. Each probe is an `ipPing` with TTL 1, 2, 3 and so on;
// the router where a probe expires says who it is, and that is one row.
// Simplification on purpose: the echo reply carries the probe's TTL (see
// 'answer' in ipEngine.ts), so on an asymmetric route with a longer way back a
// trace can show an extra "* * *" row that a real traceroute would not.

import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { ipPing } from '@/netcore/ipEngine';
import type { IpPingResult } from '@/netcore/ipEngine';
import { hostInfo } from '@/netcore/ipWalk';
import { indexDevices, safeNetwork, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import type { Network } from '@/netcore/network';

export type TraceProbe =
  | {
      kind: 'time-exceeded' | 'reply' | 'unreachable';
      from: string;
      rttMs: number;
      /** For `unreachable`: network or host. */
      text?: 'net' | 'host';
    }
  | { kind: 'timeout' };

export type TraceRow = { ttl: number; probes: TraceProbe[] };

export type TraceOutcome =
  | 'reached'
  | 'unreachable'
  | 'gave-up'
  | 'bad-target'
  | 'no-ip-config'
  | 'no-route';

export type TraceResult = {
  state: LanState;
  outcome: TraceOutcome;
  rows: TraceRow[];
};

export const DEFAULT_MAX_HOPS = 30;
export const DEFAULT_PROBES = 3;
const MAX_PROBES = 10;

function whole(value: unknown, max: number, name: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  ) {
    throw new RangeError(
      `traceRoute needs ${name} from 1 to ${String(max)}, got ${typeof value === 'number' ? String(value) : typeof value}`,
    );
  }
  return value;
}

/** What one probe's ping tells the learner, in the words of a traceroute row. */
function probeOf(r: IpPingResult, target: string, ownIp: string): TraceProbe {
  switch (r.outcome) {
    case 'ok':
      return { kind: 'reply', from: target, rttMs: r.rttMs };
    case 'self':
      return { kind: 'reply', from: target, rttMs: 0 };
    case 'ttl-exceeded':
      return r.errorFrom === undefined
        ? { kind: 'timeout' }
        : { kind: 'time-exceeded', from: r.errorFrom, rttMs: r.rttMs };
    case 'net-unreachable':
    case 'host-unreachable':
      return {
        kind: 'unreachable',
        from: r.errorFrom ?? target,
        rttMs: r.rttMs,
        text: r.outcome === 'net-unreachable' ? 'net' : 'host',
      };
    case 'arp-failed':
      // Nobody on the first link answered: the sender reports it about itself.
      return { kind: 'unreachable', from: ownIp, rttMs: 0, text: 'host' };
    default:
      return { kind: 'timeout' };
  }
}

/**
 * Trace the route from the pc or server `fromId` to `target`. A row is
 * `probes` pings (default 3) with the same TTL; the trace stops at the row
 * where the target answers (`reached`) or a router reports the target
 * unreachable (`unreachable`). A silent router (`icmp: false`) gives `timeout`
 * probes and the trace goes on. `maxHops` rows (default 30) without an answer
 * end as `gave-up`. A target, sender or first hop that cannot be used ends the
 * trace with no rows (`bad-target`, `no-ip-config`, `no-route`). Every probe
 * advances the clock by one second.
 * @throws RangeError unless `maxHops` is a whole number from 1 to 255 and
 * `probes` one from 1 to 10.
 */
export function traceRoute(
  rawNet: Network,
  rawState: LanState,
  fromId: string,
  target: string,
  opts: { maxHops?: number; probes?: number } = {},
): TraceResult {
  const maxHops = whole(opts.maxHops ?? DEFAULT_MAX_HOPS, 255, 'maxHops');
  const probes = whole(opts.probes ?? DEFAULT_PROBES, MAX_PROBES, 'probes');
  const net = safeNetwork(rawNet);
  let state = usableState(rawState);
  const targetIp =
    typeof (target as unknown) === 'string' ? parseIPv4(target) : null;
  const shown = targetIp === null ? target : formatIPv4(targetIp);
  const sender = hostInfo(
    { net, byId: indexDevices(net), state, traces: [] },
    typeof (fromId as unknown) === 'string'
      ? indexDevices(net).get(fromId)
      : undefined,
  );
  const ownIp = sender === null ? '' : formatIPv4(sender.ip);

  const rows: TraceRow[] = [];
  for (let ttl = 1; ttl <= maxHops; ttl += 1) {
    const row: TraceProbe[] = [];
    for (let i = 0; i < probes; i += 1) {
      const r = ipPing(net, state, fromId, target, { ttl });
      state = r.state;
      if (
        r.outcome === 'bad-target' ||
        r.outcome === 'no-ip-config' ||
        r.outcome === 'no-route'
      ) {
        return { state, outcome: r.outcome, rows };
      }
      row.push(probeOf(r, shown, ownIp));
    }
    rows.push({ ttl, probes: row });
    if (row.some((p) => p.kind === 'reply')) {
      return { state, outcome: 'reached', rows };
    }
    if (row.some((p) => p.kind === 'unreachable')) {
      return { state, outcome: 'unreachable', rows };
    }
  }
  return { state, outcome: 'gave-up', rows };
}
