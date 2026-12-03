import type { QuizQuestion } from '@/content/types';

// Five questions: what a switch learns from, what it does with an unknown
// destination, what ageing means for a quiet device, who hears a broadcast on
// one switch, and the store-and-forward wait. Correct answers sit at
// positions 2, 0, 3, 1 and 2. Every explanation says why the right answer is
// right and why each other option is not.
export const quiz: QuizQuestion[] = [
  {
    id: 'q1',
    prompt:
      'A frame from PC4 arrives on port 4 of a switch whose MAC table is empty. What does the switch write in its table?',
    options: [
      'The destination address of the frame, with port 4',
      'The IP address of PC4, with port 4',
      'The source address of the frame, with port 4',
      'Nothing, because it learns only from replies',
    ],
    correctIndex: 2,
    explanation:
      'The source address is the one address the switch can be sure of: that frame really came in on port 4. The destination only says where the sender wants to go, not where that device is. A plain switch does not read IP addresses at all. It learns from every frame, not only from replies.',
  },
  {
    id: 'q2',
    prompt:
      'Switch1 has four ports. It has learned PC1 on port 1 and PC3 on port 3. PC1 sends a frame to PC2, which has never sent anything. Which ports does the frame leave on?',
    options: [
      'Ports 2, 3 and 4',
      'Port 2 only',
      'Ports 3 and 4 only',
      'None, because the switch drops it',
    ],
    correctIndex: 0,
    explanation:
      'The switch does not know where PC2 is, so it floods: the frame leaves on every port except port 1, where it arrived. Port 2 only would need a row for PC2, and there is none. Ports 3 and 4 only would leave out port 2, which might be the one with PC2 on it. Dropping is for a destination on the arrival port, not for an unknown one.',
  },
  {
    id: 'q3',
    prompt:
      'PC2 sent a frame ten minutes ago and has been silent since. The aging time is 300 seconds. PC1 now sends a frame to PC2. What does the switch do?',
    options: [
      'It forwards the frame to the port of PC2, because rows never expire',
      'It drops the frame, because PC2 is not in the table',
      'It asks PC2 to send a frame so that it can learn again',
      'It floods the frame, because the row for PC2 was forgotten',
    ],
    correctIndex: 3,
    explanation:
      'The row is ten minutes old, which is more than 300 seconds, so it was removed. An unknown destination is flooded, and PC2 will reply and be learned again. Rows do expire, so the switch cannot forward on an old one. A switch never drops an unknown destination. It does not ask anyone anything, because it only watches the frames that arrive.',
  },
  {
    id: 'q4',
    prompt:
      'Ten computers are cabled to one switch, and there are no VLANs. One computer sends a broadcast frame. How many of the other computers receive it?',
    options: [
      'None, because a switch blocks broadcasts',
      'All nine of the other computers',
      'Only the computers the switch has already learned',
      'One, the computer on the nearest port',
    ],
    correctIndex: 1,
    explanation:
      'A switch floods a broadcast out of every port except the one it came in on, so all nine other computers receive it. One switch is one broadcast domain. A switch does not block broadcasts, because ARP and other protocols need them. It does not need a table row for a broadcast. It never picks a nearest port.',
  },
  {
    id: 'q5',
    prompt:
      'A store-and-forward switch receives a frame of 1,250 bytes on a 100 Mbps port. It must wait for the whole frame before sending it on. About how long is that wait?',
    options: [
      '10 microseconds',
      '12.5 microseconds',
      '100 microseconds',
      '1 millisecond',
    ],
    correctIndex: 2,
    explanation:
      '1,250 bytes is 10,000 bits, and 10,000 bits at 100,000,000 bits each second take 0.0001 seconds, which is 100 microseconds. 10 microseconds is the time at 1 Gbps, which is ten times faster. 12.5 microseconds comes from forgetting that each byte is 8 bits. 1 millisecond is the time at 10 Mbps, which is ten times slower.',
  },
];
