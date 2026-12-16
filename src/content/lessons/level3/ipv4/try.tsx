import { useState } from 'react';
import { cx } from '@/lib/cx';
import { SIM_ADDRESS, addressBits, describeAddress, toggleBit } from './logic';
import styles from './try.module.css';

const PRESETS = [
  { label: 'Home address', ip: '192.168.1.10' },
  { label: 'Loopback', ip: '127.0.0.1' },
  { label: 'No DHCP answer', ip: '169.254.10.1' },
  { label: 'One past the private block', ip: '172.32.0.1' },
] as const;

/** What the verdict adds for the kinds a beginner meets most often. */
const NOTES: Record<string, string> = {
  private:
    'Reserved for networks of your own. Many networks use the same private addresses, and they are not routed across the internet.',
  public:
    'Not in any private or special range, so a provider could hand it out on the internet.',
  loopback:
    'Always means "this computer". Packets to it never leave the machine.',
  'link-local':
    'A computer gives itself an address like this when it finds no DHCP server. It only works on the local link.',
  'shared-address-space':
    'Used by internet providers that share one public address among many customers. It is neither private nor public.',
  documentation:
    'Set aside for examples in books and courses. It should never be used on a real network.',
  multicast: 'One packet for a group of devices, not for one device.',
};

/**
 * Try it: "Flip the bits". 32 bits can each be flipped and the dotted quad and
 * its verdict come from `toggleBit` and `describeAddress`.
 */
export function BitToggles() {
  const [ip, setIp] = useState<string>(SIM_ADDRESS);
  const parts = addressBits(ip);
  const described = describeAddress(ip);
  const octets = parts?.octets ?? [];
  const note = NOTES[described?.cidr.kind ?? ''] ?? '';

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Flip the bits of an address</h3>
      <p>
        Press a bit to flip it between 0 and 1. The four numbers and the kind of
        address change at once. Bit 0 is the leftmost.
      </p>

      {octets.map((o, g) => (
        <div
          key={g}
          role="group"
          aria-label={`Octet ${String(g + 1)}, bits ${String(g * 8)} to ${String(g * 8 + 7)}`}
          className={styles.byte}
        >
          {Array.from(o.bits).map((bit, k) => {
            const i = g * 8 + k;
            return (
              <button
                key={i}
                type="button"
                className={cx(styles.bit, bit === '1' && styles.flipped)}
                aria-label={`Bit ${String(i)}, currently ${bit}`}
                onClick={() => {
                  setIp(toggleBit(ip, i));
                }}
              >
                <span className={styles.index} aria-hidden="true">
                  {i}
                </span>
                <span aria-hidden="true">{bit}</span>
              </button>
            );
          })}
          <span className={styles.value}>= {o.decimal}</span>
        </div>
      ))}

      <div className={styles.presets}>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setIp(p.ip);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div role="status" className={styles.result}>
        <p className={styles.verdict}>
          {ip}: {described?.scopeText ?? 'not an address'}
        </p>
        <p>
          Historical class {described?.classical ?? '?'} (first number{' '}
          {String(octets[0]?.decimal ?? '?')}).
        </p>
        {note === '' ? null : <p>{note}</p>}
      </div>
      <p className={styles.caveat}>
        Classes are history: today the class does not decide anything. See
        section 6.
      </p>
    </div>
  );
}
