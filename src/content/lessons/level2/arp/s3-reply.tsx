import { Term } from '@/content/components/Term';
import { ArpSim } from './sim';
import styles from './lesson.module.css';

/** Section 3: the reply and the cache. The primary simulation lives here. */
export function ReplyAndCache() {
  return (
    <>
      <p>
        Every computer on the network receives the question, but only one of
        them owns 192.168.1.20. That computer, PC2, answers with an{' '}
        <Term id="arp-reply">ARP reply</Term>:{' '}
        <strong>&ldquo;192.168.1.20 is at 00-00-5E-00-53-02.&rdquo;</strong>
      </p>
      <p>
        The reply does not need to be a broadcast. The request told PC2 the MAC
        address of PC1, so PC2 sends its answer straight to PC1 in a{' '}
        <Term id="unicast">unicast</Term> frame. A switch that has learned PC1
        forwards it to one port, and the other computers hear nothing.
      </p>
      <p>
        PC1 now writes the answer in its <Term id="arp-cache">ARP cache</Term>,
        a small list of IP addresses and the MAC addresses that answered. The
        next time PC1 needs 192.168.1.20, it looks in the cache first. If the
        answer is there and still fresh, it does not ask again.
      </p>

      <h3>Watch it: one question, one answer, then the cache</h3>
      <p>
        Three computers are cabled to Switch1. PC1 pings PC2 for the first time.
        Step through the frames and watch each computer&rsquo;s ARP cache beside
        the picture. The simulation counts the time in seconds, and in it an
        answer stays in the cache for 60 seconds.
      </p>
      <ArpSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          The question goes to everyone, and the answer goes to one computer.
          PC3 hears the question and ignores it, and it never hears the answer.
          Its cache stays empty all the way through.
        </li>
        <li>
          Both PC1 and PC2 end up with an entry. PC2 learned PC1 from the
          question, so it did not need to ask when it sent the echo reply.
        </li>
        <li>
          The second ping has no ARP at all. The cache saves one broadcast,
          every time the answer is still fresh.
        </li>
      </ul>
      <div className={styles.note}>
        <p>
          <strong>The switch is learning too.</strong> Look at the line about
          Switch1 under the picture. The question taught it PC1, and the reply
          taught it PC2. The last lesson explained how, and this is why the
          first ping in a lab fills both a MAC table and an ARP cache.
        </p>
      </div>
    </>
  );
}

/** Go deeper: which computers learn from a request (RFC 826). */
export function MergeRuleDeeper() {
  return (
    <>
      <p>
        You saw that PC2 learned PC1 from the question, and PC3 did not. That
        comes from the rules in <Term id="rfc">RFC</Term> 826. A computer that
        receives an ARP message does this:
      </p>
      <ol className={styles.steps}>
        <li>
          If the sender&rsquo;s IP address is already in my cache, update the
          entry with the sender&rsquo;s MAC address, and note the time.
        </li>
        <li>
          If the message is asking about my own IP address, add the sender to my
          cache if it was not there, and, if it is a request, send a reply.
        </li>
        <li>Otherwise, add nothing and say nothing.</li>
      </ol>
      <p>
        PC3 is not the target, and it had no entry for PC1, so it keeps nothing.
        A computer that already knows PC1 does refresh the entry when it hears
        PC1 ask about someone else, because of the first rule. The reason for
        the second rule is that if PC1 asks about you, you will probably talk to
        PC1 soon, and you already have its address.
      </p>
      <p>
        Real operating systems follow this idea but add their own checks, so
        details differ. The simulation in this course follows the rules above.
      </p>
    </>
  );
}
