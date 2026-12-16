import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { TARGET, TRACE_NAMES } from './labNet';
import lesson from './lesson.module.css';
import { traceSimSteps, type TraceSimStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const TRACE_SIM_ID = 'sim-l3-traceroute';

// Worked out once: the trace never changes.
const STEPS: TraceSimStep[] = traceSimSteps();
const DEVICES = ['pc1', 'r1', 'r2', 'pc2'] as const;

const WIDE = { width: 380, height: 100, box: 64, h: 40, y: 30, font: 13 };
const COMPACT_WIDTH = 240;
const COMPACT = {
  width: COMPACT_WIDTH,
  height: 330,
  box: 120,
  h: 44,
  gap: 98,
  top: 20,
  font: Math.max(13, minSvgFontSize(12, COMPACT_WIDTH)),
};

const nameOf = (id: string): string => TRACE_NAMES[id] ?? id;

/** The cable the probe or the answer is on: the one that leads into the device where the probe ended. */
function linkOf(step: TraceSimStep): number | null {
  if (step.diedAt === null) return null;
  const i = DEVICES.findIndex((d) => d === step.diedAt);
  return i < 1 ? null : i - 1;
}

function describe(step: TraceSimStep): string {
  const link = linkOf(step);
  const where =
    link === null
      ? ''
      : ` ${step.phase === 'back' ? 'An answer' : 'A probe'} is on cable ${String(link + 1)}.`;
  const focus = step.diedAt === null ? 'PC1' : nameOf(step.diedAt);
  return `Diagram: PC1, R1, R2 and PC2 joined by three cables.${where} ${focus} is the device acting now.`;
}

function WideDiagram({ step }: { step: TraceSimStep }) {
  const x = (i: number) => 8 + i * 118;
  const link = linkOf(step);
  const focusId = step.diedAt ?? 'pc1';
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(WIDE.width)} ${String(WIDE.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          className={link === i ? styles.cableActive : styles.cable}
          x1={x(i) + WIDE.box}
          x2={x(i + 1)}
          y1={WIDE.y + WIDE.h / 2}
          y2={WIDE.y + WIDE.h / 2}
        />
      ))}
      {link === null ? null : (
        <circle
          className={step.phase === 'back' ? styles.markerBack : styles.marker}
          cx={(x(link) + WIDE.box + x(link + 1)) / 2}
          cy={WIDE.y + WIDE.h / 2}
          r={9}
        />
      )}
      {DEVICES.map((id, i) => {
        const focus = id === focusId;
        return (
          <g key={id}>
            <rect
              className={focus ? styles.deviceFocus : styles.device}
              x={x(i)}
              y={WIDE.y}
              width={WIDE.box}
              height={WIDE.h}
              rx={6}
            />
            <text
              className={focus ? styles.nameFocus : styles.name}
              fontSize={WIDE.font}
              x={x(i) + WIDE.box / 2}
              y={WIDE.y + WIDE.h / 2 + 5}
              textAnchor="middle"
            >
              {nameOf(id)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CompactDiagram({ step }: { step: TraceSimStep }) {
  const x = (COMPACT.width - COMPACT.box) / 2;
  const y = (i: number) => COMPACT.top + i * COMPACT.gap;
  const cx = COMPACT.width / 2;
  const link = linkOf(step);
  const focusId = step.diedAt ?? 'pc1';
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(COMPACT.width)} ${String(COMPACT.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          className={link === i ? styles.cableActive : styles.cable}
          x1={cx}
          x2={cx}
          y1={y(i) + COMPACT.h}
          y2={y(i + 1)}
        />
      ))}
      {link === null ? null : (
        <circle
          className={step.phase === 'back' ? styles.markerBack : styles.marker}
          cx={cx}
          cy={(y(link) + COMPACT.h + y(link + 1)) / 2}
          r={9}
        />
      )}
      {DEVICES.map((id, i) => {
        const focus = id === focusId;
        return (
          <g key={id}>
            <rect
              className={focus ? styles.deviceFocus : styles.device}
              x={x}
              y={y(i)}
              width={COMPACT.box}
              height={COMPACT.h}
              rx={6}
            />
            <text
              className={focus ? styles.nameFocus : styles.name}
              fontSize={COMPACT.font}
              x={cx}
              y={y(i) + COMPACT.h / 2 + COMPACT.font / 3}
              textAnchor="middle"
            >
              {nameOf(id)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** PC1's table so far, as the real tool would print it, one row per answer. */
function RowsSoFar({ step }: { step: TraceSimStep }) {
  if (step.rows.length === 0) {
    return <p className={styles.none}>PC1&rsquo;s table has no rows yet.</p>;
  }
  return (
    <div data-prose="">
      <table className={lesson.table}>
        <caption>PC1&rsquo;s traceroute table to {TARGET}</caption>
        <thead>
          <tr>
            <th scope="col">Row (TTL)</th>
            <th scope="col">Address that answered</th>
            <th scope="col">Time</th>
          </tr>
        </thead>
        <tbody>
          {step.rows.map((r) => {
            const [n, address, time] = r.split('  ');
            return (
              <tr key={n}>
                <th scope="row">{n}</th>
                <td data-label="Address that answered" className={lesson.mono}>
                  {address}
                </td>
                <td data-label="Time">{time}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function TraceView({
  step,
  compact = false,
}: {
  step: TraceSimStep;
  compact?: boolean;
}) {
  return (
    <>
      {compact ? <CompactDiagram step={step} /> : <WideDiagram step={step} />}
      {step.ttl === null ? null : (
        <p className={styles.badge}>
          Probe TTL: <strong>{step.ttl}</strong>
        </p>
      )}
      <RowsSoFar step={step} />
    </>
  );
}

/**
 * A traceroute from PC1 to PC2: three probes with TTL 1, 2 and 3. Reaching
 * the last step finishes it.
 */
export function TraceSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={TRACE_SIM_ID}
      label="Simulation: traceroute sends probes with a growing TTL and each router that drops one reports itself"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <TraceView step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
