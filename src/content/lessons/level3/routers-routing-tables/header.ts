// The IPv4 header of the Level 2 error-detection lesson, followed through
// routers. Pure TypeScript: no React. Every checksum comes from
// `internetChecksum` (RFC 1071); `incrementalChecksum` is the shortcut a router
// can use (RFC 1624, equation 3) and the tests pin it equal to a full recompute.
import { internetChecksum } from '@/netcore/checksum';

/**
 * The example header of lesson 2.5 with TTL 64 and the checksum field (bytes
 * 10 and 11) set to zero: version 4, header length 5 words, total length 115,
 * flags "don't fragment", protocol 17 (UDP), 192.168.0.1 to 192.168.0.199.
 */
export const EXAMPLE_HEADER: readonly number[] = [
  0x45, 0x00, 0x00, 0x73, 0x00, 0x00, 0x40, 0x00, 0x40, 0x11, 0x00, 0x00, 0xc0,
  0xa8, 0x00, 0x01, 0xc0, 0xa8, 0x00, 0xc7,
];

function checkTtl(ttl: number): void {
  if (
    typeof (ttl as unknown) !== 'number' ||
    !Number.isInteger(ttl) ||
    ttl < 1 ||
    ttl > 255
  ) {
    throw new RangeError(
      `A TTL is a whole number from 1 to 255, got ${String(ttl)}`,
    );
  }
}

function withTtl(ttl: number): number[] {
  checkTtl(ttl);
  const bytes = [...EXAMPLE_HEADER];
  bytes[8] = ttl;
  return bytes;
}

/** The checksum the header has when its TTL is `ttl`. @throws RangeError unless 1 to 255. */
export function headerChecksumAtTtl(ttl: number): number {
  return internetChecksum(withTtl(ttl));
}

/** The 20 header bytes with TTL `ttl` and the right checksum filled in. @throws RangeError unless 1 to 255. */
export function checkedHeader(ttl: number): number[] {
  const bytes = withTtl(ttl);
  const sum = internetChecksum(bytes);
  bytes[10] = sum >>> 8;
  bytes[11] = sum & 0xff;
  return bytes;
}

function word(value: number, name: string): number {
  if (
    typeof (value as unknown) !== 'number' ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > 0xffff
  ) {
    throw new RangeError(
      `${name} is a 16-bit whole number from 0 to 65535, got ${String(value)}`,
    );
  }
  return value;
}

/**
 * RFC 1624 equation 3: HC' = ~(~HC + ~m + m'), all in one's-complement
 * 16-bit arithmetic. `oldChecksum` is the checksum field, `oldWord` the
 * header word that changed and `newWord` its new value.
 * @throws RangeError unless every argument is a whole number from 0 to 65535.
 */
export function incrementalChecksum(
  oldChecksum: number,
  oldWord: number,
  newWord: number,
): number {
  let sum =
    (~word(oldChecksum, 'The checksum') & 0xffff) +
    (~word(oldWord, 'The old word') & 0xffff) +
    word(newWord, 'The new word');
  sum = (sum & 0xffff) + (sum >>> 16);
  sum = (sum & 0xffff) + (sum >>> 16);
  return ~sum & 0xffff;
}
