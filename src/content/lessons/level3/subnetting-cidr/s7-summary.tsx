import { Term } from '@/content/components/Term';
import { aggregate } from '@/netcore/cidr';
import styles from './lesson.module.css';

const FOUR = [
  '192.168.0.0/24',
  '192.168.1.0/24',
  '192.168.2.0/24',
  '192.168.3.0/24',
];

const CASES: { label: string; blocks: string[] }[] = [
  { label: 'All four /24 networks in a row', blocks: FOUR },
  { label: 'The first two', blocks: FOUR.slice(0, 2) },
  { label: 'The middle two', blocks: FOUR.slice(1, 3) },
  { label: 'The first and the last', blocks: [FOUR[0] ?? '', FOUR[3] ?? ''] },
];

/** Section 7: supernetting and route aggregation. */
export function Summarising() {
  const all = aggregate(FOUR);
  return (
    <>
      <p>
        Subnetting moves the line to the right to make networks smaller. You can
        also move it to the left to join networks. That is{' '}
        <Term id="supernetting">supernetting</Term>. Take four networks that
        follow each other: {FOUR.join(', ')}. Each is a /24, with its own number
        in the third place: 0, 1, 2 and 3. In binary, those four numbers differ
        only in their last two bits. Take those two bits away from the network
        part and the four networks become one: {all.join(', ')}.
      </p>
      <p>
        Why join them? A <Term id="router">router</Term> keeps one row in its
        routing table for each network it announces or knows. When many networks
        sit behind the same router, one summary row can replace them all. This
        is <Term id="route-aggregation">route aggregation</Term>. RFC 4632 says
        that giving a site one block of addresses lets its routing information
        be aggregated into a single prefix. That keeps routing tables small.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Which networks can be joined into one</caption>
          <thead>
            <tr>
              <th scope="col">Networks</th>
              <th scope="col">Blocks left after joining</th>
              <th scope="col">Joined?</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => {
              const result = aggregate(c.blocks);
              return (
                <tr key={c.label}>
                  <th scope="row">
                    {c.label}: {c.blocks.join(', ')}
                  </th>
                  <td data-label="Blocks left after joining">
                    {result.join(', ')}
                  </td>
                  <td data-label="Joined?">
                    {result.length < c.blocks.length ? 'Yes' : 'No'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Why the middle two do not join</h3>
      <p>
        A bigger block must start on a boundary that suits its size. A /23 holds
        two /24 networks, so it must start at an even third number: 0, 2, 4 and
        so on. The networks 192.168.1.0/24 and 192.168.2.0/24 touch, but the
        first one is the second half of the block that starts at 0, and the
        second is the first half of the block that starts at 2. The smallest
        single block that holds both is 192.168.0.0/22, and that would also
        claim the networks 0 and 3, which may belong to somebody else.
        Aggregation only works when the blocks are aligned and cover exactly the
        same addresses.
      </p>
    </>
  );
}

/** Go deeper: aggregation across the internet. */
export function AggregationDeeper() {
  return (
    <>
      <p>
        The summary has the same effect for everyone who reads it. Instead of
        telling the world about four networks, an organisation tells it about
        one. The other routers need only one row to know that all four are
        reached through that organisation. RFC 4632 names this as a goal of
        CIDR: limiting the growth of global routing state, the total number of
        routes that routers must remember.
      </p>
      <p>
        A summary hides the details from far away, but not from nearby. The
        router that owns the four networks still keeps a row for each one, so it
        can send each packet to the right place. Lesson 3.5 shows how a router
        chooses between a summary and a more specific route.
      </p>
    </>
  );
}
