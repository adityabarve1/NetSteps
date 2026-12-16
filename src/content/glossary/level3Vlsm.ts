import type { Glossary } from '../types';

// Terms owned by lesson l3-vlsm. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Vlsm: Glossary = {
  // l3-vlsm
  vlsm: {
    term: 'VLSM',
    definition:
      'Variable-length subnet masking: giving each subnet the prefix length that fits its own size, instead of one prefix for all of them.',
  },
  'address-plan': {
    term: 'address plan',
    definition:
      'A list that says which block of addresses belongs to which subnet, with its prefix and range. It is made before the devices are set up.',
  },
  'address-block': {
    term: 'address block',
    definition:
      'A run of addresses that starts at a network address and has a power of two addresses, such as 64. Every subnet is an address block.',
  },
  'address-waste': {
    term: 'address waste',
    definition:
      'Addresses inside a subnet that no device needs. A /25 for a link between two routers wastes 124 of its 126 usable addresses.',
  },
  flsm: {
    term: 'fixed-length subnet masking',
    definition:
      'Giving every subnet the same prefix length, so all of them have the same size. It is simple, but wastes addresses when the needs differ.',
  },
  requirement: {
    term: 'requirement',
    definition:
      'The number of hosts a subnet must hold. You write one for each subnet before you plan the blocks.',
  },
  'point-to-point-link': {
    term: 'point-to-point link',
    definition:
      'A link with exactly two ends, such as a cable between two routers. It needs only two addresses, so a /30 or a /31 is enough.',
  },
};
