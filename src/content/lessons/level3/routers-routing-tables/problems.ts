// Practice problems for lesson 3.5. Pure TypeScript: no React. The answers
// come from `lookupRoute` and `sortForDisplay`, never from a second
// implementation of longest-prefix match.
import type { Problem, Rng } from '@/labs/practice';
import { prefixToMask } from '@/netcore/cidr';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import {
  lookupRoute,
  sortForDisplay,
  type RouteEntry,
} from '@/netcore/routing';

/** The number of kinds of practice problem. */
export const ROUTE_KINDS = 3;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}
const pick = (rng: Rng, n: number): number => Math.floor(unit(rng) * n);

// One lab session never asks the same kind twice in a row; the same seed
// gives the same problems.
const lastKind = new WeakMap<Rng, number>();

function chooseKind(rng: Rng): number {
  const last = lastKind.get(rng);
  const kind =
    last === undefined
      ? pick(rng, ROUTE_KINDS)
      : (last + 1 + pick(rng, ROUTE_KINDS - 1)) % ROUTE_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

const NESTED = [8, 16, 24] as const;
const OTHER = ['172.16', '192.168'] as const;

const network = (ip: number, prefix: number): number =>
  (ip & prefixToMask(prefix)) >>> 0;

function entry(dest: number, prefix: number, hop: number): RouteEntry {
  return {
    dest,
    prefix,
    nextHop: parseIPv4(`192.168.1.${String(hop)}`),
    port: 1,
    source: 'static',
    metric: 1,
  };
}

type Table = { rows: RouteEntry[]; target: number };

/**
 * A table of 4 to 6 rows for a packet to 10.a.b.c. `matches` of the three
 * nested prefixes (/8, /16, /24) contain the packet, `withDefault` adds a
 * default route, and rows elsewhere (172.16 and 192.168 networks) fill the
 * table up to at least four rows. Printed longest prefix first.
 */
function drawTable(rng: Rng, matches: number, withDefault: boolean): Table {
  const target =
    parseIPv4(
      `10.${String(1 + pick(rng, 200))}.${String(1 + pick(rng, 200))}.${String(2 + pick(rng, 240))}`,
    ) ?? 0;
  const chosen = [...NESTED];
  while (chosen.length > matches) chosen.splice(pick(rng, chosen.length), 1);
  const raw: { dest: number; prefix: number }[] = chosen.map((p) => ({
    dest: network(target, p),
    prefix: p,
  }));
  if (withDefault) raw.push({ dest: 0, prefix: 0 });
  const want = Math.max(4, raw.length) + pick(rng, 7 - Math.max(4, raw.length));
  // The attempt number is part of every filler, so even a random source that
  // always answers the same still fills the table (and the loop ends).
  for (let attempt = 0; raw.length < want; attempt += 1) {
    const base = OTHER[pick(rng, OTHER.length)] ?? '172.16';
    const third = (pick(rng, 200) + attempt) % 200;
    const prefix = [16, 24][pick(rng, 2)] ?? 24;
    const text =
      base === '172.16'
        ? `172.${String(16 + (third % 16))}.${String(third)}.0`
        : `192.168.${String(third)}.0`;
    const dest = network(parseIPv4(text) ?? 0, prefix);
    if (!raw.some((r) => r.dest === dest && r.prefix === prefix)) {
      raw.push({ dest, prefix });
    }
  }
  const rows = sortForDisplay(
    raw.map((r, i) => entry(r.dest, r.prefix, 2 + i)),
  );
  return { rows, target };
}

const rowText = (r: RouteEntry, i: number): string =>
  `Row ${String(i + 1)}: ${formatIPv4(r.dest)}/${String(r.prefix)} via ${formatIPv4(r.nextHop ?? 0)}`;

function tableText(rows: readonly RouteEntry[]): string {
  return `A router has this routing table, numbered in the order printed (longest prefix first). ${rows.map(rowText).join('; ')}.`;
}

function explain(rows: readonly RouteEntry[], target: number): string {
  const best = lookupRoute(rows, target);
  const ip = formatIPv4(target);
  const matching = rows
    .map((r, i) => ({ r, n: i + 1 }))
    .filter(({ r }) => lookupRoute([r], target) !== null)
    .map(({ r, n }) => `row ${String(n)} (/${String(r.prefix)})`);
  if (best === null) {
    return `No row matches ${ip}, and there is no default route, so the router drops the packet.`;
  }
  return `The rows that contain ${ip} are ${matching.join(', ')}. The longest prefix wins, which is ${formatIPv4(best.dest)}/${String(best.prefix)} via ${formatIPv4(best.nextHop ?? 0)}.`;
}

function rowProblem(rng: Rng): Problem {
  const matches = pick(rng, 4);
  const { rows, target } = drawTable(rng, matches, pick(rng, 2) === 0);
  const best = lookupRoute(rows, target);
  const answer = best === null ? 0 : rows.indexOf(best) + 1;
  return {
    id: `route-row-${String(target)}-${rows.map(rowText).join('|')}`,
    prompt: `${tableText(rows)} A packet for ${formatIPv4(target)} arrives. Which row does the router use? Type the row number, or 0 if no row matches.`,
    answer,
    tolerance: 0,
    explanation: explain(rows, target),
    params: { kind: 0, rows: rows.length },
  };
}

function nextHopProblem(rng: Rng): Problem {
  const { rows, target } = drawTable(rng, 1 + pick(rng, 3), pick(rng, 2) === 0);
  const best = lookupRoute(rows, target);
  const hop = best?.nextHop ?? 0;
  return {
    id: `route-hop-${String(target)}-${rows.map(rowText).join('|')}`,
    prompt: `${tableText(rows)} A packet for ${formatIPv4(target)} arrives. To which next hop does the router send it? Type the address with dots.`,
    answer: hop,
    tolerance: 0,
    explanation: explain(rows, target),
    params: { kind: 1, rows: rows.length },
    answerText: { value: formatIPv4(hop), format: 'ipv4' },
  };
}

function forwardProblem(rng: Rng): Problem {
  const drop = pick(rng, 2) === 0;
  const { rows, target } = drawTable(
    rng,
    drop ? 0 : pick(rng, 4),
    drop ? false : pick(rng, 2) === 0,
  );
  const best = lookupRoute(rows, target);
  return {
    id: `route-fwd-${String(target)}-${rows.map(rowText).join('|')}`,
    prompt: `${tableText(rows)} A packet for ${formatIPv4(target)} arrives. Is it forwarded or dropped? Type 1 for forwarded or 0 for dropped.`,
    answer: best === null ? 0 : 1,
    tolerance: 0,
    explanation: explain(rows, target),
    params: { kind: 2, rows: rows.length },
  };
}

/**
 * Practice problems in three kinds: which printed row a packet uses (0 when
 * none), which next hop it goes to (an address), and whether it is forwarded
 * or dropped (1 or 0). Tables have 4 to 6 rows with overlapping prefixes. One
 * random source never gives the same kind twice in a row. Any random source,
 * even a bad one, gives a valid problem.
 */
export function generateRouteProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0) return rowProblem(rng);
  if (kind === 1) return nextHopProblem(rng);
  return forwardProblem(rng);
}
