import { useState } from 'react';
import { MAX_CLIENTS } from './labNet';
import lesson from './lesson.module.css';
import {
  TRY_START,
  tryLease,
  tryRows,
  type TryAction,
  type TryRow,
  type TryState,
} from './logic';
import styles from './try.module.css';

const WAITS = [
  { label: 'Wait 1 minute', seconds: 60 },
  { label: 'Wait 5 minutes', seconds: 300 },
  { label: 'Wait 10 minutes', seconds: 600 },
] as const;

const LABEL: Record<TryAction['kind'], string> = {
  add: 'Added',
  ask: 'Asked again',
  release: 'Released',
  wait: 'Waited',
  unplug: 'Unplugged',
  plug: 'Plugged in',
};

const HOW: Record<TryRow['source'], string> = {
  dhcp: 'Lease from R1',
  'link-local': 'Link-local (no DHCP answer)',
  none: 'No address',
};

function clockText(now: number): string {
  return `${String(Math.floor(now / 60))} min ${String(now % 60)} s`;
}

function LeaseTable({ rows }: { rows: TryRow[] }) {
  if (rows.length === 0) {
    return (
      <p className={lesson.note}>
        <strong>The computers:</strong> none yet. Press Add a computer.
      </p>
    );
  }
  return (
    <div data-prose="">
      <table className={lesson.table}>
        <caption>What each computer uses now</caption>
        <thead>
          <tr>
            <th scope="col">Computer</th>
            <th scope="col">Address</th>
            <th scope="col">Where it came from</th>
            <th scope="col">Lease left (s)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              <td data-label="Address" className={lesson.mono}>
                {r.ip ?? 'none'}
              </td>
              <td data-label="Where it came from">{HOW[r.source]}</td>
              <td data-label="Lease left (s)">{r.remaining ?? 'none'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Try it: computers join a three-address pool, time passes, the server goes away. */
export function DhcpTry() {
  const [state, setState] = useState<TryState>(TRY_START);
  const [summary, setSummary] = useState<{
    kind: TryAction['kind'];
    text: string;
  } | null>(null);
  const [host, setHost] = useState('1');

  function act(action: TryAction) {
    const r = tryLease(state, action);
    setState(r.state);
    setSummary({ kind: action.kind, text: r.summary });
  }

  const rows = tryRows(state);
  return (
    <div className={styles.card}>
      <h3 className={styles.title}>A network with a pool of three addresses</h3>
      <p>
        R1 is the DHCP server. Its pool holds three addresses, from
        192.168.1.100 to 192.168.1.102, and every lease lasts 600 seconds. Add
        computers one by one, wait, and unplug R1 to see what each computer ends
        up with.
      </p>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          disabled={state.clients >= MAX_CLIENTS}
          onClick={() => {
            act({ kind: 'add' });
          }}
        >
          Add a computer
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            act({ kind: state.serverUp ? 'unplug' : 'plug' });
          }}
        >
          {state.serverUp ? 'Unplug R1' : 'Plug R1 back in'}
        </button>
      </div>
      <div className={styles.row}>
        <label className={styles.field}>
          Computer
          <select
            value={host}
            onChange={(e) => {
              setHost(e.target.value);
            }}
          >
            {rows.length === 0 ? <option value="1">PC1</option> : null}
            {rows.map((r, i) => (
              <option key={r.name} value={String(i + 1)}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            act({ kind: 'ask', host: Number(host) });
          }}
        >
          Ask again
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            act({ kind: 'release', host: Number(host) });
          }}
        >
          Release
        </button>
      </div>
      <div className={styles.row}>
        {WAITS.map((w) => (
          <button
            key={w.label}
            type="button"
            className={styles.button}
            onClick={() => {
              act({ kind: 'wait', seconds: w.seconds });
            }}
          >
            {w.label}
          </button>
        ))}
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            setState(TRY_START);
            setSummary(null);
          }}
        >
          Start again
        </button>
      </div>
      <p className={styles.clock}>
        Clock: {clockText(state.lan.now)}. R1 is{' '}
        {state.serverUp ? 'plugged in' : 'unplugged'}.
      </p>
      <div role="status" className={styles.result}>
        <p>
          {summary === null ? (
            'Nothing has happened yet. Press Add a computer.'
          ) : (
            <>
              <span className={styles.verdict}>{LABEL[summary.kind]}. </span>
              {summary.text}
            </>
          )}
        </p>
      </div>
      <LeaseTable rows={rows} />
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <DhcpTry />
      <p className={styles.caveat}>
        This is a simulation of one server. The 600-second lease, the pool of
        three and the clock are the simulation&rsquo;s own choices; real servers
        use other values. The simulation renews at the halfway point only and
        does not simulate the broadcast at 87.5 percent.
      </p>
    </>
  );
}
