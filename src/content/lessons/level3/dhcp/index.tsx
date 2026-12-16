import type { Lesson } from '@/content/types';
import { DHCP_LAB_ID, DhcpLeaseLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { StaticDeeper, TheProblem } from './s1-problem';
import { MessageDeeper, TheFourMessages } from './s2-dora';
import { ReservationDeeper, WhatItHandsOut } from './s3-handout';
import { LeaseLengthDeeper, Leases } from './s4-leases';
import { DeclineDeeper, WhenItFails } from './s5-fails';
import { RelayDeeper, WhereTheServerLives } from './s6-where';
import { CommonMistakes, NoAddressChecklist } from './s7-mistakes';
import { DORA_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.7 "DHCP". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-dhcp',
  hook: 'You join a friend’s Wi-Fi and a second later the web works. You never typed an address, a mask or a gateway. Who gave your phone its settings, and what happens when nobody does?',
  analogy: (
    <>
      <p>
        Think of a hotel reception desk. You arrive without a room, so you ask
        the desk, not any one person in particular: &ldquo;do you have a
        room?&rdquo; The desk offers room 100. You say &ldquo;I will take room
        100&rdquo;. The desk writes your name next to the room, gives you the
        key and tells you when checkout is. Before checkout, you ask to extend
        your stay. If you do not, the room goes back to the pool and the next
        guest can have it.
      </p>
      <p>
        Where the comparison stops working: a hotel has a person who can explain
        and bargain. A DHCP server follows fixed rules and answers in the same
        four messages every time. And if the desk is closed, the computer does
        not wait outside: after a while it gives itself a link-local address
        that works only with neighbours on the same corridor.
      </p>
    </>
  ),
  sections: [
    {
      id: 'the-problem',
      title: 'The problem: typing addresses does not scale',
      body: <TheProblem />,
      deeper: [
        {
          title: 'When a typed address is still the right choice',
          body: <StaticDeeper />,
        },
      ],
    },
    {
      id: 'dora',
      title: 'Discover, Offer, Request, Acknowledge: the four messages',
      body: <TheFourMessages />,
      deeper: [
        {
          title: 'What is inside a DHCP message',
          body: <MessageDeeper />,
        },
      ],
    },
    {
      id: 'what-it-hands-out',
      title: 'What the server hands out: pool, gateway, DNS and lease time',
      body: <WhatItHandsOut />,
      deeper: [
        {
          title: 'Reservations: the same address every time',
          body: <ReservationDeeper />,
        },
      ],
    },
    {
      id: 'leases',
      title: 'Leases, renewal and expiry: what happens as time passes',
      body: <Leases />,
      deeper: [
        {
          title: 'Short leases and long leases',
          body: <LeaseLengthDeeper />,
        },
      ],
    },
    {
      id: 'when-it-fails',
      title: 'When DHCP fails: 169.254.x.y, a full pool and a missing server',
      body: <WhenItFails />,
      deeper: [
        {
          title: 'How a client checks the address before it uses it',
          body: <DeclineDeeper />,
        },
      ],
    },
    {
      id: 'where-the-server-lives',
      title: 'Where the server lives: the router, a server or a relay',
      body: <WhereTheServerLives />,
      deeper: [
        {
          title: 'How a relay agent carries a request to another network',
          body: <RelayDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about DHCP',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a computer with no working address',
          body: <NoAddressChecklist />,
        },
      ],
    },
  ],
  primarySimulationId: DORA_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: DHCP_LAB_ID,
      title: 'DHCP lease',
      render: ({ onDone }) => <DhcpLeaseLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A new device broadcasts a Discover, a DHCP server offers an address, the device requests it and the server acknowledges: the device then holds that address, with a mask, gateway and DNS server, for a lease that it renews before it ends.',
    takeaways: [
      'The four messages are Discover, Offer, Request and Acknowledge, in that order. Discover and Request are broadcasts from 0.0.0.0, in UDP from port 68 to port 67.',
      'The server hands out an address from its pool together with the mask, the gateway, the DNS server and a lease time.',
      'A lease is permission for a time. By default a client renews at 50 percent (T1) and broadcasts at 87.5 percent (T2).',
      'If nobody answers, or the pool is full, the computer gives itself a 169.254.x.y link-local address that reaches nothing beyond its own link.',
      'A broadcast does not cross a router, so a server in another network needs a relay.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'dhcp',
    'dhcp-server',
    'dhcp-client',
    'dora',
    'udp',
    'broadcast',
    'mac-address',
    'address-pool',
    'ip-address',
    'subnet-mask',
    'default-gateway',
    'dns',
    'lease',
    'renewal',
    'dhcp-reservation',
    'link-local-address',
    'apipa',
    'arp',
    'dhcp-relay',
    'dhcp-option',
  ],
};

export default lesson;
