import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { SwitchLearningSim } from './sim';

type Row = { when: string; does: string; ports: string };

const ROWS: Row[] = [
  {
    when: 'The destination is in the table, on a different port',
    does: 'Forward',
    ports: 'That one port only',
  },
  {
    when: 'The destination is not in the table',
    does: 'Flood',
    ports: 'Every port except the one the frame came in on',
  },
  {
    when: 'The destination is the broadcast address',
    does: 'Flood',
    ports: 'Every port except the one the frame came in on',
  },
  {
    when: 'The destination is in the table, on the port the frame came in on',
    does: 'Filter',
    ports: 'None: the frame is dropped',
  },
];

/** Section 3: forward, flood or filter, with the primary simulation. */
export function ForwardFloodFilter() {
  return (
    <>
      <p>
        Learning is half of a switch&rsquo;s job. The other half is deciding
        what to do with each frame. For every frame it first learns the source,
        and then it looks up the destination in its table. There are three
        possible results.
      </p>
      <ul>
        <li>
          <Term id="forwarding">Forward</Term>: it knows where the destination
          is, so it sends the frame out of that one port.
        </li>
        <li>
          <Term id="flooding">Flood</Term>: it does not know where the
          destination is, so it sends a copy out of every port except the one
          the frame arrived on. The right device will receive it. The others
          ignore it, because the destination address is not theirs.
        </li>
        <li>
          <Term id="filtering">Filter</Term>: the destination is on the same
          port the frame came from, so nobody else needs it. The switch drops
          the frame.
        </li>
      </ul>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What a switch does with a frame</caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Decision</th>
              <th scope="col">Frame goes out of</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.when}>
                <th scope="row">{r.when}</th>
                <td data-label="Decision">{r.does}</td>
                <td data-label="Frame goes out of">{r.ports}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A switch never sends a frame back out of the port it came in on. The
        filter case is rare with one computer on each port. It happens when
        something else sits on that port, such as another switch or a hub with
        two computers plugged into it.
      </p>

      <h3>Watch it: Switch1 learns, forwards and floods</h3>
      <p>
        Four computers are cabled to ports 1 to 4 of Switch1. The table starts
        empty. Step through the frames and watch the table beside the picture.
        PC2 never sends anything, so it never gets a row.
      </p>
      <SwitchLearningSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          The first frame from PC1 floods, because the switch has never heard of
          PC3. The second one, from PC3 to PC1, goes to port 1 only. The switch
          learned PC1 from the very first frame.
        </li>
        <li>
          PC2 hears the first flooded frame and ignores it. The frame was not
          for PC2, and PC2 does not appear in the table, because it has not sent
          anything.
        </li>
        <li>
          The broadcast from PC4 goes to every other port even though the switch
          knows three addresses. A broadcast is for everyone.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: the first reply is what fills in the missing row. */
export function FirstReplyDeeper() {
  return (
    <>
      <p>
        Flooding is only needed until the destination speaks. When PC3 replies,
        the switch learns PC3 and from then on the conversation between PC1 and
        PC3 uses single ports. Most conversations are two-way, so a switch is
        usually flooding only for the first frame or two.
      </p>
      <p>
        In the simulation the table also keeps a time for each row. Every frame
        from an address refreshes that row, which is why PC1&rsquo;s row has a
        newer time after its second frame. The section on forgetting explains
        what the time is for.
      </p>
    </>
  );
}
