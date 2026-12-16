import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { pingCases } from './pingCases';

const CASES = pingCases();

/** Section 2: reading ping output, and who sent each line. */
export function ReadingPing() {
  return (
    <>
      <p>
        A ping can fail in several ways, and each one prints a different line.
        The most useful habit is to read{' '}
        <strong>who the line comes from</strong>. The address after &ldquo;Reply
        from&rdquo; (Windows) or &ldquo;From&rdquo; (Linux) is the device that
        made the message. It can be the target, a router on the way, or your own
        computer. The table shows the first line of a ping from PC1 to PC2 on
        the lesson network, with one thing changed each time. The lines were
        printed by the practice terminal.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Five pings from PC1 and what each one prints</caption>
          <thead>
            <tr>
              <th scope="col">What is different</th>
              <th scope="col">Who made the line</th>
              <th scope="col">Windows prints</th>
              <th scope="col">Linux prints</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.cause}</th>
                <td data-label="Who made the line">{c.sender}</td>
                <td data-label="Windows prints" className={styles.mono}>
                  {c.windows}
                </td>
                <td data-label="Linux prints" className={styles.mono}>
                  {c.unix}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Reading the clues</h3>
      <ul>
        <li>
          <strong>
            &ldquo;Destination host unreachable&rdquo; from your own address
          </strong>{' '}
          means your computer gave up before sending anything useful. It asked
          for a MAC address with <Term id="arp">ARP</Term> and nobody answered.
          Check the gateway and the mask.
        </li>
        <li>
          <strong>
            &ldquo;Destination net unreachable&rdquo; from a router address
          </strong>{' '}
          is a <Term id="destination-unreachable">destination unreachable</Term>{' '}
          message. It means that router has no row for the network. Look at that
          router&rsquo;s table. This is a router answering, not the target.
        </li>
        <li>
          <strong>&ldquo;TTL expired in transit&rdquo;</strong> (Windows) or{' '}
          <strong>&ldquo;Time to live exceeded&rdquo;</strong> (Linux) is a
          router saying the packet ran out of TTL there. Section 3 explains it.
          If it appears when you did not lower the TTL yourself, the packet may
          be going round in a <Term id="routing-loop">routing loop</Term>.
        </li>
        <li>
          <strong>&ldquo;Request timed out&rdquo;</strong> means that nothing
          came back, and nothing said why. Linux prints no line at all for a
          lost ping and shows the loss only in its summary.
        </li>
      </ul>
      <p>
        There are small differences in how the two systems count. Windows counts
        a &ldquo;Destination host unreachable&rdquo; line as a reply that was
        received, so its summary can show no loss while no ping reached the
        target. Linux counts such a line as an error, in a separate number. Read
        the lines, not only the summary.
      </p>
    </>
  );
}

/** Go deeper: ICMPv6 and ping -6. */
export function Icmpv6Deeper() {
  return (
    <>
      <p>
        IPv6 has its own version of ICMP, <Term id="icmpv6">ICMPv6</Term>, and
        ping works the same way on top of it. The messages have other numbers:
        echo request is type 128 and echo reply is type 129 (RFC 4443). The
        error that a router sends when the packet ran out of steps is type 3,
        code 0, &ldquo;hop limit exceeded in transit&rdquo;, because IPv6 calls
        its counter the <Term id="hop-limit">hop limit</Term> and not the TTL.
        The idea is the same: every router lowers it by one.
      </p>
      <p>
        On Windows you can force IPv6 with{' '}
        <span className={styles.command}>ping -6</span> and a name, and force
        IPv4 with <span className={styles.command}>ping -4</span>. Other systems
        have a similar option or a separate ping command for IPv6; check the
        manual of your system. The practice terminal in this course pings IPv4
        addresses only.
      </p>
    </>
  );
}
