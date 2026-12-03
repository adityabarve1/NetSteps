import type { Lesson } from '@/content/types';
import {
  FIND_MAC_LAB_ID,
  FindMacLab,
  MAC_PRACTICE_LAB_ID,
  MacPracticeLab,
} from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { HistoryDeeper, SpeedsDeeper, WhatIsEthernet } from './s1-ethernet';
import { HowManyDeeper, TheMacAddress } from './s2-mac-address';
import { BitOrderDeeper, OuiBlocksDeeper, ReadingAMac } from './s3-reading';
import { PromiscuousDeeper, UnicastBroadcastMulticast } from './s4-delivery';
import { PreambleGapDeeper, TheFrame, TypeOrLengthDeeper } from './s5-frame';
import { MinimumFrameDeeper, SharingOneWire } from './s6-sharing';
import { Ipv6Deeper, MacAndIp } from './s7-mac-and-ip';
import { CommonMistakes, RandomAddressDeeper } from './s8-mistakes';
import { FRAME_DELIVERY_SIM_ID } from './sim';
import { MacInspector } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.3 "Ethernet and MAC addresses". This file only assembles the
// parts, in the order of spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l2-ethernet-and-mac-addresses',
  hook: 'Your phone and your laptop are on the same Wi-Fi, and the router sends each of them the right data. What tells the network which device is which?',
  analogy: (
    <>
      <p>
        Picture a crowded room where everyone can hear everyone. Each person has
        a name. When someone calls out a name, only that person answers. When
        someone shouts &ldquo;everyone&rdquo;, the whole room listens. When
        someone calls &ldquo;all the engineers&rdquo;, only the engineers
        answer. Everybody hears every call, and each person decides alone
        whether it is meant for them.
      </p>
      <p>
        Where the comparison stops working: a name is a word, and a MAC address
        is a 48-bit number that the adapter checks in hardware. People in a room
        can choose to listen in on calls for others, while a normal adapter
        ignores them. And modern wired networks are less like one shared room
        and more like a private line from every device to a switch.
      </p>
    </>
  ),
  sections: [
    {
      id: 'what-is-ethernet',
      title: 'What Ethernet is: the common wired language',
      body: <WhatIsEthernet />,
      deeper: [
        {
          title: 'Reading Ethernet names: from 10BASE-T to 400 Gbps',
          body: <SpeedsDeeper />,
        },
        {
          title: 'Where Ethernet came from: 1973, 1980 and 1983',
          body: <HistoryDeeper />,
        },
      ],
    },
    {
      id: 'the-mac-address',
      title: 'The MAC address: 48 bits for one adapter',
      body: <TheMacAddress />,
      deeper: [
        {
          title: 'How many addresses do 48 bits give?',
          body: <HowManyDeeper />,
        },
      ],
    },
    {
      id: 'reading-a-mac-address',
      title: 'Reading a MAC address: the OUI and the two flag bits',
      body: <ReadingAMac />,
      deeper: [
        {
          title: 'Why some OUI blocks are smaller than 24 bits',
          body: <OuiBlocksDeeper />,
        },
        {
          title: 'On the wire, the flag bit comes first',
          body: <BitOrderDeeper />,
        },
      ],
    },
    {
      id: 'unicast-broadcast-multicast',
      title: 'Unicast, broadcast and multicast: who keeps the frame',
      body: <UnicastBroadcastMulticast />,
      deeper: [
        {
          title: 'Promiscuous mode: an adapter that keeps every frame',
          body: <PromiscuousDeeper />,
        },
      ],
    },
    {
      id: 'the-ethernet-frame',
      title: 'The Ethernet frame, field by field',
      body: <TheFrame />,
      deeper: [
        {
          title: 'Type or length? Two meanings of one field',
          body: <TypeOrLengthDeeper />,
        },
        {
          title: 'The preamble, the start marker and the gap',
          body: <PreambleGapDeeper />,
        },
      ],
    },
    {
      id: 'sharing-one-wire',
      title: 'Sharing one wire: collisions, CSMA/CD and full duplex',
      body: <SharingOneWire />,
      deeper: [
        {
          title: 'Why the smallest frame is 64 bytes',
          body: <MinimumFrameDeeper />,
        },
      ],
    },
    {
      id: 'mac-and-ip',
      title: 'Why a device has both a MAC address and an IP address',
      body: <MacAndIp />,
      deeper: [
        {
          title: 'How IPv6 once used the MAC address',
          body: <Ipv6Deeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about MAC addresses',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'Why a phone can look like a new device on a network',
          body: <RandomAddressDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: FRAME_DELIVERY_SIM_ID,
  tryIt: <MacInspector />,
  labs: [
    {
      id: MAC_PRACTICE_LAB_ID,
      title: 'MAC practice',
      render: ({ onDone }) => <MacPracticeLab onDone={onDone} />,
    },
    {
      id: FIND_MAC_LAB_ID,
      title: 'Find a MAC address',
      render: ({ onDone }) => <FindMacLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A MAC address is a 48-bit name for one adapter on one link, and an Ethernet frame starts with the destination MAC address so that each adapter can decide whether to keep it.',
    takeaways: [
      'A MAC address is 48 bits, six octets, written as 12 hex digits. The first three octets are the OUI, the organisation that was given the block.',
      'In the first octet, the last bit says individual (0) or group (1), and the next bit says set by the maker (0) or by software (1). Random Wi-Fi addresses set it to 1.',
      'An adapter keeps a frame for its own address, for broadcast (all ones), and for a multicast group it joined. It ignores the rest.',
      'A frame is destination 6, source 6, type 2, data 46 to 1500 and FCS 4 bytes, so 64 to 1518 bytes in all.',
      'A MAC address works on one link and is replaced at each router. The IP address covers the whole trip. Switched full-duplex Ethernet has no collisions.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'ethernet',
    'ieee-802-3',
    'wi-fi',
    'mac-address',
    'network-adapter',
    'bit',
    'octet',
    'hexadecimal',
    'oui',
    'ig-bit',
    'ul-bit',
    'unicast',
    'multicast',
    'broadcast',
    'locally-administered-address',
    'random-mac-address',
    'switch',
    'frame',
    'fcs',
    'crc',
    'padding',
    'ethertype',
    'preamble',
    'collision',
    'csma-cd',
    'half-duplex',
    'full-duplex',
    'ip-address',
    'router',
    'arp',
  ],
};

export default lesson;
