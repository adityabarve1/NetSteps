import type { Glossary } from '../types';

// Terms owned by lesson l3-ping-traceroute. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3PingTraceroute: Glossary = {
  // l3-ping-traceroute
  'echo-request': {
    term: 'echo request',
    definition:
      'The ICMP message that ping sends, asking "are you there?". It is ICMP type 8, code 0.',
  },
  'echo-reply': {
    term: 'echo reply',
    definition:
      'The ICMP message a device sends back to answer an echo request. It is ICMP type 0, code 0.',
  },
  'time-exceeded': {
    term: 'time exceeded',
    definition:
      'The ICMP message (type 11, code 0) that a router sends when it drops a packet because its TTL ran out. Traceroute uses it to find routers.',
  },
  'destination-unreachable': {
    term: 'destination unreachable',
    definition:
      'An ICMP message (type 3) saying a packet could not be delivered. Its code says whether the network, the host or the port could not be reached.',
  },
  'packet-loss': {
    term: 'packet loss',
    definition:
      'The share of packets that get no answer. Ping reports it as a percentage, such as 25% loss when one of four requests got no reply.',
  },
  traceroute: {
    term: 'traceroute',
    definition:
      'A tool that sends probes with a growing TTL and lists the routers that report back. On Windows it is called tracert.',
  },
  'asymmetric-routing': {
    term: 'asymmetric routing',
    definition:
      'When the packets of a conversation use one path in one direction and a different path in the other.',
  },
  'icmp-rate-limiting': {
    term: 'ICMP rate limiting',
    definition:
      'A router sending only a limited number of ICMP messages per second and dropping the rest, so that it is not overloaded. It can show up as stars in a traceroute.',
  },
};
