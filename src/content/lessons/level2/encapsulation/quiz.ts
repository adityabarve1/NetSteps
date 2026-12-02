import type { QuizQuestion } from '@/content/types';

// Five questions: a frame size, the outermost header, the order of unwrapping,
// where the check value goes, and padding. Correct answers sit at positions
// 2, 0, 3, 1 and 2. Every explanation says why the right answer is right and
// why each other option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A program sends a 200-byte message with UDP over IPv4 over Ethernet. How many bytes is the Ethernet frame, counting its header and check value but not the preamble?',
    options: ['228 bytes', '242 bytes', '246 bytes', '258 bytes'],
    correctIndex: 2,
    explanation:
      '200 + 8 + 20 + 14 + 4 = 246 bytes: the message, the UDP header, the IPv4 header, the Ethernet header and the check value. 228 bytes stops at the IPv4 packet and leaves out the Ethernet parts. 242 bytes leaves out the 4-byte check value. 258 bytes uses a 20-byte TCP header, but this message uses UDP, whose header is 8 bytes.',
  },
  {
    id: 'q2',
    prompt:
      'A web page request leaves PC1 as an Ethernet frame. Which header is on the very outside of that frame?',
    options: [
      'The Ethernet header, added last by the link layer',
      'The IPv4 header, added by the internet layer',
      'The TCP header, added by the transport layer',
      'The HTTP header, added by the application',
    ],
    correctIndex: 0,
    explanation:
      'The link layer wraps the message last, so the Ethernet header is on the outside. The IPv4 header sits inside the frame, directly under it. The TCP header sits inside the IPv4 packet. The HTTP header is added first, so it is the innermost, next to the data.',
  },
  {
    id: 'q3',
    prompt:
      'A frame arrives at PC2 carrying a TCP segment inside an IPv4 packet. In which order does PC2 remove the headers?',
    options: [
      'TCP, then IPv4, then Ethernet',
      'IPv4, then Ethernet, then TCP',
      'Ethernet and IPv4 together, then TCP',
      'Ethernet, then IPv4, then TCP',
    ],
    correctIndex: 3,
    explanation:
      'The Ethernet header is outermost, so it comes off first, then IPv4, then TCP. “TCP, then IPv4, then Ethernet” is the order PC1 added them in, so it is backwards. IPv4 before Ethernet is impossible, because the IPv4 header cannot be reached until the Ethernet header is removed. Each layer removes only its own header, so they do not come off together.',
  },
  {
    id: 'q4',
    prompt:
      'The last 4 bytes of an Ethernet frame are the check value, the FCS. Which statement is right?',
    options: [
      'The link layer adds it in front, with the MAC addresses',
      'The link layer adds it at the end, as a trailer',
      'The internet layer adds it at the end of the packet',
      'The transport layer adds it after the data it carries',
    ],
    correctIndex: 1,
    explanation:
      'The FCS is a trailer: the link layer adds it at the end of the frame, after the data. The Ethernet header, not the FCS, goes in front, with the MAC addresses and the type. The internet layer adds only a header, and the IPv4 checksum covers that header alone. The transport layer’s check value sits in its header, in front of the data.',
  },
  {
    id: 'q5',
    prompt:
      'PC1 sends a 10-byte message with UDP over IPv4. The IPv4 packet is 38 bytes. What does Ethernet do before sending it?',
    options: [
      'It sends a 56-byte frame: the header, the packet and the check value',
      'It refuses to send a frame this small',
      'It adds 8 bytes of padding, so the frame is 64 bytes',
      'It adds 26 bytes of padding, so the frame is 64 bytes',
    ],
    correctIndex: 2,
    explanation:
      'Ethernet needs at least 46 bytes after its header, so it pads the 38-byte packet with 8 bytes. The 14-byte header, 46 bytes and the 4-byte FCS make a 64-byte frame. The 56-byte frame is 14 + 38 + 4, which is below the minimum. Ethernet does not refuse a small packet, it pads it. The 26-byte answer forgets that the header and check value already count toward the 64 bytes.',
  },
];
