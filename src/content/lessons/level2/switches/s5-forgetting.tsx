import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 5: forgetting. */
export function Forgetting() {
  return (
    <>
      <p>
        A table that only grows would go wrong. Computers are switched off,
        unplugged and moved. If the switch kept a row for ever, it would keep
        sending frames to a port where the device no longer is, and the table
        would fill with addresses that are long gone. So a switch also forgets.
      </p>

      <h3>Three ways a row disappears</h3>
      <ul>
        <li>
          <strong>It ages out.</strong> Each row has a time. When a frame from
          that address arrives, the time is refreshed. If nothing arrives for
          the <Term id="aging-time">aging time</Term>, the row is removed. Many
          switches use 300 seconds, five minutes, by default, and the setting
          can be changed on a switch that has settings.
        </li>
        <li>
          <strong>The cable is unplugged.</strong> Many switches notice when a
          port goes down and remove the rows learned on it at once. The
          simulation in this lesson does the same.
        </li>
        <li>
          <strong>The device moves.</strong> If the same address shows up on
          another port, the row changes to the new port. The old port no longer
          has it.
        </li>
      </ul>

      <h3>What forgetting costs</h3>
      <p>
        Forgetting is safe, because a missing row is not an error. The next
        frame to that device is flooded, the device answers, and the switch
        learns it again. The cost is small: for a moment, frames for that device
        go to every port instead of one.
      </p>
      <p>
        That is why a quiet device can look slow for the first message after a
        long pause. The switch has forgotten it, so the first frame floods.
        Everything after that is back to normal.
      </p>
      <div className={styles.note}>
        <p>
          <strong>Try it in the lab.</strong> The lab has a button that moves
          time forward by five minutes. After you press it, the table is empty.
          Ping again and the rows come back.
        </p>
      </div>
    </>
  );
}

/** Go deeper: why 300 seconds, and a full table. */
export function AgingDeeper() {
  return (
    <>
      <p>
        The standard that describes bridges and switches, IEEE 802.1D,
        recommends an aging time of 300 seconds and allows it to be set between
        10 seconds and about a million seconds. Vendors often follow the
        recommendation, but a particular switch may use another number.
      </p>
      <p>
        The number is a compromise. A very short time makes the switch forget
        devices that talk now and then, and it floods more. A very long time
        keeps stale rows for devices that have moved or gone away.
      </p>
      <p>
        A switch has a fixed amount of memory for its table. If the table is
        full, a new address cannot be added, and what happens next depends on
        the model. A common outcome is that frames for addresses without a row
        are flooded, so traffic still arrives but less efficiently. Network
        designers size switches so that this does not happen in normal use.
      </p>
    </>
  );
}
