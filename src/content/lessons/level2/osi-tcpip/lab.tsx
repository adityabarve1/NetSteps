import { PracticeLab } from '@/labs/PracticeLab';
import styles from './lesson.module.css';
import { generateLayerProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level2.ts. */
export const LAYERS_LAB_ID = 'lab-l2-layers';

/**
 * Lab "Name the layer": five problems, each asking at which OSI layer a thing
 * belongs. `onDone` is the lesson page's callback; PracticeLab calls it once,
 * when the learner finishes the first session.
 */
export function LayersLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: place five everyday networking things at the right OSI layer, and
        say why. It takes about five minutes and helps you use the layers
        without a table in front of you.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. It names one thing, such as a protocol, an address
          or a device.
        </li>
        <li>
          Ask what job the thing does. Does it carry a signal (layer 1), move a
          frame across one link with MAC addresses (layer 2), move packets
          between networks with IP addresses (layer 3), get data to the right
          program (layer 4), or serve a program directly (layer 7)?
        </li>
        <li>
          Type the layer number, from 1 to 7, and press <strong>Check</strong>.
        </li>
        <li>
          After a wrong answer, the explanation names the right layer and its
          job. Read it, then type the right number to go on. After a right
          answer, press <strong>Next problem</strong>; on the last problem the
          button says <strong>Finish</strong>. At the end you see how many you
          got right on the first try.
        </li>
      </ol>
      <p>
        These problems use things with one clear home, so the problems only use
        layers 1, 2, 3, 4 and 7. Layers 5 and 6 rarely have a protocol of their
        own, as the lesson explained. When you finish, press{' '}
        <strong>Practice again</strong> for a new set, and try to answer without
        looking back at the table.
      </p>
      <PracticeLab generate={generateLayerProblem} count={5} onDone={onDone} />
    </>
  );
}
