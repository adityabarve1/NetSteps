import type { ArpCache } from '@/netcore/arp';
import { formatMac } from '@/netcore/mac';
import styles from './sim.module.css';

/** One computer's ARP cache, written out as a real table. */
export function ArpCacheView({
  name,
  cache,
  now,
}: {
  name: string;
  cache: ArpCache;
  now: number;
}) {
  if (cache.length === 0) {
    return <p className={styles.empty}>{name}&rsquo;s ARP cache is empty.</p>;
  }
  return (
    <table className={styles.table}>
      <caption>{name}&rsquo;s ARP cache</caption>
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
              {formatMac(e.mac, 'windows')}
            </td>
            <td data-label="Age (s)">{now - e.learnedAt}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
