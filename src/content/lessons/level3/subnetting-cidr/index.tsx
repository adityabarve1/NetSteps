import type { Lesson } from '@/content/types';
import { SUBNET_PRACTICE_LAB_ID, SubnetPracticeLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { AndWalkDeeper, NetworkAndHostPart } from './s1-parts';
import { PrefixAndCidr, WildcardDeeper } from './s2-prefix';
import { PointToPointDeeper, SpecialAddresses } from './s3-special';
import { BitSlider, RouterUsesMaskDeeper } from './s4-slider';
import { SplitFormulaDeeper, WorkedSubnetting } from './s5-worked';
import { SameNetworkOrNot, WrongMaskDeeper } from './s6-same';
import { AggregationDeeper, Summarising } from './s7-summary';
import { CommonMistakes, MaskChecklistDeeper } from './s8-mistakes';
import { PREFIX_SLIDER_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.2 "Subnetting and CIDR". This file only assembles the parts, in the
// order of spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-subnetting-cidr',
  hook: 'Your home network and a company with thousands of computers both use the same kind of address. So how does a device know which other devices are on its own network, and which are far away? One small number decides it.',
  analogy: (
    <>
      <p>
        Think of a phone number with an area code. The first digits say which
        town you are calling and the last digits say which phone in that town. A
        subnet mask works like a rule that says how many of the digits are the
        area code. Move the rule one digit and you get more, smaller towns, or
        fewer, bigger ones.
      </p>
      <p>
        Where the comparison stops working: area codes usually have a fixed
        length in most countries, but the line in an IP address can fall after
        any of its 32 bits, and different networks on the same internet use
        different lengths. Also, a phone number is dialled by a person, while a
        computer checks the mask itself, in binary, for every packet.
      </p>
    </>
  ),
  sections: [
    {
      id: 'network-part-and-host-part',
      title: 'Network part and host part: the mask as a stencil',
      body: <NetworkAndHostPart />,
      deeper: [
        {
          title: 'The AND of address and mask, one bit at a time',
          body: <AndWalkDeeper />,
        },
      ],
    },
    {
      id: 'prefix-length-and-cidr',
      title: 'The prefix length and CIDR notation',
      body: <PrefixAndCidr />,
      deeper: [
        {
          title: 'Wildcard masks, and masks that are not allowed',
          body: <WildcardDeeper />,
        },
      ],
    },
    {
      id: 'special-addresses',
      title: 'Three kinds of address in every subnet',
      body: <SpecialAddresses />,
      deeper: [
        {
          title: 'Why /31 exists, and the old subnet-zero rule',
          body: <PointToPointDeeper />,
        },
      ],
    },
    {
      id: 'bit-slider',
      title: 'The bit slider: moving the line',
      body: <BitSlider />,
      deeper: [
        {
          title: 'How a router uses the mask',
          body: <RouterUsesMaskDeeper />,
        },
      ],
    },
    {
      id: 'worked-subnetting',
      title: 'Worked subnetting: finding a subnet and splitting one',
      body: <WorkedSubnetting />,
      deeper: [
        {
          title: 'How many subnets and how many hosts for any split',
          body: <SplitFormulaDeeper />,
        },
      ],
    },
    {
      id: 'same-network-or-not',
      title: 'Same network or not: the check every device makes',
      body: <SameNetworkOrNot />,
      deeper: [
        {
          title: 'What a wrong mask does to one device',
          body: <WrongMaskDeeper />,
        },
      ],
    },
    {
      id: 'summarising-networks',
      title: 'Summarising networks: supernetting and route aggregation',
      body: <Summarising />,
      deeper: [
        {
          title: 'Why aggregation keeps the internet manageable',
          body: <AggregationDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about subnets',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a device that cannot reach another',
          body: <MaskChecklistDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: PREFIX_SLIDER_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: SUBNET_PRACTICE_LAB_ID,
      title: 'Subnetting practice',
      render: ({ onDone }) => <SubnetPracticeLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'The prefix length says how many of the 32 bits name the network; the rest name the host, and a device ANDs addresses with the mask to decide who is local.',
    takeaways: [
      'A subnet mask has a 1 for each network bit and a 0 for each host bit. The prefix length /26 is the count of the 1s.',
      'A subnet with h host bits has 2 to the power h addresses and 2 to the power h minus 2 usable hosts. /31 and /32 are the exceptions.',
      'The block size trick finds a subnet fast: 256 minus the mask number, then the multiple that fits.',
      'Two addresses are on the same network when each, ANDed with the mask, gives the same result. Otherwise a device uses its default gateway.',
      'Aligned neighbouring networks can be joined into one block with a shorter prefix. That is route aggregation.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'ip-address',
    'subnet-mask',
    'network-address',
    'subnetting',
    'subnet',
    'prefix-length',
    'slash-notation',
    'cidr',
    'classless-addressing',
    'broadcast-address',
    'usable-address',
    'router',
    'routing-table',
    'block-size',
    'arp',
    'default-gateway',
    'wildcard-mask',
    'supernetting',
    'route-aggregation',
  ],
};

export default lesson;
