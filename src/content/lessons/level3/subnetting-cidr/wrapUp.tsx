import styles from './lesson.module.css';

/** "Why it matters": where subnets and prefixes show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Prefix lengths appear wherever networks are planned, joined or fixed.
        Reading one quickly is one of the most useful skills in networking.
      </p>
      <ul>
        <li>
          <strong>Planning an office or home network.</strong> You choose how
          big each network is, so you decide a prefix. A /24 holds 254 hosts,
          which is plenty for one floor.
        </li>
        <li>
          <strong>Separating groups of devices.</strong> Guests, staff and
          cameras often get their own subnets, so their traffic stays apart and
          each group can have its own rules.
        </li>
        <li>
          <strong>Cloud networks.</strong> Creating a cloud network means
          choosing a block such as 10.0.0.0/16 and cutting it into subnets.
        </li>
        <li>
          <strong>Router settings and routing tables.</strong> Every route is a
          network and a prefix. The longer the prefix, the more specific the
          route.
        </li>
        <li>
          <strong>Fixing &ldquo;it cannot reach that device&rdquo;.</strong> A
          wrong mask is one of the first things to check, and now you can do the
          check by hand.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'Subnet mask',
    what: 'A 1 for each network bit, a 0 for each host bit',
    example: '255.255.255.192',
  },
  {
    term: 'Prefix length',
    what: 'How many network bits there are',
    example: '/26 = 26 ones',
  },
  {
    term: 'CIDR notation',
    what: 'Network address, a slash and the prefix',
    example: '192.168.10.64/26',
  },
  {
    term: 'Network address',
    what: 'Address AND mask; all host bits 0',
    example: '192.168.10.64',
  },
  {
    term: 'Broadcast address',
    what: 'All host bits 1; the last address of the block',
    example: '192.168.10.127',
  },
  {
    term: 'Usable hosts',
    what: '2 to the power h, minus 2 (h = host bits)',
    example: '/26 gives 62',
  },
  {
    term: 'Block size',
    what: '256 minus the mask number where the mask changes',
    example: '256 - 192 = 64',
  },
  {
    term: 'Same network?',
    what: 'AND both addresses with the mask; equal means yes',
    example: '.10 and .200 differ under /25',
  },
  {
    term: 'Splitting',
    what: 'Borrow n bits to make 2 to the power n subnets',
    example: '/24 into /26 gives 4',
  },
  {
    term: 'Aggregation',
    what: 'Join aligned neighbours with a shorter prefix',
    example: 'Four /24 networks make a /22',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: subnets and CIDR</caption>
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
