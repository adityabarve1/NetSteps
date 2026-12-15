import { endpointText } from '@/labs/inspectorText';
import { getOwn, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { natExpire } from '@/netcore/nat';
import type { Network } from '@/netcore/network';
import styles from './Inspectors.module.css';

type NatInspectorProps = { net: Network; lan: LanState };

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

/**
 * One translation table per router that has NAT switched on. Entries that
 * have timed out by the lab clock are left out. Age is the seconds since the
 * connection was last used (the clock a real router times it out by). It only
 * shows state it is given and never changes it.
 */
export function NatInspector({ net, lan }: NatInspectorProps) {
  const state = usableState(lan);
  const routers = net.devices.filter(
    (d) => d.kind === 'router' && d.nat !== undefined,
  );
  if (routers.length === 0) return null;
  const tables = routers.map((router) => ({
    router,
    rows: natExpire(getOwn(state.natTables, router.id) ?? [], state.now),
  }));
  const summary = tables
    .map(
      ({ router, rows }) =>
        `${router.name} is translating ${plural(rows.length, 'connection', 'connections')}.`,
    )
    .join(' ');
  return (
    <div className={styles.block}>
      <p role="status" className={styles.summary}>
        {summary}
      </p>
      {tables.map(({ router, rows }) =>
        rows.length === 0 ? (
          <p key={router.id} className={styles.empty}>
            Empty. Nothing has crossed {router.name} yet.
          </p>
        ) : (
          <table key={router.id} className={styles.table}>
            <caption>{router.name} NAT table</caption>
            <thead>
              <tr>
                <th scope="col">Protocol</th>
                <th scope="col">Inside</th>
                <th scope="col">Outside</th>
                <th scope="col">Remote</th>
                <th scope="col">Age (s)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr
                  key={`${e.proto}-${e.outsideIp}-${String(e.outsidePort)}-${e.remoteIp}-${String(e.remotePort)}`}
                >
                  <td data-label="Protocol">{e.proto}</td>
                  <td data-label="Inside" className={styles.mono}>
                    {endpointText(e.proto, e.insideIp, e.insidePort)}
                  </td>
                  <td data-label="Outside" className={styles.mono}>
                    {endpointText(e.proto, e.outsideIp, e.outsidePort)}
                  </td>
                  <td data-label="Remote" className={styles.mono}>
                    {endpointText(e.proto, e.remoteIp, e.remotePort)}
                  </td>
                  <td data-label="Age (s)">
                    {Math.max(0, state.now - e.lastUsedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ),
      )}
    </div>
  );
}
