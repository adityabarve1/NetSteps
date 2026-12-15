import { Term } from '@/content/components/Term';
import { parseIPv4 } from '@/netcore/ipv4';
import { lookupRoute } from '@/netcore/routing';
import { lookupTable } from './logic';
import { RouteTable } from './RouteTable';

const EXAMPLE = '10.1.2.77';
const TABLE = lookupTable(true);
const IP = parseIPv4(EXAMPLE) ?? 0;
const WINNER = lookupRoute(TABLE, IP);

/** Section 4: longest-prefix match, with a worked table. */
export function LongestMatch() {
  return (
    <>
      <p>
        A routing table often has several rows that fit the same destination.
        The default route fits every address, and a row for 10.0.0.0/8 fits
        every address that starts with 10. Which one wins? The rule is{' '}
        <Term id="longest-prefix-match">longest prefix match</Term>: among the
        rows that contain the destination, the one with the longest prefix, the
        most specific one, wins.
      </p>
      <p>
        A row contains the destination when the destination, masked with the
        row&rsquo;s prefix, equals the row&rsquo;s network address. That is the
        same AND test as in lesson 3.2. Take a packet for {EXAMPLE} and this
        table of a router named R1, listed longest prefix first:
      </p>
      <RouteTable
        caption={`Which rows contain ${EXAMPLE}?`}
        rows={TABLE}
        matches={(r) => lookupRoute([r], IP) !== null}
        winner={WINNER}
      />
      <p>
        Four rows contain {EXAMPLE}: the /24, the /16, the /8 and the default
        /0. The /24 is the longest, so it wins and the packet goes to
        192.168.1.4. The other three rows are not wrong. They are less specific,
        and a more specific row means the router knows more about where that
        exact range lives.
      </p>
      <h3>What does not decide</h3>
      <ul>
        <li>
          <strong>Not the first row that matches.</strong> The order of the rows
          does not matter. Routers print their tables in a convenient order, and
          this lesson prints longest prefix first.
        </li>
        <li>
          <strong>Not the lowest metric.</strong> The metric only breaks a tie
          between rows with the same prefix length.
        </li>
      </ul>
      <p>
        In the try-it below you can pick other destinations and see which rows
        match.
      </p>
    </>
  );
}
