// Layer tables for lesson 2.1: the OSI and TCP/IP layers and the mapping
// between them. Pure, no React. Re-exported by logic.ts.

export type ModelKind = 'osi' | 'tcpip';

export type LayerInfo = {
  /**
   * OSI layers use their standard numbers 7 to 1. The four TCP/IP layers are
   * numbered 4 (Application) to 1 (Link) only so a journey step can point at
   * one: RFC 1122 itself does not number them, and the lesson never prints
   * these numbers for the TCP/IP model.
   */
  number: number;
  name: string;
  /** Starts with a verb ("give programs ...") so it reads after "whose job is to". */
  job: string;
  /** The name of the chunk of data at this layer. */
  pdu: string;
  examples: string[];
};

export const OSI_LAYERS: readonly LayerInfo[] = [
  {
    number: 7,
    name: 'Application',
    job: 'give programs a way to use the network, such as a browser asking for a web page',
    pdu: 'data',
    examples: ['HTTP', 'SMTP', 'DNS'],
  },
  {
    number: 6,
    name: 'Presentation',
    job: 'agree how data is written, so both ends read it the same way, for example as text in a given character coding',
    pdu: 'data',
    examples: ['text coding such as UTF-8', 'compression', 'image formats'],
  },
  {
    number: 5,
    name: 'Session',
    job: 'start, keep track of and end a conversation between two programs',
    pdu: 'data',
    examples: ['a login that lasts for a visit', 'a remote procedure call'],
  },
  {
    number: 4,
    name: 'Transport',
    job: 'carry data between the right programs on the two end computers, using port numbers',
    pdu: 'segment or datagram',
    examples: ['TCP', 'UDP'],
  },
  {
    number: 3,
    name: 'Network',
    job: 'address packets with IP addresses and choose a path across many networks',
    pdu: 'packet',
    examples: ['IP', 'ICMP', 'a router'],
  },
  {
    number: 2,
    name: 'Data link',
    job: 'move a frame across one link between neighbouring devices, using MAC addresses',
    pdu: 'frame',
    examples: ['Ethernet', 'Wi-Fi', 'a switch'],
  },
  {
    number: 1,
    name: 'Physical',
    job: 'send the raw bits as signals: voltage on copper, light in fibre or radio waves',
    pdu: 'bits',
    examples: ['copper and fibre cables', 'radio', 'a hub'],
  },
];

/** The four layers of RFC 1122, top-down. */
export const TCPIP_LAYERS: readonly LayerInfo[] = [
  {
    number: 4,
    name: 'Application',
    job: 'do everything a program does with the network, the work of OSI layers 5 to 7',
    pdu: 'data',
    examples: ['HTTP', 'SMTP', 'DNS'],
  },
  {
    number: 3,
    name: 'Transport',
    job: 'carry data between the right programs on the two end computers, using port numbers',
    pdu: 'segment or datagram',
    examples: ['TCP', 'UDP'],
  },
  {
    number: 2,
    name: 'Internet',
    job: 'address packets with IP addresses and choose a path across many networks',
    pdu: 'packet',
    examples: ['IP', 'ICMP'],
  },
  {
    number: 1,
    name: 'Link',
    job: 'move frames across one link and send the bits as signals, the work of OSI layers 1 and 2',
    pdu: 'frame',
    examples: ['Ethernet', 'Wi-Fi'],
  },
];

export type TcpIpLayerName = 'application' | 'transport' | 'internet' | 'link';

/**
 * The TCP/IP layer that holds an OSI layer: 7, 6 and 5 are application, 4 is
 * transport, 3 is internet, 2 and 1 are link. Throws RangeError for anything
 * that is not a whole number from 1 to 7.
 */
export function osiToTcpIp(osiNumber: number): TcpIpLayerName {
  if (
    typeof osiNumber !== 'number' ||
    !Number.isInteger(osiNumber) ||
    osiNumber < 1 ||
    osiNumber > 7
  ) {
    throw new RangeError(
      `OSI layer must be a whole number from 1 to 7, got ${String(osiNumber)}`,
    );
  }
  if (osiNumber >= 5) return 'application';
  if (osiNumber === 4) return 'transport';
  if (osiNumber === 3) return 'internet';
  return 'link';
}
