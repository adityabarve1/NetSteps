import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateVlsmProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level3.ts. */
export const VLSM_PLAN_LAB_ID = 'lab-l3-vlsm-plan';

/**
 * Lab "VLSM planning": five problems from four kinds. `onDone` is the lesson
 * page's callback; PracticeLab calls it once, when the learner finishes the
 * first session.
 */
export function VlsmPlanLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: practise the steps of a VLSM plan: the prefix a host count needs,
        where a block lands when you place the largest first, how much room is
        left, and whether a plan fits. It takes about ten minutes. Paper helps:
        write each need plus 2, round it up to a power of two, then place the
        blocks in a column.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. Some ask for a number, some for an address (type
          four numbers with dots) and some for a yes or no (type 1 for yes and 0
          for no).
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
      <PracticeLab generate={generateVlsmProblem} count={5} onDone={onDone} />
    </>
  );
}
