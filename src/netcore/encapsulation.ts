// Encapsulation size model for Level 2. Pure TypeScript: no React, no I/O.
//
// One application message is wrapped by the transport, internet and link
// layers. Sizes only: this model never builds real packets. One frame per
// message (no fragmentation), TCP and IPv4 headers without options.

export type TransportKind = 'tcp' | 'udp';

export const HEADER_BYTES = {
  tcp: 20,
  udp: 8,
  ipv4: 20,
  ethernetHeader: 14,
  ethernetFcs: 4,
} as const;

export const ETHERNET_MTU = 1500;
export const MIN_ETHERNET_PAYLOAD = 46;
export const PREAMBLE_SFD_BYTES = 8;
export const INTERFRAME_GAP_BYTES = 12;

export type LayerSize = {
  layer: 'application' | 'transport' | 'internet' | 'link';
  pdu: 'data' | 'segment' | 'datagram' | 'packet' | 'frame';
  headerBytes: number;
  trailerBytes: number;
  paddingBytes: number;
  totalBytes: number;
};

function transportHeader(transport: TransportKind): number {
  const kind: unknown = transport;
  if (kind !== 'tcp' && kind !== 'udp') {
    throw new RangeError(`Unknown transport: expected "tcp" or "udp".`);
  }
  return HEADER_BYTES[transport];
}

/** Largest application payload that fits in one frame (1460 TCP, 1472 UDP). */
export function maxAppBytes(transport: TransportKind): number {
  return ETHERNET_MTU - HEADER_BYTES.ipv4 - transportHeader(transport);
}

/**
 * Sizes at each layer, top-down: application, transport, internet, link.
 * Throws RangeError for a negative, fractional, non-finite or non-number size,
 * a payload that would not fit in one frame, or an unknown transport.
 */
export function encapsulate(
  appBytes: number,
  transport: TransportKind,
): LayerSize[] {
  const tHeader = transportHeader(transport);
  if (
    typeof (appBytes as unknown) !== 'number' ||
    !Number.isInteger(appBytes) ||
    appBytes < 0
  ) {
    throw new RangeError(
      'Payload size must be a whole number of bytes, 0 or more.',
    );
  }
  const max = maxAppBytes(transport);
  if (appBytes > max) {
    throw new RangeError(
      `A ${transport.toUpperCase()} payload above ${String(max)} bytes does not fit in one frame.`,
    );
  }
  const segment = appBytes + tHeader;
  const packet = segment + HEADER_BYTES.ipv4;
  const padding = Math.max(0, MIN_ETHERNET_PAYLOAD - packet);
  const frame =
    HEADER_BYTES.ethernetHeader + packet + padding + HEADER_BYTES.ethernetFcs;
  return [
    {
      layer: 'application',
      pdu: 'data',
      headerBytes: 0,
      trailerBytes: 0,
      paddingBytes: 0,
      totalBytes: appBytes,
    },
    {
      layer: 'transport',
      pdu: transport === 'tcp' ? 'segment' : 'datagram',
      headerBytes: tHeader,
      trailerBytes: 0,
      paddingBytes: 0,
      totalBytes: segment,
    },
    {
      layer: 'internet',
      pdu: 'packet',
      headerBytes: HEADER_BYTES.ipv4,
      trailerBytes: 0,
      paddingBytes: 0,
      totalBytes: packet,
    },
    {
      layer: 'link',
      pdu: 'frame',
      headerBytes: HEADER_BYTES.ethernetHeader,
      trailerBytes: HEADER_BYTES.ethernetFcs,
      paddingBytes: padding,
      totalBytes: frame,
    },
  ];
}

function frameBytes(appBytes: number, transport: TransportKind): number {
  const link = encapsulate(appBytes, transport)[3];
  // encapsulate always returns four layers; this guards noUncheckedIndexedAccess.
  if (link === undefined) throw new RangeError('No link layer.');
  return link.totalBytes;
}

/** Share of the frame that is not application data, in percent (padding counts). */
export function overheadPercent(
  appBytes: number,
  transport: TransportKind,
): number {
  const frame = frameBytes(appBytes, transport);
  return ((frame - appBytes) / frame) * 100;
}

/** Bytes on the cable: the frame plus preamble, SFD and the inter-frame gap. */
export function wireBytes(appBytes: number, transport: TransportKind): number {
  return (
    frameBytes(appBytes, transport) + PREAMBLE_SFD_BYTES + INTERFRAME_GAP_BYTES
  );
}
