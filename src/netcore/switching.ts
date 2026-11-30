// Learning switch model. Pure TypeScript: no React, no I/O, never mutates input.
//
// A switch learns "this MAC is reachable through this port" from the SOURCE of
// every frame it sees, then decides what to do with the DESTINATION: forward to
// one port, flood to every other port, or filter (drop) the frame.

import { isMulticast, parseMac, preview } from '@/netcore/mac';

/** IEEE 802.1D's recommended default ageing time, also the common vendor default. */
export const MAC_AGING_SECONDS = 300;

export type MacTableEntry = { mac: string; port: number; learnedAt: number };
/** Sorted by port, then MAC. */
export type MacTable = readonly MacTableEntry[];
export type SwitchDecision = {
  action: 'forward' | 'flood' | 'filter';
  ports: number[];
};
export type LearnResult = 'new' | 'moved' | 'refreshed' | 'not-learned';

export type SwitchFrameInput = {
  table: MacTable;
  src: string;
  dst: string;
  inPort: number;
  ports: readonly number[];
  now: number;
  agingSeconds?: number;
};

function sorted(entries: readonly MacTableEntry[]): MacTable {
  return [...entries].sort(
    (a, b) => a.port - b.port || (a.mac < b.mac ? -1 : a.mac > b.mac ? 1 : 0),
  );
}

function checkNow(now: number, who: string): void {
  if (
    typeof (now as unknown) !== 'number' ||
    !Number.isFinite(now) ||
    now < 0
  ) {
    throw new RangeError(
      `${who} needs a finite time of 0 or more, got ${preview(now)}`,
    );
  }
}

function checkAging(agingSeconds: number, who: string): void {
  if (
    typeof (agingSeconds as unknown) !== 'number' ||
    Number.isNaN(agingSeconds) ||
    agingSeconds <= 0
  ) {
    throw new RangeError(
      `${who} needs agingSeconds above 0, got ${preview(agingSeconds)}`,
    );
  }
}

/**
 * Drop entries that are `agingSeconds` old or older (an entry stays while
 * `now - learnedAt < agingSeconds`).
 * @throws RangeError for a negative or non-finite `now`, or `agingSeconds` <= 0.
 */
export function ageMacTable(
  table: MacTable,
  now: number,
  agingSeconds: number = MAC_AGING_SECONDS,
): MacTable {
  checkNow(now, 'ageMacTable');
  checkAging(agingSeconds, 'ageMacTable');
  return table.filter((e) => now - e.learnedAt < agingSeconds);
}

/**
 * The port a fresh entry for `mac` points at, or null when unknown, aged out
 * or the MAC does not parse.
 * @throws RangeError for a bad `now` or `agingSeconds`.
 */
export function lookupPort(
  table: MacTable,
  mac: string,
  now: number,
  agingSeconds: number = MAC_AGING_SECONDS,
): number | null {
  const parsed = parseMac(mac);
  const fresh = ageMacTable(table, now, agingSeconds);
  if (parsed === null) return null;
  return fresh.find((e) => e.mac === parsed)?.port ?? null;
}

/** Remove every entry learned on `port` (the link went down). */
export function flushPort(table: MacTable, port: number): MacTable {
  return table.filter((e) => e.port !== port);
}

function checkPorts(ports: readonly number[], inPort: number): void {
  const asUnknown: unknown = ports;
  if (!Array.isArray(asUnknown)) {
    throw new RangeError('switchFrame needs a list of ports');
  }
  const seen = new Set<number>();
  for (const p of ports) {
    if (typeof (p as unknown) !== 'number' || !Number.isInteger(p) || p < 1) {
      throw new RangeError(
        `switchFrame ports must be positive integers, got ${preview(p)}`,
      );
    }
    if (seen.has(p)) {
      throw new RangeError(
        `switchFrame ports must not repeat, got ${String(p)} twice`,
      );
    }
    seen.add(p);
  }
  if (!seen.has(inPort)) {
    throw new RangeError(
      `switchFrame inPort ${preview(inPort)} is not one of the ports`,
    );
  }
}

function mustParse(mac: string, who: string): string {
  const parsed = parseMac(mac);
  if (parsed === null) {
    throw new RangeError(
      `switchFrame ${who} needs a valid MAC address, got ${preview(mac)}`,
    );
  }
  return parsed;
}

/**
 * Handle one frame arriving on `inPort`: age the table, learn the source, then
 * decide on the destination. A multicast or broadcast source is never learned.
 * @throws RangeError for an `inPort` not in `ports`, duplicate or non-positive
 *   ports, a negative or non-finite `now`, `agingSeconds` <= 0 or a bad MAC.
 */
export function switchFrame(input: SwitchFrameInput): {
  table: MacTable;
  decision: SwitchDecision;
  learned: LearnResult;
} {
  const { inPort, ports, now } = input;
  const agingSeconds = input.agingSeconds ?? MAC_AGING_SECONDS;
  checkPorts(ports, inPort);
  checkNow(now, 'switchFrame');
  checkAging(agingSeconds, 'switchFrame');
  const src = mustParse(input.src, 'src');
  const dst = mustParse(input.dst, 'dst');

  let table = ageMacTable(input.table, now, agingSeconds);
  let learned: LearnResult = 'not-learned';
  if (!isMulticast(src)) {
    const old = table.find((e) => e.mac === src);
    learned =
      old === undefined ? 'new' : old.port === inPort ? 'refreshed' : 'moved';
    table = sorted([
      ...table.filter((e) => e.mac !== src),
      { mac: src, port: inPort, learnedAt: now },
    ]);
  }

  const others = ports.filter((p) => p !== inPort);
  const known = isMulticast(dst) ? undefined : table.find((e) => e.mac === dst);
  let decision: SwitchDecision;
  if (known === undefined) {
    decision = { action: 'flood', ports: others };
  } else if (known.port === inPort) {
    decision = { action: 'filter', ports: [] };
  } else {
    decision = { action: 'forward', ports: [known.port] };
  }
  return { table, decision, learned };
}
