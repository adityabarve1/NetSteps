import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { question: string; ip: string; mac: string };

const ROWS: Row[] = [
  {
    question: 'What it identifies',
    ip: 'A place on a network',
    mac: 'One network adapter',
  },
  {
    question: 'Who sets it',
    ip: 'The network, by hand or automatically',
    mac: 'The adapter’s maker, though it can be overridden',
  },
  {
    question: 'Example',
    ip: '192.168.1.20',
    mac: '00-00-5E-00-53-02',
  },
  {
    question: 'Who reads it',
    ip: 'Your computer and routers',
    mac: 'The adapters and switches on one local network',
  },
];

/** Section 1: the gap ARP fills. */
export function TheGap() {
  return (
    <>
      <p>
        You type <code className={styles.command}>ping 192.168.1.20</code>. You
        know the <Term id="ip-address">IP address</Term> of the computer you
        want. But a local network does not deliver by IP address. It delivers{' '}
        <Term id="frame">frames</Term>, and a frame on{' '}
        <Term id="ethernet">Ethernet</Term> is addressed to a{' '}
        <Term id="mac-address">MAC address</Term>. Your computer has the address
        it was given and not the one it needs.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The two addresses side by side</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">IP address</th>
              <th scope="col">MAC address</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.question}>
                <th scope="row">{r.question}</th>
                <td data-label="IP address">{r.ip}</td>
                <td data-label="MAC address">{r.mac}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The gap is a small one. Your computer knows the IP address. Ethernet
        needs the MAC address that goes with it. The{' '}
        <Term id="arp">Address Resolution Protocol</Term>, ARP, fills the gap by
        asking the local network a question and keeping the answer.
      </p>

      <h3>A worked example</h3>
      <ol className={styles.steps}>
        <li>
          PC1 (192.168.1.10) wants to <Term id="ping">ping</Term> 192.168.1.20.
        </li>
        <li>
          PC1 builds the data to send. To put it in a frame it needs a
          destination MAC address.
        </li>
        <li>
          It does not have one for 192.168.1.20, so it asks. The rest of this
          lesson shows how.
        </li>
        <li>
          With the answer, it sends the frame. The next time it needs the same
          address, it can reuse the answer.
        </li>
      </ol>
    </>
  );
}

/** Go deeper: why there are two addresses at all. */
export function TwoAddressesDeeper() {
  return (
    <>
      <p>
        A MAC address says which adapter. It does not say where that adapter is,
        and it means nothing outside the local network. An IP address says which
        network a device belongs to, so routers can send data towards it across
        the world.
      </p>
      <p>
        That is why both exist. Each hop of a journey uses MAC addresses to get
        from one device to the next, and the IP address stays the same from
        start to finish. ARP is the small helper between the two. Level 3 covers
        IP addresses in full.
      </p>
      <p>
        ARP uses a network address and produces a link address, so it sits
        between two layers. Different books file it under the network layer or
        the data link layer, and both are common.
      </p>
    </>
  );
}
