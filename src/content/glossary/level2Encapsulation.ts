import type { Glossary } from '../types';

// Terms owned by lesson l2-encapsulation. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2Encapsulation: Glossary = {
  decapsulation: {
    term: 'decapsulation',
    definition:
      'Removing the headers, and the trailer, in reverse order at the receiver. Each layer takes off its own and passes the rest up.',
  },
  trailer: {
    term: 'trailer',
    definition:
      'Bytes added after the data instead of before it. The trailer of an Ethernet frame is its 4-byte check value, the FCS.',
  },
  mtu: {
    term: 'MTU',
    definition:
      'Short for maximum transmission unit: the largest payload a link can carry in one frame. On standard Ethernet it is 1500 bytes.',
  },
  padding: {
    term: 'padding',
    definition:
      'Filler bytes added so that a frame reaches its minimum size. The receiver throws them away.',
  },
  overhead: {
    term: 'overhead',
    definition:
      'The bytes that help your data travel, such as headers, a trailer and padding, as opposed to the data itself.',
  },
  'protocol-number': {
    term: 'protocol number',
    definition:
      'A number in an IPv4 header that says which protocol is carried inside the packet. 6 means TCP and 17 means UDP.',
  },
  ethertype: {
    term: 'EtherType',
    definition:
      'A 2-byte field in an Ethernet header that says what kind of data is inside the frame. 0x0800 means an IPv4 packet and 0x0806 means ARP.',
  },
};
