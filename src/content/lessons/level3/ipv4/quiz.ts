import type { QuizQuestion } from '@/content/types';

// Five questions: how many addresses 32 bits make, an octet in decimal, which
// address is private, what 169.254.x.x means and why an address can change.
// Correct answers sit at positions 1, 2, 0, 3, 1. Every explanation says why
// the right answer is right and why each other option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'An IPv4 address has 32 bits. How many different addresses can 32 bits make?',
    options: [
      '1,024, because four numbers can each be 256 and you add them up',
      'About 4.3 billion, which is 2 to the power 32',
      'Exactly 4 billion',
      'About 65,000, which is 2 to the power 16',
    ],
    correctIndex: 1,
    explanation:
      'Each of the 32 bits has two values and every bit doubles the count, so there are 2 to the power 32 = 4,294,967,296 addresses. That is fewer than the devices people wanted to connect, so the free supply ran out. Adding the four numbers gives 1,024, but the counts multiply and do not add. Exactly 4 billion is a rounded-down figure. About 65,000 is the count for 16 bits, not 32.',
  },
  {
    id: 'q2',
    prompt: 'The last octet of an address is 00101010. What is it in decimal?',
    options: ['3', '84', '42', '170'],
    correctIndex: 2,
    explanation:
      'The 1s sit in the 32, 8 and 2 places, so the value is 32 + 8 + 2 = 42. The number 3 only counts how many 1s there are. The number 84 comes from reading the bits from the right instead of the left. The number 170 is the value of 10101010, which is a different pattern.',
  },
  {
    id: 'q3',
    prompt: 'Which of these addresses is a private address?',
    options: ['172.31.255.254', '172.32.0.1', '100.64.0.1', '192.169.1.1'],
    correctIndex: 0,
    explanation:
      'The private block 172.16.0.0/12 runs from 172.16.0.0 to 172.31.255.255, so 172.31.255.254 is inside it. The address 172.32.0.1 is one step past the end of that block, so it is public. The address 100.64.0.1 is shared address space (RFC 6598), not an RFC 1918 private range. The address 192.169.1.1 is outside 192.168.0.0/16 because its second number is 169.',
  },
  {
    id: 'q4',
    prompt:
      'A laptop shows the address 169.254.37.8 and cannot reach the internet. What most likely happened?',
    options: [
      'The router gave it a private address from its pool',
      'It is the loopback address, so its network card is working well',
      'It is a public address, so the internet provider must be down',
      'It found no DHCP server and gave itself a link-local address',
    ],
    correctIndex: 3,
    explanation:
      'The block 169.254.0.0/16 is for link-local addresses, which a device picks for itself when no DHCP server answers. A router pool hands out private addresses such as 192.168.1.x, and 169.254 is not one of them. Loopback is 127.0.0.0/8, not 169.254. A link-local address is not public, so it says nothing about the provider.',
  },
  {
    id: 'q5',
    prompt:
      'Your laptop has the address 192.168.1.23 at home. At a cafe it gets 10.20.4.9. What does this show?',
    options: [
      'The laptop is faulty, because a device keeps one address for ever',
      'An address belongs to a network connection, so it can change when the device joins another network',
      'The cafe is using the wrong range, because 192.168.1.0 belongs to your home',
    ],
    correctIndex: 1,
    explanation:
      'An address names a connection to one network, so a new network gives the laptop a new address. A laptop is not faulty: no device keeps one address for ever. No one owns 192.168.1.0, because private ranges are reused in millions of networks, so the cafe is not wrong to use another range.',
  },
];
