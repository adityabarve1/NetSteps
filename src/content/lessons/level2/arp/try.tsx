import { useId, useState } from 'react';
import { advanceClock, emptyLanState, type LanState } from '@/netcore/lan';
import { LAB_IPS, TRY_TARGETS, tryArp, type TryTarget } from './logic';
import { ArpCacheView } from './ArpCacheView';
import styles from './try.module.css';

const START_MESSAGE =
  'Nothing sent yet. Pick an address and press Ping. The first ping to a new address needs ARP; the next one may not.';

const LABELS: Readonly<Record<TryTarget, string>> = {
  [LAB_IPS.pc2]: '192.168.1.20 (PC2)',
  [LAB_IPS.pc3]: '192.168.1.30 (PC3)',
  '192.168.1.99': '192.168.1.99 (nobody has it)',
};

/**
 * Try it: "Ping from PC1". The learner picks an address on the local network
 * and pings it; every word of the verdict comes from the lesson's pure
 * function `tryArp`, and the cache shown is PC1's own.
 */
export function ArpTryIt() {
  const id = useId();
  const [lan, setLan] = useState<LanState>(() => emptyLanState());
  const [target, setTarget] = useState<TryTarget>(LAB_IPS.pc2);
  const [message, setMessage] = useState(START_MESSAGE);

  function ping() {
    const result = tryArp(lan, target);
    setLan(result.state);
    setMessage(result.summary);
  }

  function reset() {
    setLan(emptyLanState());
    setMessage(START_MESSAGE);
  }

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Ping from PC1</h3>
      <p>
        PC1 has the address 192.168.1.10. PC2 (192.168.1.20) and PC3
        (192.168.1.30) are on the same switch. Nobody has 192.168.1.99. Ping an
        address, then ping it again, and watch whether PC1 has to ask first.
      </p>

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={`${id}-target`}>Ping this address</label>
          <select
            id={`${id}-target`}
            value={target}
            onChange={(e) => {
              const next = TRY_TARGETS.find((t) => t === e.target.value);
              if (next !== undefined) setTarget(next);
            }}
          >
            {TRY_TARGETS.map((t) => (
              <option key={t} value={t}>
                {LABELS[t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.buttons}>
        <button type="button" onClick={ping}>
          Ping
        </button>
        <button
          type="button"
          onClick={() => {
            setLan(advanceClock(lan, 60));
            setMessage(
              'One minute passed. In this simulation a cache entry is kept for 60 seconds, so PC1 has forgotten every answer. Real systems keep them for different times.',
            );
          }}
        >
          Wait 1 minute
        </button>
        <button type="button" onClick={reset}>
          Reset
        </button>
      </div>

      <div role="status" className={styles.result}>
        <p className={styles.verdict}>{message}</p>
        <p className={styles.clock}>Time: {lan.now} s</p>
      </div>

      <ArpCacheView name="PC1" cache={lan.arpCaches.pc1 ?? []} now={lan.now} />
      <p className={styles.caveat}>
        Each ping moves the clock on by one second. A real ping also takes a
        little time, and real systems keep ARP answers for their own length of
        time.
      </p>
    </div>
  );
}
