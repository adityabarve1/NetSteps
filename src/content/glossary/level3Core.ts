import type { Glossary } from '../types';

// Level 3 terms that more than one lesson uses. A lesson may use these with
// <Term> without adding them again. Existing ids (router, route,
// default-gateway, subnet, subnet-mask, ip-address, private-address, hop,
// loopback-address, proxy-arp, ndp, ping, arp-cache, octet, bit, hexadecimal,
// broadcast, multicast, unicast, mtu, header, packet) are reused, not
// redefined here.
export const level3Core: Glossary = {
  ipv4: {
    term: 'IPv4',
    definition:
      'The version of the Internet Protocol that gives every device a 32-bit address, written as four numbers such as 192.168.1.10. It is still the most widely used version.',
  },
  ipv6: {
    term: 'IPv6',
    definition:
      'The newer version of the Internet Protocol, with 128-bit addresses written in hexadecimal. It was made because IPv4 addresses are running short.',
  },
  cidr: {
    term: 'CIDR',
    definition:
      'A way of writing a network as an address plus a prefix length, such as 192.168.1.0/24. It lets networks be any size, not just fixed classes.',
  },
  'prefix-length': {
    term: 'prefix length',
    definition:
      'The number after the slash in CIDR, such as 24 in /24. It says how many bits at the start of the address name the network.',
  },
  'network-address': {
    term: 'network address',
    definition:
      'The first address in a subnet, with every host bit set to 0. It names the subnet itself and is not given to a device.',
  },
  'broadcast-address': {
    term: 'broadcast address',
    definition:
      'The last address in a subnet, with every host bit set to 1. A packet sent to it is meant for every device in that subnet.',
  },
  'usable-address': {
    term: 'usable address',
    definition:
      'An address in a subnet that a device can really be given. In an ordinary subnet that is every address except the network address and the broadcast address.',
  },
  'routing-table': {
    term: 'routing table',
    definition:
      'The list a router or computer keeps of which networks it can reach and where to send packets for each one. Each row is a route.',
  },
  'next-hop': {
    term: 'next hop',
    definition:
      'The next router a packet is handed to on its way to a network. A route names it when the destination is not directly connected.',
  },
  'default-route': {
    term: 'default route',
    definition:
      'The route used when no other route matches, written 0.0.0.0/0. It usually points toward the internet.',
  },
  'connected-route': {
    term: 'connected route',
    definition:
      'A route to a network that one of the interfaces of the router is directly attached to. The router adds it by itself when the interface has an address.',
  },
  'static-route': {
    term: 'static route',
    definition:
      'A route that a person typed in by hand. It stays the same until someone changes it.',
  },
  'longest-prefix-match': {
    term: 'longest prefix match',
    definition:
      'The rule for choosing between routes that all match a destination: the one with the longest prefix, the most specific one, wins.',
  },
  interface: {
    term: 'interface',
    definition:
      'One network connection on a device, with its own MAC address and its own IP address. A router has at least two.',
  },
  ttl: {
    term: 'TTL',
    definition:
      'Time to live: a counter in each IP packet that every router lowers by one. When it reaches 0 the packet is dropped, so a packet cannot travel in circles forever.',
  },
  icmp: {
    term: 'ICMP',
    definition:
      'The Internet Control Message Protocol, which carries small status messages such as ping replies and "time exceeded" errors.',
  },
  nat: {
    term: 'NAT',
    definition:
      'Network address translation: a router swaps the private address and port in outgoing packets for its own public address and remembers the swap. It lets many devices share one public address.',
  },
  dhcp: {
    term: 'DHCP',
    definition:
      'The service that hands out IP addresses automatically. A new device asks for one and a DHCP server leases it an address and the other settings it needs.',
  },
  lease: {
    term: 'lease',
    definition:
      'The time a DHCP server lets a device keep an address. The device must renew it before the time runs out, or lose the address.',
  },
  'link-local-address': {
    term: 'link-local address',
    definition:
      'An address that only works on the local link and is never routed. IPv4 uses 169.254.0.0/16 and IPv6 uses fe80::/10.',
  },
  dns: {
    term: 'DNS',
    definition:
      'The system that turns names such as example.com into IP addresses. It is covered in Level 6.',
  },
};
