import type { Glossary } from '../types';

// Terms owned by lesson l3-ipv4. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Ipv4: Glossary = {
  // l3-ipv4
  'dotted-decimal': {
    term: 'dotted decimal',
    definition:
      'The usual way to write an IPv4 address: four numbers from 0 to 255, one for each octet, with a dot between them, such as 192.168.1.10.',
  },
  binary: {
    term: 'binary',
    definition:
      'A way of writing numbers with only the digits 0 and 1. Each place is worth twice the place to its right, and computers store everything this way.',
  },
  'public-address': {
    term: 'public address',
    definition:
      'An IP address that is unique on the internet, so that other networks can send packets to it. Your internet provider usually gives your home one.',
  },
  iana: {
    term: 'IANA',
    definition:
      'The Internet Assigned Numbers Authority. It keeps the master list of IP address blocks and hands large blocks to the five regional registries.',
  },
  rir: {
    term: 'regional internet registry',
    definition:
      'One of five organisations (AFRINIC, APNIC, ARIN, LACNIC and RIPE NCC) that give out blocks of IP addresses in one part of the world.',
  },
  'classful-addressing': {
    term: 'classful addressing',
    definition:
      'The early scheme that split IPv4 addresses into fixed classes A, B and C by their first bits. CIDR replaced it in the 1990s.',
  },
  bogon: {
    term: 'bogon',
    definition:
      'An address from a range that should never be the source of traffic on the public internet, such as a private or reserved range. Providers usually filter bogons out.',
  },
  'address-exhaustion': {
    term: 'address exhaustion',
    definition:
      'The moment the free pool of IPv4 addresses ran out, so that no unassigned blocks were left to give to new customers. It happened first at IANA, then at each regional registry.',
  },
  'reserved-address': {
    term: 'reserved address',
    definition:
      'An address set aside by a standard for a special job, such as loopback, link-local or multicast. It is not given to an ordinary device.',
  },
  cgnat: {
    term: 'carrier-grade NAT',
    definition:
      'NAT done by an internet provider, so that many customers share one public address. The addresses between the customer and the provider often come from 100.64.0.0/10.',
  },
};
