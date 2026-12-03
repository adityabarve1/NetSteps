import styles from './lesson.module.css';

type Row = { case: string; arp: string; ping: string };

const ROWS: Row[] = [
  {
    case: 'The cache entry is fresh and right',
    arp: 'None. PC1 sends the echo request at once.',
    ping: 'A reply comes back.',
  },
  {
    case: 'The entry has expired',
    arp: 'PC1 asks again, and the owner answers.',
    ping: 'A reply comes back, a moment later than usual.',
  },
  {
    case: 'The entry is still fresh, but the device has left the network',
    arp: 'None, because PC1 trusts the cache.',
    ping: 'Request timed out. The frame goes to a MAC address that nobody owns now.',
  },
  {
    case: 'Nobody on the network has that address',
    arp: 'PC1 asks, and nobody answers.',
    ping: 'Destination host unreachable. PC1 never had a MAC address to send to.',
  },
];

/** Section 4: how long the cache lasts, and what goes wrong. */
export function CacheLifetime() {
  return (
    <>
      <p>
        A cache that never forgot would go wrong. Computers are switched off and
        replaced, and an address can move to a different computer with a
        different MAC address. So ARP entries do not last for ever. A computer
        forgets an answer after a while and asks again when it needs it.
      </p>
      <p>
        In this course&rsquo;s simulation an entry is kept for 60 seconds, so
        you can see it expire in a lab without waiting. Real systems use their
        own timers. The Go deeper block below says what to expect.
      </p>

      <h3>Two failures that look alike and are not</h3>
      <p>
        Both of these end in a ping that fails, and the messages are different
        because the problem is in a different place.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What the cache does to a ping</caption>
          <thead>
            <tr>
              <th scope="col">Situation</th>
              <th scope="col">ARP</th>
              <th scope="col">A Windows ping shows</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.case}>
                <th scope="row">{r.case}</th>
                <td data-label="ARP">{r.arp}</td>
                <td data-label="A Windows ping shows">{r.ping}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>
          <strong>Request timed out</strong> means a frame was sent and nothing
          came back. PC1 had a MAC address, but the answer never arrived.
        </li>
        <li>
          <strong>Destination host unreachable</strong>, for an address on your
          own network, means PC1 could not even build the frame, because ARP got
          no answer. Windows prints the line as a reply from your own address,
          for example &ldquo;Reply from 192.168.1.10: Destination host
          unreachable&rdquo;. Linux says &ldquo;From 192.168.1.10 icmp_seq=1
          Destination Host Unreachable&rdquo;.
        </li>
        <li>
          Try both in the lab at the end of this lesson. The simulated terminal
          gives the same two messages.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: real cache lifetimes. */
export function RealLifetimesDeeper() {
  return (
    <>
      <p>
        There is no single number that is right for every computer. Windows,
        macOS and Linux each keep entries for their own time, and they also
        check an old entry in their own way before they drop it. The times can
        change between versions and with settings. This lesson does not quote
        them, because a number that is right for one system is wrong for
        another.
      </p>
      <p>
        You can see what your own computer does. Run the ARP list command from
        the exercise on your own computer, wait a few minutes, and run it again.
        Entries for devices you stopped talking to disappear or change state.
      </p>
      <p>
        Windows also counts the &ldquo;Destination host unreachable&rdquo; line
        as a received reply, because it did arrive, from your own computer. The
        summary at the end of the ping can then say that nothing was lost, even
        though no ping worked. Read the lines above it.
      </p>
    </>
  );
}
