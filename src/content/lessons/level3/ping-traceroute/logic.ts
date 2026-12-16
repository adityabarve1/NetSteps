// Pure logic for lesson 3.8 "ping and traceroute". No React. It never
// re-implements a forwarding rule: every trip comes from `ipPing`, every
// traceroute row from the same engine (`traceRoute` agrees with it, pinned in
// logic.test.ts), every printed line from the practice terminal.
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import type { IpPingResult } from '@/netcore/ipEngine';
import { runCommand } from '@/netcore/terminal';
import type { TerminalOs } from '@/netcore/terminal';
import { TARGET, TRACE_NAMES, TRACE_NET, traceNet } from './labNet';

export type IcmpInfo = { type: number; code: number; name: string };

/** One ICMP message of the lesson (RFC 792) and how the practice terminal words it. */
export type IcmpKind = IcmpInfo & {
  meaning: string;
  /** Text the simulator's `ping` output contains for it (Windows and Linux), or null when ping never prints it. */
  shownAs: { windows: string; unix: string } | null;
};

export const ICMP_TYPES: readonly IcmpKind[] = [
  {
    type: 8,
    code: 0,
    name: 'echo request',
    meaning: 'The question ping sends: "are you there?"',
    shownAs: null,
  },
  {
    type: 0,
    code: 0,
    name: 'echo reply',
    meaning: 'The answer a device gives to an echo request.',
    shownAs: {
      windows: 'Reply from 192.168.2.10: bytes=32',
      unix: '64 bytes from 192.168.2.10',
    },
  },
  {
    type: 11,
    code: 0,
    name: 'time to live exceeded in transit',
    meaning:
      'A router dropped the packet because its TTL ran out. Traceroute is built on this message.',
    shownAs: {
      windows: 'TTL expired in transit.',
      unix: 'Time to live exceeded',
    },
  },
  {
    type: 3,
    code: 0,
    name: 'destination net unreachable',
    meaning: 'A router has no row for the destination network.',
    shownAs: {
      windows: 'Destination net unreachable.',
      unix: 'Destination Net Unreachable',
    },
  },
  {
    type: 3,
    code: 1,
    name: 'destination host unreachable',
    meaning:
      'The network is known, but the device could not be reached, for example because nobody answered ARP.',
    shownAs: {
      windows: 'Destination host unreachable.',
      unix: 'Destination Host Unreachable',
    },
  },
  {
    type: 3,
    code: 3,
    name: 'destination port unreachable',
    meaning:
      'The destination computer is there but nothing listens on that port. Linux traceroute ends on this message.',
    shownAs: null,
  },
];

const ECHO_REQUEST: IcmpInfo = { type: 8, code: 0, name: 'echo request' };
const ECHO_REPLY: IcmpInfo = { type: 0, code: 0, name: 'echo reply' };
const EXPIRED: IcmpInfo = {
  type: 11,
  code: 0,
  name: 'time to live exceeded in transit',
};

const nameOf = (id: string): string => TRACE_NAMES[id] ?? id;

export type PingFrame = {
  srcMac: string;
  dstMac: string;
  srcIp: string;
  dstIp: string;
  ttl: number;
};

export type PingStep = {
  caption: string;
  frame: PingFrame | null;
  icmp: IcmpInfo | null;
  /** The TTL of the message in this step, or null before anything is sent. */
  ttl: number | null;
  /** The cable the message is on: 0 is PC1 to R1, 1 is R1 to R2, 2 is R2 to PC2. */
  link: number | null;
  focus: string;
};

function pingOnce(ttl: number): IpPingResult {
  return ipPing(TRACE_NET, emptyLanState(), 'pc1', TARGET, { ttl });
}

/** One ping from PC1 to PC2, step by step (TTL 64): request out, reply back. */
export function pingSteps(): PingStep[] {
  const r = pingOnce(64);
  const echo = (op: 'request' | 'reply'): PingFrame[] =>
    r.traces.flatMap((t) => {
      const p = t.frame.payload;
      return p.kind === 'icmp-echo' && p.op === op
        ? [
            {
              srcMac: t.frame.src,
              dstMac: t.frame.dst,
              srcIp: p.srcIp,
              dstIp: p.dstIp,
              ttl: p.ttl ?? 0,
            },
          ]
        : [];
    });
  const frames = echo('request');
  const replies = echo('reply');
  const at = (i: number): PingFrame | null => frames[i] ?? null;
  const ttlAt = (i: number): number => frames[i]?.ttl ?? 0;
  const back = r.replyTtl ?? 0;
  return [
    {
      caption: `PC1 runs ping ${TARGET}. Ping builds one ICMP message, an echo request (type 8, code 0), and puts it in an IP packet with TTL 64. PC1 hands it to its default gateway, R1.`,
      frame: null,
      icmp: null,
      ttl: null,
      link: null,
      focus: 'pc1',
    },
    {
      caption: `Frame 1 leaves PC1 for R1. It carries the echo request, ICMP type 8, code 0, with TTL ${String(ttlAt(0))}.`,
      frame: at(0),
      icmp: ECHO_REQUEST,
      ttl: ttlAt(0),
      link: 0,
      focus: 'pc1',
    },
    {
      caption: `R1 lowers the TTL to ${String(ttlAt(1))} and sends the same echo request on, in a new frame, to R2.`,
      frame: at(1),
      icmp: ECHO_REQUEST,
      ttl: ttlAt(1),
      link: 1,
      focus: 'r1',
    },
    {
      caption: `R2 lowers the TTL to ${String(ttlAt(2))} and delivers the echo request to PC2.`,
      frame: at(2),
      icmp: ECHO_REQUEST,
      ttl: ttlAt(2),
      link: 2,
      focus: 'r2',
    },
    {
      caption: `PC2 answers with an echo reply (type 0, code 0). It swaps the two addresses and starts its own TTL. In this simulation every device uses the TTL of the ping command, 64.`,
      frame: replies[0] ?? null,
      icmp: ECHO_REPLY,
      ttl: 64,
      link: 2,
      focus: 'pc2',
    },
    {
      caption: `The reply crosses R2 and R1, and each lowers its TTL by one, so it reaches PC1 with TTL ${String(back)}. PC1 stops its timer: the time between sending the request and receiving the reply is the round-trip time, ${String(r.rttMs)} ms here (the simulation counts 1 ms for each cable the request crossed).`,
      frame: replies.at(-1) ?? null,
      icmp: ECHO_REPLY,
      ttl: back,
      link: 0,
      focus: 'pc1',
    },
  ];
}

export type TraceStep = {
  ttl: number;
  caption: string;
  /** The address the probe was sent from. */
  probeFrom: string;
  /** The device where the probe ended: the router that dropped it, or the target. */
  diedAt: string;
  rttMs: number;
  answer: { from: string; icmp: IcmpInfo };
};

/**
 * The probes of a traceroute from PC1 to PC2 with TTL 1, 2, 3, one `ipPing`
 * each, stopping at the row where the target answers.
 * @throws RangeError unless `maxTtl` is a whole number from 1 to 30.
 */
export function traceSteps(maxTtl = 3): TraceStep[] {
  if (!Number.isInteger(maxTtl) || maxTtl < 1 || maxTtl > 30) {
    throw new RangeError(
      `traceSteps needs a TTL limit from 1 to 30, got ${String(maxTtl)}`,
    );
  }
  let lan: LanState = emptyLanState();
  const steps: TraceStep[] = [];
  for (let ttl = 1; ttl <= maxTtl; ttl += 1) {
    const r = ipPing(TRACE_NET, lan, 'pc1', TARGET, { ttl });
    lan = r.state;
    const reached = r.outcome === 'ok';
    const from = reached ? TARGET : (r.errorFrom ?? '');
    const diedAt = r.path.at(-1) ?? 'pc1';
    if (!reached && r.outcome !== 'ttl-exceeded') break;
    steps.push({
      ttl,
      caption: reached
        ? `The probe with TTL ${String(ttl)} reaches ${nameOf(diedAt)}. It answers with an echo reply (type 0, code 0) from ${from}.`
        : `The probe with TTL ${String(ttl)} runs out at ${nameOf(diedAt)}, which reports it with a time exceeded message (type 11, code 0) from ${from}.`,
      probeFrom: '192.168.1.10',
      diedAt,
      rttMs: r.rttMs,
      answer: { from, icmp: reached ? ECHO_REPLY : EXPIRED },
    });
    if (reached) break;
  }
  return steps;
}

export type TraceSimStep = {
  caption: string;
  phase: 'intro' | 'out' | 'back' | 'summary';
  ttl: number | null;
  /** The device where the probe of this step ends, when a probe is being followed. */
  diedAt: string | null;
  /** The rows of PC1's table so far, as `1  192.168.1.1  1 ms`. */
  rows: string[];
};

/** The steps of the primary simulation: an intro, two steps for each probe, a summary. */
export function traceSimSteps(): TraceSimStep[] {
  const probes = traceSteps();
  const steps: TraceSimStep[] = [
    {
      caption: `Traceroute sends probes to ${TARGET}. Each probe is an echo request, and each has a TTL one larger than the last. It starts with TTL 1.`,
      phase: 'intro',
      ttl: null,
      diedAt: null,
      rows: [],
    },
  ];
  const rows: string[] = [];
  for (const p of probes) {
    const where = nameOf(p.diedAt);
    const last = p.answer.icmp.type === 0;
    steps.push({
      caption: last
        ? `Probe ${String(p.ttl)}: PC1 sends an echo request with TTL ${String(p.ttl)}. The routers lower it to 1 on the way. It arrives at ${where}, the destination, so ${where} answers instead of passing it on.`
        : `Probe ${String(p.ttl)}: PC1 sends an echo request with TTL ${String(p.ttl)}. It arrives at ${where} with TTL 1. A router must not forward a packet whose TTL is used up, so ${where} drops it.`,
      phase: 'out',
      ttl: p.ttl,
      diedAt: p.diedAt,
      rows: [...rows],
    });
    rows.push(`${String(p.ttl)}  ${p.answer.from}  ${String(p.rttMs)} ms`);
    steps.push({
      caption: last
        ? `${where} sends an echo reply (type 0, code 0) from ${p.answer.from}. PC1 writes row ${String(p.ttl)}: ${p.answer.from}, ${String(p.rttMs)} ms. The destination has answered, so the trace is finished.`
        : `${where} tells PC1 with an ICMP time exceeded message (type 11, code 0), sent from ${p.answer.from}. PC1 writes row ${String(p.ttl)}: ${p.answer.from}, ${String(p.rttMs)} ms.`,
      phase: 'back',
      ttl: p.ttl,
      diedAt: p.diedAt,
      rows: [...rows],
    });
  }
  steps.push({
    caption: `The table is complete: ${String(rows.length)} rows, ${String(rows.length)} addresses. PC1 learned the path R1, R2, PC2 without asking any router for it. The times are the simulation's own: 1 ms for each cable the probe crossed.`,
    phase: 'summary',
    ttl: null,
    diedAt: null,
    rows: [...rows],
  });
  return steps;
}

export type SampleKind =
  'healthy' | 'silent' | 'loop' | 'no-return' | 'no-route';

const SAMPLES: Record<SampleKind, { net: () => typeof TRACE_NET; to: string }> =
  {
    healthy: { net: () => TRACE_NET, to: TARGET },
    silent: { net: () => traceNet({ silentR2: true }), to: TARGET },
    loop: { net: () => traceNet({ loop: true }), to: '172.16.0.9' },
    'no-return': { net: () => traceNet({ brokenReturn: true }), to: TARGET },
    'no-route': { net: () => TRACE_NET, to: '172.16.0.9' },
  };

/** The lines the practice terminal prints for `tracert` or `traceroute` on one of the lesson's networks. */
export function sampleTrace(kind: SampleKind, os: TerminalOs): string[] {
  const s = SAMPLES[kind];
  const command = os === 'windows' ? 'tracert' : 'traceroute';
  return runCommand(s.net(), 'pc1', `${command} ${s.to}`, os).lines;
}

export { readTrace } from './readTrace';
export type { TraceReading } from './readTrace';
export { generateTraceProblem, TRACE_KINDS } from './problems';
export { tryPing } from './tryPing';
export type { TryOptions, TryResult } from './tryPing';
