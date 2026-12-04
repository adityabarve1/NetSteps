import type { Lesson } from '@/content/types';
import { CRC_PRACTICE_LAB_ID, CrcPracticeLab } from './lab';
import { quiz } from './quiz';
import { BurstDeeper, WhyBitsGoWrong } from './s1-why';
import { ParityBit, TwoDimensionalDeeper } from './s2-parity';
import { CarryDeeper, Checksums, Ipv4HeaderDeeper } from './s3-checksum';
import { CrcDivision, PolynomialDeeper } from './s4-crc';
import { CatchesAndMisses, Crc32Deeper } from './s5-catches';
import { Ipv6Deeper, WhereUsed } from './s6-where';
import { AfterDetection, HammingDeeper } from './s7-after';
import { CommonMistakes } from './s8-mistakes';
import { CRC_SIM_ID } from './sim';
import { BitFlipper } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.6 "Error detection: parity, checksum, CRC". This file only
// assembles the parts, in the order of spec section 7; each part lives in its
// own file. There is no "on your own computer" part: the owner ruled that
// reading adapter error counters is not part of this phase.
const lesson: Lesson = {
  id: 'l2-error-detection',
  hook: 'A file of a billion bits crosses a cable, and a burst of electrical noise turns one of them from 0 to 1. Every bit still looks like a perfectly good 0 or 1. How can the receiver ever know?',
  analogy: (
    <>
      <p>
        Imagine you read a long phone number to a friend over a crackly line,
        and you add &ldquo;the digits add up to 47&rdquo;. Your friend writes
        the number down and adds the digits. If they get 47, the number is
        probably right. If they get 45, a digit was misheard. They cannot tell
        which one, but they know to ask you again.
      </p>
      <p>
        Where the comparison stops working: two mistakes can cancel out. A 4
        heard as a 5 and a 6 heard as a 5 leave the total the same, and your
        friend would not know. Real checks use cleverer arithmetic than adding
        up digits, so that it is hard for damage to hide. And a friend can say
        &ldquo;again, please&rdquo;, while a network link usually drops the
        damaged data and lets another layer ask.
      </p>
    </>
  ),
  sections: [
    {
      id: 'why-bits-go-wrong',
      title: 'Why bits go wrong, and the idea of a check value',
      body: <WhyBitsGoWrong />,
      deeper: [
        {
          title: 'Burst errors: noise damages bits in a row',
          body: <BurstDeeper />,
        },
      ],
    },
    {
      id: 'parity',
      title: 'Parity: one extra bit and the count of 1s',
      body: <ParityBit />,
      deeper: [
        {
          title: 'Parity in a grid can even repair one flipped bit',
          body: <TwoDimensionalDeeper />,
        },
      ],
    },
    {
      id: 'checksums',
      title: 'Checksums: add up the words and send the total',
      body: <Checksums />,
      deeper: [
        {
          title: 'A real IPv4 header and its checksum 0xB861',
          body: <Ipv4HeaderDeeper />,
        },
        {
          title: 'Why the carry is folded back in',
          body: <CarryDeeper />,
        },
      ],
    },
    {
      id: 'crc-division',
      title: 'CRC: long division with XOR',
      body: <CrcDivision />,
      deeper: [
        {
          title: 'CRC as polynomials: 1011 is x³ + x + 1',
          body: <PolynomialDeeper />,
        },
      ],
    },
    {
      id: 'what-a-crc-catches',
      title: 'What a CRC catches, and the damage that slips through',
      body: <CatchesAndMisses />,
      deeper: [
        {
          title: 'CRC-32: the generator and the check value 0xCBF43926',
          body: <Crc32Deeper />,
        },
      ],
    },
    {
      id: 'where-each-is-used',
      title: 'Where each check is used: Ethernet, IP, TCP and UDP',
      body: <WhereUsed />,
      deeper: [
        {
          title: 'Why IPv6 dropped the header checksum',
          body: <Ipv6Deeper />,
        },
      ],
    },
    {
      id: 'detection-is-not-correction',
      title: 'Detecting damage is not repairing it, and not security',
      body: <AfterDetection />,
      deeper: [
        {
          title: 'Hamming codes: how extra bits can repair a flip',
          body: <HammingDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about error checks',
      body: <CommonMistakes />,
    },
  ],
  primarySimulationId: CRC_SIM_ID,
  tryIt: <BitFlipper />,
  labs: [
    {
      id: CRC_PRACTICE_LAB_ID,
      title: 'CRC practice',
      render: ({ onDone }) => <CrcPracticeLab onDone={onDone} />,
    },
  ],
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A check value lets the receiver find damaged data: parity counts 1s, a checksum adds words, and a CRC divides with XOR, which is what Ethernet uses.',
    takeaways: [
      'Noise can flip bits, and a flipped bit looks like any other. The sender attaches a check value and the receiver works it out again.',
      'Parity catches every odd number of flipped bits and misses every even number. The Internet checksum cannot see words that swap places.',
      'A CRC divides the data by a generator with XOR. The receiver divides the whole codeword, and a remainder of zero means no error was found.',
      'A CRC catches every single flip and every burst up to its check length, but some patterns that the generator divides exactly slip past.',
      'Detecting is not repairing and not security: Ethernet drops a bad frame, a layer above may resend, and anyone can recompute a CRC.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'bit',
    'noise',
    'bit-error',
    'error-correction',
    'parity-bit',
    'even-parity',
    'odd-parity',
    'checksum',
    'byte',
    'ones-complement',
    'hexadecimal',
    'crc',
    'xor',
    'generator',
    'remainder',
    'codeword',
    'burst-error',
    'fcs',
    'frame',
    'tcp',
    'udp',
    'hamming-distance',
  ],
};

export default lesson;
