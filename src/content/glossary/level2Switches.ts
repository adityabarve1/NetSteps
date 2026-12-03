import type { Glossary } from '../types';

// Terms owned by lesson l2-switches. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2Switches: Glossary = {
  // l2-switches
  'mac-table': {
    term: 'MAC table',
    definition:
      'The list a switch keeps of which MAC address was seen on which port. It is also called the MAC address table, and on many switches the CAM table.',
  },
  flooding: {
    term: 'flooding',
    definition:
      'Sending a frame out of every port except the one it arrived on. A switch floods when it does not know where the destination is, and for a broadcast.',
  },
  forwarding: {
    term: 'forwarding',
    definition:
      'Sending a frame out of one chosen port, because the switch knows the destination is reachable there.',
  },
  filtering: {
    term: 'filtering',
    definition:
      'Dropping a frame instead of sending it on, because the destination is on the same port the frame came from.',
  },
  'aging-time': {
    term: 'aging time',
    definition:
      'How long a switch keeps a MAC table row without hearing from that address again. Many switches use 300 seconds by default.',
  },
  hub: {
    term: 'hub',
    definition:
      'An old kind of network box that repeats every signal it receives out of all its other ports. It does not read addresses, so everyone shares one wire.',
  },
  'collision-domain': {
    term: 'collision domain',
    definition:
      'The set of devices whose signals can collide when they send at the same time. Every port of a switch is its own collision domain.',
  },
  'broadcast-domain': {
    term: 'broadcast domain',
    definition:
      'All the devices that receive a broadcast frame sent by any one of them. One switch is one broadcast domain until it is split into VLANs, and a router ends it.',
  },
  'switch-port': {
    term: 'switch port',
    definition:
      'One socket on a switch where a cable plugs in. The switch numbers its ports and records which address it learned on each.',
  },
  'cut-through': {
    term: 'cut-through',
    definition:
      'A way of switching that starts sending a frame on as soon as the destination address has arrived, before the rest of the frame is in. It cannot check the FCS first.',
  },
  'broadcast-storm': {
    term: 'broadcast storm',
    definition:
      'Broadcast frames circling in a loop of switches and multiplying until they use up the network. Spanning tree prevents loops.',
  },
  'unmanaged-switch': {
    term: 'unmanaged switch',
    definition:
      'A switch with no settings screen. You plug cables in and it learns by itself. Most home switches are unmanaged.',
  },
};
