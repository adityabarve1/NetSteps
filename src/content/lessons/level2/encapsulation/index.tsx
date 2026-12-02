import type { Lesson } from '@/content/types';
import { FRAME_SIZES_LAB_ID, FrameSizesLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import { PayloadDeeper, WhatItIs } from './s1-what';
import { FieldsDeeper, PreambleDeeper, WhatHeadersHold } from './s2-headers';
import { SimLeavesOutDeeper, StepByStep } from './s3-step-by-step';
import {
  PaddingDroppedDeeper,
  TypeOrLengthDeeper,
  Unwrapping,
} from './s4-unwrapping';
import {
  OverheadAndMtu,
  RealSizesDeeper,
  WireBytesDeeper,
} from './s5-overhead';
import { NewFrameDeeper, OnTheWay } from './s6-on-the-way';
import { CommonMistakes, NotEncryptionDeeper } from './s7-mistakes';
import { ENCAPSULATION_SIM_ID } from './sim';
import { FrameSizeExplorer } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.2 "Encapsulation and headers". This file only assembles the parts,
// in the order of spec section 7; each part lives in its own file.
const lesson: Lesson = {
  id: 'l2-encapsulation',
  hook: 'A chat message is 100 bytes long, yet the frame that carries it across the cable is 158 bytes. Where did the extra 58 bytes come from, and what are they for?',
  analogy: (
    <>
      <p>
        Think of mailing a letter inside a parcel. You write the letter. You put
        it in an envelope and write a room number on it. The mail room puts that
        envelope in a bigger envelope with a building address. The courier puts
        the bigger envelope in a parcel with a label for this one delivery
        route. At the other end, each person opens only the wrapper meant for
        them, from the outside in, until the letter reaches its reader.
      </p>
      <p>
        Where the comparison stops working: paper wrappers are one piece each,
        while a header is a few bytes of numbers that a program reads. A parcel
        label is also thrown away at the end, but the network builds a new outer
        label for each new link. And a very short letter gets padding to reach a
        minimum size, which real mail never needs.
      </p>
    </>
  ),
  sections: [
    {
      id: 'what-is-encapsulation',
      title: 'What encapsulation is: wrapping data on the way down',
      body: <WhatItIs />,
      deeper: [
        {
          title: 'Why a layer never looks inside its payload',
          body: <PayloadDeeper />,
        },
      ],
    },
    {
      id: 'what-a-header-holds',
      title: 'What a header holds, and what a trailer is',
      body: <WhatHeadersHold />,
      deeper: [
        {
          title: 'Field by field: Ethernet, IPv4, TCP and UDP headers',
          body: <FieldsDeeper />,
        },
        {
          title: 'The preamble and the gap are not part of the frame',
          body: <PreambleDeeper />,
        },
      ],
    },
    {
      id: 'wrapping-step-by-step',
      title: 'Wrapping 100 bytes, step by step',
      body: <StepByStep />,
      deeper: [
        {
          title: 'What the simulation leaves out',
          body: <SimLeavesOutDeeper />,
        },
      ],
    },
    {
      id: 'unwrapping',
      title: 'Unwrapping: how each layer knows what comes next',
      body: <Unwrapping />,
      deeper: [
        {
          title: 'EtherType or length? Two meanings of one field',
          body: <TypeOrLengthDeeper />,
        },
        {
          title: 'How padding is dropped at the receiver',
          body: <PaddingDroppedDeeper />,
        },
      ],
    },
    {
      id: 'overhead-mtu-smallest-frame',
      title: 'Overhead, the MTU and the smallest frame',
      body: <OverheadAndMtu />,
      deeper: [
        {
          title:
            'Bytes on the cable: why 94.9 percent and 3.8 percent both fit',
          body: <WireBytesDeeper />,
        },
        {
          title: 'Why real frames can be bigger or messages smaller',
          body: <RealSizesDeeper />,
        },
      ],
    },
    {
      id: 'what-changes-on-the-way',
      title: 'What changes on the way: switches and routers',
      body: <OnTheWay />,
      deeper: [
        {
          title: 'Why a router cannot reuse the old frame',
          body: <NewFrameDeeper />,
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about headers',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'Wrapping is not hiding: headers are not encrypted',
          body: <NotEncryptionDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: ENCAPSULATION_SIM_ID,
  tryIt: <FrameSizeExplorer />,
  labs: [
    {
      id: FRAME_SIZES_LAB_ID,
      title: 'Frame sizes',
      render: ({ onDone }) => <FrameSizesLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'Each layer wraps the data in its own header on the way down, and the receiver removes the wrappers in reverse order, so 100 bytes of TCP data become a 158-byte frame.',
    takeaways: [
      'Encapsulation is each layer adding a header in front of its payload. Only Ethernet also adds a trailer, the 4-byte check value.',
      'Without options the headers are Ethernet 14, IPv4 20, TCP 20 and UDP 8 bytes. Over TCP, 100 bytes of data grow to 120, 140 and then a 158-byte frame.',
      'The receiver removes the headers from the outside in. Labels in each header say what comes next: the EtherType, the protocol number and the port.',
      'On standard Ethernet the MTU is 1500 bytes, a frame is 64 to 1518 bytes, and a short packet is padded. Small messages are mostly overhead.',
      'A switch passes the frame on unchanged. A router builds a new frame, with new MAC addresses, for every link.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'encapsulation',
    'decapsulation',
    'pdu',
    'header',
    'trailer',
    'payload',
    'segment',
    'datagram',
    'packet',
    'frame',
    'tcp',
    'udp',
    'byte',
    'ip-address',
    'mac-address',
    'fcs',
    'ethertype',
    'protocol-number',
    'hexadecimal',
    'mtu',
    'padding',
    'overhead',
    'switch',
    'router',
  ],
};

export default lesson;
