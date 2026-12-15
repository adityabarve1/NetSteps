import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateIpv4Problem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level3.ts. */
export const IPV4_PRACTICE_LAB_ID = 'lab-l3-ipv4-practice';

/**
 * Lab "IPv4 practice": five problems about octets, bits, private and public
 * addresses and counting addresses. `onDone` is the lesson page's callback;
 * PracticeLab calls it once, when the learner finishes the first session.
 */
export function Ipv4PracticeLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: turn octets into bits and numbers, sort addresses into private,
        public and special, and count the addresses in a block. It takes about
        ten minutes. A sheet of paper with the eight place values written across
        the top helps: 128 64 32 16 8 4 2 1.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. It is one of four kinds: an octet to 8 bits, 8 bits
          to a number, private, public or special, or how many addresses a block
          holds.
        </li>
        <li>
          For bits, type all 8, including leading zeros: the answer 00001010 is
          not 1010. For counts, type digits only, with no commas.
        </li>
        <li>
          Press <strong>Check</strong>. After a wrong answer, the worked answer
          appears. Read it, then type the right answer to go on.
        </li>
        <li>
          After a right answer, press <strong>Next problem</strong>; on the last
          problem the button says <strong>Finish</strong>.
        </li>
      </ol>
      <p>
        When you finish, press <strong>Practice again</strong> for a new set.
      </p>
      <PracticeLab generate={generateIpv4Problem} count={5} onDone={onDone} />
    </>
  );
}
