// Pure logic for lesson 2.6 "Error detection: parity, checksum, CRC". No
// React. It builds the steps of the CRC simulation, compares the three checks
// for the try-it and makes practice problems. The maths itself lives in
// src/netcore/checksum.ts; this file only uses it. Bad input throws a
// RangeError (documented per function) and nothing else.
import type { Problem, Rng } from '@/labs/practice';
import {
  MAX_BITS,
  crcCheck,
  crcCodeword,
  crcDivisionSteps,
  crcRemainder,
  flipBit,
  hammingDistance,
  internetChecksum,
  parityBit,
} from '@/netcore/checksum';

/** The data and generator of the simulation: 11010011101100 and x^3 + x + 1. */
export const CRC_SIM_DATA = '11010011101100';
export const CRC_GENERATOR = '1011';

/** The 16-bit message of the try-it: the bytes 0xB2 and 0xE5. */
export const TRY_MESSAGE = '1011001011100101';

export type CrcStep = {
  caption: string;
  /** The bits shown on screen at this step. */
  working: string;
  /** Where the generator was lined up (0 is the leftmost bit), or null. */
  at: number | null;
  /** The remainder once it is known, else null. */
  remainder: string | null;
  /** What the receiver concluded, once it has divided; else null. */
  verdict: 'ok' | 'error' | null;
};

/** What a step says in words, for under the picture and for its label. */
export function stepSummary(step: CrcStep): string {
  if (step.verdict === 'ok') {
    return `Receiver's remainder: ${step.remainder ?? ''}. No error found.`;
  }
  if (step.verdict === 'error') {
    return `Receiver's remainder: ${step.remainder ?? ''}. Error found.`;
  }
  if (step.remainder !== null) return `Remainder: ${step.remainder}.`;
  if (step.at !== null) {
    return `Generator ${CRC_GENERATOR} lined up at position ${String(step.at)}, then XOR.`;
  }
  return `Data with ${String(CRC_GENERATOR.length - 1)} zeros added.`;
}

const plural = (n: number, word: string) =>
  `${String(n)} ${word}${n === 1 ? '' : 's'}`;

/**
 * The remainder when the received word ITSELF is divided by the generator
 * (not with extra zeros added). Zero means the receiver finds no error.
 * Works because the word is data followed by a check value c, and
 * remainder(data followed by zeros) XOR c is the remainder of the word.
 * RangeError for bad bits or a bad generator.
 */
export function receiverRemainder(word: string, generator: string): string {
  // crcCheck validates both arguments (RangeError); its answer is not needed.
  crcCheck(word, generator);
  const width = generator.length - 1;
  // A word shorter than the check value is only the check value, padded.
  if (word.length < width) return word.padStart(width, '0');
  const body = word.slice(0, word.length - width);
  const tail = word.slice(word.length - width);
  const sentCheck = crcRemainder(body, generator);
  let out = '';
  for (let i = 0; i < width; i += 1)
    out += sentCheck[i] === tail[i] ? '0' : '1';
  return out;
}

/** The positions (0 is the leftmost) where two equal-length bit strings differ. */
export function differingBits(a: string, b: string): number[] {
  // hammingDistance validates both strings and their lengths (RangeError).
  hammingDistance(a, b);
  const out: number[] = [];
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) out.push(i);
  return out;
}

function damage(word: string, flips: number[]): string {
  return flips.reduce((w, i) => flipBit(w, i), word);
}

function damagedStep(
  sent: string,
  flips: number[],
  generator: string,
): CrcStep {
  const received = damage(sent, flips);
  const rem = receiverRemainder(received, generator);
  const found = rem.includes('1');
  const which =
    flips.length === 1
      ? `bit ${String(flips[0])}`
      : `bits ${flips.join(' and ')}`;
  const start = `Noise flips ${which} on the way (position 0 is the leftmost bit). The receiver gets ${received} and divides it by ${generator}. The remainder is ${rem}.`;
  const caption = found
    ? `${start} It is not all zeros, so an error is found and the data is thrown away.`
    : `${start} It is all zeros, so the receiver does not notice anything wrong. ${flips.length === 1 ? 'This generator cannot see that flip.' : `The flips together make a pattern that ${generator} divides exactly, a multiple of the generator, so the check cannot see it.`}`;
  return {
    caption,
    working: received,
    at: null,
    remainder: rem,
    verdict: found ? 'error' : 'ok',
  };
}

/**
 * The steps of the CRC simulation: pad with zeros, one step per XOR of the
 * long division, the remainder, the codeword that is sent, the receiver's
 * division, then one flipped bit (bit 3) and two flipped bits (0 and 7), each
 * only when the codeword is long enough to have them. Captions follow the
 * real result, so another generator still gets true captions.
 * RangeError for bad data or generator.
 */
export function crcSteps(
  data: string = CRC_SIM_DATA,
  generator: string = CRC_GENERATOR,
): CrcStep[] {
  // Validates data and generator (RangeError).
  const rem = crcRemainder(data, generator);
  const width = generator.length - 1;
  const padded = data + '0'.repeat(width);
  const xors = crcDivisionSteps(data, generator);
  const sent = data + rem;

  const steps: CrcStep[] = [
    {
      caption: `The sender wants to send ${data || 'no data'}. The generator is ${generator}, which is ${plural(generator.length, 'bit')} long, so the sender adds ${plural(width, 'zero')} to the end to make room for the check value.`,
      working: padded,
      at: null,
      remainder: null,
      verdict: null,
    },
  ];
  xors.forEach((x, i) => {
    steps.push({
      caption:
        i === 0
          ? `The leftmost 1 in the working bits is at position ${String(x.at)} (position 0 is the leftmost bit). Line the generator ${generator} up under it and XOR. XOR gives 0 where two bits match and 1 where they differ. There is no carrying.`
          : `The next 1 is at position ${String(x.at)}. Line up ${generator} under it and XOR again.`,
      working: x.after,
      at: x.at,
      remainder: null,
      verdict: null,
    });
  });
  steps.push(
    {
      caption: `No 1 is left outside the last ${plural(width, 'bit')}, so the division is finished. The last ${plural(width, 'bit')} are the remainder: ${rem}.`,
      working: xors.at(-1)?.after ?? padded,
      at: null,
      remainder: rem,
      verdict: null,
    },
    {
      caption: `The sender puts the remainder where the zeros were and sends ${sent}. This codeword divides by ${generator} with nothing left over.`,
      working: sent,
      at: null,
      remainder: rem,
      verdict: null,
    },
    {
      caption: `The receiver divides what arrived, ${sent}, by ${generator} in the same way. The remainder is ${receiverRemainder(sent, generator)}, all zeros, so no error is found.`,
      working: sent,
      at: null,
      remainder: receiverRemainder(sent, generator),
      verdict: 'ok',
    },
  );
  if (sent.length > 3) steps.push(damagedStep(sent, [3], generator));
  if (sent.length > 7) steps.push(damagedStep(sent, [0, 7], generator));
  return steps;
}

export type CheckResult = 'caught' | 'missed';

function bytesOf(bits: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    out.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return out;
}

/**
 * Flip the listed bits of `message` and say whether parity, the Internet
 * checksum and a CRC (generator 1011) would notice. The check values are the
 * ones worked out for the ORIGINAL message and sent along unchanged; the
 * receiver works them out again on what arrived. Only the message is damaged,
 * not the check values (a simplification). A bit listed twice is flipped back.
 * With no flips nothing differs, so all three say 'missed'.
 * RangeError: message not whole bytes of 0s and 1s (1 to 4096 bits), `flipped`
 * not an array of at most 4096 integers, or an index outside the message.
 */
export function compareChecks(
  message: string,
  flipped: readonly number[],
): { parity: CheckResult; checksum: CheckResult; crc: CheckResult } {
  if (
    typeof (message as unknown) !== 'string' ||
    message.length === 0 ||
    message.length > MAX_BITS ||
    message.length % 8 !== 0 ||
    !/^[01]+$/.test(message)
  ) {
    throw new RangeError(
      `message must be 8 to ${String(MAX_BITS)} bits of 0s and 1s, in whole bytes`,
    );
  }
  if (!Array.isArray(flipped) || flipped.length > MAX_BITS) {
    throw new RangeError(
      `flipped must be an array of at most ${String(MAX_BITS)} bit positions`,
    );
  }
  // flipBit throws a RangeError for a non-integer or out-of-range position.
  const damaged = damage(message, Array.from(flipped as readonly number[]));
  const verdict = (differs: boolean): CheckResult =>
    differs ? 'caught' : 'missed';
  return {
    parity: verdict(parityBit(damaged, 'even') !== parityBit(message, 'even')),
    checksum: verdict(
      internetChecksum(bytesOf(damaged)) !== internetChecksum(bytesOf(message)),
    ),
    crc: verdict(
      crcRemainder(damaged, CRC_GENERATOR) !==
        crcRemainder(message, CRC_GENERATOR),
    ),
  };
}

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}

const pick = (rng: Rng, n: number) => Math.floor(unit(rng) * n);
const GENERATORS = ['1011', '1101', '10011'] as const;
const CRC_PROBLEM_KINDS = 3;

function randomBits(rng: Rng, length: number): string {
  let bits = '1';
  while (bits.length < length) bits += String(pick(rng, 2));
  return bits;
}

const asNumber = (bits: string) => parseInt(bits, 2);

function parityProblem(rng: Rng): Problem {
  const bits = randomBits(rng, 6 + pick(rng, 3));
  const odd = pick(rng, 2) === 1;
  const kind = odd ? 'odd' : 'even';
  const ones = bits.split('1').length - 1;
  const bit = parityBit(bits, kind);
  const target = odd ? 'odd' : 'even';
  return {
    id: `crc-parity-${kind}-${bits}`,
    prompt: `A sender uses ${kind} parity. The data bits are ${bits}. What parity bit does it add? Type 0 or 1.`,
    answer: bit,
    tolerance: 0,
    explanation: `The data has ${String(ones)} ones. With ${kind} parity the total number of ones, parity bit included, must be ${target}. So the parity bit is ${String(bit)}.`,
    params: { kind: 0, odd: odd ? 1 : 0, value: asNumber(bits) },
  };
}

function remainderProblem(rng: Rng): Problem {
  const data = randomBits(rng, 4 + pick(rng, 5));
  const gen = GENERATORS[pick(rng, GENERATORS.length)] ?? '1011';
  const width = gen.length - 1;
  const rem = crcRemainder(data, gen);
  const work = crcDivisionSteps(data, gen)
    .map((s) => `XOR at position ${String(s.at)} leaves ${s.after}`)
    .join('. ');
  return {
    id: `crc-rem-${gen}-${data}`,
    prompt: `The data is ${data} and the generator is ${gen}. The sender adds ${plural(width, 'zero')} and divides by the generator using XOR. What is the remainder? It has ${String(width)} bits; type all of them, including leading zeros.`,
    answer: asNumber(rem),
    tolerance: 0,
    explanation: `Add ${plural(width, 'zero')}: ${data}${'0'.repeat(width)}. ${work}. The last ${plural(width, 'bit')} are the remainder: ${rem}.`,
    params: { kind: 1, value: asNumber(data), generator: asNumber(gen) },
    answerText: { value: rem, format: 'bits' },
  };
}

function receivedProblem(rng: Rng): Problem {
  const data = randomBits(rng, 4 + pick(rng, 5));
  const gen = GENERATORS[pick(rng, GENERATORS.length)] ?? '1011';
  const sent = crcCodeword(data, gen);
  const damaged = pick(rng, 2) === 1;
  const flip = pick(rng, sent.length);
  const received = damaged ? flipBit(sent, flip) : sent;
  const rem = receiverRemainder(received, gen);
  const width = gen.length - 1;
  const verdict = rem.includes('1')
    ? 'It is not all zeros, so an error is found.'
    : 'It is all zeros, so no error is found.';
  return {
    id: `crc-recv-${gen}-${received}`,
    prompt: `A receiver receives the bits ${received} and divides them by ${gen}. What is the remainder? It has ${String(width)} bits; type all of them. A remainder of all zeros means no error was found.`,
    answer: asNumber(rem),
    tolerance: 0,
    explanation: `Dividing ${received} by ${gen} with XOR, without adding zeros, leaves ${rem}. ${verdict}`,
    params: { kind: 2, value: asNumber(received), generator: asNumber(gen) },
    answerText: { value: rem, format: 'bits' },
  };
}

/**
 * Practice problems in three kinds: a parity bit (even or odd, answer 0 or 1),
 * a CRC remainder for data of 4 to 8 bits (answer in bits) and the remainder
 * of a received word that may have one flipped bit (answer in bits; all
 * zeros means no error found). Any generator, even a bad one, gives a valid
 * problem. The same seed gives the same problem.
 */
export function generateCrcProblem(rng: Rng): Problem {
  const kind = pick(rng, CRC_PROBLEM_KINDS);
  if (kind === 0) return parityProblem(rng);
  if (kind === 1) return remainderProblem(rng);
  return receivedProblem(rng);
}
