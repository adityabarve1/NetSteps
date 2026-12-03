import { BuilderLab } from '@/labs/BuilderLab';
import styles from './lesson.module.css';
import { switchLabTasks } from './labChecks';
import { SWITCH_LAB_START } from './labNet';

/** The lab id. It must equal the lesson's `labIds` in levels/level2.ts. */
export const SWITCH_TABLE_LAB_ID = 'lab-l2-switch-table';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = switchLabTasks();

/**
 * Lab "Fill a switch table": cable three computers to Switch1, ping, and watch
 * the MAC table fill. `onDone` is the lesson page's callback; the builder
 * calls it once, the first time every goal is ticked.
 */
export function SwitchTableLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: cable three computers to one switch and watch the switch learn
        where each one is. It takes about ten minutes. The computers already
        have addresses (<code className={styles.command}>192.168.1.10</code>,{' '}
        <code className={styles.command}>192.168.1.20</code> and{' '}
        <code className={styles.command}>192.168.1.30</code>), and the table
        under the picture shows what Switch1 has learned.
      </p>
      <ol className={styles.steps}>
        <li>
          Look at the table under the picture. Switch1 has not seen a frame yet,
          so it is empty.
        </li>
        <li>
          Cable each computer to Switch1. Select PC1, press{' '}
          <strong>Connect PC1 to another device</strong>, then select Switch1.
          Do the same for PC2 and PC3.
        </li>
        <li>
          Select PC1 and press <strong>Open terminal</strong>. Type{' '}
          <code className={styles.command}>ping 192.168.1.20</code> and press
          Enter. Then type{' '}
          <code className={styles.command}>ping 192.168.1.30</code>.
        </li>
        <li>
          Read the MAC table again. It now lists PC1, PC2 and PC3, each on the
          port of its own cable. PC1 and PC2 were learned from the first ping,
          and PC3 from the second.
        </li>
      </ol>
      <p>
        The goals tick by themselves. The second goal looks at the
        switch&rsquo;s table, so it only turns on after real frames have crossed
        the switch. A cable straight from PC1 to PC3, or a second switch, does
        not count.
      </p>
      <p>
        Break it on purpose. Press <strong>Wait 5 minutes</strong> under the
        picture and watch the table empty, because every row is older than 300
        seconds. The second goal turns off again. Ping once more from PC1 and
        the rows come back. Then select a computer and press its Remove cable
        button: only the row of that port disappears.
      </p>
      <BuilderLab
        initial={SWITCH_LAB_START}
        tasks={TASKS}
        palette={['pc', 'switch']}
        lanPanels={{ macTables: true, clock: true }}
        onAllDone={onDone}
      />
    </>
  );
}
