import { formatIPv4 } from '@/netcore/ipv4';
import { ifaceName } from '@/netcore/routerModel';
import type { RouteEntry } from '@/netcore/routing';
import styles from './lesson.module.css';

type Props = {
  caption: string;
  rows: readonly RouteEntry[];
  /** When given, adds a column that says whether the row contains the destination. */
  matches?: (r: RouteEntry) => boolean;
  /** The row to mark as the winner. */
  winner?: RouteEntry | null;
};

/**
 * A routing table as a real table (rows become cards on a phone). Every
 * value comes from the engine's `RouteEntry`; nothing is typed by hand.
 */
export function RouteTable({ caption, rows, matches, winner = null }: Props) {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Row</th>
            <th scope="col">Destination network</th>
            <th scope="col">Next hop</th>
            <th scope="col">Exit interface</th>
            <th scope="col">Metric</th>
            {matches === undefined ? null : <th scope="col">Contains it?</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const won = winner !== null && r === winner;
            return (
              <tr
                key={`${formatIPv4(r.dest)}/${String(r.prefix)}`}
                className={won ? styles.winner : undefined}
              >
                <th scope="row">{i + 1}</th>
                <td data-label="Destination network" className={styles.mono}>
                  {formatIPv4(r.dest)}/{r.prefix}
                </td>
                <td data-label="Next hop" className={styles.mono}>
                  {r.nextHop === null ? 'connected' : formatIPv4(r.nextHop)}
                </td>
                <td data-label="Exit interface">{ifaceName(r.port)}</td>
                <td data-label="Metric">{r.metric}</td>
                {matches === undefined ? null : (
                  <td data-label="Contains it?">
                    {won ? 'Yes: this row wins' : matches(r) ? 'Yes' : 'No'}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
