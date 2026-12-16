import type { Glossary } from '../types';

// Terms owned by lesson l3-dhcp. A term another Level 3 lesson also needs goes in
// level3Core.ts instead, never in two lesson files.
export const level3Dhcp: Glossary = {
  // l3-dhcp
  dora: {
    term: 'DORA',
    definition:
      'The four messages a new DHCP client and a server exchange, in order: Discover, Offer, Request, Acknowledge.',
  },
  'dhcp-server': {
    term: 'DHCP server',
    definition:
      'A device that answers DHCP requests and hands out addresses from a pool. At home it is usually the router.',
  },
  'dhcp-client': {
    term: 'DHCP client',
    definition:
      'A device that asks a DHCP server for its address and other settings instead of having them typed in.',
  },
  'address-pool': {
    term: 'address pool',
    definition:
      'The range of addresses a DHCP server may give out, for example 192.168.1.100 to 192.168.1.199.',
  },
  renewal: {
    term: 'renewal',
    definition:
      'A client asking its DHCP server to extend a lease before it runs out. By default the client first tries at half of the lease time.',
  },
  'dhcp-reservation': {
    term: 'DHCP reservation',
    definition:
      'A rule that makes a DHCP server always give the same address to one device, recognised by its MAC address.',
  },
  apipa: {
    term: 'APIPA',
    definition:
      'Automatic Private IP Addressing: the name Windows uses for giving itself a 169.254.x.x link-local address when no DHCP server answers.',
  },
  'dhcp-relay': {
    term: 'DHCP relay',
    definition:
      'A router feature that passes DHCP requests on to a server in another network, because a broadcast never crosses a router by itself.',
  },
  'dhcp-option': {
    term: 'DHCP option',
    definition:
      'One labelled setting inside a DHCP message, such as the router address, the DNS server or the lease time.',
  },
};
