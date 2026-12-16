import { Term } from '@/content/components/Term';
import { buildRoutingTable, sortForDisplay } from '@/netcore/routing';
import { HOP_NET } from './labNet';
import { RouteTable } from './RouteTable';

const R1_TABLE = sortForDisplay(buildRoutingTable(HOP_NET, 'r1').routes);

/** Section 3: the routing table and where its rows come from. */
export function TheRoutingTable() {
  return (
    <>
      <p>
        A router decides with its <Term id="routing-table">routing table</Term>.
        Each row says: packets for this network go this way. A row has a
        destination network (an address and a prefix length), a{' '}
        <Term id="next-hop">next hop</Term> (the router to hand the packet to,
        or none when the network is attached to this router), the interface to
        send it out of, and a <Term id="metric">metric</Term>, a number used to
        choose between rows that are equally specific. Lower is better.
      </p>
      <p>
        Here is the table of R1 in the trip you are about to watch. The engine
        of this course built it from R1&rsquo;s interfaces and its one typed
        route.
      </p>
      <RouteTable
        caption="The routing table of R1, longest prefix first"
        rows={R1_TABLE}
      />
      <h3>Where the rows come from</h3>
      <ul>
        <li>
          <strong>
            <Term id="connected-route">Connected routes</Term>.
          </strong>{' '}
          When an interface has an address and a mask and its cable is plugged
          in, the router adds a row for that network by itself. Rows 1 and 2
          above are connected: the next hop is &ldquo;connected&rdquo; because
          no other router is needed.
        </li>
        <li>
          <strong>
            <Term id="static-route">Static routes</Term>.
          </strong>{' '}
          A person types them. Row 3 is one: to reach 192.168.2.0/24, send to
          10.0.0.2. In this simulation a static route is ignored if its next hop
          is not on a network the router is attached to, because the router
          would have no way to hand the packet over.
        </li>
        <li>
          <strong>
            The <Term id="default-route">default route</Term>.
          </strong>{' '}
          A static route for 0.0.0.0/0. Every address matches it, so it is the
          row used when nothing more specific matches. R1 has none, so a packet
          for an unknown network is dropped.
        </li>
        <li>
          <strong>Learned routes.</strong> Routers can also share their tables
          with each other and build rows by themselves. That is Level 4.
        </li>
      </ul>
      <p>
        The metrics shown are simulation values: 0 for connected routes and 1
        for static ones. Real routers and computers use their own numbers.
        Windows, for example, works out metrics from the speed of each adapter.
      </p>
    </>
  );
}

/** Go deeper: equal routes and metrics. */
export function MetricsDeeper() {
  return (
    <>
      <p>
        The metric only matters when two rows are equally specific. If two rows
        have the same destination network and the same prefix length, the one
        with the lower metric is used. A row with a longer prefix always beats a
        row with a shorter prefix, whatever the metrics are.
      </p>
      <p>
        Some real routers can also spread traffic over two routes of equal cost.
        How routers compare and choose between routes learned from others is
        part of Level 4. This simulation picks one row, never two.
      </p>
    </>
  );
}
