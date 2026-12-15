import type { Glossary } from '../types';

// Terms owned by lesson l3-routers-routing-tables. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Routers: Glossary = {
  // l3-routers-routing-tables
  metric: {
    term: 'metric',
    definition:
      'A number on a route that says how costly it is. When two routes are equally specific, the one with the lower metric is used.',
  },
  'hop-by-hop': {
    term: 'hop-by-hop',
    definition:
      'How packets are forwarded: each router looks only at its own table and chooses the next hop. No router decides the whole path.',
  },
  'routing-loop': {
    term: 'routing loop',
    definition:
      'A fault where routers send a packet round in a circle. The TTL runs out and the packet is dropped, which is what stops the loop.',
  },
};
