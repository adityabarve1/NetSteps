import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { FrameDeliverySim } from './sim';

type Row = { kind: string; dst: string; who: string; example: string };

const ROWS: Row[] = [
  {
    kind: 'Unicast',
    dst: 'The address of one adapter',
    who: 'That adapter',
    example: '00-00-5E-00-53-03',
  },
  {
    kind: 'Broadcast',
    dst: 'All ones',
    who: 'Every adapter on the local network',
    example: 'FF-FF-FF-FF-FF-FF',
  },
  {
    kind: 'Multicast',
    dst: 'A group address, with the I/G bit set to 1',
    who: 'The adapters that joined that group',
    example: '01-00-5E-00-00-FB',
  },
];

/** Section 4: unicast, broadcast and multicast, with the primary simulation. */
export function UnicastBroadcastMulticast() {
  return (
    <>
      <p>
        Every Ethernet frame starts with a destination address. It decides who
        keeps the frame. There are three kinds of destination.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The three kinds of destination address</caption>
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">Destination address</th>
              <th scope="col">Who accepts the frame</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.kind}>
                <th scope="row">{r.kind}</th>
                <td data-label="Destination address">{r.dst}</td>
                <td data-label="Who accepts the frame">{r.who}</td>
                <td data-label="Example">{r.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        An adapter follows three rules. It accepts a frame sent to its own
        address. It accepts a frame sent to the broadcast address. It accepts a
        frame sent to a multicast address only if it has joined that group.
        Anything else it ignores. The adapter usually does this itself, so a
        frame meant for someone else never reaches the computer&rsquo;s
        software.
      </p>
      <p>
        A multicast address is how one sender reaches a chosen group, such as
        every device that wants a certain stream. Broadcast is how a computer
        asks a question when it does not know who to ask. The lesson on ARP uses
        a broadcast for exactly that.
      </p>

      <h3>Watch it: four computers on one cable</h3>
      <p>
        The simulation shows the old kind of shared cable, where whatever one
        adapter sends, all the others hear. Step through it and watch what each
        adapter decides.
      </p>
      <FrameDeliverySim />
      <p>Notice three things:</p>
      <ul>
        <li>
          Every adapter hears every frame. Nobody is told in advance. The
          deciding happens at the receiving end, using the destination address.
        </li>
        <li>
          The broadcast frame is accepted by everyone. No adapter has to join
          anything to receive it.
        </li>
        <li>
          A multicast frame is heard by all but kept by one. Only PC4 joined the
          group, so PC1 and PC2 ignore it.
        </li>
      </ul>
      <p>
        In this simulation the cable is shared. With a{' '}
        <Term id="switch">switch</Term>, which the next lesson explains, a frame
        goes only where it needs to go. The rule the adapter follows stays the
        same.
      </p>
    </>
  );
}

/** Go deeper: promiscuous mode. */
export function PromiscuousDeeper() {
  return (
    <>
      <p>
        An adapter can be told to accept every frame it hears, whatever the
        destination. This is called promiscuous mode. Network monitoring tools
        use it, and so do some virtual machines and bridges, which have to carry
        frames for other addresses.
      </p>
      <p>
        On an old shared cable this meant any computer could read the frames of
        all the others. That is one reason private data should be encrypted, and
        a reason why shared cables gave way to switches.
      </p>
    </>
  );
}
