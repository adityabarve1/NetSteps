// Pure logic for lesson 3.1 "IPv4". No React. It splits an address into bits,
// builds the steps of the bit simulation, describes what an address is for and
// makes practice problems. Address maths lives in src/netcore (ipv4.ts and
// cidr.ts); this file only uses it. A text that is not an address gives null
// or a friendly step. Only toggleBit throws, a RangeError for a bad index.
import type { Problem, Rng } from '@/labs/practice';
import {
  classifyIPv4,
  classicalClass,
  subnetInfo,
  type AddressKind,
} from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';

/** The address of the simulation. */
export const SIM_ADDRESS = '192.168.1.10';

/** The size of the IPv4 address space, and the three private blocks together. */
export const ADDRESS_SPACE = {
  total: 2 ** 32,
  privateTotal: 17891328,
} as const;

const PLACES = [128, 64, 32, 16, 8, 4, 2, 1] as const;

export type OctetBits = { decimal: number; bits: string };

/**
 * The four octets of an address as numbers and as 8 bits each, and all 32 bits
 * together. `null` when the text is not a dotted quad.
 */
export function addressBits(
  ip: string,
): { octets: OctetBits[]; bits32: string } | null {
  const n = parseIPv4(ip);
  if (n === null) return null;
  const bits32 = n.toString(2).padStart(32, '0');
  const octets = [0, 1, 2, 3].map((k) => {
    const bits = bits32.slice(k * 8, k * 8 + 8);
    return { decimal: parseInt(bits, 2), bits };
  });
  return { octets, bits32 };
}

/** The dotted quad for exactly 32 characters of 0 and 1, else `null`. */
export function bitsToAddress(bits: string): string | null {
  if (typeof (bits as unknown) !== 'string' || !/^[01]{32}$/.test(bits)) {
    return null;
  }
  return [0, 1, 2, 3]
    .map((k) => String(parseInt(bits.slice(k * 8, k * 8 + 8), 2)))
    .join('.');
}

/**
 * The address with one bit flipped. Bit 0 is the leftmost, bit 31 the
 * rightmost. Text that is not an address comes back unchanged.
 * @throws RangeError when `index` is not a whole number from 0 to 31.
 */
export function toggleBit(ip: string, index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 31) {
    throw new RangeError(`bit index must be 0 to 31, got ${String(index)}`);
  }
  const parts = addressBits(ip);
  if (parts === null) return ip;
  const flipped = parts.bits32
    .split('')
    .map((b, i) => (i === index ? (b === '1' ? '0' : '1') : b))
    .join('');
  return bitsToAddress(flipped) ?? ip;
}

const KIND_LABEL: Record<AddressKind['kind'], string> = {
  'this-network': 'This network',
  private: 'Private',
  'shared-address-space': 'Shared address space',
  loopback: 'Loopback',
  'link-local': 'Link-local',
  'ietf-protocol': 'IETF protocol assignments',
  documentation: 'Documentation',
  benchmarking: 'Benchmarking',
  multicast: 'Multicast',
  reserved: 'Reserved',
  'limited-broadcast': 'Limited broadcast',
  public: 'Public',
};

export type AddressDescription = {
  cidr: AddressKind;
  classical: 'A' | 'B' | 'C' | 'D' | 'E';
  /** For example "Private (RFC 1918)" or "Public". */
  scopeText: string;
};

/** What an address is for. `null` when the text is not an address. */
export function describeAddress(ip: string): AddressDescription | null {
  const cidr = classifyIPv4(ip);
  const classical = classicalClass(ip);
  if (cidr === null || classical === null) return null;
  const label = KIND_LABEL[cidr.kind];
  return {
    cidr,
    classical,
    scopeText: cidr.rfc === '' ? label : `${label} (${cidr.rfc})`,
  };
}

/** Adds up the places of 8 bits, for example `128 + 64 = 192`. */
export function octetWorking(bits: string): string {
  if (typeof (bits as unknown) !== 'string' || !/^[01]{8}$/.test(bits)) {
    return 'not 8 bits';
  }
  const set = PLACES.filter((_, i) => bits[i] === '1');
  const total = set.reduce((a, b) => a + b, 0);
  if (set.length === 0) return 'no place is set, so 0';
  if (set.length === 1) {
    return `only the ${String(set[0])} place is set, so ${String(total)}`;
  }
  return `${set.join(' + ')} = ${String(total)}`;
}

export type BitsStep = {
  caption: string;
  phase: 'bits' | 'groups' | 'octet' | 'dotted' | 'kind';
  /** The octet being converted (0 to 3), else null. */
  octet: number | null;
  /** How many octets are already shown as a decimal number. */
  decimals: number;
};

/**
 * The steps of the bit simulation: 32 bits, four octets, each octet in
 * decimal, the dotted quad and what kind of address it is. A text that is not
 * an address gives one friendly step.
 */
export function bitsSteps(ip: string = SIM_ADDRESS): BitsStep[] {
  const parts = addressBits(ip);
  const described = describeAddress(ip);
  if (parts === null || described === null) {
    const shown = typeof ip === 'string' ? ip.slice(0, 20) : '';
    return [
      {
        caption: `"${shown}" is not an IPv4 address. An IPv4 address is four numbers from 0 to 255 with dots between them.`,
        phase: 'bits',
        octet: null,
        decimals: 0,
      },
    ];
  }
  const octetSteps: BitsStep[] = parts.octets.map((o, k) => ({
    caption: `Octet ${String(k + 1)} is ${o.bits}: ${octetWorking(o.bits)}.`,
    phase: 'octet',
    octet: k,
    decimals: k + 1,
  }));
  return [
    {
      caption: `Here is the address ${ip} the way a computer stores it: 32 bits, each one a 0 or a 1.`,
      phase: 'bits',
      octet: null,
      decimals: 0,
    },
    {
      caption:
        'Cut the 32 bits into four groups of 8. Each group of 8 bits is called an octet.',
      phase: 'groups',
      octet: null,
      decimals: 0,
    },
    ...octetSteps,
    {
      caption: `Write the four numbers with a dot between them: ${ip}. This is dotted decimal. The computer still works with the 32 bits.`,
      phase: 'dotted',
      octet: null,
      decimals: 4,
    },
    {
      caption: `Last, check the list of special ranges. ${ip} falls in this group: ${described.scopeText}.`,
      phase: 'kind',
      octet: null,
      decimals: 4,
    },
  ];
}

/** The dotted quad written so far, for the line under the picture. */
export function writtenSoFar(step: BitsStep, ip: string = SIM_ADDRESS): string {
  const octets = addressBits(ip)?.octets ?? [];
  if (step.decimals === 0 || octets.length === 0) {
    return 'Nothing is written in decimal yet.';
  }
  const text = octets
    .slice(0, step.decimals)
    .map((o) => String(o.decimal))
    .join('.');
  return `Written so far: ${text}${step.decimals < 4 ? '.' : ''}`;
}

// ---- Practice problems -------------------------------------------------

/** The number of kinds of practice problem. */
export const PROBLEM_KINDS = 4;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}

const pick = (rng: Rng, n: number) => Math.floor(unit(rng) * n);
const from = <T>(rng: Rng, items: readonly T[], fallback: T): T =>
  items[pick(rng, items.length)] ?? fallback;

function randomAddress(rng: Rng): string {
  return [
    1 + pick(rng, 254),
    pick(rng, 256),
    pick(rng, 256),
    1 + pick(rng, 254),
  ]
    .map(String)
    .join('.');
}

const ORDINAL = ['first', 'second', 'third', 'fourth'] as const;

function octetToBits(rng: Rng): Problem {
  const ip = randomAddress(rng);
  const which = pick(rng, 4);
  const octet = addressBits(ip)?.octets[which];
  const value = octet?.decimal ?? 0;
  const bits = octet?.bits ?? '00000000';
  return {
    id: `ipv4-bits-${ip}-${String(which + 1)}`,
    prompt: `Look at octet number ${String(which + 1)} of ${ip} in binary. Write that octet as 8 bits, including leading zeros.`,
    answer: value,
    tolerance: 0,
    explanation: `The ${ORDINAL[which] ?? 'first'} octet is ${String(value)}. The 8 places are worth 128, 64, 32, 16, 8, 4, 2 and 1, and ${String(value)} is ${octetWorking(bits)}. So the bits are ${bits}.`,
    params: { kind: 0, value, octet: which + 1 },
    answerText: { value: bits, format: 'bits' },
  };
}

function bitsToDecimal(rng: Rng): Problem {
  const value = 1 + pick(rng, 255);
  const bits = value.toString(2).padStart(8, '0');
  return {
    id: `ipv4-decimal-${bits}`,
    prompt: `Convert the octet ${bits} to decimal. Type the number.`,
    answer: value,
    tolerance: 0,
    explanation: `The places from the left are worth 128, 64, 32, 16, 8, 4, 2 and 1. For ${bits}: ${octetWorking(bits)}. The answer is ${String(value)}.`,
    params: { kind: 1, value },
  };
}

// A fixed bank. The right answer always comes from classifyIPv4, never from
// the list a bank entry sits in. 100.64.0.0/10 is left out on purpose: it is
// neither private nor public in the way a beginner expects.
const BANK = [
  '10.20.30.40',
  '172.20.5.9',
  '192.168.4.200',
  '172.31.0.1',
  '10.255.0.1',
  '172.32.0.1',
  '192.169.1.1',
  '100.128.0.1',
  '172.15.255.254',
  '11.0.0.1',
  '127.0.0.1',
  '169.254.10.1',
  '224.0.0.1',
  '203.0.113.9',
  '0.0.0.0',
  '255.255.255.255',
  '240.0.0.1',
] as const;
const SCOPE_CODE = { private: 0, public: 1, special: 2 } as const;

function privateOrPublic(rng: Rng): Problem {
  const ip = from(rng, BANK, '10.20.30.40');
  const kind = classifyIPv4(ip);
  const scope = kind?.scope ?? 'special';
  const label = describeAddress(ip)?.scopeText ?? 'Public';
  const why =
    scope === 'public'
      ? `${ip} is not in any private or special range, so it is public.`
      : `${ip} is inside ${kind?.range ?? ''} (${kind?.rfc ?? ''}): ${label}. ${scope === 'private' ? 'That is a private range.' : 'That range has a special job, so it is not an ordinary public or private address.'}`;
  return {
    id: `ipv4-scope-${ip}`,
    prompt: `Is ${ip} a private address (type 0), a public address (type 1) or a special-purpose address (type 2)? Type 0, 1 or 2.`,
    answer: SCOPE_CODE[scope],
    tolerance: 0,
    explanation: why,
    params: { kind: 2, scope: SCOPE_CODE[scope] },
  };
}

const BLOCKS = [
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '192.0.2.0/24',
  '198.51.100.0/24',
  '203.0.113.0/24',
] as const;

function countAddresses(rng: Rng): Problem {
  const block = from(rng, BLOCKS, '192.168.0.0/16');
  const info = subnetInfo(block);
  const total = info?.totalAddresses ?? 0;
  const host = info?.hostBits ?? 0;
  return {
    id: `ipv4-count-${block}`,
    prompt: `How many addresses are in ${block}? Type the number without commas.`,
    answer: total,
    tolerance: 0,
    explanation: `The number after the slash says how many bits at the start stay fixed. The other ${String(host)} bits can be anything, so there are 2 to the power ${String(host)} = ${String(total)} addresses.`,
    params: { kind: 3, value: total },
  };
}

/**
 * Practice problems in four kinds: one octet to 8 bits (text answer), 8 bits
 * to decimal, private, public or special (0, 1 or 2) and the number of
 * addresses in a block. Any random source, even a bad one, gives a valid
 * problem. The same seed gives the same problem.
 */
export function generateIpv4Problem(rng: Rng): Problem {
  const kind = pick(rng, PROBLEM_KINDS);
  if (kind === 0) return octetToBits(rng);
  if (kind === 1) return bitsToDecimal(rng);
  if (kind === 2) return privateOrPublic(rng);
  return countAddresses(rng);
}
