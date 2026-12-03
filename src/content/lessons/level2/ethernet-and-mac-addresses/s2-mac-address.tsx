import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { system: string; where: string; shown: string };

const ROWS: Row[] = [
  {
    system: 'Windows',
    where: 'getmac and ipconfig /all',
    shown: '00-00-5E-00-53-01 (capitals, hyphens)',
  },
  {
    system: 'Windows',
    where: 'arp -a',
    shown: '00-00-5e-00-53-01 (lowercase, hyphens)',
  },
  {
    system: 'Linux',
    where: 'ip link',
    shown: '00:00:5e:00:53:01 (lowercase, colons)',
  },
  {
    system: 'macOS',
    where: 'ifconfig en0',
    shown: '00:00:5e:00:53:01 (lowercase, colons)',
  },
  {
    system: 'macOS',
    where: 'arp -a',
    shown: '0:0:5e:0:53:1 (leading zeros dropped)',
  },
  {
    system: 'Network equipment, Cisco style',
    where: 'Switch and router screens',
    shown: '0000.5e00.5301 (three groups of four digits)',
  },
];

/** Section 2: what a MAC address is and how it is written. */
export function TheMacAddress() {
  return (
    <>
      <p>
        Every network adapter has an address of its own on the local network. It
        is called a <Term id="mac-address">MAC address</Term>. MAC stands for
        media access control, the part of the link layer that decides who may
        use the cable. The address names one{' '}
        <Term id="network-adapter">network adapter</Term>, not a person and not
        a place.
      </p>
      <p>
        A MAC address is 48 <Term id="bit">bits</Term> long. That is six groups
        of 8 bits, and a group of 8 bits is an <Term id="octet">octet</Term>.
        Nobody writes 48 ones and zeros, so the address is written in{' '}
        <Term id="hexadecimal">hexadecimal</Term>: two hex digits for each
        octet, from 00 to FF. Six octets make 12 hex digits.
      </p>
      <p>
        This lesson uses the address 00-00-5E-00-53-01 as its example. The
        internet&rsquo;s standards set aside the 256 addresses from
        00-00-5E-00-53-00 to 00-00-5E-00-53-FF for documentation, so that books
        and lessons never print the address of a real adapter.
      </p>

      <h3>One address, several ways of writing it</h3>
      <p>
        The address itself is the same everywhere. Only the writing differs: the
        separator, the case and whether a leading zero is kept. If two lines of
        output look different, compare the digits, not the style.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>How systems write 00-00-5E-00-53-01</caption>
          <thead>
            <tr>
              <th scope="col">System</th>
              <th scope="col">Where you meet it</th>
              <th scope="col">How it is written</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={`${r.system}-${r.where}`}>
                <th scope="row">{r.system}</th>
                <td data-label="Where you meet it">{r.where}</td>
                <td data-label="How it is written">{r.shown}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Where the address comes from</h3>
      <p>
        The maker of an adapter stores an address in it at the factory. When the
        computer starts, the operating system reads that address and uses it.
        Software is allowed to use a different address instead, and many phones
        and laptops now do so on Wi-Fi. The next section explains how you can
        tell.
      </p>
    </>
  );
}

/** Go deeper: how many addresses 48 bits allow. */
export function HowManyDeeper() {
  return (
    <>
      <p>
        Each bit doubles the number of addresses, so 48 bits allow 2
        <sup>48</sup> = 281,474,976,710,656 addresses, about 281 trillion.
      </p>
      <p>
        Two bits of the first octet are flags, which the next section explains.
        The other 46 bits can name an adapter. That leaves 2<sup>46</sup> ={' '}
        70,368,744,177,664 individual addresses that a maker can assign.
      </p>
      <p>
        Makers are meant to give every adapter a different address, so a repeat
        is rare. What matters on a network is that no two devices on the same
        local network share one, because the network could not tell them apart.
        Routers replace the MAC addresses at every hop, so nobody compares
        addresses across the world.
      </p>
    </>
  );
}
