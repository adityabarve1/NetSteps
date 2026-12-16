import type { Glossary } from '../types';

// Terms owned by lesson l3-nat. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Nat: Glossary = {
  // l3-nat
  napt: {
    term: 'NAPT',
    definition:
      'Network address and port translation: NAT that also rewrites port numbers, so many private devices can share one outside address. Many people call it PAT.',
  },
  'translation-table': {
    term: 'translation table',
    definition:
      'The list a NAT router keeps, one row for each connection: the inside address and port, the outside address and port it was changed to, and the remote end.',
  },
  'inside-address': {
    term: 'inside address',
    definition:
      'The address a device has on the private side of a NAT router, such as 192.168.1.10. Only the home network uses it.',
  },
  'outside-address': {
    term: 'outside address',
    definition:
      'The address the NAT router has on the side that faces the internet. Every device behind the router shares it when it talks to the outside.',
  },
  'port-number': {
    term: 'port number',
    definition:
      'A number from 1 to 65535 that, together with an IP address, tells a computer which program or connection a packet belongs to. NAT uses it to tell connections apart.',
  },
  'port-forwarding': {
    term: 'port forwarding',
    definition:
      'A rule a person adds to a NAT router: packets that arrive for one outside port always go to one chosen inside device. It lets outsiders reach a server at home on purpose.',
  },
  'static-nat': {
    term: 'static NAT',
    definition:
      'NAT with a fixed one-to-one pairing of an inside address and an outside address, written by a person, instead of rows that the router creates and removes by itself.',
  },
  alg: {
    term: 'ALG',
    definition:
      'Application level gateway: a helper inside a NAT router that understands one application and also rewrites the addresses that the application carries in its own data.',
  },
  'hairpin-nat': {
    term: 'hairpin NAT',
    definition:
      'A NAT router handling a packet from an inside device to the outside address of the same router, then turning it back to another inside device. It is also called NAT loopback.',
  },
};
