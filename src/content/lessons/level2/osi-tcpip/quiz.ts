import type { QuizQuestion } from '@/content/types';

// Five questions: a device's layer, the OSI to TCP/IP mapping, which layer
// carries MAC addresses, the "the internet runs on OSI" myth, and a broken
// cable. Correct answers sit at positions 1, 3, 0, 2 and 1. Every explanation
// says why the right answer is right and why each other option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'An ordinary switch reads the destination MAC address of each frame to decide where to send it. At which OSI layer (1 to 7) does it work?',
    options: [
      'Layer 1, the physical layer',
      'Layer 2, the data link layer',
      'Layer 3, the network layer',
      'Layer 7, the application layer',
    ],
    correctIndex: 1,
    explanation:
      'MAC addresses belong to the data link layer, so an ordinary switch works at layer 2. Layer 1 is where a hub works, because it repeats bits without reading them. Layer 3 is where a router works, because it reads IP addresses. Layer 7 is where programs and protocols such as HTTP work.',
  },
  {
    id: 'q2',
    prompt:
      'In the TCP/IP model, which single layer does the work of OSI layers 5, 6 and 7 together?',
    options: ['Transport', 'Internet', 'Link', 'Application'],
    correctIndex: 3,
    explanation:
      'The TCP/IP application layer covers OSI’s session, presentation and application layers in one. The transport layer matches OSI layer 4 only. The internet layer matches OSI layer 3. The link layer covers OSI layers 1 and 2.',
  },
  {
    id: 'q3',
    prompt:
      'Your laptop sends one frame to the router on your home network. Which header holds the MAC addresses of the laptop and the router?',
    options: [
      'The data link layer’s header, the frame header',
      'The network layer’s header, the IP header',
      'The transport layer’s header, the TCP or UDP header',
      'The application layer’s own message',
    ],
    correctIndex: 0,
    explanation:
      'The frame header is added by the data link layer, and it carries the MAC addresses of the two ends of the link. The IP header carries IP addresses instead. The TCP or UDP header carries port numbers. The application’s message is the data and holds no MAC addresses.',
  },
  {
    id: 'q4',
    prompt:
      'A friend says: “The internet runs on the OSI model.” What is the best reply?',
    options: [
      'True: the internet’s protocols were designed as seven separate layers',
      'True: OSI replaced TCP/IP on the internet in the 1990s',
      'Mostly false: the internet runs on the TCP/IP protocols, and OSI is a reference model for describing networks',
      'False: the internet does not use layers at all',
    ],
    correctIndex: 2,
    explanation:
      'The internet runs on the TCP/IP protocols, which have four layers, and OSI is a reference model that people use to describe and teach networks. The protocols were not designed as seven layers. OSI never replaced TCP/IP. The internet does use layers, only fewer than OSI’s seven.',
  },
  {
    id: 'q5',
    prompt:
      'The cable between your computer and the wall socket is unplugged. Your network settings are all correct. Which layer has failed first?',
    options: [
      'The application layer, because the browser cannot load pages',
      'The physical layer, because the signal can no longer travel',
      'The network layer, because the IP address is wrong',
      'The transport layer, because TCP cannot connect',
    ],
    correctIndex: 1,
    explanation:
      'With no cable, no signal can pass, so the physical layer failed first. A browser that cannot load pages is only the symptom you see. The question says the settings are correct, so the IP address is not the cause. A TCP connection fails as a result of the broken cable, and is not its cause.',
  },
];
