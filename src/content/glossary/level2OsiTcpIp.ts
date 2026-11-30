import type { Glossary } from '../types';

// Terms owned by lesson l2-osi-tcpip. A term another Level 2 lesson also needs goes in
// level2Core.ts instead, never in two lesson files.
export const level2OsiTcpIp: Glossary = {
  'reference-model': {
    term: 'reference model',
    definition:
      'A common map used to describe and compare networks. It is not a recipe that every real network has to follow exactly.',
  },
  rfc: {
    term: 'RFC',
    definition:
      'Short for Request for Comments: a numbered public document that describes an internet standard or practice, such as RFC 1122.',
  },
  'application-layer': {
    term: 'application layer',
    definition:
      'The top layer. It holds the protocols that programs use to talk to each other over the network, such as HTTP for web pages.',
  },
  'presentation-layer': {
    term: 'presentation layer',
    definition:
      'The OSI layer that settles how data is written, such as the character coding of text, so that both ends read it the same way.',
  },
  'session-layer': {
    term: 'session layer',
    definition:
      'The OSI layer that starts, keeps track of and ends a conversation between two programs.',
  },
  'transport-layer': {
    term: 'transport layer',
    definition:
      'The layer that carries data between the right programs on the two end computers, using port numbers. TCP and UDP work here.',
  },
  'network-layer': {
    term: 'network layer',
    definition:
      'The OSI layer that names devices with addresses, such as IP addresses, and moves packets across many networks. Routers work here.',
  },
  'data-link-layer': {
    term: 'data link layer',
    definition:
      'The layer that moves frames across one link, from one device to its neighbour, using MAC addresses. Ethernet and Wi-Fi work here, and so do switches.',
  },
  'physical-layer': {
    term: 'physical layer',
    definition:
      'The bottom layer. It sends raw bits as signals: voltage on copper, light in fibre or radio waves.',
  },
  'internet-layer': {
    term: 'internet layer',
    definition:
      'The TCP/IP layer that addresses packets with IP addresses and moves them across many networks. It matches OSI’s network layer.',
  },
  'link-layer': {
    term: 'link layer',
    definition:
      'The bottom layer of the TCP/IP model. It moves frames across one link and sends the bits as signals, so it covers OSI’s data link and physical layers.',
  },
};
