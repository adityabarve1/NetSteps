import { networkText } from '@/labs/inspectorText';
import { ignoredRouteMessage } from '@/labs/routerText';
import { formatIPv4 } from '@/netcore/ipv4';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import { buildRoutingTable, sortForDisplay } from '@/netcore/routing';
import { ifaceName } from '@/netcore/routerModel';
import styles from './Inspectors.module.css';

type RoutingInspectorProps = { net: Network; lan: LanState };

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

function nextHopText(nextHop: number | null): string {
  if (nextHop === null) return 'directly connected';
  try {
    return formatIPv4(nextHop);
  } catch {
    return '?';
  }
}

function exitText(port: number): string {
  try {
    return ifaceName(port);
  } catch {
    return `port ${String(port)}`;
  }
}

function RouterTable({ net, router }: { net: Network; router: Device }) {
  const { routes, ignored } = buildRoutingTable(net, router.id);
  const rows = sortForDisplay(routes);
  return (
    <div className={styles.block}>
      {rows.length === 0 ? (
        <p className={styles.empty}>
          Empty. {router.name} has no connected networks yet. Give an interface
          an address and cable it.
        </p>
      ) : (
        <table className={styles.table}>
          <caption>{router.name} routing table</caption>
          <thead>
            <tr>
              <th scope="col">Network</th>
              <th scope="col">Next hop</th>
              <th scope="col">Exit interface</th>
              <th scope="col">How it got here</th>
              <th scope="col">Metric</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={`${String(r.dest)}/${String(r.prefix)}-${r.source}-${String(r.nextHop)}`}
              >
                <td data-label="Network" className={styles.mono}>
                  {networkText(r.dest, r.prefix)}
                </td>
                <td data-label="Next hop" className={styles.mono}>
                  {nextHopText(r.nextHop)}
                </td>
                <td data-label="Exit interface">{exitText(r.port)}</td>
                <td data-label="How it got here">{r.source}</td>
                <td data-label="Metric">{r.metric}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {ignored.length === 0 ? null : (
        <>
          <p className={styles.empty}>Not installed on {router.name}:</p>
          <ul className={styles.ignored}>
            {ignored.map((i) => (
              <li key={i.route.id}>
                {i.route.dest} {i.route.mask} via {i.route.nextHop}:{' '}
                {ignoredRouteMessage(i)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * One routing table per router, as the router has it right now (connected
 * networks first by longest prefix). It only shows state it is given and
 * never changes it. `lan` is accepted so every inspector has the same props.
 */
export function RoutingInspector({ net }: RoutingInspectorProps) {
  const routers = net.devices.filter((d) => d.kind === 'router');
  if (routers.length === 0) return null;
  const summary = routers
    .map((r) => {
      const { routes } = buildRoutingTable(net, r.id);
      return `${r.name} has ${plural(routes.length, 'route', 'routes')}.`;
    })
    .join(' ');
  return (
    <div className={styles.block}>
      <p role="status" className={styles.summary}>
        {summary}
      </p>
      {routers.map((router) => (
        <RouterTable key={router.id} net={net} router={router} />
      ))}
    </div>
  );
}
