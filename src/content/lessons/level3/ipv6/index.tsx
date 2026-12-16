import type { Lesson } from '@/content/types';
import { Ipv6PracticeLab, IPV6_PRACTICE_LAB_ID } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { ScaleDeeper, WhyNew } from './s1-why';
import { ReadingBackDeeper, WritingAddresses } from './s2-writing';
import { AddressTypes, UniqueLocalDeeper } from './s3-types';
import { AllocationDeeper, GettingAnAddress } from './s4-address';
import { HeaderDeeper, SolicitedNodeDeeper, WhatChanges } from './s5-changes';
import { LivingWithBoth } from './s6-both';
import { CommonMistakes, ReadingChecklistDeeper } from './s7-mistakes';
import { IPV6_SHORTEN_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.4 "IPv6". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-ipv6',
  hook: 'Look at 2001:db8::8:800:200c:417a. It has colons, letters and a double colon, and it is a real kind of internet address. Why did the internet need addresses that look like this, and how do you read one?',
  analogy: (
    <>
      <p>
        Think of telephone numbers. When a country runs out of numbers, it adds
        digits. The new, longer numbers hold far more phones, and people learn
        to write them in groups so that they are easier to read. IPv6 does the
        same for the internet: the address gets much longer, and the groups and
        the shortening rules make it readable.
      </p>
      <p>
        Where the comparison stops working: lengthening a phone number leaves
        the old numbers working. An IPv4 address is not an IPv6 address with
        digits missing, and a device with only IPv4 cannot talk to a device with
        only IPv6 without help. IPv6 also changes how neighbours are found and
        drops broadcast, which is more than a longer number.
      </p>
    </>
  ),
  sections: [
    {
      id: 'why-a-new-version',
      title: 'Why a new version of IP exists',
      body: <WhyNew />,
      deeper: [
        { title: 'How big 2 to the power 128 is', body: <ScaleDeeper /> },
      ],
    },
    {
      id: 'writing-an-address',
      title: 'Writing a 128-bit address: groups and ::',
      body: <WritingAddresses />,
      deeper: [
        {
          title: 'Reading a short address back, and IPv4 inside IPv6',
          body: <ReadingBackDeeper />,
        },
      ],
    },
    {
      id: 'address-types',
      title: 'Address types and their prefixes',
      body: <AddressTypes />,
      deeper: [
        {
          title: 'Why unique local addresses start with fd',
          body: <UniqueLocalDeeper />,
        },
      ],
    },
    {
      id: 'getting-an-address',
      title: 'How a device gets its IPv6 address',
      body: <GettingAnAddress />,
      deeper: [
        {
          title: 'How big a block of addresses does a site get?',
          body: <AllocationDeeper />,
        },
      ],
    },
    {
      id: 'what-changes',
      title: 'What changes from IPv4',
      body: <WhatChanges />,
      deeper: [
        { title: 'The IPv6 header, field by field', body: <HeaderDeeper /> },
        {
          title: 'The multicast address behind neighbour discovery',
          body: <SolicitedNodeDeeper />,
        },
      ],
    },
    {
      id: 'living-with-both',
      title: 'Living with both: dual stack',
      body: <LivingWithBoth />,
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about IPv6',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'How to read an address you have not seen before',
          body: <ReadingChecklistDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: IPV6_SHORTEN_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: IPV6_PRACTICE_LAB_ID,
      title: 'IPv6 practice',
      render: ({ onDone }) => <Ipv6PracticeLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'An IPv6 address is 128 bits, written as eight hex groups that you shorten with two rules, and its first bits tell you what kind of address it is.',
    takeaways: [
      'IPv6 addresses have 128 bits, written as eight groups of up to four hex digits. IPv6 was made because IPv4 addresses are running short.',
      'Shorten an address by dropping leading zeros and replacing the longest run of zero groups with ::, which may appear only once.',
      'The prefix tells the type: fe80::/10 is link-local, fc00::/7 is unique local, ff00::/8 is multicast and 2000::/3 is global unicast.',
      'A device makes its own address from the prefix a router announces and a 64-bit interface identifier, which comes from the MAC address or is random.',
      'IPv6 has no broadcast and no ARP: multicast and NDP do those jobs. Networks often run IPv4 and IPv6 side by side.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'ipv4',
    'ipv6',
    'nat',
    'hexadecimal',
    'hextet',
    'ipv4-mapped-address',
    'global-unicast-address',
    'link-local-address',
    'unique-local-address',
    'multicast',
    'interface-identifier',
    'slaac',
    'eui-64',
    'ndp',
    'icmpv6',
    'hop-limit',
    'solicited-node-multicast',
    'dual-stack',
  ],
};

export default lesson;
