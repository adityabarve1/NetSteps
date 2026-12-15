import type { QuizQuestion } from '@/content/types';

// Five questions: the size of an address, the shortest form of a full
// address, the prefix of link-local addresses, the EUI-64 identifier of a
// MAC address, and what replaces ARP. Correct answers sit at positions
// 2, 0, 3, 1, 2. Every explanation says why the right answer is right and
// why each other option is not. The numbers are pinned in quiz.test.ts
// through ipv6.ts.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'How long is an IPv6 address, and how is it written?',
    options: [
      '32 bits, as four numbers separated by dots',
      '64 bits, as four groups of hex digits',
      '128 bits, as eight groups of hex digits',
      '128 bits, as sixteen groups of hex digits',
    ],
    correctIndex: 2,
    explanation:
      'An IPv6 address has 128 bits, written as eight groups of 16 bits, each with up to four hex digits. The first option describes IPv4. A length of 64 bits is only half an address, the prefix or the interface identifier. Sixteen groups would hold only 8 bits each, which is two hex digits, not four.',
  },
  {
    id: 'q2',
    prompt:
      'The full address 2001:0db8:0000:0000:0000:0000:0000:0001 is written in its shortest correct form. Which is it?',
    options: ['2001:db8::1', '2001:db8:1', '2001:db8::::1', '2001::db8:1'],
    correctIndex: 0,
    explanation:
      'Dropping the leading zeros gives 2001:db8:0:0:0:0:0:1, and :: replaces the run of five zero groups. The text 2001:db8:1 has only three groups and no :: to say that zeros are missing. The text 2001:db8::::1 uses :: twice, which is not allowed. The text 2001::db8:1 is another address, because its :: stands for the five zero groups before db8.',
  },
  {
    id: 'q3',
    prompt: 'Which prefix do link-local addresses start with?',
    options: ['fc00::/7', 'ff00::/8', '2000::/3', 'fe80::/10'],
    correctIndex: 3,
    explanation:
      'Link-local addresses come from fe80::/10 and work on one link only. The prefix fc00::/7 is for unique local addresses, the private-style ones. The prefix ff00::/8 is for multicast. The prefix 2000::/3 is for global unicast addresses, which are routed on the internet.',
  },
  {
    id: 'q4',
    prompt:
      'A device builds its interface identifier with EUI-64 from the MAC address 00:00:5e:00:53:01. Which identifier does it get?',
    options: [
      '0000:5eff:fe00:5301',
      '0200:5eff:fe00:5301',
      '0200:5e00:5301:fffe',
      '0100:5eff:fe00:5301',
    ],
    correctIndex: 1,
    explanation:
      'EUI-64 puts ff:fe in the middle of the MAC address and flips the universal/local bit, so the first byte 00 becomes 02. The first option forgets the bit flip. In the third option the ff:fe go at the end, but they belong in the middle. The last option flips the wrong bit, which gives 01 instead of 02.',
  },
  {
    id: 'q5',
    prompt:
      'What does IPv6 use instead of ARP to find the MAC address of a neighbour on the same link?',
    options: [
      'A broadcast to ff:ff:ff:ff:ff:ff',
      'DHCP',
      'NDP, which runs over ICMPv6',
      'DNS',
    ],
    correctIndex: 2,
    explanation:
      'The Neighbor Discovery Protocol (NDP) runs over ICMPv6 and sends its question to a multicast group. A broadcast is how ARP works for IPv4, and IPv6 has no broadcast addresses. DHCP hands out settings, it does not look up MAC addresses. DNS turns names into addresses and does not find MAC addresses.',
  },
];
