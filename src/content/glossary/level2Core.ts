import type { Glossary } from '../types';

// Level 2 terms that more than one lesson uses. A lesson may use these with
// <Term> without adding them again. Existing Level 1 ids (header, payload,
// ethernet, switch, protocol, network-adapter, bit, byte, packet, ip-address,
// subnet, subnet-mask, host, router, ping, default-gateway, wi-fi,
// access-point, hop, store-and-forward, loopback-address) are reused, not
// redefined here.
export const level2Core: Glossary = {
  'osi-model': {
    term: 'OSI model',
    definition:
      'A teaching model that splits network communication into seven layers, from the cable up to the application. Real networks follow it only loosely.',
  },
  'tcp-ip-model': {
    term: 'TCP/IP model',
    definition:
      'The layer model the internet is actually built on. It has four layers: link, internet, transport and application.',
  },
  layer: {
    term: 'layer',
    definition:
      'One job in a stack of jobs. Each layer does its own part and only deals with the layer above it and the layer below it.',
  },
  encapsulation: {
    term: 'encapsulation',
    definition:
      'Wrapping data in a new header (and sometimes a trailer) at each layer on the way down. The receiver removes them in reverse order.',
  },
  pdu: {
    term: 'PDU',
    definition:
      'Short for protocol data unit: the name for a chunk of data at one layer, such as a segment, a packet or a frame.',
  },
  frame: {
    term: 'frame',
    definition:
      'The chunk of data sent on one local link, such as an Ethernet cable. It has a header with MAC addresses, the data, and a check value at the end.',
  },
  segment: {
    term: 'segment',
    definition:
      'The chunk of data at the transport layer: a piece of a message with a TCP or UDP header on the front.',
  },
  datagram: {
    term: 'datagram',
    definition:
      'A self-contained message sent without first setting up a connection. UDP messages are often called datagrams.',
  },
  'mac-address': {
    term: 'MAC address',
    definition:
      'A 48-bit hardware address for a network adapter, usually written as six pairs of hexadecimal digits such as 00:1a:2b:3c:4d:5e. It identifies a device on its local network.',
  },
  unicast: {
    term: 'unicast',
    definition: 'Sending a message to one single receiver.',
  },
  broadcast: {
    term: 'broadcast',
    definition:
      'Sending a message to every device on the local network at once. On Ethernet the destination MAC address is ff:ff:ff:ff:ff:ff.',
  },
  multicast: {
    term: 'multicast',
    definition:
      'Sending a message to a chosen group of devices, rather than to one device or to everyone.',
  },
  tcp: {
    term: 'TCP',
    definition:
      'A transport protocol that sets up a connection first, then delivers data in order and re-sends anything that gets lost. Web pages and email use it.',
  },
  udp: {
    term: 'UDP',
    definition:
      'A transport protocol that just sends messages, with no connection and no re-sending. It is fast and light, and suits things like video calls.',
  },
  http: {
    term: 'HTTP',
    definition:
      'The protocol web browsers and web servers use to ask for and send web pages. It runs on top of TCP.',
  },
  arp: {
    term: 'ARP',
    definition:
      'The Address Resolution Protocol. A device uses it to ask "who has this IP address?" and learn the MAC address that goes with it.',
  },
  fcs: {
    term: 'FCS',
    definition:
      'Frame check sequence: a 4-byte value at the end of an Ethernet frame that lets the receiver spot damage. It is worked out with a CRC.',
  },
  crc: {
    term: 'CRC',
    definition:
      'Cyclic redundancy check: a way of turning data into a short check value using a kind of division. The receiver repeats the sum to see if the data changed.',
  },
  checksum: {
    term: 'checksum',
    definition:
      'A small number worked out from the data and sent with it. If the receiver works out a different number from the same data, something was damaged.',
  },
  collision: {
    term: 'collision',
    definition:
      'What happens when two devices send on a shared cable at the same moment and their signals garble each other. Both have to try again.',
  },
  'full-duplex': {
    term: 'full duplex',
    definition:
      'A link where both ends can send at the same time, like a phone call. Modern switched Ethernet works this way.',
  },
  'half-duplex': {
    term: 'half duplex',
    definition:
      'A link where only one end can send at a time, like a walkie-talkie. Old shared Ethernet worked this way.',
  },
  hexadecimal: {
    term: 'hexadecimal',
    definition:
      'A way of writing numbers with 16 symbols: 0 to 9, then a to f. Two hex digits make exactly one byte, which is why MAC addresses are written in it.',
  },
  octet: {
    term: 'octet',
    definition:
      'A group of 8 bits. It means the same as a byte, and networking documents often use this word.',
  },
};
