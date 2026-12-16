import { endpointText } from '@/labs/inspectorText';
import type { NatEntry } from '@/netcore/nat';
import styles from './lesson.module.css';

type NatTableProps = {
  caption: string;
  rows: readonly NatEntry[];
  /** The router's clock in seconds; the age of a row is `now` minus its last use. */
  now: number;
};

/** A router's translation table as an HTML table that stacks into cards on a phone. */
export function NatTable({ caption, rows, now }: NatTableProps) {
  if (rows.length === 0) {
    return (
      <p className={styles.note}>
        <strong>{caption}:</strong> empty. The router has no rows, so it does
        not know which inside computer any incoming packet belongs to.
      </p>
    );
  }
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Row</th>
            <th scope="col">Protocol</th>
            <th scope="col">Inside</th>
            <th scope="col">Outside</th>
            <th scope="col">Remote</th>
            <th scope="col">Idle (s)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e, i) => (
            <tr
              key={`${e.proto}-${e.insideIp}-${String(e.insidePort)}-${e.remoteIp}-${String(e.remotePort)}`}
            >
              <th scope="row">{i + 1}</th>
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
              <td data-label="Idle (s)">{Math.max(0, now - e.lastUsedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
