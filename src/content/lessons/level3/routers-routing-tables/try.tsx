import { useId, useState } from 'react';
import { parseIPv4 } from '@/netcore/ipv4';
import { lookupRoute } from '@/netcore/routing';
import { LOOKUP_DESTINATIONS, lookupSteps, lookupTable } from './logic';
import { RouteTable } from './RouteTable';
import styles from './try.module.css';

/** Try it: pick a destination and see which rows of R1's table match. */
export function RouteFinder() {
  const id = useId();
  const [dest, setDest] = useState(LOOKUP_DESTINATIONS[0]?.address ?? '');
  const [withDefault, setWithDefault] = useState(true);
  const table = lookupTable(withDefault);
  const ip = parseIPv4(dest) ?? 0;
  const winner = lookupRoute(table, ip);
  const steps = lookupSteps(table, dest);
  const last = steps?.at(-1);
  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Which row does R1 use?</h3>
      <p>
        R1 has the table below. Pick the destination of a packet. The table
        marks every row that contains it and the one that wins.
      </p>
      <fieldset className={styles.choices}>
        <legend>Destination of the packet</legend>
        {LOOKUP_DESTINATIONS.map((d) => (
          <label key={d.address} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-dest`}
              value={d.address}
              checked={dest === d.address}
              onChange={() => {
                setDest(d.address);
              }}
            />
            {d.label}
          </label>
        ))}
      </fieldset>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={!withDefault}
          onChange={(e) => {
            setWithDefault(!e.target.checked);
          }}
        />
        Remove the default route
      </label>
      <div role="status" className={styles.result}>
        <p>
          <span className={styles.verdict}>
            {winner === null ? 'Dropped. ' : 'Forwarded. '}
          </span>
          {last?.caption}
        </p>
      </div>
      <RouteTable
        caption={`R1's table for a packet to ${dest}`}
        rows={table}
        matches={(r) => lookupRoute([r], ip) !== null}
        winner={winner}
      />
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <RouteFinder />
      <p className={styles.caveat}>
        This is a simulation of one router. A real router also checks other
        things, such as filters, before it forwards a packet.
      </p>
    </>
  );
}
