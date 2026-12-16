// Pure logic for practice answers that are addresses: IPv4, CIDR and IPv6.
// No React. Learner text is trimmed and parsed with the strict netcore parsers,
// so a typo is "invalid" (not counted as a wrong try) and every correct way of
// writing the same address is accepted.

import { formatCidr, parseCidr } from '@/netcore/cidr';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { formatIPv6, parseIPv6 } from '@/netcore/ipv6';

export type AddressFormat = 'ipv4' | 'cidr' | 'ipv6';

export type AddressCheck =
  | { kind: 'correct' }
  | { kind: 'wrong' }
  | { kind: 'invalid'; message: string };

export const ADDRESS_INVALID_MESSAGE = {
  ipv4: 'Type the address as four numbers 0 to 255 with dots, for example 192.168.1.64.',
  cidr: 'Type the address, a slash and the prefix, for example 192.168.1.64/26.',
  ipv6: 'Type the address in groups of hex digits separated by colons, for example 2001:db8::1.',
} as const satisfies Record<AddressFormat, string>;

export const ADDRESS_HINT = {
  ipv4: 'Type the address, for example 192.168.1.64.',
  cidr: 'Type the address and prefix, for example 192.168.1.64/26.',
  ipv6: 'Type the address, for example 2001:db8::1.',
} as const satisfies Record<AddressFormat, string>;

export function isAddressFormat(format: unknown): format is AddressFormat {
  return format === 'ipv4' || format === 'cidr' || format === 'ipv6';
}

// Learner text with the ends trimmed, or null when it is not a string at all.
const trimmed = (input: unknown): string | null =>
  typeof input === 'string' ? input.trim() : null;

function sameGroups(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((g, i) => g === b[i]);
}

/**
 * Checks a typed address against the expected canonical `value`. Never throws.
 * An input that is not an address in the right shape is `invalid` (with a
 * hint), never `wrong`. A CIDR answer needs the same address AND prefix, so a
 * host address inside the block is wrong, not equal. IPv6 compares the parsed
 * groups, so case, leading zeros and `::` do not matter. A `value` that does
 * not parse can never be matched: valid input is `wrong`.
 */
export function checkAddressAnswer(
  format: AddressFormat,
  value: string,
  input: string,
): AddressCheck {
  const text = trimmed(input);
  const invalid = {
    kind: 'invalid',
    message: ADDRESS_INVALID_MESSAGE[format],
  } as const;
  if (text === null) return invalid;
  if (format === 'ipv4') {
    const typed = parseIPv4(text);
    if (typed === null) return invalid;
    return typed === parseIPv4(value) ? { kind: 'correct' } : { kind: 'wrong' };
  }
  if (format === 'cidr') {
    const typed = parseCidr(text);
    if (typed === null) return invalid;
    const want = parseCidr(value);
    const same =
      want !== null &&
      typed.address === want.address &&
      typed.prefix === want.prefix;
    return same ? { kind: 'correct' } : { kind: 'wrong' };
  }
  const typed = parseIPv6(text);
  if (typed === null) return invalid;
  const want = parseIPv6(value);
  return want !== null && sameGroups(typed, want)
    ? { kind: 'correct' }
    : { kind: 'wrong' };
}

/**
 * The number a problem's `answer` must hold for this value: the unsigned
 * address (ipv4), the prefix (cidr) or 0 (ipv6). null when `value` is not the
 * canonical text of a valid address (IPv6 canonical = RFC 5952 short form).
 */
export function numberForAddressText(
  format: AddressFormat,
  value: string,
): number | null {
  if (typeof (value as unknown) !== 'string') return null;
  if (format === 'ipv4') {
    const n = parseIPv4(value);
    return n !== null && formatIPv4(n) === value ? n : null;
  }
  if (format === 'cidr') {
    const c = parseCidr(value);
    return c !== null && formatCidr(c) === value ? c.prefix : null;
  }
  const a = parseIPv6(value);
  return a !== null && formatIPv6(a) === value ? 0 : null;
}

/** True for a known format, a canonical value, the matching answer and tolerance 0. */
export function isValidAddressText(
  format: unknown,
  value: unknown,
  answer: unknown,
  tolerance: unknown,
): boolean {
  if (!isAddressFormat(format) || typeof value !== 'string') return false;
  const n = numberForAddressText(format, value);
  return n !== null && answer === n && tolerance === 0;
}
