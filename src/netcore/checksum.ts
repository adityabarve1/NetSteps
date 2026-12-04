// Error-detection maths for the simulated network: parity, the Internet
// checksum (RFC 1071), mod-2 CRC division, CRC-8 and CRC-32.
// Pure TypeScript: no React, no I/O.
//
// Bit strings are strings of "0" and "1", most significant bit first, at most
// MAX_BITS long. Bytes are arrays of integers 0 to 255. Anything else throws a
// RangeError (never a TypeError or a hang).
//
// Accuracy notes (what each check can and cannot catch):
// - Parity catches an odd number of flipped bits and misses an even number.
// - The Internet checksum is a sum, so it cannot see words swapped around.
// - A CRC catches every burst no longer than its remainder, but whether it
//   catches every odd number of flips depends on the generator: only one with
//   (x + 1) as a factor does. x^3 + x + 1 (1011) has no such factor.

export const MAX_BITS = 4096;

function assertBits(bits: string, name = 'bits'): void {
  if (typeof (bits as unknown) !== 'string') {
    throw new RangeError(`${name} must be a string of 0s and 1s`);
  }
  if (bits.length > MAX_BITS) {
    throw new RangeError(`${name} is longer than ${String(MAX_BITS)} bits`);
  }
  if (!/^[01]*$/.test(bits)) {
    throw new RangeError(`${name} may contain only 0 and 1`);
  }
}

function assertBytes(bytes: readonly number[]): void {
  if (!Array.isArray(bytes)) {
    throw new RangeError('bytes must be an array of integers 0 to 255');
  }
  for (const b of bytes as unknown[]) {
    if (typeof b !== 'number' || !Number.isInteger(b) || b < 0 || b > 255) {
      throw new RangeError('each byte must be an integer from 0 to 255');
    }
  }
}

function countOnes(bits: string): number {
  let ones = 0;
  for (const c of bits) if (c === '1') ones += 1;
  return ones;
}

function assertKind(kind: string): void {
  if (kind !== 'even' && kind !== 'odd') {
    throw new RangeError('parity kind must be "even" or "odd"');
  }
}

/** The extra bit that makes the total count of 1s even (or odd). */
export function parityBit(bits: string, kind: 'even' | 'odd'): 0 | 1 {
  assertBits(bits);
  assertKind(kind);
  const ones = countOnes(bits) % 2;
  if (kind === 'even') return ones === 1 ? 1 : 0;
  return ones === 1 ? 0 : 1;
}

/** True when the word, parity bit included, has the right count of 1s. */
export function checkParity(
  bitsWithParity: string,
  kind: 'even' | 'odd',
): boolean {
  assertBits(bitsWithParity);
  assertKind(kind);
  const even = countOnes(bitsWithParity) % 2 === 0;
  return kind === 'even' ? even : !even;
}

/** Flip the bit at `index` (0 is the leftmost bit). */
export function flipBit(bits: string, index: number): string {
  assertBits(bits);
  if (!Number.isInteger(index) || index < 0 || index >= bits.length) {
    throw new RangeError(
      `bit index must be an integer from 0 to ${String(bits.length - 1)}`,
    );
  }
  const flipped = bits[index] === '1' ? '0' : '1';
  return bits.slice(0, index) + flipped + bits.slice(index + 1);
}

/** Number of positions where two equal-length bit strings differ. */
export function hammingDistance(a: string, b: string): number {
  assertBits(a, 'a');
  assertBits(b, 'b');
  if (a.length !== b.length) {
    throw new RangeError('bit strings must have the same length');
  }
  let distance = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) distance += 1;
  return distance;
}

/**
 * RFC 1071 Internet checksum: 16-bit big-endian words (an odd last byte is
 * padded with a zero byte), one's-complement sum with end-around carry, then
 * complemented. Result 0 to 0xffff.
 */
export function internetChecksum(bytes: readonly number[]): number {
  assertBytes(bytes);
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    sum += ((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0);
    // Fold the carry back in as we go so the sum never grows large.
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  sum = (sum & 0xffff) + (sum >>> 16);
  return ~sum & 0xffff;
}

function assertGenerator(generator: string): void {
  assertBits(generator, 'generator');
  if (generator.length < 2 || !generator.startsWith('1')) {
    throw new RangeError('generator must start with 1 and be at least 2 bits');
  }
}

/**
 * Mod-2 long division of `word` as given. Returns the working bits after each
 * XOR (with the index it was applied at) and the final working bits.
 */
function divide(
  word: string,
  generator: string,
): { steps: { at: number; after: string }[]; work: number[] } {
  const work = Array.from(word, Number);
  const gen = Array.from(generator, Number);
  const steps: { at: number; after: string }[] = [];
  for (let i = 0; i + gen.length <= work.length; i += 1) {
    if (work[i] !== 1) continue;
    gen.forEach((bit, j) => {
      work[i + j] = (work[i + j] ?? 0) ^ bit;
    });
    steps.push({ at: i, after: work.join('') });
  }
  return { steps, work };
}

function remainderOf(word: string, generator: string): string {
  const { work } = divide(word, generator);
  const width = generator.length - 1;
  return work
    .slice(Math.max(0, work.length - width))
    .join('')
    .padStart(width, '0');
}

/** CRC remainder of `data` followed by `generator.length - 1` zeros. */
export function crcRemainder(data: string, generator: string): string {
  assertBits(data, 'data');
  assertGenerator(generator);
  return remainderOf(data + '0'.repeat(generator.length - 1), generator);
}

/** `data` with its CRC remainder appended. */
export function crcCodeword(data: string, generator: string): string {
  return data + crcRemainder(data, generator);
}

/**
 * True when dividing the codeword itself leaves an all-zero remainder. An
 * empty codeword is never valid (there is nothing to check) and returns false.
 */
export function crcCheck(codeword: string, generator: string): boolean {
  assertBits(codeword, 'codeword');
  assertGenerator(generator);
  if (codeword.length === 0) return false;
  return !remainderOf(codeword, generator).includes('1');
}

/** One entry per XOR of the division in `crcRemainder`, for the simulation. */
export function crcDivisionSteps(
  data: string,
  generator: string,
): { at: number; after: string }[] {
  assertBits(data, 'data');
  assertGenerator(generator);
  return divide(data + '0'.repeat(generator.length - 1), generator).steps;
}

/** CRC-8/SMBUS: poly 0x07, init 0, no reflection, xorout 0. */
export function crc8(bytes: readonly number[]): number {
  assertBytes(bytes);
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

/** CRC-32 (IEEE 802.3): reflected 0xEDB88320, init and xorout 0xFFFFFFFF. */
export function crc32(bytes: readonly number[]): number {
  assertBytes(bytes);
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (crc ^ byte) >>> 0;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
