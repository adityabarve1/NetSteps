import type { QuizQuestion } from '@/content/types';

// Five questions: which row wins for 10.1.9.5, what changes at a router, what
// "Destination host unreachable" from your own address means, the TTL at the
// far computer, and what a router does with no matching row. Correct answers
// sit at positions 2, 0, 3, 1, 2. Every explanation says why the right answer
// is right and why each other option is not. The numbers are pinned in
// quiz.test.ts through the engine (routing.ts and ipPing).
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'R1 has these rows: 10.0.0.0/8 via 192.168.1.2, 10.1.0.0/16 via 192.168.1.3, 10.1.2.0/24 via 192.168.1.4, and a default route via 192.168.1.254. A packet for 10.1.9.5 arrives. Which row does R1 use?',
    options: [
      '10.1.2.0/24 via 192.168.1.4',
      '10.0.0.0/8 via 192.168.1.2',
      '10.1.0.0/16 via 192.168.1.3',
      'The default route via 192.168.1.254',
    ],
    correctIndex: 2,
    explanation:
      'The destination 10.1.9.5 is inside 10.1.0.0/16, 10.0.0.0/8 and the default route, and the /16 is the longest of the three, so it wins. The row 10.1.2.0/24 does not contain 10.1.9.5, because its third number is 2 and not 9. The /8 row matches but is less specific than the /16. The default route matches everything, so it is the last choice.',
  },
  {
    id: 'q2',
    prompt:
      'A frame carries a packet from PC1 to PC2 across two routers. What is different on the cable after the first router compared with the cable before it?',
    options: [
      'The source and destination MAC addresses and the TTL',
      'The source and destination IP addresses and the TTL',
      'Only the TTL',
      'Only the destination IP address',
    ],
    correctIndex: 0,
    explanation:
      'The router builds a new frame with its own MAC address as the source and the next device as the destination, and it lowers the TTL by one. The IP addresses stay the same, unless NAT translates them. Saying only the TTL changes forgets the new frame and its MAC addresses. Saying only the destination IP changes is wrong, because the packet is still going to PC2.',
  },
  {
    id: 'q3',
    prompt:
      'PC1 (192.168.1.10) pings 192.168.2.10 and Windows prints "Reply from 192.168.1.10: Destination host unreachable." What does this most likely mean?',
    options: [
      'R1 has no row for 192.168.2.0/24',
      'The TTL of the packet reached zero on the way',
      'PC2 is switched off',
      'PC1 could not get the MAC address of its next hop, so nothing left PC1',
    ],
    correctIndex: 3,
    explanation:
      'A reply that comes from PC1’s own address was made by PC1 itself: ARP found no device for the gateway, or the mask made PC1 treat the far address as local. A missing row on R1 would be reported from the address of R1, as "Destination net unreachable". A TTL that ran out says "TTL expired in transit". A switched-off PC2 cannot be the cause of a message from PC1’s own address, because PC1 never got that far.',
  },
  {
    id: 'q4',
    prompt:
      'A packet leaves PC1 with TTL 64 and crosses R1 and then R2 on its way to PC2. What TTL does it have when it reaches PC2?',
    options: ['64', '62', '63', '61'],
    correctIndex: 1,
    explanation:
      'Each router lowers the TTL by one, and the packet crosses two routers, so 64 becomes 63 and then 62. The number 64 would mean no router lowered it. The number 63 is the TTL after only one router. The number 61 counts PC2 as a third hop, but a computer that receives the packet does not lower it.',
  },
  {
    id: 'q5',
    prompt:
      'R1 has connected routes for 192.168.1.0/24 and 192.168.2.0/24 and no default route. A packet for 203.0.113.9 reaches R1. What does R1 do?',
    options: [
      'Sends it out of every interface, as a switch floods a frame',
      'Holds it until a route for that network appears',
      'Drops it and normally sends the sender an ICMP "net unreachable" message',
      'Sends it to its default gateway',
    ],
    correctIndex: 2,
    explanation:
      'No row contains 203.0.113.9, so there is nowhere to send the packet. R1 drops it, and the ICMP message tells the sender. A router does not flood: flooding is what a switch does with a frame it cannot place. A router does not hold packets until a route appears. Here there is no default route and so no default gateway to hand the packet to.',
  },
];
