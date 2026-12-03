import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { kind: string; frame: string; what: string };

const ROWS: Row[] = [
  {
    kind: 'Unicast to an address the switch knows',
    frame: 'Forwarded to one port',
    what: 'Only the destination hears it',
  },
  {
    kind: 'Unicast to an address the switch does not know',
    frame: 'Flooded',
    what: 'Every other port gets a copy, and only the destination keeps it',
  },
  {
    kind: 'Broadcast (all ones)',
    frame: 'Flooded',
    what: 'Every device keeps it',
  },
  {
    kind: 'Multicast',
    frame: 'Flooded, unless the switch is told which ports joined the group',
    what: 'Devices that joined the group keep it; the rest ignore it',
  },
];

/** Section 4: broadcasts, unknown destinations and the size of a local network. */
export function BroadcastsAndDomains() {
  return (
    <>
      <p>
        A switch sends some frames everywhere. That is by design, and the rest
        of the course depends on it. Here is what happens to each kind of frame
        you met in the last lesson.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>How a switch treats each kind of destination</caption>
          <thead>
            <tr>
              <th scope="col">Destination</th>
              <th scope="col">What the switch does</th>
              <th scope="col">Who ends up with it</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.kind}>
                <th scope="row">{r.kind}</th>
                <td data-label="What the switch does">{r.frame}</td>
                <td data-label="Who ends up with it">{r.what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <Term id="broadcast">Broadcasts</Term> are how a computer asks a
        question when it does not know who to ask. The next lesson shows the
        most important one, a computer asking &ldquo;who has this IP
        address?&rdquo;. It only works because the switch floods the question to
        everyone.
      </p>

      <h3>Two kinds of &ldquo;domain&rdquo;</h3>
      <p>Network people describe how far trouble can spread with two terms.</p>
      <ul>
        <li>
          A <Term id="collision-domain">collision domain</Term> is the set of
          devices that could collide with each other. A hub makes all its
          computers one collision domain. A switch gives every port its own, and
          on a full-duplex port, with one device and the switch on the cable,
          there are no collisions at all.
        </li>
        <li>
          A <Term id="broadcast-domain">broadcast domain</Term> is the set of
          devices that receive a broadcast from any one of them. Every port of a
          switch is in the same one, because the switch floods broadcasts to all
          ports. A router ends a broadcast domain, which is why an ordinary
          broadcast on your home network does not reach the internet. Later in
          the course, VLANs let one switch be split into several broadcast
          domains.
        </li>
      </ul>
      <p>
        So one switch does not shrink the part of the network that hears a
        broadcast, but it does remove collisions and stops ordinary frames from
        being heard by everyone.
      </p>
    </>
  );
}

/** Go deeper: multicast and IGMP snooping. */
export function MulticastDeeper() {
  return (
    <>
      <p>
        A basic switch cannot tell which ports have a computer that joined a
        multicast group, so it floods multicast frames like broadcasts. Every
        adapter still decides for itself whether to keep the frame, as in the
        last lesson.
      </p>
      <p>
        More capable switches use IGMP snooping. They listen to the messages
        computers send when they join an IPv4 multicast group, and then send the
        group&rsquo;s frames only to the ports that asked. This saves capacity
        when many video or audio streams share a network. IGMP itself belongs to
        the IP layer and is not covered in this level.
      </p>
    </>
  );
}
