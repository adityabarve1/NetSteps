// Practice problems for lesson 3.8. Pure TypeScript: no React. The printed
// rows and every answer come from `traceRoute` on a chain of two to five
// routers, never from a second copy of the rules.
import type { Problem, Rng } from '@/labs/practice';
import { emptyLanState } from '@/netcore/lan';
import { traceRoute } from '@/netcore/traceroute';
import type { TraceRow } from '@/netcore/traceroute';
import { chainNet, TARGET } from './labNet';

/** The number of kinds of practice problem. */
export const TRACE_KINDS = 3;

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
      ? pick(rng, TRACE_KINDS)
      : (last + 1 + pick(rng, TRACE_KINDS - 1)) % TRACE_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

function rowText(row: TraceRow): string {
  const answer = row.probes.find((p) => p.kind !== 'timeout');
  return `${String(row.ttl)}: ${answer === undefined ? '*' : answer.from}`;
}

/**
 * Practice problems in three kinds, about a printed traceroute from PC1 to
 * 192.168.2.10 across two to five routers, one of which may be silent: how
 * many routers the packet crossed, at which row the destination answered, and
 * which row is silent. One random source never gives the same kind twice in a
 * row. Any random source, even a bad one, gives a valid problem.
 */
export function generateTraceProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  const count = 2 + pick(rng, 4);
  const silentChosen = pick(rng, 2) === 1;
  const silent = kind === 2 || silentChosen ? 1 + pick(rng, count) : 0;
  const net = chainNet(count, silent === 0 ? {} : { silent });
  const result = traceRoute(net, emptyLanState(), 'pc1', TARGET, { probes: 1 });
  const rows = result.rows;
  const printed = rows.map(rowText).join('; ');
  const head = `A traceroute from PC1 to ${TARGET} printed these rows (a star means no answer): ${printed}.`;
  const shared = { kind, count, silent };
  if (kind === 0) {
    return {
      id: `trace-crossed-${String(count)}-${String(silent)}`,
      prompt: `${head} How many routers did the packet cross? Type a number.`,
      answer: rows.length - 1,
      tolerance: 0,
      explanation: `Every row except the last is a router, and the last row is the destination itself: ${String(rows.length)} rows, so ${String(rows.length - 1)} routers. A silent router still forwarded the packet, so it counts.`,
      params: shared,
    };
  }
  if (kind === 1) {
    return {
      id: `trace-reached-${String(count)}-${String(silent)}`,
      prompt: `${head} At which row number did the destination ${TARGET} first answer? Type a number.`,
      answer: rows.length,
      tolerance: 0,
      explanation: `The row whose address is ${TARGET} is the one where the probe was no longer dropped by a router but reached the destination. That is row ${String(rows.length)}.`,
      params: shared,
    };
  }
  return {
    id: `trace-silent-${String(count)}-${String(silent)}`,
    prompt: `${head} Which row number is silent? Type a number.`,
    answer: silent,
    tolerance: 0,
    explanation: `A row of stars is a router that dropped the probe but sent no answer. Row ${String(silent)} has no address, so router ${String(silent)} did not report. The trace still went on, because the routers after it answered.`,
    params: shared,
  };
}
