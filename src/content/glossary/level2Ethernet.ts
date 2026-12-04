import type { Glossary } from '../types';

// Terms owned by lesson l2-ethernet-and-mac-addresses. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2Ethernet: Glossary = {
  // l2-ethernet-and-mac-addresses
  'ieee-802-3': {
    term: 'IEEE 802.3',
    definition:
      'The standard, from the engineering body IEEE, that defines Ethernet: its cables, its speeds and its frame format.',
  },
  oui: {
    term: 'OUI',
    definition:
      'Short for organisationally unique identifier: the first three octets (24 bits) of a MAC address. The IEEE gives each one to an organisation, such as a maker of network adapters.',
  },
  'ig-bit': {
    term: 'I/G bit',
    definition:
      'The last bit of the first octet of a MAC address. 0 means an individual address (unicast). 1 means a group address (multicast or broadcast).',
  },
  'ul-bit': {
    term: 'U/L bit',
    definition:
      'The second-to-last bit of the first octet of a MAC address. 0 means the maker assigned the address. 1 means software set it (a locally administered address).',
  },
  'locally-administered-address': {
    term: 'locally administered address',
    definition:
      'A MAC address that software or a network administrator chose, instead of the one the maker assigned. Its U/L bit is 1.',
  },
  'random-mac-address': {
    term: 'random MAC address',
    definition:
      'A made-up MAC address that a phone or laptop uses on Wi-Fi in place of its built-in one, so that networks cannot follow the device by its address. Some systems call it a private address.',
  },
  preamble: {
    term: 'preamble',
    definition:
      'Eight bytes sent before every Ethernet frame: seven bytes of 10101010 and a start marker. They let the receiver lock onto the signal. They are not part of the frame.',
  },
  'csma-cd': {
    term: 'CSMA/CD',
    definition:
      'Carrier sense multiple access with collision detection: the rule shared Ethernet used. Listen first, send when the cable is quiet, and if two senders collide, stop and try again after a random wait.',
  },
};
