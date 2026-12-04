import type { QuizQuestion } from '@/content/types';

// Five questions: the destination of a request, where a reply goes, whose MAC
// address a far destination needs, who learns what from a request, and what the
// cache saves. Correct answers sit at positions 1, 3, 0, 2 and 1. Every
// explanation says why the right answer is right and why each other option is
// not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'PC1 sends an ARP request to find the MAC address that goes with 192.168.1.20. What is the destination MAC address of that frame?',
    options: [
      'The MAC address of the computer that owns 192.168.1.20',
      'FF-FF-FF-FF-FF-FF, the broadcast address',
      '00-00-00-00-00-00, all zeros',
      'The MAC address of the default gateway',
    ],
    correctIndex: 1,
    explanation:
      'PC1 does not know who owns the address, so the frame goes to everyone: FF-FF-FF-FF-FF-FF, the broadcast address. The owner’s MAC address is the very thing PC1 lacks, so it cannot be the destination. All zeros is the target field inside the ARP message, not the frame’s destination. The default gateway is not involved when the target is on the same network.',
  },
  {
    id: 'q2',
    prompt:
      'PC2 receives PC1’s ARP request for PC2’s own address. Where does PC2 send its ARP reply?',
    options: [
      'To everyone, as a broadcast',
      'To PC3 as well, so that every computer learns the answer',
      'To the router, which passes it to PC1',
      'To PC1 only, using the MAC address in the request',
    ],
    correctIndex: 3,
    explanation:
      'The request carried PC1’s MAC address, so PC2 can answer PC1 alone, in a unicast frame. A broadcast reply would reach computers that did not ask. PC3 did not ask and has no use for the answer. A reply stays inside the local network and does not need the router.',
  },
  {
    id: 'q3',
    prompt:
      'PC1 has the address 192.168.1.10 with the mask 255.255.255.0 and the default gateway 192.168.1.1. It pings 203.0.113.5, a computer on the internet. Whose MAC address does PC1 ask for with ARP?',
    options: [
      'The default gateway, 192.168.1.1',
      'The far computer, 203.0.113.5',
      'Its own MAC address',
      'The MAC address of Switch1',
    ],
    correctIndex: 0,
    explanation:
      '203.0.113.5 is outside PC1’s own network, so PC1 sends the frame to its default gateway and asks ARP for the gateway’s MAC address. The far computer is on another network and cannot hear a broadcast from here. PC1 already knows its own MAC address, so there is nothing to ask. A plain switch has no IP address to ask about and is not the next hop.',
  },
  {
    id: 'q4',
    prompt:
      'PC1, PC2 and PC3 are on one switch with empty ARP caches. PC1 sends an ARP request for PC2’s address, and PC2 replies. By the rules of RFC 826, which computers add a new entry to their ARP cache?',
    options: [
      'PC1 only',
      'PC1, PC2 and PC3',
      'PC1 and PC2 only',
      'PC2 and PC3 only',
    ],
    correctIndex: 2,
    explanation:
      'PC2 adds PC1 because the request is about PC2’s own address, and PC1 adds PC2 from the reply. PC3 hears the broadcast but is not the target, so it keeps nothing. PC1 only forgets that PC2 stores the sender of a request addressed to it. All three forgets that PC3 is not the target. PC2 and PC3 only leaves out PC1, which stores the reply.',
  },
  {
    id: 'q5',
    prompt:
      'PC1 pings PC2 at 0 seconds, again at 10 seconds and again at 30 seconds. An ARP answer stays in the cache for 60 seconds. How many ARP requests does PC1 broadcast for PC2 in total?',
    options: [
      '3, one for each ping',
      '1, for the first ping only',
      '2, for the first and the last ping',
      '0, because ping does not use ARP',
    ],
    correctIndex: 1,
    explanation:
      'The first ping needs the answer, and it stays fresh for 60 seconds. The pings at 10 and 30 seconds use the cache, so only one request is sent. Three would be right only with no cache at all. Two would need the entry to expire after 20 seconds. A ping is carried in a frame with a MAC address, so it needs ARP unless the answer is cached.',
  },
];
