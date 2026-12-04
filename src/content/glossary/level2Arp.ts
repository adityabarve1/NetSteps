import type { Glossary } from '../types';

// Terms owned by lesson l2-arp. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2Arp: Glossary = {
  // l2-arp
  'arp-request': {
    term: 'ARP request',
    definition:
      'An ARP message, sent as a broadcast, that asks "who has this IP address?" It carries the asker’s own IP and MAC address so that the owner can answer.',
  },
  'arp-reply': {
    term: 'ARP reply',
    definition:
      'The answer to an ARP request: "this IP address is at this MAC address." It is normally sent to the one computer that asked.',
  },
  'arp-cache': {
    term: 'ARP cache',
    definition:
      'The short list a computer keeps of IP addresses it has asked about and the MAC addresses that answered. Entries are forgotten after a while.',
  },
  'gratuitous-arp': {
    term: 'gratuitous ARP',
    definition:
      'An ARP message a device sends about its own IP address without being asked, to announce it or to refresh the entries other devices already hold.',
  },
  'arp-probe': {
    term: 'ARP probe',
    definition:
      'An ARP request with 0.0.0.0 as the sender address, sent before a device starts using an IP address to check that nobody else already has it. It is described in RFC 5227.',
  },
  'proxy-arp': {
    term: 'proxy ARP',
    definition:
      'A router answering ARP requests for addresses that are not on the local network, using its own MAC address, so that local devices send those packets to it.',
  },
  ndp: {
    term: 'NDP',
    definition:
      'Neighbor Discovery Protocol. IPv6 uses it instead of ARP to find the MAC address of a neighbour on the same link.',
  },
  'arp-spoofing': {
    term: 'ARP spoofing',
    definition:
      'Pretending to own another device’s IP address by sending false ARP replies. See the security level.',
  },
};
