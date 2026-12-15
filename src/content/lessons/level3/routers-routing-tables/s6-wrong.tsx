import { Term } from '@/content/components/Term';
import { failureCases, healthyReply } from './failures';
import styles from './lesson.module.css';

const CASES = failureCases();

/** Section 6: when routing goes wrong. */
export function WhenItGoesWrong() {
  return (
    <>
      <p>
        Most routing problems come from one missing or wrong piece: a row, a
        gateway, a mask. Each one leaves a different message, so the message is
        a clue. A router that drops a packet usually sends an{' '}
        <Term id="icmp">ICMP</Term> error back to the sender. The practice
        terminal in the lab prints the Windows version of these messages. The
        table below shows the first reply line of a ping from PC1 to PC2 on the
        lesson network, with one thing broken each time. A healthy ping shows:
      </p>
      <pre className={styles.output}>{healthyReply()}</pre>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Five failures and what a Windows ping prints</caption>
          <thead>
            <tr>
              <th scope="col">What is wrong</th>
              <th scope="col">First line of the ping</th>
              <th scope="col">The fix</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.cause}</th>
                <td data-label="First line of the ping" className={styles.mono}>
                  {c.symptom}
                </td>
                <td data-label="The fix">{c.fix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Reading the clue</h3>
      <ul>
        <li>
          <strong>&ldquo;Destination net unreachable&rdquo;</strong> comes from
          a router, and its address in the line tells you which one. That router
          has no row for the network. Look at its table.
        </li>
        <li>
          <strong>
            &ldquo;Destination host unreachable&rdquo; from your own address
          </strong>{' '}
          means your own computer could not get the next device&rsquo;s MAC
          address with ARP. Check the gateway and the mask.
        </li>
        <li>
          <strong>&ldquo;Request timed out&rdquo;</strong> means nothing came
          back, and nothing said why. The request may have arrived, as in the
          fourth row, and the reply could not find its way home. Routes are
          needed in both directions.
        </li>
        <li>
          <strong>&ldquo;TTL expired in transit&rdquo;</strong> is how a{' '}
          <Term id="routing-loop">routing loop</Term> shows itself. The packet
          went round and round until its TTL reached zero.
        </li>
      </ul>
      <p>
        Real systems print slightly different words, and a router can be set to
        stay silent, so a timeout does not always mean a lost packet. Lesson 3.8
        uses ping and traceroute to find where a path breaks.
      </p>
    </>
  );
}
