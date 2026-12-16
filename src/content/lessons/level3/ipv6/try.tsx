import { useId, useState } from 'react';
import { Ipv6Text } from './Ipv6Text';
import { KIND_TEXT, describeV6, eui64Steps } from './logic';
import styles from './try.module.css';

const EXAMPLES: { label: string; text: string }[] = [
  { label: 'Full form', text: '2001:0db8:0000:0000:0008:0800:200c:417a' },
  { label: 'Loopback', text: '::1' },
  { label: 'Link-local', text: 'fe80::1' },
  { label: 'Documentation', text: '2001:db8::1' },
  { label: 'Invalid: two ::', text: '2001:db8::1::2' },
];

function Facts({ text }: { text: string }) {
  const d = describeV6(text);
  if (!d.ok) {
    return <p className={styles.verdict}>Not valid: {d.message}</p>;
  }
  return (
    <>
      <p className={styles.verdict}>Valid: {KIND_TEXT[d.kind.kind]}</p>
      <dl className={styles.facts}>
        <div>
          <dt>Short form (RFC 5952)</dt>
          <dd>
            <Ipv6Text text={d.short} />
          </dd>
        </div>
        <div>
          <dt>Full form</dt>
          <dd>
            <Ipv6Text text={d.full} />
          </dd>
        </div>
        <div>
          <dt>Range</dt>
          <dd>
            <Ipv6Text text={d.kind.range} />
          </dd>
        </div>
        <div>
          <dt>First 64 bits (the prefix)</dt>
          <dd>
            <Ipv6Text text={d.prefix64} />
          </dd>
        </div>
        <div>
          <dt>Last 64 bits (the interface identifier)</dt>
          <dd>
            <Ipv6Text text={d.interfaceId} />
          </dd>
        </div>
      </dl>
    </>
  );
}

/** Try it, panel 1: type an address and see what it is. */
export function AddressPanel() {
  const id = useId();
  const [text, setText] = useState(EXAMPLES[0]?.text ?? '');
  return (
    <div className={styles.panel}>
      <h3 className={styles.title}>What is this address?</h3>
      <p>
        Type an IPv6 address, or press an example. Nothing you type leaves this
        page.
      </p>
      <div className={styles.examples} role="group" aria-label="Examples">
        {EXAMPLES.map((e) => (
          <button
            key={e.label}
            type="button"
            className={styles.button}
            onClick={() => {
              setText(e.text);
            }}
          >
            {e.label}
          </button>
        ))}
      </div>
      <div className={styles.field}>
        <label htmlFor={`${id}-addr`}>IPv6 address</label>
        <input
          id={`${id}-addr`}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </div>
      <div
        role="status"
        aria-label="About this address"
        className={styles.result}
      >
        <Facts text={text} />
      </div>
    </div>
  );
}

/** Try it, panel 2: a MAC address becomes a link-local address. */
export function MacPanel() {
  const id = useId();
  const [mac, setMac] = useState('00:00:5e:00:53:01');
  const steps = eui64Steps(mac);
  return (
    <div className={styles.panel}>
      <h3 className={styles.title}>From a MAC address to an IPv6 address</h3>
      <p>
        Type a MAC address to see how the EUI-64 method builds the last 64 bits
        and a link-local address. Many systems use random identifiers instead of
        this method, so your own address may look different.
      </p>
      <div className={styles.field}>
        <label htmlFor={`${id}-mac`}>MAC address</label>
        <input
          id={`${id}-mac`}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={mac}
          onChange={(e) => {
            setMac(e.target.value);
          }}
        />
      </div>
      <div role="status" aria-label="EUI-64 result" className={styles.result}>
        {steps === null ? (
          <p className={styles.verdict}>
            Not valid: type six pairs of hex digits, for example
            00:00:5e:00:53:01.
          </p>
        ) : (
          <p className={styles.verdict}>
            Valid: the link-local address is{' '}
            <Ipv6Text text={steps[steps.length - 1]?.text ?? ''} />
          </p>
        )}
      </div>
      {steps === null ? null : (
        <ol className={styles.stepList} aria-label="EUI-64 steps">
          {steps.map((s) => (
            <li key={s.caption}>
              {s.caption} <Ipv6Text text={s.text} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <AddressPanel />
      <MacPanel />
    </>
  );
}
