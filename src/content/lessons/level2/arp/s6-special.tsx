import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { kind: string; when: string; look: string };

const ROWS: Row[] = [
  {
    kind: 'Ordinary request',
    when: 'A computer needs a MAC address',
    look: 'Sender: me. Target IP: the address I am asking about. Target MAC: all zeros.',
  },
  {
    kind: 'Ordinary reply',
    when: 'Someone asked about my address',
    look: 'Sent to the asker alone. It says: my IP address is at my MAC address.',
  },
  {
    kind: 'Gratuitous ARP',
    when: 'A computer starts up, or its address changes',
    look: 'Sender IP and target IP are both my own. Nobody asked.',
  },
  {
    kind: 'ARP probe',
    when: 'Before a computer starts using an address',
    look: 'A request whose sender IP is 0.0.0.0, asking about the address it wants.',
  },
];

/** Section 6: special ARP messages. */
export function SpecialMessages() {
  return (
    <>
      <p>
        Most ARP is the question and the answer you have seen. A few other uses
        are worth knowing, because you will meet their names.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Four kinds of ARP message</caption>
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">When it is sent</th>
              <th scope="col">What it looks like</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.kind}>
                <th scope="row">{r.kind}</th>
                <td data-label="When it is sent">{r.when}</td>
                <td data-label="What it looks like">{r.look}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Gratuitous ARP: an announcement</h3>
      <p>
        A <Term id="gratuitous-arp">gratuitous ARP</Term> is an announcement:
        &ldquo;192.168.1.20 is at this MAC address.&rdquo; Nobody asked. A
        computer sends one when it starts up or when its address changes, so
        that other computers can refresh an old entry. Under the rules in the Go
        deeper block of the section on the reply and the cache, a computer only
        updates an entry it already has, so an announcement does not fill empty
        caches.
      </p>

      <h3>ARP probe: checking that an address is free</h3>
      <p>
        Two devices with the same IP address cause confusing faults. To avoid
        that, a computer can send an <Term id="arp-probe">ARP probe</Term>{' '}
        before it starts using an address. It is a request about the address it
        wants, with 0.0.0.0 as the sender, so that other computers do not store
        an address that may not be used. If someone answers, the address is
        taken. This method is written down in RFC 5227.
      </p>

      <h3>IPv6 does not use ARP</h3>
      <p>
        ARP is for IPv4. IPv6 does the same job with the{' '}
        <Term id="ndp">Neighbor Discovery Protocol</Term>, NDP, which runs on
        ICMPv6 messages. The idea is the same: ask the neighbours, remember the
        answer.
      </p>
    </>
  );
}

/** Go deeper: proxy ARP. */
export function ProxyArpDeeper() {
  return (
    <>
      <p>
        Sometimes a router answers an ARP request for an address that is not on
        the local network, using its own MAC address.{' '}
        <Term id="proxy-arp">Proxy ARP</Term> makes a computer believe that a
        far address is on its own network. The computer sends the frame to the
        router, and the router passes it on.
      </p>
      <p>
        It was used to join networks without changing the settings of every
        computer. It is rarely needed today, and many routers have it switched
        off, because it can hide mistakes: a computer with a wrong subnet mask
        can seem to work. Level 3 covers routers.
      </p>
    </>
  );
}
