// Practice problems for lesson 3.3 "VLSM". Pure TypeScript: no React. Split
// from logic.ts to keep files small; logic.ts re-exports it.
import type { Problem, Rng } from '@/labs/practice';
import { hostsToPrefix } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  allocateVlsm,
  type VlsmAllocation,
  type VlsmRequest,
} from '@/netcore/vlsm';

const num = (n: number): string => n.toLocaleString('en-US');
const hostsText = (n: number): string =>
  `${num(n)} ${n === 1 ? 'host' : 'hosts'}`;

// The first four requests of the lesson example, used if a draw never fits.
const FALLBACK: readonly VlsmRequest[] = [
  { name: 'A', hosts: 100 },
  { name: 'B', hosts: 50 },
  { name: 'C', hosts: 25 },
  { name: 'D', hosts: 10 },
];

/** The number of kinds of practice problem. */
export const VLSM_KINDS = 4;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}
const pick = (rng: Rng, n: number): number => Math.floor(unit(rng) * n);

// The last kind made from each random source, so one lab session never asks
// the same kind twice in a row. The same seed gives the same problems.
const lastKind = new WeakMap<Rng, number>();

function chooseKind(rng: Rng): number {
  const last = lastKind.get(rng);
  const kind =
    last === undefined
      ? pick(rng, VLSM_KINDS)
      : (last + 1 + pick(rng, VLSM_KINDS - 1)) % VLSM_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

const parentFor = (rng: Rng, prefix: number): string =>
  `192.168.${String(20 + pick(rng, 200))}.0/${String(prefix)}`;

const NAMES = ['A', 'B', 'C', 'D', 'E'] as const;

function requestsText(requests: readonly VlsmRequest[]): string {
  return requests
    .map((r) => `${r.name} needs ${hostsText(r.hosts)}`)
    .join(', ');
}

function blocksText(allocations: readonly VlsmAllocation[]): string {
  return allocations
    .map((a) => `${a.name} gets ${a.cidr} (${num(a.size)} addresses)`)
    .join('; ');
}

const FIT_POOL = [5, 10, 12, 20, 25, 30, 40, 50, 60, 100] as const;

function drawRequests(rng: Rng, count: number): VlsmRequest[] {
  return Array.from({ length: count }, (_, i) => ({
    name: NAMES[i] ?? 'Z',
    hosts: FIT_POOL[pick(rng, FIT_POOL.length)] ?? 10,
  }));
}

// A request list whose blocks fit the parent, drawn again a few times.
function fittingRequests(rng: Rng, parent: string): VlsmRequest[] {
  for (let tries = 0; tries < 30; tries += 1) {
    const requests = drawRequests(rng, 3 + pick(rng, 3));
    if (allocateVlsm(parent, requests).ok) return requests;
  }
  return [...FALLBACK];
}

const HOST_POOL = [
  2, 5, 6, 10, 12, 14, 20, 25, 30, 31, 50, 60, 62, 63, 100, 120, 126, 127, 200,
  250, 500,
] as const;

function prefixProblem(rng: Rng): Problem {
  const hosts = HOST_POOL[pick(rng, HOST_POOL.length)] ?? 50;
  const answer = hostsToPrefix(hosts);
  const size = 2 ** (32 - answer);
  const bits = 32 - answer;
  return {
    id: `vlsm-prefix-${String(hosts)}`,
    prompt: `A subnet must hold ${hostsText(hosts)}. Which /N is the smallest subnet with room for them? Type N.`,
    answer,
    tolerance: 0,
    explanation: `${num(hosts)} plus 2 is ${num(hosts + 2)}. The smallest power of two that is at least that is ${num(size)}, which is 2 to the power ${String(bits)}, so the subnet has ${String(bits)} host bits and the prefix is /${String(answer)}. It has ${num(size - 2)} usable hosts.`,
    params: { kind: 0, hosts },
  };
}

// Three needs with three different block sizes, listed in a shuffled order.
function secondSubnetProblem(rng: Rng): Problem {
  const parent = parentFor(rng, 24);
  const prefixes = [25, 26, 27, 28, 29];
  const chosen: number[] = [];
  while (chosen.length < 3) {
    const [p] = prefixes.splice(pick(rng, prefixes.length), 1);
    if (p !== undefined) chosen.push(p);
  }
  const needs = chosen.map((p) => {
    const bits = 32 - p;
    const low = 2 ** (bits - 1) - 1;
    const high = 2 ** bits - 2;
    return low + pick(rng, high - low + 1);
  });
  const requests = needs.map((hosts, i) => ({
    name: NAMES[i] ?? 'Z',
    hosts,
  }));
  const result = allocateVlsm(parent, requests);
  const second = result.ok ? result.allocations[1] : undefined;
  if (!result.ok || second === undefined) {
    throw new RangeError('could not draw a plan');
  }
  return {
    id: `vlsm-second-${parent}-${needs.join('-')}`,
    prompt: `The parent network is ${parent}. ${requestsText(requests)}. Place the largest block first, then the next largest, each at the lowest free address. What is the network address of the second block placed? Type it as four numbers with dots.`,
    answer: parseIPv4(second.network) ?? 0,
    tolerance: 0,
    explanation: `Largest first: ${blocksText(result.allocations)}. The second block placed is ${second.name}, and its network address is ${second.network}.`,
    params: { kind: 1, count: 3 },
    answerText: { value: second.network, format: 'ipv4' },
  };
}

function leftOverProblem(rng: Rng): Problem {
  const parent = parentFor(rng, 24);
  const requests = fittingRequests(rng, parent);
  const result = allocateVlsm(parent, requests);
  if (!result.ok) throw new RangeError('could not draw a plan');
  const used = result.allocations.reduce((sum, a) => sum + a.size, 0);
  const variant = pick(rng, 2);
  const blocks = blocksText(result.allocations);
  const base = {
    id: `vlsm-left-${String(variant)}-${parent}-${requests.map((r) => r.hosts).join('-')}`,
    tolerance: 0,
    params: { kind: 2, variant },
  };
  if (variant === 0) {
    return {
      ...base,
      prompt: `The parent network is ${parent} (256 addresses). ${requestsText(requests)}. Plan the blocks largest first. How many addresses of the parent are not inside any subnet block? Type the number.`,
      answer: 256 - used,
      explanation: `${blocks}. The blocks use ${num(used)} addresses, so ${num(256 - used)} of the 256 are left.`,
    };
  }
  return {
    ...base,
    prompt: `The parent network is ${parent}. ${requestsText(requests)}. Plan the blocks largest first. Inside the blocks, how many usable addresses are more than the hosts asked for? Type the number.`,
    answer: result.totalWasted,
    explanation: `${blocks}. Each block has its size minus 2 usable addresses, and the extra over the hosts asked for adds up to ${num(result.totalWasted)}.`,
  };
}

function fitProblem(rng: Rng): Problem {
  const prefix = [24, 25, 26][pick(rng, 3)] ?? 24;
  const parent = parentFor(rng, prefix);
  const requests = drawRequests(rng, 3 + pick(rng, 3));
  const result = allocateVlsm(parent, requests);
  const available = 2 ** (32 - prefix);
  const sizes = requests.map((r) => 2 ** (32 - hostsToPrefix(r.hosts)));
  const needed = sizes.reduce((sum, s) => sum + s, 0);
  const fits = result.ok;
  return {
    id: `vlsm-fit-${parent}-${requests.map((r) => r.hosts).join('-')}`,
    prompt: `Do these subnets fit in ${parent}? ${requestsText(requests)}. Type 1 for yes or 0 for no.`,
    answer: fits ? 1 : 0,
    tolerance: 0,
    explanation: `The blocks are ${sizes.map(num).join(' + ')} = ${num(needed)} addresses, and ${parent} has ${num(available)}. ${fits ? 'The blocks fit, so the answer is 1.' : 'The blocks are too big, so the answer is 0.'}`,
    params: { kind: 3, prefix },
  };
}

/**
 * Practice problems in four kinds: the prefix for a host count, the network
 * address of the second block of a three-subnet plan (text answer), how many
 * addresses are left over or unneeded in a plan, and whether a plan fits (1
 * or 0). One random source never gives the same kind twice in a row. Any
 * random source, even a bad one, gives a valid problem.
 */
export function generateVlsmProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0) return prefixProblem(rng);
  if (kind === 1) return secondSubnetProblem(rng);
  if (kind === 2) return leftOverProblem(rng);
  return fitProblem(rng);
}
