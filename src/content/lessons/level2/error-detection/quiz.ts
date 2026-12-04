import type { QuizQuestion } from '@/content/types';

// Five questions: what parity misses, an even-parity bit for a given word,
// what a zero remainder means, the checksum's blind spot, and what Ethernet
// does with a damaged frame. Correct answers sit at positions 2, 0, 3, 1, 2.
// Every explanation says why the right answer is right and why each other
// option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A sender adds one even-parity bit to each group of bits. Which damage can that parity bit NOT notice?',
    options: [
      'One bit flipped',
      'Three bits flipped',
      'Two bits flipped',
      'Five bits flipped',
    ],
    correctIndex: 2,
    explanation:
      'Two flipped bits change the count of 1s by two or by zero, so the count stays even and parity sees nothing. One flipped bit makes the count odd, and parity notices. Three flipped bits is an odd number, so the count turns odd. Five flipped bits is also odd, so parity catches it too.',
  },
  {
    id: 'q2',
    prompt:
      'A sender uses even parity on the data bits 1101000. What parity bit does it add?',
    options: ['1', '0', '3', '4'],
    correctIndex: 0,
    explanation:
      'The data has three 1s, which is odd, so the parity bit must be 1 to make the total four, which is even. A parity bit of 0 would leave three 1s, which is odd. The number 3 is the count of 1s, and a parity bit is only 0 or 1. The number 4 is the new total, not a bit.',
  },
  {
    id: 'q3',
    prompt:
      'A receiver divides a whole codeword by the generator and gets a remainder of 000. What does that tell it?',
    options: [
      'The data was damaged, and it must ask for it again',
      'The data arrived exactly as it was sent, with no doubt',
      'The generator has the wrong length',
      'No error was found, although rare damage can still slip past',
    ],
    correctIndex: 3,
    explanation:
      'A remainder of zero means the check found no error, but a few damage patterns are exact multiples of the generator and give zero too. A damaged codeword normally leaves a remainder that is not zero, so the first option has it backwards. Nothing is certain, because the check value is shorter than the data. The generator length decides how long the remainder is, and zero fits any length.',
  },
  {
    id: 'q4',
    prompt:
      'Two 16-bit words in a packet swap places on the way, and nothing else changes. What does the Internet checksum do?',
    options: [
      'It notices, because every bit has moved',
      'It does not notice, because the sum is the same in any order',
      'It notices, because the sum is flipped at the end',
      'It notices only when the packet is longer than 20 bytes',
    ],
    correctIndex: 1,
    explanation:
      'Addition gives the same total whatever the order, so swapped words leave the checksum unchanged and the damage is not noticed. Moving the bits does not matter to a sum, which is why the first option is wrong. Flipping the result at the end does not bring back the order. The length of the packet makes no difference to this blind spot.',
  },
  {
    id: 'q5',
    prompt:
      'An Ethernet adapter receives a frame whose CRC does not match. What does it do?',
    options: [
      'It asks the sender to send the frame again',
      'It uses the FCS to repair the damaged bits',
      'It drops the frame, and a higher layer such as TCP may send the data again later',
      'It passes the frame up with a warning attached',
    ],
    correctIndex: 2,
    explanation:
      'Ethernet drops the damaged frame and says nothing, and a layer above such as TCP notices the missing data and sends it again if it matters. Ethernet has no message for asking the sender to resend. The FCS can only detect damage and cannot repair bits. A frame that fails its check is not handed upward at all, so there is no warning to attach.',
  },
];
