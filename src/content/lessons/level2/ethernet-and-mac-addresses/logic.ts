// Pure logic for lesson 2.3 "Ethernet and MAC addresses". No React. It decides
// what an adapter does with a frame, builds the steps of the shared-cable
// simulation, reads a MAC address for the try-it and makes practice problems.
import type { Problem, Rng } from '@/labs/practice';
import {
  formatMac,
  isBroadcast,
  isLocallyAdministered,
  isMulticast,
  macForIndex,
  macToBits,
  ouiOf,
  parseMac,
  preview,
} from '@/netcore/mac';

export type Nic = { name: string; mac: string; groups?: string[] };
export type Decision = 'accept' | 'ignore';

function mustParse(value: unknown, what: string): string {
  const parsed = typeof value === 'string' ? parseMac(value) : null;
  if (parsed === null) {
    throw new RangeError(
      `${what} must be a MAC address, got ${preview(value)}`,
    );
  }
  return parsed;
}

/**
 * What a network adapter does with a frame it hears. It accepts a frame sent
 * to its own MAC address, to the broadcast address, or to a multicast address
 * of a group it has joined. Everything else it ignores.
 * @throws RangeError for an unparseable MAC (adapter, group or destination),
 * or an adapter whose own address is a multicast or broadcast address.
 */
export function nicDecision(nic: Nic, frame: { dst: string }): Decision {
  const own = mustParse(nic.mac, 'The adapter address');
  if (isMulticast(own)) {
    throw new RangeError('An adapter’s own address cannot be multicast');
  }
  const groups = (nic.groups ?? []).map((g) => mustParse(g, 'A group address'));
  const dst = mustParse(frame.dst, 'The destination address');
  if (dst === own || isBroadcast(dst)) return 'accept';
  if (isMulticast(dst) && groups.includes(dst)) return 'accept';
  return 'ignore';
}

/** The multicast address PC4 joins in the simulation (mDNS, 224.0.0.251). */
const GROUP = '01:00:5e:00:00:fb';
const BROADCAST = 'ff:ff:ff:ff:ff:ff';

/** The four adapters on the simulated shared cable. */
export const ADAPTERS: readonly Nic[] = [
  { name: 'PC1', mac: macForIndex(1) },
  { name: 'PC2', mac: macForIndex(2) },
  { name: 'PC3', mac: macForIndex(3) },
  { name: 'PC4', mac: macForIndex(4), groups: [GROUP] },
];

export type DeliveryStep = {
  caption: string;
  frame: { from: string; dst: string } | null;
  /** Adapter name to decision. The sender is not listed: it is not listening. */
  decisions: Record<string, Decision>;
};

function decide(from: string, dst: string): Record<string, Decision> {
  const out: Record<string, Decision> = {};
  for (const nic of ADAPTERS) {
    if (nic.name !== from) out[nic.name] = nicDecision(nic, { dst });
  }
  return out;
}

/**
 * The steps of the shared-cable simulation: a unicast frame, a broadcast and a
 * multicast, each shown on the cable and then as every adapter reads it. The
 * decisions always come from `nicDecision`.
 */
export function deliverySteps(): DeliveryStep[] {
  const pc3 = macForIndex(3);
  return [
    {
      caption:
        'Four computers share one cable, like early Ethernet. Each network adapter has its own MAC address. Whatever one adapter sends, all the others can hear.',
      frame: null,
      decisions: {},
    },
    {
      caption: `PC1 sends a frame to ${pc3}, the MAC address of PC3. The signal spreads along the whole cable, so every adapter hears it.`,
      frame: { from: 'PC1', dst: pc3 },
      decisions: {},
    },
    {
      caption:
        'Each adapter reads the destination address at the front of the frame. PC3 sees its own address and accepts the frame. PC2 and PC4 see another address and ignore it.',
      frame: { from: 'PC1', dst: pc3 },
      decisions: decide('PC1', pc3),
    },
    {
      caption: `PC2 sends a frame to ${BROADCAST}, the broadcast address. Every adapter on the cable hears it.`,
      frame: { from: 'PC2', dst: BROADCAST },
      decisions: {},
    },
    {
      caption:
        'The broadcast address means everyone. PC1, PC3 and PC4 all accept the frame, and each passes it up to its software.',
      frame: { from: 'PC2', dst: BROADCAST },
      decisions: decide('PC2', BROADCAST),
    },
    {
      caption: `PC4 has joined a group, so it listens for ${GROUP}. PC3 now sends a frame to that multicast address.`,
      frame: { from: 'PC3', dst: GROUP },
      decisions: {},
    },
    {
      caption:
        'A multicast address names a group. Only PC4 has joined it, so only PC4 accepts the frame. PC1 and PC2 ignore it, even though they heard it.',
      frame: { from: 'PC3', dst: GROUP },
      decisions: decide('PC3', GROUP),
    },
    {
      caption:
        'Summary: an adapter accepts a frame for its own address, for broadcast, and for a group it joined. It ignores the rest. On a shared cable everyone hears every frame, and the MAC address decides who keeps it.',
      frame: null,
      decisions: {},
    },
  ];
}

export type MacReading =
  | {
      ok: true;
      canonical: string;
      oui: string;
      scope: 'unicast' | 'multicast' | 'broadcast';
      admin: 'universal' | 'local';
      firstOctetBits: string;
      styles: Record<'windows' | 'unix' | 'macos' | 'cisco', string>;
    }
  | { ok: false; message: string };

/**
 * Reads a MAC address typed by the learner: scope, who assigned it, the
 * first octet in bits and how each system writes it. Never throws.
 */
export function inspectMac(input: string): MacReading {
  const text = typeof input === 'string' ? input.trim() : '';
  if (text === '') {
    return {
      ok: false,
      message: 'Type a MAC address, such as 00-00-5E-00-53-01.',
    };
  }
  const canonical = parseMac(text);
  if (canonical === null) {
    return {
      ok: false,
      message:
        'That is not a MAC address. It needs six pairs of hex digits (0 to 9 and a to f), joined with hyphens or colons, such as 00-00-5E-00-53-01.',
    };
  }
  return {
    ok: true,
    canonical,
    oui: ouiOf(canonical),
    scope: isBroadcast(canonical)
      ? 'broadcast'
      : isMulticast(canonical)
        ? 'multicast'
        : 'unicast',
    admin: isLocallyAdministered(canonical) ? 'local' : 'universal',
    firstOctetBits: macToBits(canonical).slice(0, 8),
    styles: {
      windows: formatMac(canonical, 'windows'),
      unix: formatMac(canonical, 'unix'),
      macos: formatMac(canonical, 'macos'),
      cisco: formatMac(canonical, 'cisco'),
    },
  };
}

/**
 * Words for a destination address, for the captions under the simulation:
 * a known adapter, someone else, everyone or a group. Never throws.
 */
export function describeDestination(dst: string): string {
  const mac = typeof dst === 'string' ? parseMac(dst) : null;
  if (mac === null) return 'not a valid address';
  if (isBroadcast(mac)) return 'the broadcast address, which means everyone';
  if (isMulticast(mac)) return 'a multicast address, which names a group';
  const owner = ADAPTERS.find((a) => parseMac(a.mac) === mac);
  return owner === undefined
    ? 'the address of another adapter'
    : `the address of ${owner.name}`;
}

/** One sentence that starts with a word: what a reading means. Never throws. */
export function macVerdict(reading: MacReading): string {
  if (!reading.ok) return reading.message;
  if (reading.scope === 'broadcast') {
    return 'Broadcast: every adapter on the local network accepts a frame sent to this address.';
  }
  if (reading.scope === 'multicast') {
    return 'Multicast: only the adapters that joined this group accept a frame sent to this address.';
  }
  return reading.admin === 'local'
    ? 'Unicast, set by software: a frame to this address is for one adapter. It is a locally administered address, like the random addresses phones and laptops use on Wi-Fi.'
    : 'Unicast, set by the maker: a frame to this address is for one adapter, and the first three octets name the organisation that was given the block.';
}

/**
 * True when `typed` is the same MAC address as `expected`, in any notation.
 * An empty or invalid answer, or an invalid expected address, never matches.
 */
export function macMatches(typed: string, expected: string): boolean {
  if (typeof typed !== 'string' || typeof expected !== 'string') return false;
  const a = parseMac(typed.trim());
  const b = parseMac(expected.trim());
  return a !== null && b !== null && a === b;
}

/** How many kinds of practice problem there are. */
export const MAC_PROBLEM_KINDS = 3;

// A random number in [0, 1) that is never NaN, negative or 1.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}

const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/**
 * Practice problems about one octet (`params.value`, 1 to 255), in three kinds
 * (`params.kind`): 0 hex to decimal, 1 hex to 8 bits (a text answer), 2 the
 * address type from the last bit (0 unicast, 1 multicast). Any generator,
 * even a bad one, gives a valid problem.
 */
export function generateMacProblem(rng: Rng): Problem {
  const kind = Math.floor(unit(rng) * MAC_PROBLEM_KINDS);
  const value = 1 + Math.floor(unit(rng) * 255);
  const hex = hex2(value);
  const bits = value.toString(2).padStart(8, '0');
  const params = { kind, value };
  const [hi, lo] = [hex.charAt(0), hex.charAt(1)];
  const digit = (c: string) => String(parseInt(c, 16));

  if (kind === 1) {
    return {
      id: `mac-bits-${hex}`,
      prompt: `A MAC address starts with the octet ${hex} (hexadecimal). Write that octet as 8 bits, including any leading zeros.`,
      answer: value,
      tolerance: 0,
      explanation: `Each hex digit is 4 bits. ${hi} is ${digit(hi)}, which is ${parseInt(hi, 16).toString(2).padStart(4, '0')}. ${lo} is ${digit(lo)}, which is ${parseInt(lo, 16).toString(2).padStart(4, '0')}. Together: ${bits}.`,
      params,
      answerText: { value: bits, format: 'bits' },
    };
  }

  if (kind === 2) {
    const last = value & 1;
    return {
      id: `mac-type-${hex}`,
      prompt: `A MAC address starts with the octet ${hex} (hexadecimal). Is the address unicast or multicast? Look at the last bit of that octet. Type 0 for unicast or 1 for multicast.`,
      answer: last,
      tolerance: 0,
      explanation: `${hex} is ${bits} in binary. The last bit is the I/G bit, and here it is ${String(last)}. A 0 means unicast and a 1 means multicast, so the answer is ${String(last)}.`,
      params,
    };
  }

  return {
    id: `mac-dec-${hex}`,
    prompt: `What is the hexadecimal octet ${hex} in decimal?`,
    answer: value,
    tolerance: 0,
    explanation: `The first digit counts sixteens and the second counts ones. ${hi} is ${digit(hi)} and ${lo} is ${digit(lo)}, so ${digit(hi)} × 16 + ${digit(lo)} = ${String(value)}.`,
    params,
  };
}
