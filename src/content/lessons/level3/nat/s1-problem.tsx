import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { device: string; inside: string; outside: string };

const ROWS: Row[] = [
  { device: 'PC1', inside: '192.168.1.10', outside: '198.51.100.7' },
  { device: 'PC2', inside: '192.168.1.20', outside: '198.51.100.7' },
  { device: 'PC3', inside: '192.168.1.30', outside: '198.51.100.7' },
];

/** Section 1: the problem NAT solves. */
export function TheProblem() {
  return (
    <>
      <p>
        Lesson 3.1 showed that IPv4 has about 4.29 billion addresses, and that
        the free ones ran out. A home or an office has far more devices than
        addresses to give them: computers, phones, a TV, a games console. Your
        internet provider usually gives a whole home one{' '}
        <Term id="public-address">public address</Term>, and sometimes less.
      </p>
      <p>
        Inside the building, devices use{' '}
        <Term id="private-address">private addresses</Term> such as
        192.168.1.10. The standard that sets these ranges aside is RFC 1918,
        from February 1996. It lists three blocks: 10.0.0.0/8, 172.16.0.0/12 and
        192.168.0.0/16. Anyone may use them, so millions of homes use
        192.168.1.10 at the same moment.
      </p>
      <h3>Why a private address cannot cross the internet alone</h3>
      <p>
        Suppose PC1 sends a packet to a web server and leaves its own address as
        the source. The server answers to 192.168.1.10. But so many networks use
        that address that no router on the internet can know which one is meant.
        The reply is lost. Packets also need an address that is unique where
        they travel.
      </p>
      <p>
        <Term id="nat">Network address translation</Term> (NAT) fixes this. The
        router at the edge of the home network changes the address in the packet
        on the way out, so the packet carries the router&rsquo;s public address
        instead. Here is the home network used in this lesson:
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>One home network and what the internet sees</caption>
          <thead>
            <tr>
              <th scope="col">Device</th>
              <th scope="col">Its address on the home network</th>
              <th scope="col">The address the internet sees</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.device}>
                <th scope="row">{r.device}</th>
                <td data-label="Home address" className={styles.mono}>
                  {r.inside}
                </td>
                <td data-label="Internet sees" className={styles.mono}>
                  {r.outside}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        All the addresses on the right are the same. The address 198.51.100.7
        belongs to a block set aside for examples (RFC 5737), so this course
        uses it for &ldquo;a public address&rdquo; without naming anyone&rsquo;s
        real network.
      </p>
    </>
  );
}

/** Go deeper: why private ranges can be reused. */
export function ReuseDeeper() {
  return (
    <>
      <p>
        RFC 1918 is written for hosts that use private addresses inside one
        organisation, and it notes that such hosts cannot have IP connectivity
        to hosts outside it without help. That is the rule that lets every
        network reuse the same ranges: a private address only has to be unique
        inside one network.
      </p>
      <p>
        Because private addresses are not routed on the public internet,
        internet providers usually filter packets that carry one (lesson 3.1
        named these &ldquo;bogons&rdquo;). NAT is what lets private devices
        still use the internet.
      </p>
    </>
  );
}
