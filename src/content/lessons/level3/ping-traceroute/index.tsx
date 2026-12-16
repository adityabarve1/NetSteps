import type { Lesson } from '@/content/types';
import {
  FAULT_LAB_ID,
  FindTheFaultLab,
  READ_LAB_ID,
  ReadTracerouteLab,
} from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { IcmpMessageDeeper, WhatPingDoes } from './s1-ping';
import { Icmpv6Deeper, ReadingPing } from './s2-reading';
import { TtlOneDeeper, TtlSection } from './s3-ttl';
import { HowATraceEndsDeeper, TracerouteTrick } from './s4-traceroute';
import { ReadingTraceroute, ThirtyRowsDeeper } from './s5-reading';
import {
  BlockingIcmpDeeper,
  PathMtuDeeper,
  WhatTheyCannotTell,
} from './s6-limits';
import { TroubleshootingRoutine } from './s7-routine';
import { CommonMistakes, ReadingOrderDeeper } from './s8-mistakes';
import { TRACE_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.8 "ping and traceroute". This file only assembles the parts, in
// the order of spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-ping-traceroute',
  hook: 'A page will not load. Is the fault in your computer, in your router, or somewhere far away? Two small commands, ping and traceroute, can usually tell you which, and they do it with one very simple trick.',
  analogy: (
    <>
      <p>
        Imagine a parcel marked &ldquo;give up after four hand-overs&rdquo;. At
        every post office it passes, the clerk crosses out one number. The clerk
        who crosses out the last one does not send the parcel on. They send a
        note back to you saying which post office they are. Post a parcel marked
        &ldquo;one&rdquo;, then &ldquo;two&rdquo;, then &ldquo;three&rdquo;, and
        the notes name the post offices, in order. That is traceroute. Ping is
        the shorter version: one parcel that says &ldquo;please send something
        back&rdquo;, and a stopwatch.
      </p>
      <p>
        Where the comparison stops working: real routers lower the count by one
        for each device, not by a clerk&rsquo;s whim, and the count is for
        packets, not parcels. Some post offices do not send notes, and a note
        may come home by a different road than the parcel took. And a note that
        never arrives does not mean the parcel was lost.
      </p>
    </>
  ),
  sections: [
    {
      id: 'what-ping-does',
      title: 'Ping: asking "are you there?" with an ICMP echo',
      body: <WhatPingDoes />,
      deeper: [
        {
          title: 'What is inside an ICMP message',
          body: <IcmpMessageDeeper />,
        },
      ],
    },
    {
      id: 'reading-ping',
      title: 'Reading ping output: who sent the line?',
      body: <ReadingPing />,
      deeper: [{ title: 'ICMPv6 and ping for IPv6', body: <Icmpv6Deeper /> }],
    },
    {
      id: 'ttl',
      title: 'TTL: the counter that makes a router drop a packet',
      body: <TtlSection />,
      deeper: [
        {
          title: 'Where does a packet with TTL 1 stop?',
          body: <TtlOneDeeper />,
        },
      ],
    },
    {
      id: 'traceroute',
      title: 'Traceroute: probes with a growing TTL',
      body: <TracerouteTrick />,
      deeper: [
        {
          title: 'How a trace ends, and what !H and !N mean',
          body: <HowATraceEndsDeeper />,
        },
      ],
    },
    {
      id: 'reading-traceroute',
      title: 'Reading a traceroute: rows, times, stars and loops',
      body: <ReadingTraceroute />,
      deeper: [
        {
          title: 'Why a trace stops at 30 rows',
          body: <ThirtyRowsDeeper />,
        },
      ],
    },
    {
      id: 'limits',
      title: 'What ping and traceroute cannot tell you',
      body: <WhatTheyCannotTell />,
      deeper: [
        {
          title: 'Why some networks block ICMP, and what it costs',
          body: <BlockingIcmpDeeper />,
        },
        {
          title: 'Path MTU discovery in one paragraph',
          body: <PathMtuDeeper />,
        },
      ],
    },
    {
      id: 'routine',
      title: 'A troubleshooting routine: from your computer outward',
      body: <TroubleshootingRoutine />,
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about ping and traceroute',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'How to read a trace that does not arrive',
          body: <ReadingOrderDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: TRACE_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: FAULT_LAB_ID,
      title: 'Find the fault',
      render: ({ onDone }) => <FindTheFaultLab onDone={onDone} />,
    },
    {
      id: READ_LAB_ID,
      title: 'Read a traceroute',
      render: ({ onDone }) => <ReadTracerouteLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'Ping sends an ICMP echo request and times the echo reply, and traceroute sends probes with a growing TTL so that each router that drops one reports itself.',
    takeaways: [
      'Ping uses ICMP echo messages (type 8 request, type 0 reply), not TCP or UDP. A reply is good evidence; a missing reply is weak evidence.',
      'Every router lowers the TTL by one and drops the packet at zero, sending back an ICMP time exceeded message (type 11, code 0) from its own address.',
      'Read who sent each line: the target, a router on the way, or your own computer. The address in the line tells you.',
      'A row of stars means no answer came back, not that packets are lost. Middle rows show the round trip to that router, not the delay to the end.',
      'Work outward: loopback, your own address, your gateway, a far address, then traceroute to see where it stops.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'ping',
    'icmp',
    'echo-request',
    'echo-reply',
    'round-trip-time',
    'ttl',
    'packet-loss',
    'arp',
    'routing-loop',
    'destination-unreachable',
    'icmpv6',
    'hop-limit',
    'traceroute',
    'time-exceeded',
    'hop',
    'icmp-rate-limiting',
    'asymmetric-routing',
    'loopback-address',
  ],
};

export default lesson;
