import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { question: string; shared: string; switched: string };

const ROWS: Row[] = [
  {
    question: 'Who is on the wire',
    shared: 'Every computer on the cable or hub',
    switched: 'One device and one switch port',
  },
  {
    question: 'Send and receive at the same time',
    shared: 'No: half duplex',
    switched: 'Yes: full duplex',
  },
  {
    question: 'Collisions',
    shared: 'Possible, handled by CSMA/CD',
    switched: 'None, so CSMA/CD is not used',
  },
  {
    question: 'Who hears a frame',
    shared: 'Everyone on the wire',
    switched: 'Decided by the switch, the next lesson',
  },
];

/** Section 6: sharing one wire. */
export function SharingOneWire() {
  return (
    <>
      <p>
        The first Ethernet networks had one long cable, and every computer
        tapped into it, as in the simulation. Later, each computer got its own
        cable to a box called a hub. A hub is a simple repeater: every bit that
        arrives on one port is sent out of all the other ports. It behaves like
        a shared cable.
      </p>
      <p>
        Sharing causes a problem. If two adapters send at the same moment, their
        signals mix and neither frame can be read. That is a{' '}
        <Term id="collision">collision</Term>. Shared Ethernet handled it with a
        rule called <Term id="csma-cd">CSMA/CD</Term>:
      </p>
      <ol className={styles.steps}>
        <li>
          <strong>Listen first.</strong> An adapter that wants to send waits
          until the cable is quiet.
        </li>
        <li>
          <strong>Send, and keep listening.</strong> While it sends, it checks
          whether the signal on the cable still matches what it is sending.
        </li>
        <li>
          <strong>If there is a collision, stop.</strong> The adapter sends a
          short jam signal so that everyone knows, then stops.
        </li>
        <li>
          <strong>Wait a random time and try again.</strong> The wait grows
          after each repeated collision, so busy adapters spread out.
        </li>
      </ol>
      <p>
        On such a cable an adapter can send or receive, but not both at once.
        That is <Term id="half-duplex">half duplex</Term>.
      </p>

      <h3>Why switched Ethernet has no collisions</h3>
      <p>
        Today a device usually has its own cable to a port of a{' '}
        <Term id="switch">switch</Term>, and nothing else is on that cable. The
        cable carries one signal in each direction, so the device and the switch
        can send at the same time. That is{' '}
        <Term id="full-duplex">full duplex</Term>. With nobody to share the wire
        with, a collision cannot happen, and CSMA/CD is switched off.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>A shared cable compared with switched full duplex</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Shared cable or hub</th>
              <th scope="col">Switched, full duplex</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.question}>
                <th scope="row">{r.question}</th>
                <td data-label="Shared cable or hub">{r.shared}</td>
                <td data-label="Switched, full duplex">{r.switched}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Wi-Fi is different again. Devices share the air, so they still have to
        take turns, and Wi-Fi uses a related rule that tries to avoid collisions
        instead of detecting them. Ethernet standards from 10 Gbps upward work
        only in full duplex.
      </p>
    </>
  );
}

/** Go deeper: why the smallest frame is 64 bytes. */
export function MinimumFrameDeeper() {
  return (
    <>
      <p>
        The 64-byte minimum comes from collisions. A frame of 64 bytes is 512
        bits. At 10 Mbps, sending 512 bits takes 512 &divide; 10,000,000 seconds
        = 51.2 microseconds.
      </p>
      <p>
        On the longest cable the standard allowed, a collision at the far end
        needed that long to travel back. The sender had to still be sending when
        the news arrived. If a frame were shorter, the sender could finish,
        believe it had succeeded and never learn that it collided. So short
        frames are padded.
      </p>
      <p>
        The minimum stayed at 64 bytes when links got faster, so that every
        speed can use the same frames.
      </p>
    </>
  );
}
