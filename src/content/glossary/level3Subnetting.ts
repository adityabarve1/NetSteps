import type { Glossary } from '../types';

// Terms owned by lesson l3-subnetting-cidr. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Subnetting: Glossary = {
  // l3-subnetting-cidr
  subnetting: {
    term: 'subnetting',
    definition:
      'Cutting one network into smaller networks, called subnets, by moving the line between the network part and the host part of the address.',
  },
  'slash-notation': {
    term: 'slash notation',
    definition:
      'Writing a network as an address, a slash and the prefix length, for example 192.168.1.0/24. The number after the slash counts the network bits.',
  },
  'block-size': {
    term: 'block size',
    definition:
      'The step from the start of one subnet to the start of the next, counted in the octet where the mask changes. For the mask 255.255.255.192 it is 64.',
  },
  'wildcard-mask': {
    term: 'wildcard mask',
    definition:
      'A subnet mask turned inside out: every 1 becomes 0 and every 0 becomes 1. The mask 255.255.255.192 gives the wildcard mask 0.0.0.63.',
  },
  supernetting: {
    term: 'supernetting',
    definition:
      'Joining neighbouring networks into one bigger block with a shorter prefix. Four /24 networks in a row can become one /22.',
  },
  'route-aggregation': {
    term: 'route aggregation',
    definition:
      'Announcing a group of networks as one summary route, instead of one route for each network. It keeps routing tables small.',
  },
  'classless-addressing': {
    term: 'classless addressing',
    definition:
      'Addressing in which a network may have any prefix length from /0 to /32, instead of the three fixed sizes of the old classes A, B and C.',
  },
};
