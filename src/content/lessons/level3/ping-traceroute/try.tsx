import { useId, useState } from 'react';
import type { TerminalOs } from '@/netcore/terminal';
import lesson from './lesson.module.css';
import { tryPing, type TryOptions } from './logic';
import styles from './try.module.css';

const TTLS = [1, 2, 3, 4] as const;
const VERDICT = {
  reply: 'The target answered.',
  expired: 'A router answered.',
  timeout: 'No answer.',
} as const;

/** Try it: send one ping with a chosen TTL and read what comes back. */
export function PingTry() {
  const id = useId();
  const [ttl, setTtl] = useState<number>(1);
  const [silentR2, setSilentR2] = useState(false);
  const [brokenReturn, setBrokenReturn] = useState(false);
  const [os, setOs] = useState<TerminalOs>('windows');
  const [sent, setSent] = useState<TryOptions | null>(null);

  const result = sent === null ? null : tryPing(sent);
  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Send a ping with a chosen TTL</h3>
      <p>
        PC1 pings PC2 (192.168.2.10) across R1 and R2. Choose how many routers
        the packet may pass, change the network if you like, and press Send. The
        line below is what the practice terminal prints for the first of its
        four pings.
      </p>
      <fieldset className={styles.choices}>
        <legend>TTL of the ping</legend>
        {TTLS.map((t) => (
          <label key={t} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-ttl`}
              value={t}
              checked={ttl === t}
              onChange={() => {
                setTtl(t);
              }}
            />
            {`TTL ${String(t)}`}
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.choices}>
        <legend>Terminal style</legend>
        {(['windows', 'unix'] as const).map((o) => (
          <label key={o} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-os`}
              value={o}
              checked={os === o}
              onChange={() => {
                setOs(o);
              }}
            />
            {o === 'windows' ? 'Windows (ping -i)' : 'Linux (ping -t)'}
          </label>
        ))}
      </fieldset>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={silentR2}
          onChange={(e) => {
            setSilentR2(e.target.checked);
          }}
        />
        Make R2 silent (it forwards, but sends no ICMP messages)
      </label>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={brokenReturn}
          onChange={(e) => {
            setBrokenReturn(e.target.checked);
          }}
        />
        Break R2&rsquo;s way back to PC1 (R2 loses its row for 192.168.1.0/24)
      </label>
      <p>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            setSent({ ttl, silentR2, brokenReturn, os });
          }}
        >
          Send
        </button>
      </p>
      <div role="status" className={styles.result}>
        {result === null || sent === null ? (
          <p>Nothing sent yet. Press Send.</p>
        ) : (
          <>
            <p>
              <span className={styles.verdict}>{VERDICT[result.verdict]} </span>
              TTL {sent.ttl}
              {sent.silentR2 ? ', R2 silent' : ''}
              {sent.brokenReturn ? ', R2 has no way back' : ''}.
            </p>
            <p>
              <code className={lesson.command}>{result.line}</code>
            </p>
            <p>{result.meaning}</p>
          </>
        )}
      </div>
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <PingTry />
      <p className={styles.caveat}>
        This is a simulation. Every device here starts its TTL at the value you
        choose, including PC2 when it replies, and the times are 1 ms for each
        cable the request crossed. Real computers pick their own starting TTL
        and measure real time. Run TTL 1, 2 and 3 in a row: that is a traceroute
        done by hand.
      </p>
    </>
  );
}
