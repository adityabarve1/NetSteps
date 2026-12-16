import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 6: what ping and traceroute cannot tell you. */
export function WhatTheyCannotTell() {
  return (
    <>
      <p>
        Ping and traceroute are clues, not proof. They send ICMP messages, and
        networks treat ICMP in their own ways. Five limits are worth knowing.
      </p>
      <h3>1. Stars have several causes</h3>
      <p>A star means that no answer came back in time. It does not say why.</p>
      <ul>
        <li>
          The router is set to send no ICMP messages, as R2 is in the lab.
        </li>
        <li>
          The router answers, but only a few messages per second, and drops the
          rest. This is <Term id="icmp-rate-limiting">ICMP rate limiting</Term>.
          RFC 1812 says a router should be able to limit how fast it sends ICMP
          errors, so that an error flood cannot overload it.
        </li>
        <li>A firewall on the way drops the type of probe being used.</li>
        <li>
          The answer was sent and got lost, or has no way back to you. This is
          the &ldquo;no way back&rdquo; case in section 5.
        </li>
      </ul>
      <p>
        One row of stars with answers after it is almost always harmless. Stars
        all the way to the end are the ones to investigate.
      </p>
      <h3>2. A missing reply does not prove the device is down</h3>
      <p>
        Many computers and routers are set to ignore echo requests. The device
        may be working perfectly, and only its answer to ping is switched off. A{' '}
        <em>reply</em> is good evidence that the way both ways works for ICMP. A
        missing reply is weak evidence of anything.
      </p>
      <h3>3. The times in the middle are not the delay to the end</h3>
      <p>
        The time on a row is the round trip to <em>that router</em>, including
        the time it took to make its answer. A middle row with a long time does
        not mean the path beyond it is slow. A later row with a short time is
        normal. Look at the last row for the delay to the destination, and
        remember that even this is one measurement.
      </p>
      <h3>4. The way back can be different</h3>
      <p>
        Traceroute shows the way <em>out</em>. The answers travel back, and each
        router chooses the next hop for them on its own. The road back may use
        other routers. This is called{' '}
        <Term id="asymmetric-routing">asymmetric routing</Term>. It is normal on
        the internet, and it is why a trace from your side can look fine while
        the replies are lost on a different road.
      </p>
      <h3>5. One probe is one moment</h3>
      <p>
        Routers can send different probes along different roads, and a link that
        is busy now may be quiet a second later. Run the command twice before
        you decide.
      </p>
    </>
  );
}

/** Go deeper: why some networks block ICMP. */
export function BlockingIcmpDeeper() {
  return (
    <>
      <p>
        Some networks drop ICMP, or part of it. The reasons are real. Answering
        every probe tells a stranger which routers you have and how they are
        connected, and a flood of echo requests can load a device. The cost is
        also real: ping and traceroute stop working, and some ICMP messages are
        part of normal operation, so a network that drops all of them can break
        things that have nothing to do with ping.
      </p>
      <p>
        A balanced choice is to allow the messages that the network needs and to
        limit their rate. How to decide is a question for the security level of
        this course. The practical lesson for now: when ping fails, ask whether
        ICMP is allowed on that path before you decide that something is down.
      </p>
    </>
  );
}

/** Go deeper: path MTU discovery in one paragraph. */
export function PathMtuDeeper() {
  return (
    <>
      <p>
        There is one more ICMP message that real networks need. Every link has a
        largest packet it can carry. A sender can mark a packet &ldquo;do not
        fragment&rdquo;. If that packet is too big for a link, the router drops
        it and sends back destination unreachable with type 3, code 4,
        &ldquo;fragmentation needed and DF set&rdquo;, and it puts the size that
        the next link allows in the message (RFC 1191). The sender then makes
        its packets smaller. If a firewall blocks those messages, large
        transfers can stall while small pings still work. This is called path
        MTU discovery, and this course does not drill it.
      </p>
      <p className={styles.note}>
        The practice terminal does not simulate packet sizes, so you will not
        see this message in the labs.
      </p>
    </>
  );
}
