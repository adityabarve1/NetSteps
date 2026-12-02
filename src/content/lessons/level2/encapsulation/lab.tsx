import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateEncapsulationProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level2.ts. */
export const FRAME_SIZES_LAB_ID = 'lab-l2-frame-sizes';

/**
 * Lab "Frame sizes": five problems that ask for a frame size, the bytes of
 * headers or the padding. `onDone` is the lesson page's callback; PracticeLab
 * calls it once, when the learner finishes the first session.
 */
export function FrameSizesLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: work out frame sizes by hand, the way the simulation did. It takes
        about five minutes. Use the numbers from the lesson: a TCP header is 20
        bytes, a UDP header is 8, an IPv4 header is 20, an Ethernet header is 14
        and the check value at the end is 4.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. It gives a message size and a transport protocol, or
          asks how many bytes the headers add.
        </li>
        <li>
          Start with the message. Add the transport header, then the IPv4
          header, then the Ethernet header and the check value. If the IPv4
          packet is shorter than 46 bytes, Ethernet pads it to 46 first.
        </li>
        <li>
          Type the number of bytes and press <strong>Check</strong>.
        </li>
        <li>
          After a wrong answer, the worked sum appears. Read it, then type the
          right number to go on. After a right answer, press{' '}
          <strong>Next problem</strong>; on the last problem the button says{' '}
          <strong>Finish</strong>.
        </li>
      </ol>
      <p>
        The frame in these problems does not include the preamble, the start
        marker or the gap between frames. When you finish, press{' '}
        <strong>Practice again</strong> for a new set, and try to answer without
        looking back at the table.
      </p>
      <PracticeLab
        generate={generateEncapsulationProblem}
        count={5}
        onDone={onDone}
      />
    </>
  );
}
