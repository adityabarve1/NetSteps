import type { Lesson } from '@/content/types';
import {
  JOIN_LAB_ID,
  JoinTwoNetworksLab,
  WHICH_ROUTE_LAB_ID,
  WhichRouteLab,
} from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { LookupSpeedDeeper, WhatARouterDoes } from './s1-what';
import { GatewayRevisited, ProxyArpDeeper } from './s2-gateway';
import { MetricsDeeper, TheRoutingTable } from './s3-table';
import { LongestMatch } from './s4-longest';
import { FollowingAPacket, TtlChecksumDeeper } from './s5-following';
import { WhenItGoesWrong } from './s6-wrong';
import { CommonMistakes, RoutingChecklistDeeper } from './s7-mistakes';
import { HOP_SIM_ID } from './sim';
import { TryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 3.5 "Routers and routing tables". This file only assembles the
// parts, in the order of spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l3-routers-routing-tables',
  hook: 'Your computer sends one packet to a server on the other side of the world. It does not know the way. Neither does any single router on the path. So how does the packet get there?',
  analogy: (
    <>
      <p>
        Think of road junctions with signposts. At each junction, a sign says
        &ldquo;Leeds this way, Manchester that way&rdquo;. A driver does not
        need a map of the whole country. At each junction they read the sign for
        their town and take that road. A router is a junction, and its routing
        table is the signpost. If two signs fit, such as &ldquo;the North&rdquo;
        and &ldquo;Leeds&rdquo;, the driver follows the more specific one.
      </p>
      <p>
        Where the comparison stops working: a car stays the same car at every
        junction, but a router builds a new frame for every cable, with new MAC
        addresses. Signposts also stay the same, while a router&rsquo;s table
        can be changed by people or by other routers. And a router never sees
        the whole route, only the next hop.
      </p>
    </>
  ),
  sections: [
    {
      id: 'what-a-router-does',
      title: 'What a router does, and how it differs from a switch',
      body: <WhatARouterDoes />,
      deeper: [
        {
          title: 'How big routers find a row quickly',
          body: <LookupSpeedDeeper />,
        },
      ],
    },
    {
      id: 'default-gateway',
      title: 'The default gateway: where a computer sends everything else',
      body: <GatewayRevisited />,
      deeper: [
        {
          title: 'Proxy ARP: a router answering for someone else',
          body: <ProxyArpDeeper />,
        },
      ],
    },
    {
      id: 'routing-table',
      title: 'The routing table and where its rows come from',
      body: <TheRoutingTable />,
      deeper: [
        {
          title: 'What the metric does and does not decide',
          body: <MetricsDeeper />,
        },
      ],
    },
    {
      id: 'longest-prefix',
      title: 'Longest prefix match: the most specific row wins',
      body: <LongestMatch />,
    },
    {
      id: 'following-a-packet',
      title: 'Following one packet, hop by hop',
      body: <FollowingAPacket />,
      deeper: [
        {
          title: 'TTL and the IPv4 header checksum at each router',
          body: <TtlChecksumDeeper />,
        },
      ],
    },
    {
      id: 'when-it-goes-wrong',
      title: 'When routing goes wrong: five failures and their messages',
      body: <WhenItGoesWrong />,
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about routers',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a ping that does not arrive',
          body: <RoutingChecklistDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: HOP_SIM_ID,
  tryIt: <TryIt />,
  labs: [
    {
      id: JOIN_LAB_ID,
      title: 'Join two networks with a router',
      render: ({ onDone }) => <JoinTwoNetworksLab onDone={onDone} />,
    },
    {
      id: WHICH_ROUTE_LAB_ID,
      title: 'Which route?',
      render: ({ onDone }) => <WhichRouteLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A router reads the destination IP address, finds the matching row of its routing table with the longest prefix, and sends the packet toward the next hop in a new frame with a lower TTL.',
    takeaways: [
      'A computer sends everything that is not on its own network to its default gateway, which is a router address on its own network.',
      'A routing table lists networks, next hops and exit interfaces. Connected routes appear by themselves, and static routes are typed by a person.',
      'When several rows match, the longest prefix wins. The default route 0.0.0.0/0 matches everything and is used last.',
      'At each hop the MAC addresses change and the IP addresses stay the same. The TTL goes down by one at every router.',
      'With no matching row, the router drops the packet and usually sends an error back. A route is needed in both directions.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'router',
    'interface',
    'default-gateway',
    'arp',
    'routing-table',
    'next-hop',
    'metric',
    'connected-route',
    'static-route',
    'default-route',
    'longest-prefix-match',
    'icmp',
    'hop-by-hop',
    'ttl',
    'checksum',
    'routing-loop',
    'proxy-arp',
    'switch',
  ],
};

export default lesson;
