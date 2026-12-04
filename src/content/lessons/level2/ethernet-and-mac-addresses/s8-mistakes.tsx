import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'A MAC address and an IP address are the same thing in two forms.',
    fact: 'They are separate. A MAC address names an adapter on one link. An IP address names a place on a network, and it is used across many networks.',
  },
  {
    myth: 'A MAC address is permanent and can never change.',
    fact: 'The maker stores one in the adapter, but software may use another. Many phones and laptops use a random MAC address on Wi-Fi.',
  },
  {
    myth: 'Every MAC address in the world is different.',
    fact: 'Makers aim for that, and a repeat is rare. Cloned virtual machines and badly set addresses can still create two devices with the same one. On one local network that causes trouble.',
  },
  {
    myth: 'A MAC address tells you where a device is.',
    fact: 'It does not. The first half names the organisation that was given the block, not a place. A laptop keeps the same MAC address wherever it goes.',
  },
  {
    myth: 'A website or a faraway server can see my MAC address.',
    fact: 'Each router builds a new frame, so your MAC address stays on your own local network. A website sees your IP address.',
  },
  {
    myth: 'Wi-Fi devices have no MAC address because there is no cable.',
    fact: 'Wi-Fi uses the same kind of 48-bit address. Your phone has one.',
  },
  {
    myth: 'Allowing only certain MAC addresses keeps a network safe.',
    fact: 'A MAC address travels in the open in every frame, and software can change what a device uses. A list of allowed addresses is a convenience, not a lock.',
  },
];

/** Myth and Fact cards. */
export function CommonMistakes() {
  return (
    <ul className={styles.myths}>
      {MYTHS.map((m) => (
        <li key={m.myth}>
          <p>
            <span className={styles.label}>Myth:</span> {m.myth}
          </p>
          <p>
            <span className={styles.label}>Fact:</span> {m.fact}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Go deeper: why a phone looks like a new device. */
export function RandomAddressDeeper() {
  return (
    <>
      <p>
        With a random address, a phone may use one address on your home network
        and a different one at work. Some systems also change the address now
        and then, or when you forget a network and join it again.
      </p>
      <p>
        That can surprise you. A router&rsquo;s list of devices may show an
        unknown name. A rule that reserves one IP address for one MAC address
        stops matching. A shop&rsquo;s guest Wi-Fi may ask you to sign in again.
      </p>
      <p>
        Most systems let you turn the random address off for a network you
        trust. Then the device uses its built-in address on that network. Keep
        it on for networks you do not know.
      </p>
    </>
  );
}
