import { arpExpire } from '@/netcore/arp';
import type { ArpCache } from '@/netcore/arp';
import { getOwn, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { formatMac } from '@/netcore/mac';
import { portsOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { ageMacTable } from '@/netcore/switching';
import type { MacTable } from '@/netcore/switching';
import { DhcpInspector } from '@/labs/DhcpInspector';
import { NatInspector } from '@/labs/NatInspector';
import { RoutingInspector } from '@/labs/RoutingInspector';
import styles from './LanInspector.module.css';

export type LanInspectorShow = {
  macTables?: boolean;
  arpCaches?: boolean;
  clock?: boolean;
  routingTables?: boolean;
  natTables?: boolean;
  dhcpLeases?: boolean;
};

type LanInspectorProps = {
  net: Network;
  lan: LanState;
  show: LanInspectorShow;
  onWait: (seconds: number) => void;
  onClear: () => void;
};

const WAITS: { label: string; seconds: number }[] = [
  { label: 'Wait 1 minute', seconds: 60 },
  { label: 'Wait 5 minutes', seconds: 300 },
];

function clockText(now: number): string {
  const minutes = Math.floor(now / 60);
  const seconds = String(now % 60).padStart(2, '0');
  return `Time in this lab: ${String(minutes)} min ${seconds} s`;
}

/** A MAC in Windows style; text that is not a MAC is shown as it is. */
function macText(mac: string): string {
  try {
    return formatMac(mac, 'windows');
  } catch {
    return mac;
  }
}

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

function MacTableView({
  net,
  device,
  table,
  now,
}: {
  net: Network;
  device: Device;
  table: MacTable;
  now: number;
}) {
  const names = new Map(
    portsOf(net, device.id).map((p) => [
      p.port,
      net.devices.find((d) => d.id === p.neighborId)?.name ?? '?',
    ]),
  );
  return table.length === 0 ? (
    <p className={styles.empty}>
      Empty. {device.name} has not seen a frame yet.
    </p>
  ) : (
    <table className={styles.table}>
      <caption>{device.name} MAC address table</caption>
      <thead>
        <tr>
          <th scope="col">Port</th>
          <th scope="col">MAC address</th>
          <th scope="col">Cable goes to</th>
          <th scope="col">Age (s)</th>
        </tr>
      </thead>
      <tbody>
        {table.map((e) => (
          <tr key={`${e.mac}-${String(e.port)}`}>
            <td data-label="Port">{e.port}</td>
            <td data-label="MAC address" className={styles.mac}>
              {macText(e.mac)}
            </td>
            <td data-label="Cable goes to">{names.get(e.port) ?? '?'}</td>
            <td data-label="Age (s)">{now - e.learnedAt}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ArpCacheView({
  device,
  cache,
  now,
}: {
  device: Device;
  cache: ArpCache;
  now: number;
}) {
  return cache.length === 0 ? (
    <p className={styles.empty}>
      Empty. {device.name} has not asked anyone yet.
    </p>
  ) : (
    <table className={styles.table}>
      <caption>{device.name} ARP cache</caption>
      <thead>
        <tr>
          <th scope="col">IP address</th>
          <th scope="col">MAC address</th>
          <th scope="col">Age (s)</th>
        </tr>
      </thead>
      <tbody>
        {cache.map((e) => (
          <tr key={e.ip}>
            <td data-label="IP address">{e.ip}</td>
            <td data-label="MAC address" className={styles.mac}>
              {macText(e.mac)}
            </td>
            <td data-label="Age (s)">{now - e.learnedAt}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * What the simulated network remembers: one MAC address table per switch, one
 * ARP cache per computer, and the lab clock. It only shows the state it is
 * given (rows that have expired by now are left out) and never changes it.
 */
export function LanInspector({
  net,
  lan,
  show,
  onWait,
  onClear,
}: LanInspectorProps) {
  const state = usableState(lan);
  const now = state.now;
  const switches = net.devices.filter((d) => d.kind === 'switch');
  const hosts = net.devices.filter(
    (d) => d.kind === 'pc' || d.kind === 'server',
  );
  const tables = switches.map((device) => ({
    device,
    table: ageMacTable(getOwn(state.macTables, device.id) ?? [], now),
  }));
  const summary = tables.map(
    ({ device, table }) =>
      `${device.name} now knows ${plural(table.length, 'address', 'addresses')}.`,
  );

  return (
    <section
      className={styles.inspector}
      aria-label="What the network remembers"
    >
      <h3 className={styles.title}>What the network remembers</h3>
      <div className={styles.controls}>
        {show.clock ? (
          <>
            <p className={styles.clock}>{clockText(now)}</p>
            {WAITS.map(({ label, seconds }) => (
              <button
                key={label}
                type="button"
                className={styles.button}
                onClick={() => {
                  onWait(seconds);
                }}
              >
                {label}
              </button>
            ))}
          </>
        ) : null}
        <button type="button" className={styles.button} onClick={onClear}>
          Clear all tables
        </button>
      </div>
      <p role="status" className={styles.summary}>
        {show.macTables ? summary.join(' ') : ''}
      </p>
      {show.macTables
        ? tables.map(({ device, table }) => (
            <MacTableView
              key={device.id}
              net={net}
              device={device}
              table={table}
              now={now}
            />
          ))
        : null}
      {show.arpCaches
        ? hosts.map((device) => (
            <ArpCacheView
              key={device.id}
              device={device}
              cache={arpExpire(getOwn(state.arpCaches, device.id) ?? [], now)}
              now={now}
            />
          ))
        : null}
      {show.routingTables ? <RoutingInspector net={net} lan={state} /> : null}
      {show.natTables ? <NatInspector net={net} lan={state} /> : null}
      {show.dhcpLeases ? <DhcpInspector net={net} lan={state} /> : null}
    </section>
  );
}
