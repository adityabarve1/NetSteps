import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = {
  mac: string;
  bits: string;
  ig: string;
  ul: string;
  meaning: string;
};

const ROWS: Row[] = [
  {
    mac: '00-00-5E-00-53-01',
    bits: '00000000',
    ig: '0',
    ul: '0',
    meaning: 'Unicast, assigned by the maker',
  },
  {
    mac: '01-00-5E-00-00-FB',
    bits: '00000001',
    ig: '1',
    ul: '0',
    meaning: 'Multicast: a group address',
  },
  {
    mac: 'FF-FF-FF-FF-FF-FF',
    bits: '11111111',
    ig: '1',
    ul: '1',
    meaning: 'Broadcast: all ones, a special case',
  },
  {
    mac: 'DA-A1-19-00-00-01',
    bits: '11011010',
    ig: '0',
    ul: '1',
    meaning: 'Unicast, set by software (random-looking)',
  },
];

/** Section 3: reading a MAC address. */
export function ReadingAMac() {
  return (
    <>
      <h3>The two halves: who made it, and which one</h3>
      <p>
        Split a MAC address in the middle. The first three octets, 24 bits, are
        the <Term id="oui">OUI</Term>. The IEEE gives each OUI to one
        organisation, usually the maker of the adapter or of its chip. The last
        three octets are a number the organisation chooses, one per adapter. In
        00-00-5E-00-53-01, the OUI is 00-00-5E and the adapter&rsquo;s own
        number is 00-53-01.
      </p>
      <p>
        The IEEE publishes the list of OUIs, so you can look one up and see who
        it was given to. That tells you who made the adapter or chip, which is
        not always the brand on the box. The block 00-00-5E belongs to IANA, the
        organisation that looks after internet numbers.
      </p>

      <h3>Two flag bits in the first octet</h3>
      <p>
        The last two bits of the first octet are flags, and they change what the
        address means.
      </p>
      <ul>
        <li>
          The last bit is the <Term id="ig-bit">I/G bit</Term>. I means
          individual and G means group. A 0 means an individual address: a{' '}
          <Term id="unicast">unicast</Term> address for one adapter. A 1 means a
          group address: <Term id="multicast">multicast</Term> or{' '}
          <Term id="broadcast">broadcast</Term>.
        </li>
        <li>
          The second-to-last bit is the <Term id="ul-bit">U/L bit</Term>. U
          means universal and L means local. A 0 means the maker assigned the
          address. A 1 means software chose it, which makes it a{' '}
          <Term id="locally-administered-address">
            locally administered address
          </Term>
          .
        </li>
      </ul>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The first octet of four addresses, in bits</caption>
          <thead>
            <tr>
              <th scope="col">Address</th>
              <th scope="col">First octet in bits</th>
              <th scope="col">I/G bit</th>
              <th scope="col">U/L bit</th>
              <th scope="col">What it means</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.mac}>
                <th scope="row">{r.mac}</th>
                <td data-label="First octet in bits">{r.bits}</td>
                <td data-label="I/G bit">{r.ig}</td>
                <td data-label="U/L bit">{r.ul}</td>
                <td data-label="What it means">{r.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        There is a quick way to read the flags without writing bits. Look at the
        second hex digit of the first octet. An odd digit (1, 3, 5, 7, 9, B, D
        or F) means a group address. For a unicast address, a digit of 0, 4, 8
        or C means the maker assigned it, and a digit of 2, 6, A or E means
        software set it. DA has second digit A, so it is locally administered.
      </p>

      <h3>Random addresses on Wi-Fi</h3>
      <p>
        If a network can see the same MAC address at your home, at a caf&eacute;
        and at an airport, it can tell that the same device was in all three
        places. To prevent that, many phones and laptops now join Wi-Fi networks
        with a made-up address instead of the built-in one. It is called a{' '}
        <Term id="random-mac-address">random MAC address</Term>, and some
        systems name the setting a private address.
      </p>
      <p>
        A random address always has the U/L bit set to 1, because software chose
        it. That is why DA-A1-19-00-00-01 looks random: its second digit is A.
        The address your device shows for itself may also differ from the one on
        its sticker.
      </p>
    </>
  );
}

/** Go deeper: OUI block sizes. */
export function OuiBlocksDeeper() {
  return (
    <>
      <p>
        A 24-bit OUI gives an organisation 16,777,216 addresses, which is far
        more than a small company needs. So the IEEE sells smaller blocks too.
        The large block is called MA-L and has 24 bits fixed. A medium block,
        MA-M, fixes 28 bits and leaves about a million addresses. A small block,
        MA-S, fixes 36 bits and leaves 4,096.
      </p>
      <p>
        The medium and small blocks are carved out of a block that the IEEE
        itself holds. So for those, the first three octets alone do not name the
        organisation. A lookup needs the longer prefix.
      </p>
    </>
  );
}

/** Go deeper: bit order on the wire. */
export function BitOrderDeeper() {
  return (
    <>
      <p>
        Ethernet sends each octet one bit at a time, starting with the least
        significant bit, the one on the right when you write the number. So the
        first bit of a frame&rsquo;s destination address on the wire is the I/G
        bit.
      </p>
      <p>
        That is useful. An adapter learns from the very first bit whether the
        frame is for one adapter or for a group, before it has seen the rest of
        the address. The way we write addresses, with the most significant bit
        first, hides this.
      </p>
    </>
  );
}
