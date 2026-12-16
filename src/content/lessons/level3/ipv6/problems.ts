// Practice problems for lesson 3.4 "IPv6". Pure TypeScript: no React. Split
// from logic.ts to keep files small; logic.ts re-exports it. The answers come
// from src/netcore/ipv6.ts, never from numbers typed here.
import type { Problem, Rng } from '@/labs/practice';
import { formatIPv6, ipv6Kind, subnetsInside, type Ipv6 } from '@/netcore/ipv6';

/** The number of kinds of practice problem. */
export const IPV6_KINDS = 4;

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
      ? pick(rng, IPV6_KINDS)
      : (last + 1 + pick(rng, IPV6_KINDS - 1)) % IPV6_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

// Non-zero groups of different lengths, so leading zeros show up when the
// address is written in full.
const GROUPS = [0x1, 0x8, 0xa, 0xff, 0x800, 0x200c, 0x417a, 0xabcd, 0x1234];
const group = (rng: Rng): number => GROUPS[pick(rng, GROUPS.length)] ?? 1;

// The prefixes of the documentation range, so no real address is shown.
function documentationAddress(rng: Rng, zeros: boolean[]): Ipv6 {
  return [0x2001, 0xdb8, ...zeros.map((z) => (z ? 0 : group(rng)))];
}

function shortenProblem(rng: Rng): Problem {
  // Six groups after 2001:db8; a run of 2 to 4 zeros, and sometimes a
  // second, separate zero group that must stay written as 0.
  const zeros = Array.from({ length: 6 }, () => false);
  const length = 2 + pick(rng, 3);
  const start = pick(rng, 6 - length + 1);
  for (let i = start; i < start + length; i += 1) zeros[i] = true;
  if (pick(rng, 2) === 0) {
    const free = zeros
      .map((z, i) => ({ z, i }))
      .filter(
        ({ z, i }) => !z && zeros[i - 1] !== true && zeros[i + 1] !== true,
      );
    const chosen = free[pick(rng, Math.max(1, free.length))];
    if (chosen !== undefined) zeros[chosen.i] = true;
  }
  const address = documentationAddress(rng, zeros);
  const full = formatIPv6(address, 'full');
  const short = formatIPv6(address);
  return {
    id: `ipv6-shorten-${full}`,
    prompt: `Write this address in its short form: ${full}. Drop the leading zeros and use :: once for the longest run of zero groups.`,
    answer: 0,
    tolerance: 0,
    explanation: `Without leading zeros it is ${formatIPv6(address, 'no-compress')}. Then :: replaces the longest run of zero groups, and the first run if two are equally long. The short form is ${short}.`,
    params: { kind: 0 },
    answerText: { value: short, format: 'ipv6' },
  };
}

function zeroCountProblem(rng: Rng): Problem {
  // 1 to 6 written groups, none of them zero, so :: stands for the rest.
  const written = 1 + pick(rng, 6);
  const head = pick(rng, written + 1);
  const offset = pick(rng, GROUPS.length);
  const part = (i: number): number => GROUPS[(offset + i) % GROUPS.length] ?? 1;
  const groups: number[] = [
    ...Array.from({ length: head }, (_, i) => part(i)),
    ...Array.from({ length: 8 - written }, () => 0),
    ...Array.from({ length: written - head }, (_, i) => part(head + i)),
  ];
  const shown = formatIPv6(groups);
  const zeros = 8 - written;
  return {
    id: `ipv6-zeros-${shown}`,
    prompt: `In the address ${shown}, how many groups of zeros does :: stand for? Type the number.`,
    answer: zeros,
    tolerance: 0,
    explanation: `The address writes ${String(written)} ${written === 1 ? 'group' : 'groups'}. A full address has 8, so :: stands for 8 - ${String(written)} = ${String(zeros)} groups of zeros.`,
    params: { kind: 1, written },
  };
}

const KEY =
  '0 = link-local (fe80::/10), 1 = unique local (fc00::/7), 2 = global unicast (2000::/3), 3 = multicast (ff00::/8)';

function typeNumber(a: Ipv6): number {
  const kind = ipv6Kind(a).kind;
  if (kind === 'link-local') return 0;
  if (kind === 'unique-local') return 1;
  return kind === 'multicast' ? 3 : 2;
}

function typeProblem(rng: Rng): Problem {
  const variant = pick(rng, 4);
  const tail = [group(rng), group(rng), group(rng), group(rng)];
  const address: Ipv6 =
    variant === 0
      ? [0xfe80, 0, 0, 0, ...tail]
      : variant === 1
        ? [0xfd00 | pick(rng, 256), group(rng), group(rng), 0, ...tail]
        : variant === 2
          ? [0x2001, 0xdb8, group(rng), group(rng), ...tail]
          : [0xff02, 0, 0, 0, 0, 0, group(rng), group(rng)];
  const shown = formatIPv6(address);
  const answer = typeNumber(address);
  const names = [
    'in fe80::/10, so it is link-local',
    'in fc00::/7, so it is unique local',
    'in 2000::/3, so it is global unicast (2001:db8::/32 is the range kept for documentation)',
    'in ff00::/8, so it is multicast',
  ];
  return {
    id: `ipv6-type-${shown}`,
    prompt: `Look at the address ${shown} and this key: ${KEY}. Which number is its type? Type the number.`,
    answer,
    tolerance: 0,
    explanation: `The address ${shown} is ${names[answer] ?? ''}, so the answer is ${String(answer)}.`,
    params: { kind: 2, variant },
  };
}

function subnetCountProblem(rng: Rng): Problem {
  const outer = pick(rng, 2) === 0 ? 48 : 56;
  const count = subnetsInside(outer, 64);
  return {
    id: `ipv6-subnets-${String(outer)}`,
    prompt: `How many /64 subnets fit inside a /${String(outer)}? Type the number.`,
    answer: Number(count),
    tolerance: 0,
    explanation: `A /64 has ${String(64 - outer)} more network bits than a /${String(outer)}. Each extra bit doubles the number of subnets, so there are 2 to the power ${String(64 - outer)}, which is ${Number(count).toLocaleString('en-US')}.`,
    params: { kind: 3, outer },
  };
}

/**
 * Practice problems in four kinds: shorten a full address (text answer), how
 * many groups of zeros :: stands for, the type of an address from a printed
 * key (0 to 3), and how many /64 subnets fit in a /48 or a /56. One random
 * source never gives the same kind twice in a row. Any random source, even a
 * bad one, gives a valid problem.
 */
export function generateIpv6Problem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0) return shortenProblem(rng);
  if (kind === 1) return zeroCountProblem(rng);
  if (kind === 2) return typeProblem(rng);
  return subnetCountProblem(rng);
}
