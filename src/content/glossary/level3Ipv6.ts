import type { Glossary } from '../types';

// Terms owned by lesson l3-ipv6. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Ipv6: Glossary = {
  // l3-ipv6
  hextet: {
    term: 'hextet',
    definition:
      'One of the eight groups of an IPv6 address. It is 16 bits and is written with up to four hexadecimal digits.',
  },
  'global-unicast-address': {
    term: 'global unicast address',
    definition:
      'An IPv6 address that is unique worldwide and can be routed on the internet. These addresses come from the range 2000::/3, so they start with 2 or 3.',
  },
  'unique-local-address': {
    term: 'unique local address',
    definition:
      'A private-style IPv6 address from fc00::/7, for use inside one site. It is not expected to be routed on the global internet. In practice it starts with fd.',
  },
  slaac: {
    term: 'SLAAC',
    definition:
      'Stateless address autoconfiguration: a device builds its own IPv6 address from the prefix a router announces and an interface identifier that it makes itself.',
  },
  'eui-64': {
    term: 'EUI-64',
    definition:
      'A way to make a 64-bit interface identifier from a 48-bit MAC address: put ff:fe in the middle and flip one bit of the first byte.',
  },
  'interface-identifier': {
    term: 'interface identifier',
    definition:
      'The last 64 bits of most IPv6 unicast addresses. It tells the devices of one subnet apart.',
  },
  'solicited-node-multicast': {
    term: 'solicited-node multicast address',
    definition:
      'A multicast address made from ff02::1:ff and the last 24 bits of a unicast address. A device sends its neighbour question to it to find a MAC address.',
  },
  'dual-stack': {
    term: 'dual stack',
    definition:
      'Running IPv4 and IPv6 side by side on the same device or network, so that it can use whichever version the other side supports.',
  },
  'ipv4-mapped-address': {
    term: 'IPv4-mapped address',
    definition:
      'An IPv6 address that carries an IPv4 address after the prefix ::ffff:0:0/96, written like ::ffff:192.0.2.128.',
  },
  'hop-limit': {
    term: 'hop limit',
    definition:
      'The IPv6 field that every router lowers by 1. A packet is dropped when it reaches 0. It does the job of the IPv4 TTL.',
  },
  icmpv6: {
    term: 'ICMPv6',
    definition:
      'The version of ICMP for IPv6. It carries error messages and ping, and neighbour discovery (NDP) runs on top of it.',
  },
};
