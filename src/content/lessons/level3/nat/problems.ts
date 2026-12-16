// Practice problems for lesson 3.6. Pure TypeScript: no React. Every answer is
// worked out by calling the NAT engine (`natOutbound`, `natInbound`), never by
// a second copy of its port rules.
import type { Problem, Rng } from '@/labs/practice';
import { natInbound, natOutbound } from '@/netcore/nat';
import type { NatEntry } from '@/netcore/nat';
import { OUTSIDE_ADDRESS, SERVER_ADDRESS } from './labNet';
import { PORT_MATH } from './portMath';

/** The number of kinds of practice problem. */
export const NAT_KINDS = 3;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}
const pick = (rng: Rng, n: number): number => Math.floor(unit(rng) * n);

// One lab session never asks the same kind twice in a row.
const lastKind = new WeakMap<Rng, number>();

function chooseKind(rng: Rng): number {
  const last = lastKind.get(rng);
  const kind =
    last === undefined
      ? pick(rng, NAT_KINDS)
      : (last + 1 + pick(rng, NAT_KINDS - 1)) % NAT_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

type Fill = { table: NatEntry[]; ports: number[] };

/**
 * Let `count` different inside connections (one per entry of `inside`) go out
 * through one router whose first free port is `first`, in order. The engine
 * picks every port.
 */
function fill(
  inside: readonly { ip: string; port: number }[],
  first: number,
  proto: 'tcp' | 'udp',
  dstPort: number,
): Fill {
  let table: NatEntry[] = [];
  const ports: number[] = [];
  for (const c of inside) {
    const r = natOutbound(
      table,
      {
        proto,
        srcIp: c.ip,
        srcPort: c.port,
        dstIp: SERVER_ADDRESS,
        dstPort,
      },
      OUTSIDE_ADDRESS,
      0,
      { firstPort: first },
    );
    if (!r.ok) throw new RangeError('the problem has more rows than ports');
    table = r.table;
    ports.push(r.entry.outsidePort);
  }
  return { table, ports };
}

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

function nextPortProblem(rng: Rng): Problem {
  const n = 1 + pick(rng, 20);
  const inside = Array.from({ length: n + 1 }, (_, i) => ({
    ip: `192.168.1.${String(10 + (i % 5))}`,
    port: 40000 + i,
  }));
  const answer = fill(inside, PORT_MATH.first, 'tcp', 443).ports[n] ?? 0;
  return {
    id: `nat-next-${String(n)}`,
    prompt: `A router has the outside address ${OUTSIDE_ADDRESS} and always gives a new connection the lowest free port, starting at ${String(PORT_MATH.first)}. After ${plural(n, 'connection', 'connections')} ${n === 1 ? 'is' : 'are'} open, a new connection starts. Which outside port does it get?`,
    answer,
    tolerance: 0,
    explanation: `The first connection gets ${String(PORT_MATH.first)}, the second ${String(PORT_MATH.first + 1)}, and so on, one port higher each time. With ${plural(n, 'connection', 'connections')} open, the next one is number ${String(n + 1)}, so it gets ${String(PORT_MATH.first)} + ${String(n)} = ${String(answer)}.`,
    params: { kind: 0, connections: n },
  };
}

const RANGES = [
  [PORT_MATH.first, PORT_MATH.last],
  [50000, 50009],
  [50000, 50099],
  [60000, 60049],
  [61000, 61199],
  [49152, 49167],
] as const;

/** How many connections fit in `first` to `last`: the engine is filled until it says no (the full range is PORT_MATH.count). */
function capacity(first: number, last: number): number {
  if (first === PORT_MATH.first && last === PORT_MATH.last) {
    return PORT_MATH.count;
  }
  let table: NatEntry[] = [];
  let count = 0;
  for (;;) {
    const r = natOutbound(
      table,
      {
        proto: 'udp',
        srcIp: '192.168.1.10',
        srcPort: 40000 + count,
        dstIp: SERVER_ADDRESS,
        dstPort: 53,
      },
      OUTSIDE_ADDRESS,
      0,
      { firstPort: first, lastPort: last },
    );
    if (!r.ok) return count;
    table = r.table;
    count += 1;
  }
}

function capacityProblem(rng: Rng): Problem {
  const [first, last] = RANGES[pick(rng, RANGES.length)] ?? RANGES[0];
  const answer = capacity(first, last);
  const full = first === PORT_MATH.first && last === PORT_MATH.last;
  return {
    id: `nat-capacity-${String(first)}-${String(last)}`,
    prompt: `${full ? 'In this simulation, a router gives each connection its own outside port from the dynamic range.' : 'A router gives each connection its own outside port, but it may only use a limited range.'} The ports ${String(first)} to ${String(last)} are available for one outside address and one protocol. How many connections can it hold at the same time?`,
    answer,
    tolerance: 0,
    explanation: `Count both ends: ${String(last)} - ${String(first)} + 1 = ${String(answer)}. Each connection needs its own port, so the router cannot hold more than that. In this simulation a new connection is dropped when no port is left.`,
    params: { kind: 1, first, last },
  };
}

function insideProblem(rng: Rng): Problem {
  const start = PORT_MATH.first + pick(rng, 60) * 10;
  const hosts = [10, 20, 30, 40, 50, 60];
  const inside = [0, 1, 2].map((i) => ({
    ip: `192.168.1.${String(hosts[(pick(rng, 2) + i * 2) % 6] ?? 10)}`,
    port: 50000 + i * 3000 + pick(rng, 3000),
  }));
  const { table, ports } = fill(inside, start, 'tcp', 443);
  const target = pick(rng, 3);
  const arrives = ports[target] ?? start;
  const back = natInbound(
    table,
    {
      proto: 'tcp',
      srcIp: SERVER_ADDRESS,
      srcPort: 443,
      dstIp: OUTSIDE_ADDRESS,
      dstPort: arrives,
    },
    0,
  );
  const answer = back.ok ? back.flow.dstPort : 0;
  const rows = inside
    .map(
      (c, i) =>
        `${c.ip}:${String(c.port)} is shown as ${OUTSIDE_ADDRESS}:${String(ports[i] ?? 0)}`,
    )
    .join('; ');
  const who = back.ok ? back.flow.dstIp : '';
  return {
    id: `nat-inside-${rows}-${String(arrives)}`,
    prompt: `A router's translation table says: ${rows}. All three talk to ${SERVER_ADDRESS}:443. A reply from ${SERVER_ADDRESS}:443 arrives at ${OUTSIDE_ADDRESS}:${String(arrives)}. To which inside port does the router send it? Type the port number.`,
    answer,
    tolerance: 0,
    explanation: `The reply is for outside port ${String(arrives)}. The row for that port belongs to ${who}:${String(answer)}, so the router rewrites the destination to ${who}:${String(answer)} and the reply goes to that computer only.`,
    params: { kind: 2, outside: arrives },
  };
}

/**
 * Practice problems in three kinds: the next outside port after N connections,
 * how many connections a port range holds, and which inside port a reply goes
 * to (read from a printed three-row table). One random source never gives the
 * same kind twice in a row. Any random source, even a bad one, gives a valid
 * problem.
 */
export function generateNatProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0) return nextPortProblem(rng);
  if (kind === 1) return capacityProblem(rng);
  return insideProblem(rng);
}
