import type { QuizQuestion } from '@/content/types';

// Five questions: the size of a MAC address, the OUI, the broadcast address,
// what an adapter does with another adapter's frame, and which addresses
// change at a router. Correct answers sit at positions 1, 3, 0, 2 and 1.
// Every explanation says why the right answer is right and why each other
// option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'How long is an Ethernet MAC address, and how many hexadecimal digits does it take to write?',
    options: [
      '32 bits, written with 8 hex digits',
      '48 bits, written with 12 hex digits',
      '48 bits, written with 6 hex digits',
      '64 bits, written with 16 hex digits',
    ],
    correctIndex: 1,
    explanation:
      'A MAC address is six octets of 8 bits, which is 48 bits, and each octet takes two hex digits, so it takes 12 digits. 32 bits is the length of an IPv4 address, not a MAC address. Six hex digits would be only 24 bits, the size of the OUI. 64 bits is longer than a MAC address.',
  },
  {
    id: 'q2',
    prompt:
      'A network adapter has the MAC address 00-00-5E-00-53-01. Which part is the OUI, the block that was given to an organisation?',
    options: [
      '00-53-01, the last three octets',
      '5E-00-53, the middle three octets',
      '00-00, the first two octets',
      '00-00-5E, the first three octets',
    ],
    correctIndex: 3,
    explanation:
      'The OUI is the first 24 bits, which are the first three octets: 00-00-5E. The last three octets, 00-53-01, are the number the organisation gave this one adapter. The middle three octets are not a block of their own. The first two octets are only 16 bits, which is too short to be an OUI.',
  },
  {
    id: 'q3',
    prompt:
      'PC1 wants one frame to reach every device on its local network. Which destination MAC address does the frame carry?',
    options: [
      'FF-FF-FF-FF-FF-FF',
      '00-00-00-00-00-00',
      '01-00-5E-00-00-FB',
      '255.255.255.255',
    ],
    correctIndex: 0,
    explanation:
      'The broadcast address is all ones: FF-FF-FF-FF-FF-FF. The all-zeros address does not name any receiver. 01-00-5E-00-00-FB is a multicast address, so only adapters that joined that group accept it. 255.255.255.255 is an IPv4 address, not a MAC address, so it cannot go in the Ethernet destination field.',
  },
  {
    id: 'q4',
    prompt:
      'PC3 is on a shared cable and has joined no group. Its adapter hears a frame addressed to the MAC address of PC1. What does the adapter do?',
    options: [
      'It accepts the frame, then looks at the IP address inside',
      'It forwards the frame on to PC1, as a switch would',
      'It ignores the frame, because the destination is not its own address',
      'It accepts the frame only if the type field says ARP',
    ],
    correctIndex: 2,
    explanation:
      'An adapter accepts its own address, the broadcast address and groups it has joined, and the address of PC1 is none of these, so PC3 ignores the frame. Accepting it and reading the IP address would mean every computer opened every frame. Forwarding is the job of a switch, not of an adapter. The type field says what is inside a frame, and it does not decide who accepts it.',
  },
  {
    id: 'q5',
    prompt:
      'PC1 sends data to a web server through a router. Ignore address translation. What happens to the addresses at the router?',
    options: [
      'Both the MAC addresses and the IP addresses stay the same',
      'The MAC addresses are replaced, and the IP addresses stay the same',
      'The IP addresses are replaced, and the MAC addresses stay the same',
      'Both the MAC addresses and the IP addresses are replaced',
    ],
    correctIndex: 1,
    explanation:
      'The router builds a new frame for the next link, with new MAC addresses, and the IP addresses still say where the data started and where it is going. MAC addresses cannot stay the same, because a MAC address only reaches the next device on one link. IP addresses are not replaced, because they name the whole trip. Replacing both would lose the destination.',
  },
];
