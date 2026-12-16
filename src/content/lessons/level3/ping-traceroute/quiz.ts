import type { QuizQuestion } from '@/content/types';

// Five questions: what the TTL does, what the address in a traceroute row is,
// what a row of stars can mean, the ICMP type of a TTL expiry, and what
// "Destination host unreachable" from a router address says. Correct answers
// sit at positions 2, 0, 1, 3, 0. Every explanation says why the right answer
// is right and why each other option is not. The numbers and lines are pinned
// in quiz.test.ts through the engine (ipPing, traceRoute and the terminal).
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'What does the TTL in an IP packet do?',
    options: [
      'It records how many milliseconds the reply took',
      'It is lowered by one by each switch the packet crosses',
      'It is lowered by one by each router, and the packet is dropped when it reaches zero',
      'It is the size of the ping in bytes',
    ],
    correctIndex: 2,
    explanation:
      'Each router lowers the TTL by one and drops the packet at zero, which stops a packet from circling forever. The time in milliseconds is the round-trip time, a different number on the same line. A switch forwards frames and never changes the TTL of the packet inside. The size in bytes is the bytes number, not the TTL.',
  },
  {
    id: 'q2',
    prompt:
      'In a traceroute, row 2 shows the address 10.0.0.2. What is that address?',
    options: [
      'The router that dropped the probe with TTL 2 and reported it',
      'The destination of the trace',
      'The address of the computer running the trace',
      'The router that would have received the probe next',
    ],
    correctIndex: 0,
    explanation:
      'A router that drops a probe sends back a time exceeded message, and the row shows the address that message came from. The destination appears only on the last row, when it answers. The address of the computer running the trace is the source, not an answer. The next router never saw the probe, so it cannot have answered it.',
  },
  {
    id: 'q3',
    prompt:
      'A traceroute prints a row of stars at row 4, and row 5 shows the destination answering. What is the best conclusion?',
    options: [
      'The router at row 4 is down and packets are being lost',
      'The router at row 4 sent no answer, but it still forwarded the probes',
      'The destination is unreachable',
      'The TTL ran out at row 4',
    ],
    correctIndex: 1,
    explanation:
      'The probes with a larger TTL got through row 4 and reached the destination, so that router forwarded them and only its own answer is missing. It may be silent or limit its ICMP messages. A router that was down would stop every later row. The destination answered, so it is reachable. The TTL does run out at every router that reports, so that is not what the stars show.',
  },
  {
    id: 'q4',
    prompt:
      'Which ICMP message does a router send when it drops a packet because the TTL ran out?',
    options: [
      'Type 8, code 0',
      'Type 0, code 0',
      'Type 3, code 1',
      'Type 11, code 0',
    ],
    correctIndex: 3,
    explanation:
      'Type 11, code 0 is time to live exceeded in transit, and traceroute is built on it. Type 8, code 0 is the echo request that ping sends. Type 0, code 0 is the echo reply that ping receives. Type 3, code 1 is destination host unreachable, a different problem.',
  },
  {
    id: 'q5',
    prompt:
      'PC1 pings 192.168.2.77, an address that nobody uses. Windows prints "Reply from 10.0.0.2: Destination host unreachable." What does this tell you?',
    options: [
      'The router at 10.0.0.2 has a route to the network, but nobody there answered for that address',
      'The router at 10.0.0.2 has no row for 192.168.2.0/24',
      'PC1 could not find the MAC address of its own gateway',
      'The TTL ran out at 10.0.0.2',
    ],
    correctIndex: 0,
    explanation:
      'The line comes from a router, and "host unreachable" says it knows the network but nobody on it answered the ARP request for that address. A missing row is reported as "net unreachable" instead. A problem with PC1’s own gateway would be reported from PC1’s own address. A TTL that ran out says "TTL expired in transit".',
  },
];
