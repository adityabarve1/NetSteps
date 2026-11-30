import type { Lesson } from '@/content/types';
import { LAYERS_LAB_ID, LayersLab } from './lab';
import { quiz } from './quiz';
import { RealComputer } from './real';
import {
  PeerLayersDeeper,
  ProtocolVsLayerDeeper,
  WhyLayers,
} from './s1-why-layers';
import {
  HardToPointAtDeeper,
  MnemonicDeeper,
  OsiLayers,
  SublayersDeeper,
} from './s2-osi-layers';
import {
  HistoryDeeper,
  OsiProtocolsDeeper,
  TcpIpModel,
} from './s3-tcpip-model';
import {
  DownAndUp,
  LeavesOutDeeper,
  ReverseOrderDeeper,
} from './s4-down-and-up';
import { Devices, LayerThreeSwitchDeeper, SpanDeeper } from './s5-devices';
import { IcmpDeeper, RealProtocols, TlsDeeper } from './s6-real-protocols';
import { CommonMistakes, TroubleshootDeeper } from './s7-mistakes';
import { LAYERS_SIM_ID } from './sim';
import { SortIntoLayers } from './try';
import { CheatSheet, WhyItMatters } from './wrapUp';

// Lesson 2.1 "OSI and TCP/IP", the template for the other Level 2 lessons.
// This file only assembles the parts, in the order of spec section 7; each
// part lives in its own file.
const lesson: Lesson = {
  id: 'l2-osi-tcpip',
  hook: 'You press Send on a chat message and it appears on a friend’s screen a moment later. Between your keyboard and their screen, the message crosses a cable or a radio link, and at least four separate jobs happen along the way. What are those jobs, and why are they kept apart?',
  analogy: (
    <>
      <p>
        Think of sending a letter to a colleague in another office. You write
        it. An assistant puts it in an envelope and writes the street address.
        The mail room puts the envelope on the right van, and the driver drives
        it across town. At the other end, the same jobs happen in reverse order:
        the van arrives, the mail room hands the envelope on, and the assistant
        opens it and gives your colleague the letter. Each person does one job
        and only needs to know about the person directly before and directly
        after.
      </p>
      <p>
        Where the comparison stops working: a letter stays in one piece, but a
        network message may be cut into many pieces, and each layer adds its own
        note to the outside rather than using a new envelope you can see. The
        layers are jobs done by hardware and software in a fraction of a second,
        not people. And real networks sometimes merge two layers into one, as
        the TCP/IP model does.
      </p>
    </>
  ),
  sections: [
    {
      id: 'why-layers',
      title: 'Why networks are built in layers',
      body: <WhyLayers />,
      deeper: [
        {
          title: 'Peer layers: each layer talks to its twin',
          body: <PeerLayersDeeper />,
        },
        {
          title: 'Protocol or layer? What is the difference?',
          body: <ProtocolVsLayerDeeper />,
        },
      ],
    },
    {
      id: 'osi-layers',
      title: 'The seven OSI layers, from cable to application',
      body: <OsiLayers />,
      deeper: [
        { title: 'A phrase to remember the order', body: <MnemonicDeeper /> },
        { title: 'Layer 2 has two halves', body: <SublayersDeeper /> },
        {
          title: 'Why layers 5 and 6 are hard to point at',
          body: <HardToPointAtDeeper />,
        },
      ],
    },
    {
      id: 'tcpip-model',
      title: 'The TCP/IP model: the four layers the internet uses',
      body: <TcpIpModel />,
      deeper: [
        {
          title: 'Where the two models came from: ISO 7498 and the ARPANET',
          body: <HistoryDeeper />,
        },
        {
          title: 'OSI had its own protocols, and they did not win',
          body: <OsiProtocolsDeeper />,
        },
      ],
    },
    {
      id: 'down-and-up',
      title: 'A message going down one stack and up the other',
      body: <DownAndUp />,
      deeper: [
        {
          title: 'Why the receiver works in the opposite order',
          body: <ReverseOrderDeeper />,
        },
        {
          title: 'What the simulation leaves out',
          body: <LeavesOutDeeper />,
        },
      ],
    },
    {
      id: 'devices',
      title: 'Which device works at which layer',
      body: <Devices />,
      deeper: [
        {
          title: 'Layer 3 switches: when “a switch is layer 2” is not true',
          body: <LayerThreeSwitchDeeper />,
        },
        {
          title: 'Wi-Fi and Ethernet each cover two layers',
          body: <SpanDeeper />,
        },
      ],
    },
    {
      id: 'real-protocols',
      title: 'Where real protocols fit, and where they do not',
      body: <RealProtocols />,
      deeper: [
        { title: 'Where does TLS fit?', body: <TlsDeeper /> },
        { title: 'Where do ICMP and ping fit?', body: <IcmpDeeper /> },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes and myths about the layers',
      body: <CommonMistakes />,
      deeper: [
        {
          title: 'Troubleshooting by layer: which one to suspect first',
          body: <TroubleshootDeeper />,
        },
      ],
    },
  ],
  primarySimulationId: LAYERS_SIM_ID,
  tryIt: <SortIntoLayers />,
  labs: [
    {
      id: LAYERS_LAB_ID,
      title: 'Name the layer',
      render: ({ onDone }) => <LayersLab onDone={onDone} />,
    },
  ],
  realComputer: <RealComputer />,
  whyItMatters: <WhyItMatters />,
  quiz,
  recap: {
    oneLine:
      'A network splits its work into layers that each do one job: the OSI model names seven of them as a teaching map, and the internet runs on the four-layer TCP/IP protocols that match them.',
    takeaways: [
      'A layer is one job. It uses the layer below and serves the layer above, so one layer can change without the others.',
      'OSI has seven layers: 7 Application, 6 Presentation, 5 Session, 4 Transport, 3 Network, 2 Data link, 1 Physical. TCP/IP has four: Application, Transport, Internet and Link.',
      'A message goes down the sender’s layers, crosses the cable as bits and goes up the receiver’s layers in the opposite order. Only layer 1 touches the cable.',
      'A device works at a layer: a hub at 1, an ordinary switch at 2, a router at 3, and your computer at all of them. Some larger switches also work at 3.',
      'OSI is a reference model, not what the internet runs on, and a few protocols such as ARP and TLS do not fit one layer cleanly.',
    ],
    cheatSheet: <CheatSheet />,
  },
  glossary: [
    'layer',
    'header',
    'protocol',
    'osi-model',
    'reference-model',
    'application-layer',
    'presentation-layer',
    'session-layer',
    'transport-layer',
    'network-layer',
    'data-link-layer',
    'physical-layer',
    'pdu',
    'http',
    'tcp',
    'udp',
    'ip-address',
    'packet',
    'router',
    'frame',
    'mac-address',
    'switch',
    'tcp-ip-model',
    'rfc',
    'internet-layer',
    'link-layer',
    'host',
    'arp',
  ],
};

export default lesson;
