import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateSubnetProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level3.ts. */
export const SUBNET_PRACTICE_LAB_ID = 'lab-l3-subnet-practice';

/**
 * Lab "Subnetting practice": five problems from eight kinds. `onDone` is the
 * lesson page's callback; PracticeLab calls it once, when the learner finishes
 * the first session.
 */
export function SubnetPracticeLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: work out network, broadcast and first host addresses, count hosts,
        turn a mask into a prefix and decide whether two addresses share a
        network. It takes about fifteen minutes. A sheet of paper helps: write
        the block size and the multiples of it before you answer.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. Some ask for an address (type four numbers with
          dots), some for a network in CIDR form (type the address, a slash and
          the prefix), and some for a number.
        </li>
        <li>
          For a yes or no question, type 1 for yes and 0 for no. For counts,
          type digits only, with no commas.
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
      <PracticeLab generate={generateSubnetProblem} count={5} onDone={onDone} />
    </>
  );
}
