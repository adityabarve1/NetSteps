import type { QuizQuestion } from '@/content/types';

// Five questions: what the server sees as the source, why many computers can
// share one address, why an unsolicited packet is dropped, what the NAT table
// shows after a 5 minute wait, and what port forwarding adds. Correct answers
// sit at positions 1, 3, 0, 2, 1. Every explanation says why the right answer
// is right and why each other option is not. The numbers are pinned in
// quiz.test.ts through the NAT engine (natSteps and the lab network).
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'PC1 (192.168.1.10, inside port 51000) opens a web connection to 203.0.113.50 port 443. The router has the outside address 198.51.100.7 and gives the connection outside port 49152. What source does the server see in the packet?',
    options: [
      '192.168.1.10:51000',
      '198.51.100.7:49152',
      '198.51.100.7:51000',
      '203.0.113.50:443',
    ],
    correctIndex: 1,
    explanation:
      'On the way out the router rewrites both the source address and the source port, so the server sees 198.51.100.7:49152. The pair 192.168.1.10:51000 is what PC1 sent, before the router changed it. The pair 198.51.100.7:51000 changes only the address and keeps the inside port, but this router also changed the port. The pair 203.0.113.50:443 is the server itself, which is the destination of the packet.',
  },
  {
    id: 'q2',
    prompt:
      'PC1 and PC2 both use the internet at the same moment, and the internet sees the same address, 198.51.100.7, for both. How does the router know which reply belongs to which computer?',
    options: [
      'It sends each computer’s traffic at a different time of day',
      'Each computer secretly has its own public address as well',
      'The server learns both private addresses and sends to the right one',
      'It gives each connection its own outside port and keeps a row that says which inside device owns it',
    ],
    correctIndex: 3,
    explanation:
      'The outside port is different for each connection, and the translation table links that port to one inside address and port. Sending at different times is not how it works: both computers can send together. The computers have only their private addresses, not secret public ones. The server never sees the private addresses, because the router rewrites them, so it cannot send to them.',
  },
  {
    id: 'q3',
    prompt:
      'A packet arrives at the router’s outside address 198.51.100.7, port 49200. No inside computer ever used that port. What does the router do, and why?',
    options: [
      'It drops the packet, because no row says which inside computer it is for',
      'It sends the packet to every computer inside',
      'It drops the packet, because it looked at the sender and judged it dangerous',
      'It forwards the packet to PC1, the first computer in the table',
    ],
    correctIndex: 0,
    explanation:
      'With no row there is no inside address to give the packet to, so the router drops it. It does not flood: sending to every computer is what a switch does with an unknown frame, not a NAT router. The router made no judgement about the sender, which is why NAT is not a firewall. It also cannot guess PC1, because PC1 may have nothing to do with that port.',
  },
  {
    id: 'q4',
    prompt:
      'In the lab, PC1 pings the server through R1, and R1’s NAT table shows one row. Then you press “Wait 5 minutes”. What does the table show?',
    options: [
      'Still one row, because rows last until the router is restarted',
      'Two rows, one for the request and one for the reply',
      'It is empty, because an idle ping row is removed after 60 seconds in this simulation',
      'One row, with an idle time of 300 seconds',
    ],
    correctIndex: 2,
    explanation:
      'The simulation removes an idle ping row after 60 seconds, and 5 minutes is 300 seconds, so the table is empty. Rows do not last until a restart: every kind of row has a timeout. One row is made for one ping, and the reply uses that same row, so there are never two. A row that is idle for 300 seconds has already timed out, so the table never shows one with that idle time.',
  },
  {
    id: 'q5',
    prompt:
      'You run a small web server on PC1 (192.168.1.10, port 80) and want a friend on the internet to reach it. What does a port forwarding rule on the router add?',
    options: [
      'It switches off translation for PC1 so that it keeps its private address',
      'A fixed row that sends packets for one outside port to 192.168.1.10 port 80, even with no earlier outgoing packet',
      'A second public address that belongs only to PC1',
      'A firewall that blocks everything except the web server',
    ],
    correctIndex: 1,
    explanation:
      'A forwarding rule is a row that a person writes, so a packet for that outside port has somewhere to go even though PC1 sent nothing first. Translation is not switched off: the router still rewrites the destination to PC1’s private address. The router has no second public address for PC1 unless it is given one, and port forwarding does not do that. Blocking everything else is a firewall’s job, which NAT does not provide.',
  },
];
