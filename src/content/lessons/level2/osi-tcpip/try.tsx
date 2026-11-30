import { useId, useState } from 'react';
import { cx } from '@/lib/cx';
import styles from './try.module.css';
import { OSI_LAYERS, TRY_ITEMS, sortVerdict } from './logic';

const layerName = (n: number | null): string =>
  OSI_LAYERS.find((l) => l.number === n)?.name ?? 'no layer';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Try it: "Sort six things into their layers". Each item has a select with the
 * seven OSI layers. Once every item has a layer, the verdict says "All in the
 * right layer" or how many to fix, with the reason for each wrong one.
 */
export function SortIntoLayers() {
  const id = useId();
  const [chosen, setChosen] = useState<(number | null)[]>(() =>
    TRY_ITEMS.map(() => null),
  );
  const verdict = sortVerdict(
    TRY_ITEMS.map((item, i) => ({ item, chosen: chosen[i] ?? null })),
  );
  const done = verdict.unanswered === 0;

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Sort six things into their layers</h3>
      <p>
        For each item, choose the OSI layer where it belongs. When all six have
        a layer, you see how you did and why.
      </p>
      <div className={styles.controls}>
        {TRY_ITEMS.map((item, i) => (
          <div key={item} className={styles.control}>
            <label htmlFor={`${id}-${String(i)}`}>{capital(item)}</label>
            <select
              id={`${id}-${String(i)}`}
              value={chosen[i] === null ? '' : String(chosen[i])}
              onChange={(e) => {
                const value =
                  e.target.value === '' ? null : Number(e.target.value);
                setChosen((prev) => prev.map((c, j) => (j === i ? value : c)));
              }}
            >
              <option value="">Choose a layer</option>
              {OSI_LAYERS.map((l) => (
                <option key={l.number} value={l.number}>
                  {`${String(l.number)}. ${l.name}`}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div
        role="status"
        className={cx(styles.result, done && verdict.allRight && styles.good)}
      >
        {done ? (
          <>
            <p className={styles.verdict}>{verdict.headline}</p>
            {verdict.allRight ? (
              <p>
                Every item is in its right layer. Notice that none of the six
                lives in layer 5 or 6: real protocols rarely sit there.
              </p>
            ) : (
              <ul className={styles.fixes}>
                {verdict.wrong.map((w) => (
                  <li key={w.item}>
                    <strong>{capital(w.item)}</strong> belongs at layer{' '}
                    {w.correct}, {layerName(w.correct)}, not layer {w.chosen},{' '}
                    {layerName(w.chosen)}. {w.why}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className={styles.verdict}>
            {verdict.unanswered === 1
              ? '1 item still needs a layer.'
              : `${String(verdict.unanswered)} items still need a layer.`}
          </p>
        )}
      </div>
      <p className={styles.caveat}>
        Each of these six has one clear home. Some protocols, such as ARP and
        TLS, do not, and the lesson text explains why.
      </p>
    </div>
  );
}
