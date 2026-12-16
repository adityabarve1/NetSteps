// Reads the text that the practice terminal's `tracert` and `traceroute` print.
// Pure TypeScript: no React.
import { parseIPv4 } from '@/netcore/ipv4';

export type TraceReading = {
  hops: number;
  firstSilent: number | null;
  stoppedAt: string | null;
  reached: boolean;
};

const QUAD = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
const MAX_LINES = 1000;
const MAX_LINE = 300;
const NOTHING: TraceReading = {
  hops: 0,
  firstSilent: null,
  stoppedAt: null,
  reached: false,
};

type Row = { n: number; address: string | null; refused: boolean };

function targetOf(line: string): string | null {
  const win = /^Tracing route to (\S+)(?: \[(\S+)\])?/.exec(line);
  if (win !== null) return win[2] ?? win[1] ?? null;
  const unix = /^traceroute to (\S+) \(/.exec(line);
  return unix?.[1] ?? null;
}

function rowOf(line: string): Row | null {
  const m = /^\s*(\d{1,3})\s+(\S.*)$/.exec(line);
  if (m === null) return null;
  const n = Number(m[1]);
  const rest = m[2] ?? '';
  const found = (rest.match(QUAD) ?? []).filter((a) => parseIPv4(a) !== null);
  if (found.length === 0 && !rest.includes('*')) return null;
  if (n < 1 || n > 255) return null;
  return {
    n,
    address: found[0] ?? null,
    refused: /reports: Destination|!H|!N|!P|!X/.test(rest),
  };
}

/**
 * Reads the text of the practice terminal's `tracert` or `traceroute`: how many
 * rows it has, the first row where no router answered, the last address that
 * answered when the target did not, and whether the target answered. Lines it
 * cannot read are ignored, and anything that is not an array of text gives
 * zero hops. It never throws.
 */
export function readTrace(lines: string[]): TraceReading {
  if (!Array.isArray(lines)) return NOTHING;
  let target: string | null = null;
  const rows = new Map<number, Row>();
  for (const raw of (lines as unknown[]).slice(0, MAX_LINES)) {
    if (typeof raw !== 'string') continue;
    const line = raw.slice(0, MAX_LINE);
    target ??= targetOf(line);
    const row = rowOf(line);
    if (row !== null && !rows.has(row.n)) rows.set(row.n, row);
  }
  const ordered = [...rows.values()].sort((a, b) => a.n - b.n);
  const last = ordered.at(-1);
  if (last === undefined) return NOTHING;
  const reached = target !== null && last.address === target && !last.refused;
  const answered = [...ordered].reverse().find((r) => r.address !== null);
  return {
    hops: ordered.length,
    firstSilent: ordered.find((r) => r.address === null)?.n ?? null,
    stoppedAt: reached ? null : (answered?.address ?? null),
    reached,
  };
}
