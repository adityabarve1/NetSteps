import { useId, useState } from 'react';
import { cx } from '@/lib/cx';
import { maxAppBytes, type TransportKind } from '@/netcore/encapsulation';
import styles from './try.module.css';
import { sizeReport, sizeVerdict } from './logic';

const ROW_NAMES = [
  'Application: your message',
  'Transport',
  'Internet: packet',
  'Link: frame',
] as const;

const percent = (n: number) => `${n.toFixed(1)}%`;

/**
 * Try it: "How big is the frame?". A slider sets the message size, two radios
 * pick TCP or UDP, and the table shows each layer's size at once, with the
 * overhead. The words come from `sizeReport` and `sizeVerdict`.
 */
export function FrameSizeExplorer() {
  const id = useId();
  const [size, setSize] = useState(100);
  const [transport, setTransport] = useState<TransportKind>('tcp');
  const report = sizeReport(size, transport);
  const max = maxAppBytes(transport);
  const verdict = sizeVerdict(report);

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>How big is the frame?</h3>
      <p>
        Move the slider to change the size of your message, and switch between
        TCP and UDP. The table shows how big the data is at each layer, and how
        much of the frame is not your message.
      </p>

      <fieldset className={styles.choices}>
        <legend>Transport protocol</legend>
        {(['tcp', 'udp'] as const).map((t) => (
          <label key={t} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-transport`}
              value={t}
              checked={transport === t}
              onChange={() => {
                setTransport(t);
              }}
            />
            <span>
              {t === 'tcp' ? 'TCP, 20-byte header' : 'UDP, 8-byte header'}
            </span>
          </label>
        ))}
      </fieldset>

      <div className={styles.slider}>
        <label htmlFor={`${id}-size`}>
          Message size: <strong>{report.appBytes} bytes</strong>
        </label>
        <input
          id={`${id}-size`}
          type="range"
          min={0}
          max={max}
          step={1}
          value={report.appBytes}
          onChange={(e) => {
            setSize(Number(e.target.value));
          }}
        />
        <div className={styles.presets}>
          <button
            type="button"
            onClick={() => {
              setSize(1);
            }}
          >
            1 byte
          </button>
          <button
            type="button"
            onClick={() => {
              setSize(100);
            }}
          >
            100 bytes
          </button>
          <button
            type="button"
            onClick={() => {
              setSize(max);
            }}
          >
            Largest that fits
          </button>
        </div>
      </div>

      <div data-prose="">
        <table className={styles.table}>
          <caption>Size at each layer, in bytes</caption>
          <thead>
            <tr>
              <th scope="col">Layer</th>
              <th scope="col">Bytes</th>
              <th scope="col">Added by this layer</th>
            </tr>
          </thead>
          <tbody>
            {report.layers.map((layer, i) => {
              const added =
                layer.headerBytes + layer.trailerBytes + layer.paddingBytes;
              return (
                <tr key={layer.layer}>
                  <th scope="row">{ROW_NAMES[i] ?? layer.layer}</th>
                  <td data-label="Bytes">{layer.totalBytes}</td>
                  <td data-label="Added by this layer">
                    {i === 0
                      ? 'nothing'
                      : `${String(added)}${
                          layer.paddingBytes > 0
                            ? ` (${String(layer.paddingBytes)} of it padding)`
                            : ''
                        }`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        role="status"
        className={cx(
          styles.result,
          verdict.startsWith('Mostly data') && styles.good,
        )}
      >
        <p className={styles.verdict}>{verdict}</p>
        <p>
          The frame is {report.frameBytes} bytes, and{' '}
          {percent(report.overheadPercent)} of it is not your message. On the
          cable, the preamble and the gap bring the total to {report.wireBytes}{' '}
          bytes, and {percent(report.wireSharePercent)} of that is your message.
        </p>
        {report.paddingBytes > 0 ? (
          <p>
            The packet is shorter than 46 bytes, so Ethernet adds{' '}
            {report.paddingBytes} {report.paddingBytes === 1 ? 'byte' : 'bytes'}{' '}
            of padding to reach the smallest legal frame, 64 bytes.
          </p>
        ) : null}
      </div>
      <p className={styles.caveat}>
        In this model one message always fits in one frame, and the headers have
        no options. A real larger message is cut into several segments.
      </p>
    </div>
  );
}
