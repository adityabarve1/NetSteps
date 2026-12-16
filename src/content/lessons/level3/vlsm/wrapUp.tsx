import styles from './lesson.module.css';

/** "Why it matters": where VLSM shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Every network that has more than one kind of subnet has an address plan,
        and most plans use more than one prefix length.
      </p>
      <ul>
        <li>
          <strong>Company networks.</strong> Offices, labs, server rooms and
          router links need very different sizes. Planning them with one size
          wastes addresses or does not fit.
        </li>
        <li>
          <strong>Cloud networks.</strong> You choose a big block for your
          virtual network and cut it into subnets of different sizes, one for
          each job.
        </li>
        <li>
          <strong>Router links.</strong> The cables between routers are tiny
          subnets, so they are usually /30 or /31.
        </li>
        <li>
          <strong>Routing tables.</strong> A routing table is full of routes
          with different prefix lengths. VLSM is why they can be.
        </li>
        <li>
          <strong>Exams and interviews.</strong> Planning the subnets for a
          given parent block and a list of needs is a classic exercise, and now
          you have a method for it.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'VLSM',
    what: 'A different prefix length for each subnet',
    example: '/25, /26, /30 in one plan',
  },
  {
    term: 'Add 2',
    what: 'Network and broadcast addresses are not for hosts',
    example: '100 hosts: 102',
  },
  {
    term: 'Round up',
    what: 'The smallest power of two that is big enough',
    example: '102 gives 128, a /25',
  },
  {
    term: 'Largest first',
    what: 'Sort blocks by size, biggest at the lowest address',
    example: 'A, B, C, D, then the links',
  },
  {
    term: 'Ties',
    what: 'Equal block sizes keep the order you listed them',
    example: 'P1 before P2',
  },
  {
    term: 'Alignment',
    what: 'A block starts at a multiple of its own size',
    example: '/26 starts at .0, .64, .128 or .192',
  },
  {
    term: 'Router link',
    what: 'Two addresses are enough: /30, or /31 if both ends allow it',
    example: '192.168.10.240/30',
  },
  {
    term: 'Fits?',
    what: 'The block sizes must add up to at most the parent',
    example: '248 of 256 for our plan',
  },
  {
    term: 'Do not overlap',
    what: 'No two blocks may share an address',
    example: '.0/25 contains .64/26',
  },
  {
    term: 'Growth',
    what: 'Leave free blocks and plan for later needs',
    example: '192.168.10.248/29 free',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: VLSM</caption>
        <thead>
          <tr>
            <th scope="col">Term</th>
            <th scope="col">What it is</th>
            <th scope="col">Example</th>
          </tr>
        </thead>
        <tbody>
          {ENTRIES.map((e) => (
            <tr key={e.term}>
              <th scope="row">{e.term}</th>
              <td data-label="What it is">{e.what}</td>
              <td data-label="Example">{e.example}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
