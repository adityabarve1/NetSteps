import type { QuizQuestion } from '@/content/types';

// Five questions: usable hosts in a /26, the network of an address in a /20,
// the mask of a /20, whether two devices share a network and how many /27
// subnets fit in a /24. Correct answers sit at positions 1, 3, 0, 2, 1. Every
// explanation says why the right answer is right and why each other option is
// not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'How many usable host addresses does a /26 subnet have?',
    options: ['64', '62', '30', '126'],
    correctIndex: 1,
    explanation:
      'A /26 leaves 6 host bits, so it has 2 to the power 6 = 64 addresses, and two of them are the network and broadcast addresses. That leaves 62 usable hosts. The number 64 forgets to remove those two. The number 30 is the count for a /27. The number 126 is the count for a /25.',
  },
  {
    id: 'q2',
    prompt:
      'A device has the address 172.16.45.200/20. What is the network address of its subnet?',
    options: ['172.16.45.0', '172.16.40.0', '172.16.0.0', '172.16.32.0'],
    correctIndex: 3,
    explanation:
      'A /20 has the mask 255.255.240.0, so the block size in the third number is 256 minus 240 = 16. The multiples of 16 are 32 and 48, and 45 lies between them, so the network starts at 172.16.32.0. The address 172.16.45.0 only clears the last number, which is what a /24 does. The address 172.16.40.0 is what a /21 gives. The address 172.16.0.0 is what a /16 gives.',
  },
  {
    id: 'q3',
    prompt: 'Which subnet mask is the same as the prefix /20?',
    options: [
      '255.255.240.0',
      '255.255.248.0',
      '255.255.255.240',
      '255.240.0.0',
    ],
    correctIndex: 0,
    explanation:
      'A /20 is 20 ones: 8 + 8 + 4, so the third number has four 1s, which is 240. The mask 255.255.248.0 has 21 ones, so it is a /21. The mask 255.255.255.240 has 28 ones, so it is a /28. The mask 255.240.0.0 has 12 ones, so it is a /12.',
  },
  {
    id: 'q4',
    prompt:
      'A PC has the address 192.168.1.10 and the mask 255.255.255.128. It wants to send to 192.168.1.200. What does it do?',
    options: [
      'It treats the destination as local, because both start with 192.168.1',
      'It treats the destination as local, because the last numbers are less than 255 apart',
      'It sends to the default gateway, because 10 lies in 0 to 127 and 200 lies in 128 to 255',
    ],
    correctIndex: 2,
    explanation:
      'The mask 255.255.255.128 is a /25, which splits the last number at 128. The PC is in the network 192.168.1.0 and the destination is in 192.168.1.128, so they are different networks and the PC uses its default gateway. Matching first numbers do not make the same network when the mask cuts through the last number. The distance between the last numbers plays no part in the check.',
  },
  {
    id: 'q5',
    prompt: 'How many /27 subnets fit inside one /24 network?',
    options: ['4', '8', '16', '32'],
    correctIndex: 1,
    explanation:
      'Going from /24 to /27 borrows 3 bits, and 2 to the power 3 = 8 subnets, each with 32 addresses. Four subnets would be /26. Sixteen would be /28. Thirty-two would be /29.',
  },
];
