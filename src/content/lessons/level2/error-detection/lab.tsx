import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateCrcProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level2.ts. */
export const CRC_PRACTICE_LAB_ID = 'lab-l2-crc-practice';

/**
 * Lab "CRC practice": five problems about parity bits, CRC remainders and
 * received words. `onDone` is the lesson page's callback; PracticeLab calls it
 * once, when the learner finishes the first session.
 */
export function CrcPracticeLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: work out parity bits and CRC remainders by hand, and read a
        remainder the way a receiver does. It takes about ten minutes. Use
        paper: the long division is easier when you can line the bits up.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. It is one of three kinds: a parity bit, the
          remainder for some data, or the remainder of a word that arrived.
        </li>
        <li>
          For a remainder, add the right number of zeros, then XOR the generator
          under the leftmost 1 again and again, as in section 4.
        </li>
        <li>
          Type your answer and press <strong>Check</strong>. For a remainder
          type all the bits, including leading zeros: the answer 010 is not 10.
        </li>
        <li>
          After a wrong answer, the worked answer appears. Read it, then type
          the right answer to go on. After a right answer, press{' '}
          <strong>Next problem</strong>; on the last problem the button says{' '}
          <strong>Finish</strong>.
        </li>
      </ol>
      <p>
        When you finish, press <strong>Practice again</strong> for a new set.
      </p>
      <PracticeLab generate={generateCrcProblem} count={5} onDone={onDone} />
    </>
  );
}
