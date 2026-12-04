import { useId, useState } from 'react';
import {
  COMPUTERS,
  initialTry,
  trySend,
  trySummary,
  tryUnplug,
  tryWait,
  type TryState,
} from './logic';
import { MacTableView } from './sim';
import styles from './try.module.css';

const START_MESSAGE =
  'Nothing sent yet. Pick two computers and press Send frame.';
const UNPLUG_PC = 'PC2';
const UNPLUG_PORT = 2;

/** The first computer in the list that is not `name`. */
function otherThan(name: string): string {
  return COMPUTERS.find((c) => c !== name) ?? 'PC1';
}

/**
 * Try it: "Send a frame through Switch1 or through a hub". The learner picks a
 * sender and a destination, and every word of the verdict comes from the
 * lesson's pure functions (`trySend`, `tryWait`, `tryUnplug`).
 */
export function SwitchTryIt() {
  const id = useId();
  const [state, setState] = useState<TryState>(() => initialTry('switch'));
  const [from, setFrom] = useState('PC1');
  const [to, setTo] = useState('PC3');
  const [message, setMessage] = useState(START_MESSAGE);

  // The destination can never be the sender: if both menus show the same
  // computer, the destination is the next one along.
  const target = to === from ? otherThan(from) : to;
  const senderPort = COMPUTERS.indexOf(from as (typeof COMPUTERS)[number]) + 1;
  const senderUnplugged = state.unplugged.includes(senderPort);
  const pc2Unplugged = state.unplugged.includes(UNPLUG_PORT);

  function send() {
    if (senderUnplugged) {
      setMessage(
        `${from} is unplugged, so it cannot send. Press Reset to plug it back in.`,
      );
      return;
    }
    const result = trySend(state, from, target);
    setState(result.state);
    setMessage(trySummary(result.action, result.ports, from, target));
  }

  function chooseMode(mode: TryState['mode']) {
    setState(initialTry(mode));
    setMessage(START_MESSAGE);
  }

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Send a frame</h3>
      <p>
        Four computers are cabled to ports 1 to 4. Send frames and watch which
        computers hear them. Then switch to a hub and send the same frames
        again.
      </p>

      <fieldset className={styles.choices}>
        <legend>Box in the middle</legend>
        {(['switch', 'hub'] as const).map((m) => (
          <label key={m} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-mode`}
              value={m}
              checked={state.mode === m}
              onChange={() => {
                chooseMode(m);
              }}
            />
            <span>{m === 'switch' ? 'Switch' : 'Hub'}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={`${id}-from`}>From</label>
          <select
            id={`${id}-from`}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
            }}
          >
            {COMPUTERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-to`}>To</label>
          <select
            id={`${id}-to`}
            value={target}
            onChange={(e) => {
              setTo(e.target.value);
            }}
          >
            {COMPUTERS.filter((c) => c !== from).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="broadcast">Everyone (broadcast)</option>
          </select>
        </div>
      </div>

      <div className={styles.buttons}>
        <button type="button" onClick={send}>
          Send frame
        </button>
        <button
          type="button"
          onClick={() => {
            setState(tryWait(state, 300));
            setMessage(
              'Five minutes passed with no traffic. A switch forgets rows that are 300 seconds old.',
            );
          }}
        >
          Wait 5 minutes
        </button>
        <button
          type="button"
          disabled={pc2Unplugged}
          onClick={() => {
            setState(tryUnplug(state, UNPLUG_PORT));
            setMessage(
              `${UNPLUG_PC} is unplugged. A switch forgets what it learned on port ${String(UNPLUG_PORT)}, and no frame goes to or from ${UNPLUG_PC} now.`,
            );
          }}
        >
          Unplug {UNPLUG_PC}
        </button>
        <button
          type="button"
          onClick={() => {
            chooseMode(state.mode);
          }}
        >
          Reset
        </button>
      </div>

      <div role="status" className={styles.result}>
        <p className={styles.verdict}>{message}</p>
        <p className={styles.clock}>Time: {state.now} s</p>
      </div>

      {state.mode === 'switch' ? (
        <MacTableView table={state.table} now={state.now} />
      ) : (
        <p className={styles.hubNote}>
          A hub has no table. It does not read addresses, so it learns nothing.
        </p>
      )}
      <p className={styles.caveat}>
        Real switches have more ports and learn from many more frames. The rules
        you see here are the same.
      </p>
    </div>
  );
}
