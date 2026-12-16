import { useState } from 'react';
import { NatTable } from './NatTable';
import { SERVER_ADDRESS } from './labNet';
import {
  TRY_HOSTS,
  tryNat,
  type TryAction,
  type TryHost,
  type TryState,
} from './logic';
import styles from './try.module.css';

const START: TryState = { table: [], now: 0 };
const HOSTS = Object.keys(TRY_HOSTS) as TryHost[];

type Remote = {
  value: string;
  label: string;
  proto: 'tcp' | 'udp' | 'icmp';
  remote: string;
};

const REMOTES: Remote[] = [
  {
    value: 'web',
    label: `A web connection (TCP) to ${SERVER_ADDRESS}:443`,
    proto: 'tcp',
    remote: `${SERVER_ADDRESS}:443`,
  },
  {
    value: 'dns',
    label: `A UDP message to ${SERVER_ADDRESS}:53`,
    proto: 'udp',
    remote: `${SERVER_ADDRESS}:53`,
  },
  {
    value: 'ping',
    label: `A ping (ICMP echo) to ${SERVER_ADDRESS}`,
    proto: 'icmp',
    remote: SERVER_ADDRESS,
  },
];

const WAITS = [
  { label: 'Wait 1 minute', seconds: 60 },
  { label: 'Wait 2 minutes', seconds: 120 },
  { label: 'Wait 2 hours 5 minutes', seconds: 7500 },
] as const;

const LABEL: Record<TryAction['kind'], string> = {
  send: 'Sent',
  reply: 'Reply',
  unsolicited: 'Unsolicited packet',
  wait: 'Waited',
};

function clockText(now: number): string {
  const h = Math.floor(now / 3600);
  const m = Math.floor((now % 3600) / 60);
  const s = now % 60;
  return `${h > 0 ? `${String(h)} h ` : ''}${String(m)} min ${String(s)} s`;
}

/** Try it: three computers behind one router; send, answer, wait. */
export function NatTry() {
  const [state, setState] = useState<TryState>(START);
  const [summary, setSummary] = useState<{
    kind: TryAction['kind'];
    text: string;
  } | null>(null);
  const [host, setHost] = useState<TryHost>('PC1');
  const [remote, setRemote] = useState<Remote>(
    REMOTES[0] ?? { value: 'web', label: '', proto: 'tcp', remote: '' },
  );
  const [row, setRow] = useState('1');
  const [port, setPort] = useState('49200');

  function act(action: TryAction) {
    const r = tryNat(state, action);
    setState(r.state);
    setSummary({ kind: action.kind, text: r.summary });
  }

  function unsolicited() {
    const n = Number(port);
    if (!Number.isInteger(n) || n < 1 || n > 65535) {
      setSummary({
        kind: 'unsolicited',
        text: 'Type a whole number from 1 to 65535 for the outside port.',
      });
      return;
    }
    act({ kind: 'unsolicited', port: n });
  }

  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Three computers, one outside address</h3>
      <p>
        PC1 is 192.168.1.10, PC2 is 192.168.1.20 and PC3 is 192.168.1.30. All
        three use inside port 51000 and share the router&rsquo;s outside address
        198.51.100.7. Send from each one, answer a row, send a packet nobody
        asked for, and wait.
      </p>
      <div className={styles.row}>
        <label className={styles.field}>
          Which computer sends
          <select
            value={host}
            onChange={(e) => {
              setHost(e.target.value as TryHost);
            }}
          >
            {HOSTS.map((h) => (
              <option key={h} value={h}>
                {h} ({TRY_HOSTS[h]})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          What it sends
          <select
            value={remote.value}
            onChange={(e) => {
              setRemote(
                REMOTES.find((r) => r.value === e.target.value) ?? remote,
              );
            }}
          >
            {REMOTES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            act({
              kind: 'send',
              host,
              remote: remote.remote,
              proto: remote.proto,
            });
          }}
        >
          Send
        </button>
      </div>
      <div className={styles.row}>
        <label className={styles.field}>
          Row to answer
          <select
            value={row}
            onChange={(e) => {
              setRow(e.target.value);
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={String(n)}>
                Row {n}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            act({ kind: 'reply', row: Number(row) });
          }}
        >
          Server replies
        </button>
        <label className={styles.field}>
          Outside port
          <input
            inputMode="numeric"
            value={port}
            onChange={(e) => {
              setPort(e.target.value);
            }}
          />
        </label>
        <button type="button" className={styles.button} onClick={unsolicited}>
          Unsolicited packet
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
            setState(START);
            setSummary(null);
          }}
        >
          Start again
        </button>
      </div>
      <p className={styles.clock}>Router clock: {clockText(state.now)}</p>
      <div role="status" className={styles.result}>
        <p>
          {summary === null ? (
            'Nothing has happened yet. Press Send.'
          ) : (
            <>
              <span className={styles.verdict}>{LABEL[summary.kind]}. </span>
              {summary.text}
            </>
          )}
        </p>
      </div>
      <NatTable
        caption="The router's translation table"
        rows={state.table}
        now={state.now}
      />
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <NatTry />
      <p className={styles.caveat}>
        This is a simulation of one router. The port numbers and timeouts are
        the simulation&rsquo;s own choices, and real routers differ.
      </p>
    </>
  );
}
