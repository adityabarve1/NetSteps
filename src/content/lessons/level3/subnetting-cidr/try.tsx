import { useId, useState } from 'react';
import { subnetInfo } from '@/netcore/cidr';
import { BitGroups } from '../ipv4/BitGroups';
import { andWalk, sameNetwork } from './logic';
import styles from './try.module.css';

const ADDRESS_HELP =
  'That is not an address. Type four numbers from 0 to 255 with dots between them, for example 192.168.10.77.';

// What the verdict adds for the prefixes that behave differently.
function edgeNote(prefix: number): string {
  if (prefix === 0) {
    return 'A /0 has no network bits: it stands for the whole address space.';
  }
  if (prefix === 31) {
    return 'A /31 has two addresses and both are usable, because RFC 3021 lets it serve a link between two devices. It has no network or broadcast address.';
  }
  if (prefix === 32) {
    return 'A /32 is one single address: no network address, no broadcast address, one host.';
  }
  return '';
}

/** Try it 1: slide the prefix and see mask, network, broadcast and hosts. */
export function PrefixCalculator() {
  const id = useId();
  const [prefix, setPrefix] = useState(26);
  const [address, setAddress] = useState('192.168.10.77');
  const info = subnetInfo(`${address.trim()}/${String(prefix)}`);
  const note = edgeNote(prefix);

  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Slide the prefix, read the subnet</h3>
      <p>
        Move the slider with the mouse, your finger or the arrow keys. Change
        the address if you like. Everything below is worked out again at once.
      </p>
      <div className={styles.field}>
        <label htmlFor={`${id}-prefix`}>Prefix length: /{prefix}</label>
        <input
          id={`${id}-prefix`}
          type="range"
          min={0}
          max={32}
          step={1}
          value={prefix}
          aria-valuetext={`slash ${String(prefix)}`}
          onChange={(e) => {
            setPrefix(Number(e.target.value));
          }}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={`${id}-address`}>Address</label>
        <input
          id={`${id}-address`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
          }}
        />
      </div>
      <div role="status" className={styles.result}>
        {info === null ? (
          <p className={styles.verdict}>{ADDRESS_HELP}</p>
        ) : (
          <>
            <p className={styles.verdict}>
              {address.trim()}/{prefix} is in the network {info.cidr} with{' '}
              {info.usableHosts.toLocaleString('en-US')} usable{' '}
              {info.usableHosts === 1 ? 'host' : 'hosts'}.
            </p>
            <ul className={styles.facts}>
              <li>
                <span className={styles.name}>Subnet mask</span> {info.mask}
              </li>
              <li>
                <span className={styles.name}>Network address</span>{' '}
                {info.network}
              </li>
              <li>
                <span className={styles.name}>Broadcast address</span>{' '}
                {info.broadcast}
              </li>
              <li>
                <span className={styles.name}>First and last host</span>{' '}
                {info.firstHost} to {info.lastHost}
              </li>
              <li>
                <span className={styles.name}>Addresses in the block</span>{' '}
                {info.totalAddresses.toLocaleString('en-US')} (2 to the power{' '}
                {info.hostBits})
              </li>
            </ul>
            {note === '' ? null : <p>{note}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function parsePrefix(text: string): number | null {
  if (!/^(0|[1-9][0-9]?)$/.test(text.trim())) return null;
  const n = Number(text.trim());
  return n <= 32 ? n : null;
}

/** Try it 2: two addresses and a prefix. Are they on the same network? */
export function SameNetworkCheck() {
  const id = useId();
  const [a, setA] = useState('192.168.1.10');
  const [b, setB] = useState('192.168.1.200');
  const [prefixText, setPrefixText] = useState('24');
  const prefix = parsePrefix(prefixText);
  const walk = prefix === null ? null : andWalk(a.trim(), b.trim(), prefix);
  const same =
    prefix === null ? false : sameNetwork(a.trim(), b.trim(), prefix);

  let message = '';
  if (prefix === null) {
    message = 'Type a prefix length from 0 to 32, for example 24.';
  } else if (walk === null) {
    message = ADDRESS_HELP;
  }

  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Are these two on the same network?</h3>
      <p>
        Two devices can talk directly only when they share a network. Type two
        addresses and a prefix. The check keeps the network bits of each
        address, which a computer does by ANDing it with the mask.
      </p>
      <div className={styles.pair}>
        <div className={styles.field}>
          <label htmlFor={`${id}-a`}>First address</label>
          <input
            id={`${id}-a`}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={a}
            onChange={(e) => {
              setA(e.target.value);
            }}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-b`}>Second address</label>
          <input
            id={`${id}-b`}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={b}
            onChange={(e) => {
              setB(e.target.value);
            }}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-p`}>Prefix length (0 to 32)</label>
          <input
            id={`${id}-p`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={prefixText}
            onChange={(e) => {
              setPrefixText(e.target.value);
            }}
          />
        </div>
      </div>
      <div role="status" className={styles.result}>
        {walk === null ? (
          <p className={styles.verdict}>{message}</p>
        ) : (
          <>
            <p className={styles.verdict}>
              {same ? 'Same network' : 'Different networks'}: {a.trim()} is in{' '}
              {walk.aNetworkText}/{prefix} and {b.trim()} is in{' '}
              {walk.bNetworkText}/{prefix}.
            </p>
            <ul className={styles.facts}>
              <li>
                <span className={styles.name}>First address</span>{' '}
                <BitGroups bits={walk.aBits} />
              </li>
              <li>
                <span className={styles.name}>Second address</span>{' '}
                <BitGroups bits={walk.bBits} />
              </li>
              <li>
                <span className={styles.name}>Mask</span>{' '}
                <BitGroups bits={walk.maskBits} />
              </li>
              <li>
                <span className={styles.name}>First AND mask</span>{' '}
                <BitGroups bits={walk.aNetwork} />
              </li>
              <li>
                <span className={styles.name}>Second AND mask</span>{' '}
                <BitGroups bits={walk.bNetwork} />
              </li>
            </ul>
            <p>
              {same
                ? 'The two results are equal, so the devices are on the same network and can reach each other without a router.'
                : 'The two results differ, so a packet from one to the other must go through a router.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** The try-it part of the lesson: both cards. */
export function TryIt() {
  return (
    <>
      <PrefixCalculator />
      <SameNetworkCheck />
      <p className={styles.caveat}>
        In a real network a device does this check itself before it sends: the
        result decides whether it asks for the other device or for its gateway.
      </p>
    </>
  );
}
