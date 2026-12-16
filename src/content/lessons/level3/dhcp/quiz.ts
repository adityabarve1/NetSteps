import type { QuizQuestion } from '@/content/types';

// Five questions: the order of the four messages, why Discover is a
// broadcast, when a client first renews, what a computer gets when the pool is
// full, and what happens to a lease when the server vanishes. Correct answers
// sit at positions 2, 0, 3, 1, 2. Every explanation says why the right answer
// is right and why each other option is not. The numbers are pinned in
// quiz.test.ts through the DHCP engine and doraSteps.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A computer with no address is plugged into a network and asks for one by DHCP. In what order do the four messages go?',
    options: [
      'Request, Offer, Acknowledge, Discover',
      'Offer, Discover, Acknowledge, Request',
      'Discover, Offer, Request, Acknowledge',
      'Discover, Request, Offer, Acknowledge',
    ],
    correctIndex: 2,
    explanation:
      'The client shouts Discover, a server answers with an Offer, the client says Request for that offer, and the server confirms with an Acknowledge. A Request cannot come first, because the client has nothing to request until it has an offer. An Offer answers a Discover, so it cannot come before one. In the last order the Request comes before the Offer, but a Request names the offer it accepts.',
  },
  {
    id: 'q2',
    prompt:
      'Why is the first message, Discover, sent from 0.0.0.0 to the broadcast address 255.255.255.255?',
    options: [
      'The client has no address yet and does not know any server, so it asks everyone on the link',
      'A broadcast reaches the server faster than a message sent to one address',
      'Routers require the first message of a new device to be a broadcast',
      'The client wants every server on the internet to answer at once',
    ],
    correctIndex: 0,
    explanation:
      'Before the ACK the client owns no address, so 0.0.0.0 is a placeholder, and it knows no server to send to. Speed is not the reason: a broadcast is not faster. Routers do not set this rule, and they do not forward the broadcast at all, so it stays on the local network. For the same reason it cannot reach every server on the internet.',
  },
  {
    id: 'q3',
    prompt:
      'A DHCP lease is 8 hours long (28,800 seconds). By the standard defaults, after how long does the client first try to renew it?',
    options: [
      '1 hour',
      '7 hours',
      '8 hours, at the moment the lease ends',
      '4 hours',
    ],
    correctIndex: 3,
    explanation:
      'The first renewal, T1, is at 50 percent of the lease, which is 4 hours. One hour is not a default of the standard. Seven hours is 87.5 percent: that is T2, when the client broadcasts to any server. Waiting for the end is too late, because the address would stop working before the renewal is answered.',
  },
  {
    id: 'q4',
    prompt:
      'R1 hands out addresses from 192.168.1.100 to 192.168.1.101. PC1 and PC2 each hold a lease. Then PC3 asks for an address. What does PC3 get?',
    options: [
      '192.168.1.100, taken from PC1',
      'A link-local address starting 169.254, because R1 has no address left to offer',
      'No address, and it never tries again',
      'An address from a different network, chosen by the switch',
    ],
    correctIndex: 1,
    explanation:
      'The pool holds two addresses and both are leased, so R1 makes no offer and PC3 gives itself a link-local address. It cannot take 192.168.1.100, because that address is leased to PC1 until the lease ends or PC1 releases it. A client that heard nothing still ends with a link-local address, so it is not left with none. A switch only moves frames and never assigns addresses.',
  },
  {
    id: 'q5',
    prompt:
      'PC1 holds 192.168.1.100 with a 600-second lease that started at second 0. R1 is unplugged at second 100. What does PC1 do?',
    options: [
      'It loses the address at once, when R1 is unplugged',
      'It loses the address at 300 seconds, when the first renewal gets no answer',
      'It keeps using 192.168.1.100 until the lease ends at 600 seconds, then uses a link-local address',
      'It keeps the address for ever, because a lease never ends',
    ],
    correctIndex: 2,
    explanation:
      'A lease is permission for a set time, so PC1 keeps the address until second 600 even though the renewal at 300 seconds gets no answer. Unplugging the server does not take the address away, because the lease already says how long it lasts. A failed renewal does not end the lease either, so PC1 does not lose it at 300 seconds. Leases do end, which is why renewal exists.',
  },
];
