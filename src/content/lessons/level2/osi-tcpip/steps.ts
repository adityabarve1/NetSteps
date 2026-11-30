// The steps of the primary simulation. Pure, no React. Re-exported by logic.ts.
import {
  OSI_LAYERS,
  TCPIP_LAYERS,
  type LayerInfo,
  type ModelKind,
} from './layers';

export type JourneyStep = {
  caption: string;
  side: 'sender' | 'wire' | 'receiver';
  /** The layer being worked on, in the model's own numbers; null on the wire. */
  layer: number | null;
};

const OSI_DOWN: Record<number, string> = {
  7: 'Layer 7, Application: a chat page in the browser on PC1 produces the message “Hi”. The application layer is where a program meets the network.',
  6: 'Layer 6, Presentation: the text “Hi” is written as bytes, 48 and 69 in hexadecimal. This layer settles how data is written, so both ends read it the same way.',
  5: 'Layer 5, Session: the exchange is marked as one conversation between the two programs, so that replies can be matched to it.',
  4: 'Layer 4, Transport: a header with port numbers is added, so the data reaches the right program on PC2. The result is a segment (or a datagram, if UDP carries it).',
  3: 'Layer 3, Network: the segment goes into a packet, with the IP addresses of PC1 and PC2 in its header.',
  2: 'Layer 2, Data link: the packet goes into a frame, with the MAC addresses of the two ends of this link in its header and a check value at the end.',
  1: 'Layer 1, Physical: the frame becomes bits, and the bits become signals: electrical pulses on copper, light in fibre or radio waves.',
};

const OSI_UP: Record<number, string> = {
  1: 'Layer 1, Physical, on PC2: the signal is read back into the same bits.',
  2: 'Layer 2, Data link, on PC2: the frame is checked, and its MAC address is PC2’s own. The frame header and check value are removed and the packet goes up.',
  3: 'Layer 3, Network, on PC2: the IP address in the packet is PC2’s own. The IP header is removed and the segment goes up.',
  4: 'Layer 4, Transport, on PC2: the port number picks the browser. The transport header is removed and the data goes up.',
  5: 'Layer 5, Session, on PC2: the data is matched to the conversation it belongs to.',
  6: 'Layer 6, Presentation, on PC2: the bytes 48 and 69 are turned back into the text “Hi”.',
  7: 'Layer 7, Application, on PC2: the chat page in the browser on PC2 shows “Hi”. The message went down seven layers and up seven.',
};

const WIRE =
  'On the wire: the signal crosses the cable from PC1 to PC2. The cable knows nothing about “Hi”, addresses or frames. It only carries bits.';

const TCPIP_DOWN: Record<number, string> = {
  4: 'Application layer: the chat page in the browser on PC1 produces the message “Hi” and writes it as bytes. In the TCP/IP model this one layer also does the work of OSI’s presentation and session layers.',
  3: 'Transport layer: a header with port numbers is added, so the data reaches the right program on PC2. The result is a segment (or a datagram, if UDP carries it).',
  2: 'Internet layer: the segment goes into a packet, with the IP addresses of PC1 and PC2 in its header.',
  1: 'Link layer: the packet goes into a frame, with the MAC addresses of the two ends of this link, and the frame is sent as signals on the cable. This one layer covers OSI layers 1 and 2.',
};

const TCPIP_UP: Record<number, string> = {
  1: 'Link layer, on PC2: the signal is read back into bits, the frame is checked, and its MAC address is PC2’s own. The frame header and check value are removed and the packet goes up.',
  2: 'Internet layer, on PC2: the IP address in the packet is PC2’s own. The IP header is removed and the segment goes up.',
  3: 'Transport layer, on PC2: the port number picks the browser. The transport header is removed and the data goes up.',
  4: 'Application layer, on PC2: the bytes are turned back into the text “Hi” and the chat page in the browser on PC2 shows it. The message went down four layers and up four.',
};

function build(
  down: Record<number, string>,
  up: Record<number, string>,
  layers: readonly LayerInfo[],
): JourneyStep[] {
  const numbers = layers.map((l) => l.number);
  const say = (table: Record<number, string>, n: number) => table[n] ?? '';
  return [
    ...numbers.map((n): JourneyStep => ({
      caption: say(down, n),
      side: 'sender',
      layer: n,
    })),
    { caption: WIRE, side: 'wire', layer: null },
    ...[...numbers].reverse().map((n): JourneyStep => ({
      caption: say(up, n),
      side: 'receiver',
      layer: n,
    })),
  ];
}

/**
 * The steps of the primary simulation: "Hi" goes down the sender's layers,
 * crosses the wire, and goes up the receiver's layers. OSI has 15 steps and
 * TCP/IP has 9. A model name that is not one of the two gives the OSI steps.
 */
export function layerJourney(model: ModelKind): JourneyStep[] {
  return model === 'tcpip'
    ? build(TCPIP_DOWN, TCPIP_UP, TCPIP_LAYERS)
    : build(OSI_DOWN, OSI_UP, OSI_LAYERS);
}
