import type { Lesson } from '@/content/types';
import { IPV4_PRACTICE_LAB_ID, Ipv4PracticeLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { HeaderDeeper, WhatItIsFor } from './s1-what-for';
import { BitsAndDottedQuad, OneNumberDeeper } from './s2-bits';
import { BinaryByHand, FamiliarNumbersDeeper } from './s3-binary';
import { AddressSpace, OwnershipDeeper } from './s4-space';
import {
  PublicPrivateSpecial,
  SpecialBlocksDeeper,
  SpecialTwoDeeper,
} from './s5-kinds';
import { ClassBitsDeeper, ClassesAsHistory } from './s6-classes';
import { GettingAnAddress } from './s7-getting';
import { CommonMistakes } from './s8-mistakes';
import { IPV4_BITS_SIM_ID } from './sim';
import { BitToggles } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.1 "IPv4". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-ipv4',
  hook: 'You press Enter on a web address and a page appears from a computer you have never seen. Somewhere along the way, every device had to be named by a number. What does that number look like, and why did the world start to run out of them?',
  analogy: (
    <>
      <p>
        Think of a street address. A letter for 12 Maple Street goes to the
        right town and street first, and only then to house number 12. An IP
        address works in the same two steps: one part names the network, like
        the street, and the other names the device on it, like the house. Every
        packet carries the address of the sender and the address it is going to.
      </p>
      <p>
        Where the comparison stops working: a house keeps its address for
        decades, but a device&rsquo;s address belongs to its connection and can
        change when it joins another network. A device can also have several
        addresses, one for each connection. And many streets share the same
        house numbers: private addresses such as 192.168.1.10 are used in
        millions of homes at once.
      </p>
    </>
  ),
  sections: [
    {
      id: 'what-an-address-is-for',
      title: 'What an IP address is for: naming a network and a device',
      body: <WhatItIsFor />,
      deeper: [
        {
          title: 'The IPv4 header: the fields around the two addresses',
          body: <HeaderDeeper />,
        },
      ],
    },
    {
      id: 'bits-and-dotted-quad',
      title: '32 bits and the dotted quad',
      body: <BitsAndDottedQuad />,
      deeper: [
        {
          title: 'The same address as one big number',
          body: <OneNumberDeeper />,
        },
      ],
    },
    {
      id: 'binary-by-hand',
      title: 'Binary to decimal by hand',
      body: <BinaryByHand />,
      deeper: [
        {
          title: 'Why 128, 192, 224, 240 and 255 keep appearing',
          body: <FamiliarNumbersDeeper />,
        },
      ],
    },
    {
      id: 'address-space',
      title: 'How many addresses exist, and why they ran out',
      body: <AddressSpace />,
      deeper: [
        {
          title: 'Who hands out addresses: IANA, registries and providers',
          body: <OwnershipDeeper />,
        },
      ],
    },
    {
      id: 'public-private-special',
      title: 'Public, private and special addresses',
      body: <PublicPrivateSpecial />,
      deeper: [
        {
          title: 'Every special-purpose block in one table',
          body: <SpecialBlocksDeeper />,
        },
        {
          title: 'What 0.0.0.0 and 255.255.255.255 mean',
          body: <SpecialTwoDeeper />,
        },
      ],
    },
    {
      id: 'classes-as-history',
      title: 'Classes A, B and C: the old way, and why CIDR replaced it',
      body: <ClassesAsHistory />,
      deeper: [
        {
          title: 'How the first bits chose the class',
          body: <ClassBitsDeeper />,
        },
      ],
    },
    {
      id: 'getting-an-address',
      title:
        'How a device gets an address, and what an address does not tell you',
      body: <GettingAnAddress />,
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about IPv4 addresses',
      body: <CommonMistakes />,
    },
  ],
  primarySimulationId: IPV4_BITS_SIM_ID,
  tryIt: <BitToggles />,
  labs: [
    {
      id: IPV4_PRACTICE_LAB_ID,
      title: 'IPv4 practice',
      render: ({ onDone }) => <Ipv4PracticeLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'An IPv4 address is 32 bits, written as four numbers from 0 to 255; there are about 4.3 billion of them, some blocks are private or special, and the free supply has run out.',
    takeaways: [
      'An IPv4 address is 32 bits in four octets. Each octet is a number from 0 to 255, found by adding the place values that are set.',
      'There are 2 to the power 32 = 4,294,967,296 addresses. That was too few, so CIDR, NAT and IPv6 were made.',
      'Three blocks are private (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16). They are reused everywhere and not routed on the internet.',
      '127.0.0.0/8 is loopback, 169.254.0.0/16 is link-local and 100.64.0.0/10 is shared address space. Each has its own job.',
      'An address names a network connection, not a person or a device for ever. It can change, and a device can have several.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'ip-address',
    'ipv4',
    'subnet-mask',
    'interface',
    'router',
    'header',
    'ttl',
    'bit',
    'octet',
    'dotted-decimal',
    'binary',
    'address-exhaustion',
    'iana',
    'rir',
    'public-address',
    'private-address',
    'cidr',
    'nat',
    'loopback-address',
    'link-local-address',
    'cgnat',
    'reserved-address',
    'bogon',
    'classful-addressing',
    'dhcp',
  ],
};

export default lesson;
