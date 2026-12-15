import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateIpv6Problem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level3.ts. */
export const IPV6_PRACTICE_LAB_ID = 'lab-l3-ipv6-practice';

/**
 * Lab "IPv6 practice": five problems from four kinds. `onDone` is the lesson
 * page's callback; PracticeLab calls it once, when the learner finishes the
 * first session.
 */
export function Ipv6PracticeLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: practise the skills of this lesson: shortening a full address,
        counting the zero groups that <span className={styles.command}>::</span>{' '}
        stands for, telling the type of an address from its prefix, and counting
        /64 subnets. It takes about ten minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. Some ask for a number, and some for an address. When
          the answer is an address, type it with colons, for example{' '}
          <span className={styles.command}>2001:db8::1</span>, and write it in
          the short form the problem asks for. The checker compares the address
          itself, so it also accepts a longer way of writing the same address.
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
      <PracticeLab generate={generateIpv6Problem} count={5} onDone={onDone} />
    </>
  );
}
