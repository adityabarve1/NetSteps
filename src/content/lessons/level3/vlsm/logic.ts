// Pure logic for lesson 3.3 "VLSM". No React. It builds the steps of the
// planning simulation, the address-space bar; the practice problems are in problems.ts. The
// maths itself (block sizes, alignment, the largest-first plan) lives in
// src/netcore/cidr.ts and src/netcore/vlsm.ts; this file only calls it. Odd
// input gives one friendly step or an empty bar, never an exception.
import { hostsToPrefix, parseCidr, prefixToMask } from '@/netcore/cidr';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import {
  allocateVlsm,
  fixedLengthPlan,
  type VlsmAllocation,
  type VlsmRequest,
} from '@/netcore/vlsm';

/** The parent block of the lesson's example plan. */
export const PLAN_PARENT = '192.168.10.0/24';

/** The six needs of the example: four LANs and two router-to-router links. */
export const PLAN_EXAMPLE: readonly VlsmRequest[] = [
  { name: 'A', hosts: 100 },
  { name: 'B', hosts: 50 },
  { name: 'C', hosts: 25 },
  { name: 'D', hosts: 10 },
  { name: 'P1', hosts: 2 },
  { name: 'P2', hosts: 2 },
];

export type PlanStep = {
  caption: string;
  allocations: VlsmAllocation[];
  /** The free blocks that are left, in CIDR form. */
  free: string[];
  /** The name of the subnet placed in this step; null for the summary. */
  focus: string | null;
};

const num = (n: number): string => n.toLocaleString('en-US');
const hostsText = (n: number): string =>
  `${num(n)} ${n === 1 ? 'host' : 'hosts'}`;

function canonicalParent(parent: string): string {
  const p = parseCidr(parent);
  if (p === null) return parent;
  const base = (p.address & prefixToMask(p.prefix)) >>> 0;
  return `${formatIPv4(base)}/${String(p.prefix)}`;
}

function placeCaption(a: VlsmAllocation): string {
  const need = a.hosts + 2;
  const prefix = a.cidr.split('/')[1] ?? '';
  const rounding =
    need === a.size
      ? `${num(need)}, which is already a power of two`
      : `${num(need)}, and the next power of two is ${num(a.size)}`;
  return `Subnet ${a.name} needs ${hostsText(a.hosts)}. ${num(a.hosts)} plus 2 is ${rounding}, so it gets a /${prefix}: ${a.cidr}, from ${a.network} to ${a.broadcast}.`;
}

function summaryCaption(
  parent: string,
  count: number,
  used: number,
  free: string[],
  wasted: number,
  requests: readonly VlsmRequest[],
): string {
  const available = 2 ** (32 - (parseCidr(parent)?.prefix ?? 32));
  const fixed = fixedLengthPlan(parent, requests);
  const left = free.length === 0 ? 'no space' : free.join(' and ');
  const head = `All ${String(count)} subnets fit in ${canonicalParent(parent)}. Their blocks use ${num(used)} of ${num(available)} addresses and leave ${left} free. Inside the blocks, ${num(wasted)} usable addresses are not needed yet.`;
  if (fixed === null) return head;
  const size = 2 ** (32 - fixed.prefix);
  return `${head} With one size for every subnet the largest need would force a /${String(fixed.prefix)} on all ${String(fixed.subnetsNeeded)} of them: ${String(fixed.subnetsNeeded)} blocks of ${num(size)} is ${num(fixed.subnetsNeeded * size)} addresses, and the parent has only ${num(available)}.`;
}

function oneStep(caption: string, free: string[] = []): PlanStep[] {
  return [{ caption, allocations: [], free, focus: null }];
}

/**
 * The steps of the planning simulation: one per request, in the order the
 * plan places them (largest block first; blocks of the same size keep the
 * order they were listed in), then a summary. Each step calls `allocateVlsm`
 * on the first k requests of that order, so the numbers are never typed by
 * hand. A plan that cannot be made, or bad input, gives one explanatory step.
 */
export function planSteps(
  parent: string,
  requests: readonly VlsmRequest[],
): PlanStep[] {
  const full = allocateVlsm(parent, requests);
  if (!full.ok) {
    return oneStep(
      full.reason === 'does-not-fit'
        ? `${full.message} Each need is rounded up to a block of 2, 4, 8 and so on, so the blocks can add up to more than the parent holds.`
        : full.message,
    );
  }
  if (full.allocations.length === 0) {
    return oneStep(
      'No subnets are asked for yet, so the whole parent block is free.',
      full.freeBlocks,
    );
  }
  const blockOf = (r: VlsmRequest): number =>
    2 ** (32 - hostsToPrefix(r.hosts));
  // Array.prototype.sort is stable: equal block sizes keep their listed order.
  const ordered = [...requests].sort((a, b) => blockOf(b) - blockOf(a));
  const steps: PlanStep[] = [];
  for (let k = 1; k <= ordered.length; k += 1) {
    const part = allocateVlsm(parent, ordered.slice(0, k));
    const last = part.ok ? part.allocations[k - 1] : undefined;
    if (!part.ok || last === undefined) break;
    steps.push({
      caption: placeCaption(last),
      allocations: part.allocations,
      free: part.freeBlocks,
      focus: last.name,
    });
  }
  const used = full.allocations.reduce((sum, a) => sum + a.size, 0);
  steps.push({
    caption: summaryCaption(
      parent,
      full.allocations.length,
      used,
      full.freeBlocks,
      full.totalWasted,
      requests,
    ),
    allocations: full.allocations,
    free: full.freeBlocks,
    focus: null,
  });
  return steps;
}

export type BarBlock = {
  cidr: string;
  name: string | null;
  fractionStart: number;
  fraction: number;
};

// The largest aligned blocks that tile [from, to).
function freeRuns(from: number, to: number): { at: number; size: number }[] {
  const runs: { at: number; size: number }[] = [];
  let cursor = from;
  while (cursor < to) {
    let size = 1;
    while (cursor % (size * 2) === 0 && size * 2 <= to - cursor) size *= 2;
    runs.push({ at: cursor, size });
    cursor += size;
  }
  return runs;
}

/**
 * The address-space bar: every allocation and every free block of the parent,
 * in address order, with its place and share of the parent (0 to 1). Free
 * blocks have `name: null`. A bad parent gives an empty bar; allocations that
 * lie outside the parent or overlap an earlier one are skipped.
 */
export function blockBar(
  allocations: readonly VlsmAllocation[],
  parent: string,
): BarBlock[] {
  const p = parseCidr(parent);
  if (p === null) return [];
  const base = (p.address & prefixToMask(p.prefix)) >>> 0;
  const total = 2 ** (32 - p.prefix);
  const items = allocations
    .map((a) => ({ a, network: parseIPv4(a.network) }))
    .flatMap(({ a, network }) =>
      network === null ? [] : [{ a, network, size: a.size }],
    )
    .sort((x, y) => x.network - y.network);
  const bar: BarBlock[] = [];
  const add = (cidr: string, name: string | null, at: number, size: number) => {
    bar.push({
      cidr,
      name,
      fractionStart: (at - base) / total,
      fraction: size / total,
    });
  };
  let cursor = base;
  const gap = (to: number) => {
    for (const run of freeRuns(cursor, to)) {
      add(
        `${formatIPv4(run.at)}/${String(32 - Math.log2(run.size))}`,
        null,
        run.at,
        run.size,
      );
    }
    cursor = to;
  };
  for (const { a, network, size } of items) {
    if (network < cursor || network + size > base + total) continue;
    gap(network);
    add(a.cidr, a.name, network, size);
    cursor = network + size;
  }
  gap(base + total);
  return bar;
}

export { VLSM_KINDS, generateVlsmProblem } from './problems';
