import { clientLine } from '@/labs/inspectorText';
import { secondsLeftText } from '@/labs/routerText';
import { hostConfig } from '@/netcore/hostConfig';
import { getOwn, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import type { Network } from '@/netcore/network';
import styles from './Inspectors.module.css';

type DhcpInspectorProps = { net: Network; lan: LanState };

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

/** A MAC in Windows style; text that is not a MAC is shown as it is. */
function macText(mac: string): string {
  try {
    return formatMac(mac, 'windows');
  } catch {
    return mac;
  }
}

/**
 * One lease table per DHCP server (a router or a server with the DHCP server
 * setting) and one line per client that is set to obtain an address
 * automatically. Leases that have run out by the lab clock are left out. It
 * only shows state it is given and never changes it.
 */
export function DhcpInspector({ net, lan }: DhcpInspectorProps) {
  const state = usableState(lan);
  const servers = net.devices.filter((d) => d.dhcpServer !== undefined);
  const clients = net.devices.filter(
    (d) => (d.kind === 'pc' || d.kind === 'server') && d.dhcp === true,
  );
  if (servers.length === 0 && clients.length === 0) return null;
  const tables = servers.map((server) => ({
    server,
    rows: (getOwn(state.dhcpBindings, server.id) ?? []).filter(
      (b) => b.acquiredAt + b.leaseSeconds > state.now,
    ),
  }));
  const lines = clients.map((client) => {
    const lease = getOwn(state.dhcpClients, client.id);
    const cfg = hostConfig(net, state, client);
    const linkLocal = cfg?.source === 'link-local' ? cfg.ip : null;
    return {
      id: client.id,
      text: clientLine(
        client.name,
        lease,
        state.now,
        lease === undefined ? linkLocal : null,
      ),
    };
  });
  const summary = [
    ...tables.map(
      ({ server, rows }) =>
        `${server.name} has leased ${plural(rows.length, 'address', 'addresses')}.`,
    ),
    ...(clients.length === 0
      ? []
      : [
          `${String(clients.filter((c) => getOwn(state.dhcpClients, c.id) !== undefined).length)} of ${plural(clients.length, 'client', 'clients')} hold an address.`,
        ]),
  ].join(' ');
  return (
    <div className={styles.block}>
      <p role="status" className={styles.summary}>
        {summary}
      </p>
      {tables.map(({ server, rows }) =>
        rows.length === 0 ? (
          <p key={server.id} className={styles.empty}>
            Empty. {server.name} has not leased an address yet.
          </p>
        ) : (
          <table key={server.id} className={styles.table}>
            <caption>{server.name} DHCP leases</caption>
            <thead>
              <tr>
                <th scope="col">Client MAC</th>
                <th scope="col">Address</th>
                <th scope="col">Time left</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={`${b.mac}-${b.ip}`}>
                  <td data-label="Client MAC" className={styles.mono}>
                    {macText(b.mac)}
                  </td>
                  <td data-label="Address" className={styles.mono}>
                    {b.ip}
                  </td>
                  <td data-label="Time left">
                    {secondsLeftText(b.acquiredAt + b.leaseSeconds - state.now)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ),
      )}
      {lines.length === 0 ? null : (
        <ul className={styles.list}>
          {lines.map((l) => (
            <li key={l.id}>{l.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
