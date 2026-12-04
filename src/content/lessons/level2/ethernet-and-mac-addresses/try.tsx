import { useId, useState } from 'react';
import { cx } from '@/lib/cx';
import { inspectMac, macVerdict } from './logic';
import styles from './try.module.css';

const EXAMPLES = [
  { label: 'Documentation unicast', mac: '00-00-5E-00-53-01' },
  { label: 'Broadcast', mac: 'FF-FF-FF-FF-FF-FF' },
  { label: 'Multicast', mac: '01-00-5E-00-00-FB' },
  { label: 'Random-looking', mac: 'DA-A1-19-00-00-01' },
] as const;

/**
 * Try it: "Read a MAC address". The learner types an address or picks an
 * example, and the words come from `inspectMac` and `macVerdict`.
 */
export function MacInspector() {
  const id = useId();
  const [text, setText] = useState('00-00-5E-00-53-01');
  const reading = inspectMac(text);

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Read a MAC address</h3>
      <p>
        Type a MAC address in any style, or pick an example. The result shows
        who the address is for, who assigned it and how each system writes it.
      </p>

      <div className={styles.field}>
        <label htmlFor={`${id}-mac`}>MAC address</label>
        <input
          id={`${id}-mac`}
          type="text"
          value={text}
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </div>
      <div className={styles.presets}>
        {EXAMPLES.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={() => {
              setText(e.mac);
            }}
          >
            {e.label}
          </button>
        ))}
      </div>

      <div
        role="status"
        className={cx(styles.result, !reading.ok && styles.bad)}
      >
        <p className={styles.verdict}>{macVerdict(reading)}</p>
        {reading.ok ? (
          <ul className={styles.facts}>
            <li>
              {reading.scope === 'unicast' && reading.admin === 'universal'
                ? 'Organisation block (OUI, the first 3 octets)'
                : 'First three octets'}
              : <span className={styles.mono}>{reading.oui}</span>
            </li>
            <li>
              First octet in bits:{' '}
              <span className={styles.bits}>
                {reading.firstOctetBits.slice(0, 6)}
                <span className={styles.bitsKey}>
                  {reading.firstOctetBits.charAt(6)}
                </span>
                <span className={styles.bitsKey}>
                  {reading.firstOctetBits.charAt(7)}
                </span>
              </span>
            </li>
            {reading.scope === 'broadcast' ? (
              <li>
                Both of the last two bits are 1, because broadcast is all ones.
                It is a special case.
              </li>
            ) : (
              <>
                <li>
                  Second-to-last bit (U/L) is {reading.firstOctetBits.charAt(6)}
                  :{' '}
                  {reading.admin === 'local'
                    ? 'locally administered (set by software).'
                    : 'universal (set by the maker).'}
                </li>
                <li>
                  Last bit (I/G) is {reading.firstOctetBits.charAt(7)}:{' '}
                  {reading.firstOctetBits.charAt(7) === '1'
                    ? 'a group address.'
                    : 'an individual address.'}
                </li>
              </>
            )}
            <li>
              Windows{' '}
              <span className={styles.mono}>{reading.styles.windows}</span>.
              Linux <span className={styles.mono}>{reading.styles.unix}</span>.
              macOS <span className={styles.mono}>{reading.styles.macos}</span>.
              Cisco <span className={styles.mono}>{reading.styles.cisco}</span>.
            </li>
          </ul>
        ) : null}
      </div>
      <p className={styles.caveat}>
        Whether an address is unicast or multicast comes from the last bit of
        its first octet. The broadcast address is the one special address of all
        ones.
      </p>
    </div>
  );
}
