import type { Lesson } from '@/content/types';
import { SWITCH_TABLE_LAB_ID, SwitchTableLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { BridgeDeeper, TheProblem } from './s1-problem';
import { HowASwitchLearns, MovedDeviceDeeper } from './s2-learning';
import { FirstReplyDeeper, ForwardFloodFilter } from './s3-decisions';
import { BroadcastsAndDomains, MulticastDeeper } from './s4-broadcasts';
import { AgingDeeper, Forgetting } from './s5-forgetting';
import { InsideASwitch, StoreForwardDeeper } from './s6-inside';
import { LayerThreeDeeper, MoreThanOneSwitch } from './s7-many-switches';
import { CommonMistakes, TroubleshootingDeeper } from './s8-mistakes';
import { SWITCH_LEARNING_SIM_ID } from './sim';
import { SwitchTryIt } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.4 "Switches". This file only assembles the parts, in the order of
// spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l2-switches',
  hook: 'Ten computers in one office share a single box, and each still gets its own data without hearing everyone else’s. How does the box know which cable leads to which computer?',
  analogy: (
    <>
      <p>
        Picture the mail room of a large office. On the first day the clerk
        knows nobody. A letter comes in from a desk on the third floor, and the
        clerk reads the return address and notes that this person sits on the
        third floor. A letter for someone the clerk has never seen goes to every
        floor, and the right person takes it. A letter for someone already noted
        goes straight to the right floor. After a few days the clerk rarely has
        to ask anyone.
      </p>
      <p>
        Where the comparison stops working: a switch reads a 48-bit hardware
        address in a frame header, not a name on an envelope, and it never opens
        the letter. It decides in dedicated hardware in a tiny fraction of a
        second. Unlike a clerk, it forgets a person if nothing arrives from them
        for a few minutes, and it has no idea who anyone really is.
      </p>
    </>
  ),
  sections: [
    {
      id: 'the-problem-a-switch-solves',
      title:
        'The problem a switch solves: one box instead of a cable to everyone',
      body: <TheProblem />,
      deeper: [
        {
          title: 'Switches, bridges and the word “layer 2”',
          body: <BridgeDeeper />,
        },
      ],
    },
    {
      id: 'how-a-switch-learns',
      title: 'How a switch learns: it reads the source address',
      body: <HowASwitchLearns />,
      deeper: [
        {
          title: 'What happens when a device moves to another port?',
          body: <MovedDeviceDeeper />,
        },
      ],
    },
    {
      id: 'forward-flood-or-filter',
      title: 'Forward, flood or filter: what a switch does with each frame',
      body: <ForwardFloodFilter />,
      deeper: [
        {
          title: 'Why flooding is only needed for the first frame or two',
          body: <FirstReplyDeeper />,
        },
      ],
    },
    {
      id: 'broadcasts-and-domains',
      title: 'Broadcasts, unknown destinations and the two kinds of domain',
      body: <BroadcastsAndDomains />,
      deeper: [
        {
          title: 'How multicast frames are handled, and IGMP snooping',
          body: <MulticastDeeper />,
        },
      ],
    },
    {
      id: 'forgetting',
      title: 'Forgetting: aging, unplugged cables and moved devices',
      body: <Forgetting />,
      deeper: [
        {
          title: 'Why 300 seconds, and what happens when the table is full',
          body: <AgingDeeper />,
        },
      ],
    },
    {
      id: 'inside-a-switch',
      title:
        'Inside a switch: store-and-forward, cut-through and managed boxes',
      body: <InsideASwitch />,
      deeper: [
        {
          title: 'Working out the store-and-forward wait',
          body: <StoreForwardDeeper />,
        },
      ],
    },
    {
      id: 'more-than-one-switch',
      title: 'More than one switch: trunks, loops and broadcast storms',
      body: <MoreThanOneSwitch />,
      deeper: [
        {
          title: 'What is a layer 3 switch?',
          body: <LayerThreeDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about switches',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'A checklist for two computers that cannot reach each other',
          body: <TroubleshootingDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: SWITCH_LEARNING_SIM_ID,
  tryIt: <SwitchTryIt />,
  labs: [
    {
      id: SWITCH_TABLE_LAB_ID,
      title: 'Fill a switch table',
      render: ({ onDone }) => <SwitchTableLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A switch learns which MAC address is on which port from the source address of every frame, then forwards to one port, floods when it does not know, and forgets quiet devices after a while.',
    takeaways: [
      'A hub repeats every signal to every port. A switch reads the MAC addresses in each frame and sends it only where it needs to go.',
      'A switch learns from the source address of every frame it receives, and writes the address and the port in its MAC table.',
      'Known destination: forward to one port. Unknown destination or broadcast: flood to every port except the incoming one. Same port: filter.',
      'Rows are forgotten after a quiet time, often 300 seconds, and many switches drop the rows of a port when its cable is unplugged. A forgotten device is learned again from its next frame.',
      'Each switch port is its own collision domain, and one switch is one broadcast domain. Cables in a loop cause broadcast storms, which spanning tree prevents.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'hub',
    'switch',
    'frame',
    'mac-address',
    'mac-table',
    'switch-port',
    'forwarding',
    'flooding',
    'filtering',
    'broadcast',
    'collision-domain',
    'broadcast-domain',
    'aging-time',
    'store-and-forward',
    'fcs',
    'cut-through',
    'unmanaged-switch',
    'broadcast-storm',
  ],
};

export default lesson;
