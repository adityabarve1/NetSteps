import type { QuizQuestion } from '@/content/types';

// Five questions: the prefix for 50 hosts, why 2 is added, where a 50-host
// subnet lands in a largest-first plan, which pair of blocks overlaps, and
// how many addresses the lesson's plan uses. Correct answers sit at
// positions 1, 0, 3, 2, 1. Every explanation says why the right answer is
// right and why each other option is not. The numbers are pinned in
// quiz.test.ts through cidr.ts and vlsm.ts.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A subnet must hold 50 hosts. Which prefix gives the smallest subnet that still has room for them?',
    options: ['/25', '/26', '/27', '/28'],
    correctIndex: 1,
    explanation:
      '50 plus 2 is 52, and the next power of two is 64, so the prefix is /26. It has 62 usable hosts. A /27 has only 30 usable hosts, which is too few. A /25 has 126, which fits but is bigger than needed. A /28 has only 14.',
  },
  {
    id: 'q2',
    prompt:
      'Why does a VLSM plan add 2 to the number of hosts before rounding up?',
    options: [
      'The network address and the broadcast address are not given to devices',
      'Two spare addresses are kept so the subnet can grow',
      'Every subnet needs one address for each of two routers',
    ],
    correctIndex: 0,
    explanation:
      'Every subnet uses its first address as the network address and its last as the broadcast address, so a block needs two more addresses than it has hosts. The 2 is not growth room: planning for growth is a separate choice. Most subnets do not have two routers, and a gateway is counted as one of the hosts.',
  },
  {
    id: 'q3',
    prompt:
      'The parent network is 192.168.10.0/24. Lab needs 10 hosts, Office needs 100 and Guests needs 50, listed in that order. The plan places the largest block first. Where does the Guests subnet go?',
    options: [
      '192.168.10.0/26',
      '192.168.10.64/26',
      '192.168.10.192/26',
      '192.168.10.128/26',
    ],
    correctIndex: 3,
    explanation:
      'Office needs a /25 and goes first at 192.168.10.0, so Guests, a /26, takes the next free aligned address, 192.168.10.128. The address 192.168.10.0/26 would sit inside the Office block. The address 192.168.10.64/26 is where Guests would land if the small Lab block went first, and that leaves unused addresses between them. The address 192.168.10.192/26 would overlap the Lab block, which belongs at 192.168.10.192/28.',
  },
  {
    id: 'q4',
    prompt: 'Which pair of blocks overlaps?',
    options: [
      '192.168.10.0/26 and 192.168.10.64/26',
      '192.168.10.128/26 and 192.168.10.192/27',
      '192.168.10.0/25 and 192.168.10.64/26',
      '192.168.10.96/27 and 192.168.10.128/27',
    ],
    correctIndex: 2,
    explanation:
      'The block 192.168.10.0/25 covers 192.168.10.0 to 192.168.10.127, and 192.168.10.64/26 lies inside it. The first pair sit side by side: one ends at .63 and the next starts at .64. In the second pair one ends at .191 and the other starts at .192. In the last pair one ends at .127 and the other starts at .128.',
  },
  {
    id: 'q5',
    prompt:
      'The lesson plan places subnets for 100, 50, 25, 10, 2 and 2 hosts inside 192.168.10.0/24. How many addresses do the six blocks use in total?',
    options: ['768', '248', '189', '256'],
    correctIndex: 1,
    explanation:
      'The blocks are 128 + 64 + 32 + 16 + 4 + 4 = 248 addresses. The number 768 is what six equal /25 blocks would take, which is more than the parent holds. The number 189 only adds up the hosts asked for, not the blocks with their network and broadcast addresses and the rounding. The number 256 is the whole /24, which includes the free /29.',
  },
];
