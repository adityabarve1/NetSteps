import { Term } from '@/content/components/Term';
import { runCommand } from '@/netcore/terminal';
import { TARGET, TRACE_NET } from './labNet';
import styles from './lesson.module.css';
import { ICMP_TYPES, pingSteps } from './logic';

const STEPS = pingSteps();
const LABELS = [
  'The request leaves PC1',
  'The request leaves R1',
  'The request leaves R2 and reaches PC2',
  'The reply leaves PC2',
  'The reply reaches PC1',
] as const;
// The practice terminal's own Windows output for the first ping of the lesson.
const WINDOWS_OUTPUT = runCommand(
  TRACE_NET,
  'pc1',
  `ping ${TARGET}`,
  'windows',
).lines.join('\n');

/** Section 1: what ping does. */
export function WhatPingDoes() {
  const sent = STEPS.filter((s) => s.icmp !== null);
  return (
    <>
      <p>
        <Term id="ping">Ping</Term> asks one question: &ldquo;are you there, and
        how long does an answer take?&rdquo; It sends a small test message to an
        address and waits for the reply. The messages belong to a protocol
        called <Term id="icmp">ICMP</Term>. Ping uses two of them: an{' '}
        <Term id="echo-request">echo request</Term> (ICMP type 8, code 0) that
        asks, and an <Term id="echo-reply">echo reply</Term> (type 0, code 0)
        that answers. Those numbers come from RFC 792, the document that defines
        ICMP.
      </p>
      <p>
        Ping does not use TCP or UDP, so it has no port number. An ICMP message
        travels inside an ordinary IP packet, and an ordinary frame carries that
        packet from device to device, as in lesson 3.5. The table follows one
        ping from PC1 to PC2 on the lesson network. Every number in it was read
        from the simulator&rsquo;s own frames.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>One ping across two routers (TTL starts at 64)</caption>
          <thead>
            <tr>
              <th scope="col">What happens</th>
              <th scope="col">ICMP message</th>
              <th scope="col">Type and code</th>
              <th scope="col">TTL on the cable</th>
            </tr>
          </thead>
          <tbody>
            {sent.map((s, i) => (
              <tr key={LABELS[i]}>
                <th scope="row">{LABELS[i]}</th>
                <td data-label="ICMP message">{s.icmp?.name}</td>
                <td data-label="Type and code">
                  {s.icmp === null
                    ? ''
                    : `${String(s.icmp.type)}, ${String(s.icmp.code)}`}
                </td>
                <td data-label="TTL on the cable">{s.ttl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>What a reply line tells you</h3>
      <p>
        This is what the practice terminal prints on Windows for that ping. It
        sends four requests, one second apart, and prints one line for each. The
        last lines are cut off here.
      </p>
      <pre className={styles.output}>{WINDOWS_OUTPUT}</pre>
      <ul>
        <li>
          <strong>Reply from 192.168.2.10</strong> is the address that sent the
          echo reply. Here it is the target, PC2.
        </li>
        <li>
          <strong>bytes=32</strong> is the size of the data in the message.
          Windows sends 32 bytes by default.
        </li>
        <li>
          <strong>time=3ms</strong> is the{' '}
          <Term id="round-trip-time">round-trip time</Term>: from sending the
          request to receiving the reply. It is not the time one way. In this
          simulation each cable the request crosses counts as 1 ms, so three
          cables give 3 ms.
        </li>
        <li>
          <strong>TTL=126</strong> is the <Term id="ttl">TTL</Term> the reply
          had when it arrived. Section 3 explains why it is 126.
        </li>
      </ul>
      <h3>Packet loss</h3>
      <p>
        If some of the four requests get no reply, the summary shows{' '}
        <Term id="packet-loss">packet loss</Term>, such as &ldquo;Lost = 1 (25%
        loss)&rdquo; on Windows. A little loss on a bad Wi-Fi link is common.
        Four lost out of four says that nothing answered. It does not say why,
        and section 6 explains how little a missing reply proves.
      </p>
    </>
  );
}

/** Go deeper: what is inside an ICMP message. */
export function IcmpMessageDeeper() {
  return (
    <>
      <p>
        Every ICMP message starts with a <strong>type</strong>, a{' '}
        <strong>code</strong> and a <strong>checksum</strong>. The type says
        what kind of message it is, and the code refines it. Type 3 is
        &ldquo;destination unreachable&rdquo;, and its code says which kind:
        code 0 is a network, code 1 is a host, code 3 is a port. Type 11 code 0
        is &ldquo;time to live exceeded in transit&rdquo;. The table below lists
        the six messages of this lesson.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The ICMP messages of this lesson (RFC 792)</caption>
          <thead>
            <tr>
              <th scope="col">Type, code</th>
              <th scope="col">Name</th>
              <th scope="col">What it means</th>
              <th scope="col">What ping prints (Windows / Linux)</th>
            </tr>
          </thead>
          <tbody>
            {ICMP_TYPES.map((t) => (
              <tr key={`${String(t.type)}-${String(t.code)}`}>
                <th scope="row">
                  {t.type}, {t.code}
                </th>
                <td data-label="Name">{t.name}</td>
                <td data-label="What it means">{t.meaning}</td>
                <td data-label="What ping prints (Windows / Linux)">
                  {t.shownAs === null
                    ? 'Ping does not print it'
                    : `${t.shownAs.windows} / ${t.shownAs.unix}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        An echo message carries an identifier and a sequence number, so ping can
        match each reply to the request that caused it. A router that reports an
        error puts a piece of the original packet in its message: RFC 792 says
        the original IP header plus the first 64 bits (8 bytes) of its data.
        That is enough for the sender to see which of its packets was dropped.
      </p>
      <p>
        Routers do not send an error about every packet. RFC 1812, the document
        about router requirements, says in its section on when not to send ICMP
        errors that, for example, a packet sent to a broadcast address must not
        cause one. The simulation has one simple rule of its own: a router never
        sends an error about an error.
      </p>
    </>
  );
}
