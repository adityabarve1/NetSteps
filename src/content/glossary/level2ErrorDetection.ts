import type { Glossary } from '../types';

// Terms owned by lesson l2-error-detection. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2ErrorDetection: Glossary = {
  // l2-error-detection
  noise: {
    term: 'noise',
    definition:
      'Unwanted electrical, radio or light signals that mix with the real signal and can turn a 0 into a 1 or a 1 into a 0.',
  },
  'bit-error': {
    term: 'bit error',
    definition:
      'A bit that arrives with the wrong value: a 0 that was sent as a 1, or the other way round. Flipping it back would repair it.',
  },
  'burst-error': {
    term: 'burst error',
    definition:
      'Damage to several bits in a row, usually from one short burst of noise. Its length is counted from the first damaged bit to the last.',
  },
  'error-correction': {
    term: 'error correction',
    definition:
      'Sending enough extra bits that the receiver can work out which bit was damaged and repair it, without asking for the data again.',
  },
  'parity-bit': {
    term: 'parity bit',
    definition:
      'One extra bit added to a group of bits so that the number of 1s, the parity bit included, is always even or always odd.',
  },
  'even-parity': {
    term: 'even parity',
    definition:
      'A rule that the total number of 1s, parity bit included, must be even. The parity bit is 1 only when the data has an odd number of 1s.',
  },
  'odd-parity': {
    term: 'odd parity',
    definition:
      'A rule that the total number of 1s, parity bit included, must be odd. The parity bit is 1 only when the data has an even number of 1s.',
  },
  'ones-complement': {
    term: "one's complement",
    definition:
      'Flipping every bit of a number: each 0 becomes 1 and each 1 becomes 0. The Internet checksum is the one’s complement of a special kind of sum.',
  },
  xor: {
    term: 'XOR',
    definition:
      'Exclusive or: a bit operation that gives 0 when two bits are the same and 1 when they are different. It is addition with no carrying.',
  },
  generator: {
    term: 'generator',
    definition:
      'The fixed bit pattern, such as 1011, that a CRC divides by. The sender and the receiver must use the same one.',
  },
  remainder: {
    term: 'remainder',
    definition:
      'What is left over after a division. In a CRC it is the short check value that the sender attaches to the data.',
  },
  codeword: {
    term: 'codeword',
    definition:
      'The data with its check value attached, as it is sent. Dividing a correct codeword by the generator leaves a remainder of zero.',
  },
  'hamming-distance': {
    term: 'Hamming distance',
    definition:
      'The number of positions at which two bit strings of the same length differ. 1011 and 1001 are at distance 1.',
  },
};
