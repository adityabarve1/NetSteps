// Pure logic for lesson 2.2 "Encapsulation and headers". No React. The sizes
// come from src/netcore/encapsulation.ts; this file turns them into the
// simulation steps, the try-it report and the practice problems.
import type { Problem, Rng } from '@/labs/practice';
import {
  INTERFRAME_GAP_BYTES,
  PREAMBLE_SFD_BYTES,
  encapsulate,
  maxAppBytes,
  overheadPercent,
  wireBytes,
  type LayerSize,
  type TransportKind,
} from '@/netcore/encapsulation';

export type EncapsulationStep = {
  caption: string;
  side: 'sender' | 'wire' | 'receiver';
  /** All four layers, top-down: application, transport, internet, link. */
  layers: LayerSize[];
  /**
   * How many layers are wrapped around the message right now: 1 means the
   * bare data, 4 means the whole frame.
   */
  showing: number;
};

const bytes = (n: number) => `${String(n)}-byte`;

/**
 * The steps of the primary simulation: the sender wraps the message layer by
 * layer, the frame crosses the wire, the receiver unwraps in the opposite
 * order. Always 9 steps. Throws the RangeError from `encapsulate` for a size
 * that is negative, fractional, not a number or too big for one frame.
 */
export function encapsulationSteps(
  appBytes: number,
  transport: TransportKind,
): EncapsulationStep[] {
  const layers = encapsulate(appBytes, transport);
  const [app, trans, net, link] = layers;
  if (
    app === undefined ||
    trans === undefined ||
    net === undefined ||
    link === undefined
  ) {
    throw new RangeError('The model returned fewer than four layers.');
  }
  const name = transport.toUpperCase();
  const pdu = trans.pdu;
  const protocolNumber = transport === 'tcp' ? 6 : 17;
  const pad = link.paddingBytes;
  const padPlural = pad === 1 ? 'byte' : 'bytes';
  const frame = String(link.totalBytes);
  const on = wireBytes(appBytes, transport);

  const sender = (caption: string, showing: number): EncapsulationStep => ({
    caption,
    side: 'sender',
    layers,
    showing,
  });
  const receiver = (caption: string, showing: number): EncapsulationStep => ({
    caption,
    side: 'receiver',
    layers,
    showing,
  });

  const padding =
    pad > 0
      ? `, and ${String(pad)} ${padPlural} of padding so the frame reaches the 64-byte minimum`
      : '';
  const padUp = pad > 0 ? ` and ${String(pad)} ${padPlural} of padding` : '';

  return [
    sender(
      `Application: the program on PC1 hands over a ${bytes(app.totalBytes)} message. Nothing has been added yet.`,
      1,
    ),
    sender(
      `Transport: the transport layer adds a ${bytes(trans.headerBytes)} ${name} header, which holds the port numbers. The ${pdu} is now ${String(trans.totalBytes)} bytes.`,
      2,
    ),
    sender(
      `Internet: the internet layer adds a ${bytes(net.headerBytes)} IPv4 header, which holds the IP addresses of PC1 and PC2. The packet is now ${String(net.totalBytes)} bytes.`,
      3,
    ),
    sender(
      `Link: the link layer adds a ${bytes(link.headerBytes)} Ethernet header in front, which holds the MAC addresses, and a ${bytes(link.trailerBytes)} check value (the FCS) at the end${padding}. The frame is now ${frame} bytes.`,
      4,
    ),
    {
      caption: `On the wire: the frame, ${frame} bytes in all, crosses the cable as bits. The cable also carries ${String(PREAMBLE_SFD_BYTES)} bytes of preamble and start marker before it and a ${bytes(INTERFRAME_GAP_BYTES)} gap after it, so ${String(on)} bytes of cable time are used, but those ${String(on - link.totalBytes)} bytes are not part of the frame.`,
      side: 'wire',
      layers,
      showing: 4,
    },
    receiver(
      `Link, on PC2: the adapter checks the ${bytes(link.trailerBytes)} check value and sees that the destination MAC address is its own. The EtherType 0x0800 says an IPv4 packet is inside. It removes the header and the check value, and the ${bytes(net.totalBytes)} packet${padUp} goes up.`,
      3,
    ),
    receiver(
      `Internet, on PC2: the destination IP address is PC2's own, and protocol number ${String(protocolNumber)} in the IPv4 header says ${name} comes next. ${pad > 0 ? 'The total length field in the header shows where the packet ends, so the padding is dropped. ' : ''}The ${bytes(net.headerBytes)} header is removed and the ${bytes(trans.totalBytes)} ${pdu} goes up.`,
      2,
    ),
    receiver(
      `Transport, on PC2: the port number in the ${bytes(trans.headerBytes)} ${name} header picks the right program. The header is removed and the ${bytes(app.totalBytes)} message goes up.`,
      1,
    ),
    receiver(
      `Application, on PC2: the program receives the ${bytes(app.totalBytes)} message exactly as PC1 sent it. The three headers and the check value were added on the way down and removed on the way up.`,
      1,
    ),
  ];
}

export type SizeReport = {
  /** The message size used, after clamping to 0 up to the maximum. */
  appBytes: number;
  layers: LayerSize[];
  frameBytes: number;
  paddingBytes: number;
  wireBytes: number;
  /** Share of the frame that is not message data (padding counts), in percent. */
  overheadPercent: number;
  /** Share of the cable time (frame, preamble and gap) that is message data. */
  wireSharePercent: number;
  /** True when the message is the largest that fits in one standard frame. */
  atMaximum: boolean;
};

/**
 * The numbers behind the try-it. Never throws: a size that is not a number
 * counts as 0, a negative one as 0, a huge one as the maximum for the
 * transport, a fraction is rounded, and an unknown transport counts as TCP.
 */
export function sizeReport(
  appBytes: number,
  transport: TransportKind,
): SizeReport {
  const kind: TransportKind = transport === 'udp' ? 'udp' : 'tcp';
  const max = maxAppBytes(kind);
  const raw = Number.isNaN(appBytes) ? 0 : Math.round(appBytes);
  const size = Math.min(max, Math.max(0, raw));
  const layers = encapsulate(size, kind);
  const link = layers[3];
  const frameBytes = link?.totalBytes ?? 0;
  const wire = wireBytes(size, kind);
  return {
    appBytes: size,
    layers,
    frameBytes,
    paddingBytes: link?.paddingBytes ?? 0,
    wireBytes: wire,
    overheadPercent: overheadPercent(size, kind),
    wireSharePercent: (size / wire) * 100,
    atMaximum: size === max,
  };
}

/** How many kinds of practice problem there are. */
export const PROBLEM_KINDS = 3;

// A random number in [0, 1) that is never NaN, negative or 1.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}

/**
 * Practice problems in three kinds (`params.kind`): 0 the frame size for a
 * message, 1 the bytes of headers and trailer, 2 the padding for a small UDP
 * message. `params.udp` is 1 for UDP and `params.bytes` is the message size.
 * Answers come from `encapsulate`. Any generator, even a bad one, gives a
 * valid problem.
 */
export function generateEncapsulationProblem(rng: Rng): Problem {
  const kind = Math.floor(unit(rng) * PROBLEM_KINDS);
  const pickUdp = unit(rng) >= 0.5; // drawn for every kind, so draws line up
  const udp = kind === 2 || pickUdp;
  const transport: TransportKind = udp ? 'udp' : 'tcp';
  const name = transport.toUpperCase();
  const r = unit(rng);
  const size =
    kind === 2
      ? 1 + Math.floor(r * 17)
      : 1 + Math.floor(r * maxAppBytes(transport));
  const layers = encapsulate(size, transport);
  const [, trans, net, link] = layers;
  if (trans === undefined || net === undefined || link === undefined) {
    throw new RangeError('The model returned fewer than four layers.');
  }
  const params = { kind, bytes: size, udp: udp ? 1 : 0 };
  const n = String(size);

  if (kind === 1) {
    const sum =
      trans.headerBytes +
      net.headerBytes +
      link.headerBytes +
      link.trailerBytes;
    return {
      id: `headers-${transport}`,
      prompt: `A message is sent with ${name} over IPv4 over Ethernet. How many bytes of headers and trailer do ${name}, IPv4 and Ethernet add together? Count the Ethernet header and its 4-byte check value, and ignore the preamble.`,
      answer: sum,
      tolerance: 0,
      unit: 'bytes',
      explanation: `${name} adds ${String(trans.headerBytes)}, IPv4 adds ${String(net.headerBytes)}, the Ethernet header adds ${String(link.headerBytes)} and the Ethernet check value adds ${String(link.trailerBytes)}. ${String(trans.headerBytes)} + ${String(net.headerBytes)} + ${String(link.headerBytes)} + ${String(link.trailerBytes)} = ${String(sum)} bytes.`,
      params,
    };
  }

  if (kind === 2) {
    return {
      id: `padding-${n}`,
      prompt: `A ${n}-byte message is sent with UDP over IPv4 over Ethernet. How many padding bytes does Ethernet add so the frame reaches its minimum size?`,
      answer: link.paddingBytes,
      tolerance: 0,
      unit: 'bytes',
      explanation: `The UDP datagram is ${n} + 8 = ${String(trans.totalBytes)} bytes and the IPv4 packet is ${String(net.totalBytes)} bytes. Ethernet needs at least 46 bytes after its header, so it adds 46 - ${String(net.totalBytes)} = ${String(link.paddingBytes)} bytes of padding.`,
      params,
    };
  }

  return {
    id: `frame-${transport}-${n}`,
    prompt: `A ${n}-byte message is sent with ${name} over IPv4 over Ethernet. How many bytes is the Ethernet frame, counting its header and check value (FCS) but not the preamble?`,
    answer: link.totalBytes,
    tolerance: 0,
    unit: 'bytes',
    explanation: `${n} + ${String(trans.headerBytes)} + ${String(net.headerBytes)} + ${String(link.headerBytes)} + ${String(link.trailerBytes)} = ${String(link.totalBytes)} bytes: the message, the ${name} header, the IPv4 header, the Ethernet header and the check value.${link.paddingBytes > 0 ? ` The packet is shorter than 46 bytes, so ${String(link.paddingBytes)} bytes of padding bring the frame up to 64.` : ''}`,
    params,
  };
}

/**
 * The first words of the try-it verdict. Compares whole bytes, not rounded
 * percentages, so exactly half is "Half and half".
 */
export function sizeVerdict(report: SizeReport): string {
  const data = report.appBytes * 2;
  if (data < report.frameBytes) return 'Mostly overhead';
  if (data === report.frameBytes) return 'Half and half';
  return report.atMaximum
    ? 'Mostly data: the largest message that fits in one frame'
    : 'Mostly data';
}
