import type { Lesson } from '@/content/types';
import { NAT_LAB_ID, NatTableLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { ReuseDeeper, TheProblem } from './s1-problem';
import { ChecksumDeeper, WhatNatDoes } from './s2-what';
import { PortChoiceDeeper, TheTable } from './s3-table';
import { FilteringDeeper, Unsolicited } from './s4-unsolicited';
import { KeepAliveDeeper, Timeouts } from './s5-timeouts';
import { HairpinDeeper, WhatBreaks } from './s6-breaks';
import { CgnatAndIpv6, CgnatCheckDeeper } from './s7-cgnat';
import { CommonMistakes, NatChecklistDeeper } from './s8-mistakes';
import { NAT_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.6 "NAT". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-nat',
  hook: 'Your laptop, your phone and the TV are all online at the same moment, but your internet provider gave your home one public address. When a web page comes back, how does it find the right device?',
  analogy: (
    <>
      <p>
        Think of an office with one public phone number and a switchboard desk.
        Inside, every desk has its own extension. When Sam at extension 12 calls
        a customer, the receptionist notes &ldquo;line 3 belongs to extension
        12&rdquo; and places the call from the office number. When the customer
        calls back on line 3, the receptionist looks at the note and puts the
        call through to extension 12. A stranger who rings the main number and
        asks for nobody in particular gets no connection, because no note
        exists.
      </p>
      <p>
        Where the comparison stops working: the receptionist is a person who can
        use judgement, while a NAT router only follows its table. The table has
        one row for each connection, and rows disappear on their own after a
        timeout. The numbers are port numbers, and a few kinds of traffic hide
        addresses inside their data, which a switchboard has no equivalent for.
      </p>
    </>
  ),
  sections: [
    {
      id: 'the-problem',
      title: 'The problem NAT solves: many devices, few public addresses',
      body: <TheProblem />,
      deeper: [
        {
          title: 'Why every network may reuse private addresses',
          body: <ReuseDeeper />,
        },
      ],
    },
    {
      id: 'what-nat-does',
      title: 'What NAT does to a packet, out and back',
      body: <WhatNatDoes />,
      deeper: [
        {
          title: 'Why the router must fix the checksums',
          body: <ChecksumDeeper />,
        },
      ],
    },
    {
      id: 'translation-table',
      title: 'The translation table: one row for each connection',
      body: <TheTable />,
      deeper: [
        {
          title: 'How this simulation chooses outside ports',
          body: <PortChoiceDeeper />,
        },
      ],
    },
    {
      id: 'unsolicited-packets',
      title:
        'Why unsolicited packets are dropped, and why NAT is not a firewall',
      body: <Unsolicited />,
      deeper: [
        {
          title: 'Mapping and filtering: the choices a NAT has',
          body: <FilteringDeeper />,
        },
      ],
    },
    {
      id: 'timeouts',
      title: 'Timeouts and ports: how long rows last and how many fit',
      body: <Timeouts />,
      deeper: [
        {
          title: 'Why a quiet connection can break',
          body: <KeepAliveDeeper />,
        },
      ],
    },
    {
      id: 'what-breaks',
      title: 'What NAT breaks, and port forwarding',
      body: <WhatBreaks />,
      deeper: [
        {
          title: 'Hairpinning and static NAT',
          body: <HairpinDeeper />,
        },
      ],
    },
    {
      id: 'cgnat-and-ipv6',
      title: 'Carrier-grade NAT, double NAT and IPv6',
      body: <CgnatAndIpv6 />,
      deeper: [
        {
          title: 'How to tell whether your provider uses CGNAT',
          body: <CgnatCheckDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about NAT',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a ping that fails through a NAT router',
          body: <NatChecklistDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: NAT_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: NAT_LAB_ID,
      title: 'NAT table',
      render: ({ onDone }) => <NatTableLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A NAT router rewrites the source address and port of packets going out, remembers each connection in a translation table, and uses the table to rewrite the destination of replies coming back.',
    takeaways: [
      'Many private devices share one public address because the router gives each connection its own outside port and remembers it in a row.',
      'On the way out the router rewrites the source. On the way back it rewrites the destination, using the row.',
      'A packet from outside with no row is dropped because the router has nowhere to send it. That is not a firewall decision.',
      'Rows time out when idle. The timeouts in this simulation are 60 seconds for ping, 2 minutes for UDP and 2 hours 4 minutes for TCP; real devices differ.',
      'Port forwarding is a fixed row that lets outsiders reach one device on purpose. Providers may add a second NAT (CGNAT) with 100.64.0.0/10.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'nat',
    'napt',
    'public-address',
    'private-address',
    'inside-address',
    'outside-address',
    'port-number',
    'translation-table',
    'checksum',
    'port-forwarding',
    'alg',
    'hairpin-nat',
    'static-nat',
    'cgnat',
  ],
};

export default lesson;
