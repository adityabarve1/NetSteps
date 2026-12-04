import { BuilderLab } from '@/labs/BuilderLab';
import styles from './lesson.module.css';
import { arpLabTasks } from './labChecks';
import { ARP_LAB_START } from './labNet';

/** The lab id. It must equal the lesson's `labIds` in levels/level2.ts. */
export const ARP_CACHE_LAB_ID = 'lab-l2-arp-cache';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = arpLabTasks();

/**
 * Lab "Fill an ARP cache": three computers are already cabled to Switch1.
 * Ping, read the ARP caches, break it on purpose. `onDone` is the lesson
 * page's callback; the builder calls it once, the first time every goal is
 * ticked.
 */
export function ArpCacheLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: watch ARP fill the caches of three computers. It takes about ten
        minutes. PC1 (<code className={styles.command}>192.168.1.10</code>), PC2
        (<code className={styles.command}>192.168.1.20</code>) and PC3 (
        <code className={styles.command}>192.168.1.30</code>) are already cabled
        to Switch1. The tables under the picture show the ARP cache of each
        computer and the MAC table of the switch.
      </p>
      <ol className={styles.steps}>
        <li>
          Look at the tables under the picture. Nobody has asked anything yet,
          so every ARP cache is empty.
        </li>
        <li>
          Select PC1 and press <strong>Open terminal</strong>. Type{' '}
          <code className={styles.command}>arp -a</code> and press Enter. It
          says that no entries were found.
        </li>
        <li>
          Type <code className={styles.command}>ping 192.168.1.20</code>. PC1
          has to ask who has that address first. Then type{' '}
          <code className={styles.command}>arp -a</code> again. PC2 is in the
          list now.
        </li>
        <li>
          Look at PC2&rsquo;s cache in the panel. PC2 learned PC1 from the
          question, without asking anything itself.
        </li>
        <li>
          Type <code className={styles.command}>ping 192.168.1.30</code>. Now
          PC1 holds PC2 and PC3 at the same time, and all three goals are done.
        </li>
      </ol>
      <p>
        The goals look at the ARP caches themselves, and an entry only counts
        while it is fresh. The simulation keeps an answer for 60 seconds.
      </p>
      <p>
        Break it on purpose. In the terminal, type{' '}
        <code className={styles.command}>ping 192.168.1.99</code>. Nobody has
        that address, so nobody answers the ARP question, and the reply says
        &ldquo;Destination host unreachable&rdquo;. Look at PC1&rsquo;s cache:
        there is no row for .99. Then press <strong>Wait 1 minute</strong> under
        the picture and run <code className={styles.command}>arp -a</code>{' '}
        again. Every entry has expired, and the goals turn off. Ping once more
        and ARP asks again.
      </p>
      <BuilderLab
        initial={ARP_LAB_START}
        tasks={TASKS}
        palette={['pc', 'switch']}
        lanPanels={{ arpCaches: true, macTables: true, clock: true }}
        onAllDone={onDone}
      />
    </>
  );
}
