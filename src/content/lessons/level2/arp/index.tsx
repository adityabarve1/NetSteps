import type { Lesson } from '@/content/types';
import { ARP_CACHE_LAB_ID, ArpCacheLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { TheGap, TwoAddressesDeeper } from './s1-gap';
import { PacketDeeper, TheRequest } from './s2-request';
import { MergeRuleDeeper, ReplyAndCache } from './s3-reply';
import { CacheLifetime, RealLifetimesDeeper } from './s4-lifetime';
import { GatewayFailureDeeper, ToAnotherNetwork } from './s5-gateway';
import { ProxyArpDeeper, SpecialMessages } from './s6-special';
import { ArpTrustsEveryone, DuplicateAddressDeeper } from './s7-trust';
import { CommonMistakes, TroubleshootingDeeper } from './s8-mistakes';
import { ARP_SIM_ID } from './sim';
import { ArpTryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.5 "ARP". This file only assembles the parts, in the order of spec
// section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l2-arp',
  hook: 'You type a ping to 192.168.1.20 and it works at once. But the network card can only send to MAC addresses, and all you gave it was an IP address. How did your computer find the right MAC address?',
  analogy: (
    <>
      <p>
        Picture a big room full of people, each wearing a name tag and a badge
        number. You know that you want to talk to Priya, but deliveries in this
        room go by badge number. So you call out: &ldquo;Who is Priya? Tell me
        your badge number.&rdquo; Everyone hears you, and only Priya answers.
        She tells you her number directly, and you write it on a sticky note.
        Next time you look at the note and do not call out again.
      </p>
      <p>
        Where the comparison stops working: sticky notes go out of date, so a
        computer forgets its notes after a while. You could see Priya answer,
        but ARP has no way to check who is answering, so a false reply can work.
        And the room is one local network: your call does not carry through the
        door to the next room.
      </p>
    </>
  ),
  sections: [
    {
      id: 'the-gap-arp-fills',
      title:
        'The gap ARP fills: you know the IP address, Ethernet needs the MAC',
      body: <TheGap />,
      deeper: [
        {
          title: 'Why does a computer need two kinds of address?',
          body: <TwoAddressesDeeper />,
        },
      ],
    },
    {
      id: 'the-arp-request',
      title: 'The ARP request: a question for the whole network',
      body: <TheRequest />,
      deeper: [
        {
          title: 'The 28-byte ARP message, field by field',
          body: <PacketDeeper />,
        },
      ],
    },
    {
      id: 'the-reply-and-the-cache',
      title: 'The reply and the cache: ask once, remember for a while',
      body: <ReplyAndCache />,
      deeper: [
        {
          title: 'Why PC2 learns PC1 from a question but PC3 does not',
          body: <MergeRuleDeeper />,
        },
      ],
    },
    {
      id: 'how-long-the-cache-lasts',
      title: 'How long the cache lasts, and what goes wrong',
      body: <CacheLifetime />,
      deeper: [
        {
          title: 'How long do real computers keep an entry?',
          body: <RealLifetimesDeeper />,
        },
      ],
    },
    {
      id: 'another-network',
      title: 'Talking to another network: ARP for the gateway',
      body: <ToAnotherNetwork />,
      deeper: [
        {
          title: 'What it means when the gateway stops answering',
          body: <GatewayFailureDeeper />,
        },
      ],
    },
    {
      id: 'special-messages',
      title: 'Special ARP messages: announcements, probes and IPv6',
      body: <SpecialMessages />,
      deeper: [
        {
          title: 'What is proxy ARP?',
          body: <ProxyArpDeeper />,
        },
      ],
    },
    {
      id: 'arp-trusts-everyone',
      title: 'ARP trusts everyone: why a false answer can work',
      body: <ArpTrustsEveryone />,
      deeper: [
        {
          title: 'What happens when two computers have the same address?',
          body: <DuplicateAddressDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about ARP',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for a ping that fails on your own network',
          body: <TroubleshootingDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: ARP_SIM_ID,
  tryIt: <ArpTryIt />,
  labs: [
    {
      id: ARP_CACHE_LAB_ID,
      title: 'Fill an ARP cache',
      render: ({ onDone }) => <ArpCacheLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'ARP lets a computer on a local network ask who has an IP address, using a broadcast, and keep the MAC address that answers in a cache for a while.',
    takeaways: [
      'An Ethernet frame needs a MAC address, and a computer often starts with only an IP address. ARP fills the gap.',
      'An ARP request is a broadcast, sent to FF-FF-FF-FF-FF-FF. The reply is sent to the one computer that asked. The target also learns the asker, and other computers keep nothing.',
      'Answers are kept in the ARP cache and forgotten after a while, so the question is not asked for every packet. Real systems use their own times.',
      'ARP stays on one local network. For a far address, a computer asks for the MAC address of its default gateway.',
      'ARP has no authentication, so false replies are possible. That is ARP spoofing, which the security level covers. IPv6 uses NDP instead of ARP.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'arp',
    'ip-address',
    'mac-address',
    'frame',
    'ethernet',
    'ping',
    'broadcast',
    'unicast',
    'ethertype',
    'fcs',
    'padding',
    'rfc',
    'subnet',
    'default-gateway',
    'router',
    'arp-request',
    'arp-reply',
    'arp-cache',
    'gratuitous-arp',
    'arp-probe',
    'ndp',
    'proxy-arp',
    'arp-spoofing',
  ],
};

export default lesson;
