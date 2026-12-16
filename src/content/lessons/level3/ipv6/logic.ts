// Pure logic for lesson 3.4 "IPv6". No React. It builds the steps of the
// shortening simulation and of the expand and EUI-64 walk-throughs, the
// friendly description of a typed address and the IPv4 against IPv6 table. The
// address maths itself (parsing, RFC 5952 writing, kinds, EUI-64) lives in
// src/netcore/ipv6.ts; this file only calls it. Practice problems are in
// problems.ts. Odd input gives null or a friendly message, never an exception.
import { parseMac } from '@/netcore/mac';
import {
  eui64FromMac,
  formatIPv6,
  ipv6Kind,
  linkLocalFromMac,
  networkOf,
  parseIPv6,
  type Ipv6,
} from '@/netcore/ipv6';

/** The address the primary simulation shortens, written in full. */
export const FULL_EXAMPLE = '2001:0db8:0000:0000:0008:0800:200c:417a';

export type TextStep = {
  caption: string;
  text: string;
  /** [start, end) characters of `text` to mark, or null. */
  highlight: [number, number] | null;
};

// How many 16-bit groups a piece of text between colons writes. A dotted
// IPv4 tail is two groups.
function countGroups(side: string): number {
  if (side === '') return 0;
  return side
    .split(':')
    .reduce((n, part) => n + (part.includes('.') ? 2 : 1), 0);
}

// The zero run that RFC 5952 writes as "::", read back from the short form:
// where it starts (in groups) and how many groups it covers. null: none.
function compressedRun(
  short: string,
): { start: number; length: number } | null {
  const gap = short.indexOf('::');
  if (gap < 0) return null;
  const head = countGroups(short.slice(0, gap));
  const tail = countGroups(short.slice(gap + 2));
  return { start: head, length: 8 - head - tail };
}

// Character range of groups [from, to) inside "a:b:c:..." written with
// `width` characters per group (null: each group has its own length).
function groupRange(
  groups: readonly string[],
  from: number,
  to: number,
): [number, number] {
  const start = groups.slice(0, from).reduce((n, g) => n + g.length + 1, 0);
  const end = groups
    .slice(0, to)
    .reduce((n, g, i) => n + g.length + (i < to - 1 ? 1 : 0), 0);
  return [start, end];
}

// Every run of two or more zero groups, in order.
function zeroRuns(a: Ipv6): { start: number; length: number }[] {
  const runs: { start: number; length: number }[] = [];
  let start = -1;
  for (let i = 0; i <= 8; i += 1) {
    if (i < 8 && a[i] === 0) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      if (i - start >= 2) runs.push({ start, length: i - start });
      start = -1;
    }
  }
  return runs;
}

/**
 * The steps that turn an address into its short RFC 5952 form: the full
 * eight groups, no leading zeros, find the zero run, put "::" in its place,
 * the result. `null` when `input` is not an address.
 */
export function shortenSteps(input: string): TextStep[] | null {
  const parsed = parseIPv6(input);
  if (parsed === null) return null;
  const full = formatIPv6(parsed, 'full');
  const plain = formatIPv6(parsed, 'no-compress');
  const short = formatIPv6(parsed);
  const plainGroups = plain.split(':');
  const run = compressedRun(short);
  const runs = zeroRuns(parsed);
  const longest = Math.max(0, ...runs.map((r) => r.length));
  const tied = runs.filter((r) => r.length === longest).length > 1;
  const single = parsed.filter((g) => g === 0).length > 0 && run === null;
  const steps: TextStep[] = [
    {
      caption: `The address with all eight groups written out, four digits each: ${full}.`,
      text: full,
      highlight: null,
    },
    {
      caption:
        'Rule 1: drop the leading zeros of every group. A group that is all zeros keeps one 0, and the letters a to f stay lower case.',
      text: plain,
      highlight: null,
    },
  ];
  if (run === null) {
    steps.push({
      caption: single
        ? 'Rule 2: look for a run of two or more groups that are all zeros. There is only a single zero group, and :: is never used for a single group, so nothing is replaced.'
        : 'Rule 2: look for a run of two or more groups that are all zeros. No run of zero groups is here, so nothing is replaced.',
      text: plain,
      highlight: null,
    });
    steps.push({
      caption: 'No :: can be used, so this is already the short form.',
      text: short,
      highlight: null,
    });
  } else {
    steps.push({
      caption: tied
        ? `Rule 2: look for the longest run of zero groups. There are two runs of the same length, so the first one is the one to shorten: ${String(run.length)} groups.`
        : `Rule 2: look for the longest run of zero groups. Here it is ${String(run.length)} groups in a row.`,
      text: plain,
      highlight: groupRange(plainGroups, run.start, run.start + run.length),
    });
    const at = short.indexOf('::');
    steps.push({
      caption: `Rule 3: write :: in place of that run. It stands for the ${String(run.length)} groups of zeros that were removed. :: may be used only once in an address.`,
      text: short,
      highlight: [at, at + 2],
    });
  }
  if (run !== null) {
    steps.push({
      caption: `The short form, as RFC 5952 writes it: ${short}.`,
      text: short,
      highlight: null,
    });
  }
  return steps;
}

/**
 * The reverse walk: find the "::", count the groups that are written, fill in
 * the missing groups of zeros, then pad every group to four digits. `null`
 * when `input` is not an address.
 */
export function expandSteps(input: string): TextStep[] | null {
  const parsed = parseIPv6(input);
  if (parsed === null) return null;
  const plain = formatIPv6(parsed, 'no-compress');
  const full = formatIPv6(parsed, 'full');
  const gap = input.indexOf('::');
  const first: TextStep = {
    caption: `The address as it was written: ${input}.`,
    text: input,
    highlight: null,
  };
  const second: TextStep =
    gap < 0
      ? {
          caption:
            'This address has no :: in it, so every group is written. Nothing has to be filled in.',
          text: input,
          highlight: null,
        }
      : (() => {
          const written =
            countGroups(input.slice(0, gap)) +
            countGroups(input.slice(gap + 2));
          return {
            caption: `Count the groups that are written: ${String(written)} groups. An address has 8, so :: stands for ${String(8 - written)} ${8 - written === 1 ? 'group' : 'groups'} of zeros.`,
            text: input,
            highlight: [gap, gap + 2] as [number, number],
          };
        })();
  return [
    first,
    second,
    {
      caption:
        'Write the missing groups as 0, so that all eight groups are there.',
      text: plain,
      highlight: null,
    },
    {
      caption:
        'Pad every group with zeros on the left until it has four digits. This is the full form.',
      text: full,
      highlight: null,
    },
  ];
}

export type Described =
  | {
      ok: true;
      full: string;
      short: string;
      kind: ReturnType<typeof ipv6Kind>;
      /** The first 64 bits as a prefix, such as 2001:db8::/64. */
      prefix64: string;
      /** The last 64 bits, written as an address with the first 64 zero. */
      interfaceId: string;
    }
  | { ok: false; message: string };

const TYPE_ADDRESS = 'Type an IPv6 address, for example 2001:db8::1.';
const MAX_TEXT = 45;

function whyNot(text: string): string {
  if (text.includes('%'))
    return 'Zone IDs such as %eth0 are not accepted here.';
  if (/[[\]]/.test(text)) return 'Leave out the square brackets.';
  if (text.includes('/')) return 'Type only the address, without a /prefix.';
  if (/\s/.test(text)) return 'Spaces are not allowed inside an address.';
  if (text.includes(':::') || text.indexOf('::') !== text.lastIndexOf('::')) {
    return 'More than one :: is not allowed.';
  }
  const parts = text.split(':').filter((p) => p !== '' && !p.includes('.'));
  if (parts.some((p) => !/^[0-9a-fA-F]+$/.test(p))) {
    return 'Only the digits 0 to 9 and the letters a to f are allowed.';
  }
  if (parts.some((p) => p.length > 4)) {
    return 'A group has more than four digits.';
  }
  const edgeColon =
    (text.startsWith(':') && !text.startsWith('::')) ||
    (text.endsWith(':') && !text.endsWith('::'));
  if (edgeColon) {
    return 'A single colon cannot start or end an address. Use :: instead.';
  }
  const groups = text.split(':').filter((p) => p !== '').length;
  const hasGap = text.includes('::');
  if (groups >= 8 && (hasGap || groups > 8)) {
    return 'Too many groups: an address has eight, and :: stands for at least one.';
  }
  if (!hasGap && groups < 8 && !text.includes('.')) {
    return 'Eight groups are needed (or use ::).';
  }
  return 'That is not a valid IPv6 address.';
}

/**
 * Describe a typed address: its full and short forms, its kind, the /64
 * prefix and the interface identifier. A bad address gets one friendly
 * message that says what is wrong. Surrounding spaces are ignored.
 */
export function describeV6(input: string): Described {
  if (typeof (input as unknown) !== 'string') {
    return { ok: false, message: TYPE_ADDRESS };
  }
  const text = input.trim();
  if (text === '') return { ok: false, message: TYPE_ADDRESS };
  if (text.length > MAX_TEXT) {
    return { ok: false, message: 'That is too long to be an IPv6 address.' };
  }
  const parsed = parseIPv6(text);
  if (parsed === null) return { ok: false, message: whyNot(text) };
  const low: Ipv6 = [0, 0, 0, 0, ...parsed.slice(4)];
  const lowShort = formatIPv6(low);
  return {
    ok: true,
    full: formatIPv6(parsed, 'full'),
    short: formatIPv6(parsed),
    kind: ipv6Kind(parsed),
    prefix64: `${formatIPv6(networkOf(parsed, 64))}/64`,
    // An IPv4-mapped address would print with dots here; use hex groups.
    interfaceId: lowShort.includes('.')
      ? formatIPv6(low, 'no-compress').split(':').slice(4).join(':')
      : lowShort,
  };
}

export type Eui64Step = { caption: string; text: string };

const hex2 = (n: number): string => n.toString(16).padStart(2, '0');

/**
 * The steps that turn a MAC address into an EUI-64 link-local address: split
 * the MAC, insert ff:fe, flip the universal/local bit, write four groups, put
 * fe80:: in front. `null` for a bad MAC.
 */
export function eui64Steps(mac: string): Eui64Step[] | null {
  const canonical = parseMac(mac);
  const id = eui64FromMac(mac);
  const link = linkLocalFromMac(mac);
  if (canonical === null || id === null || link === null) return null;
  const bytes = id
    .slice(4)
    .flatMap((g) => [g >> 8, g & 0xff])
    .map(hex2);
  const flipped = bytes.join(':');
  const original = canonical.split(':');
  const withFffe = [...original.slice(0, 3), 'ff', 'fe', ...original.slice(3)];
  const first = parseInt(original[0] ?? '0', 16);
  const wasZero = (first & 0x02) === 0;
  return [
    {
      caption: 'Start with the 48-bit MAC address of the network adapter.',
      text: canonical,
    },
    {
      caption:
        'Split it in the middle: the first three bytes and the last three bytes.',
      text: `${original.slice(0, 3).join(':')} | ${original.slice(3).join(':')}`,
    },
    {
      caption: 'Put the two bytes ff and fe in the middle. That makes 64 bits.',
      text: withFffe.join(':'),
    },
    {
      caption: `Flip the seventh bit of the first byte, the universal/local bit. It was ${wasZero ? '0' : '1'}, so ${wasZero ? '0 becomes 1' : '1 becomes 0'} and the first byte changes from ${original[0] ?? ''} to ${bytes[0] ?? ''}.`,
      text: flipped,
    },
    {
      caption:
        'Write the 8 bytes as four groups of four hex digits. This is the interface identifier.',
      text: id
        .slice(4)
        .map((g) => g.toString(16).padStart(4, '0'))
        .join(':'),
    },
    {
      caption:
        'Put fe80:: in front, the link-local prefix. The address is ready to use on the local link.',
      text: formatIPv6(link),
    },
  ];
}

export {
  ADDRESS_TYPES,
  IPV4_VS_IPV6,
  IPV6_HEADER_FIELDS,
  KIND_TEXT,
  SOLICITED_EXAMPLE,
  type AddressTypeRow,
  type CompareRow,
  type IPv6HeaderField,
} from './tables';
export { IPV6_KINDS, generateIpv6Problem } from './problems';
