import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { formatMac, macForIndex } from '@/netcore/mac';
import type { MacTable } from '@/netcore/switching';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { COMPUTERS, learningSteps, type LearningStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const SWITCH_LEARNING_SIM_ID = 'sim-l2-switch-learning';

// Worked out once: the journey never changes.
const STEPS: LearningStep[] = learningSteps();

type Layout = { width: number; height: number; fontSize: number };

const WIDE: Layout = { width: 320, height: 230, fontSize: 13 };
const COMPACT_WIDTH = 220;
const PITCH = 52;
// The drawing is shown about 200 to 290 CSS px wide on a phone, so size the
// text for the narrow end.
const NARROWEST_RENDER_PX = 200;
const COMPACT: Layout = {
  width: COMPACT_WIDTH,
  height: 5 * PITCH + 8,
  fontSize: Math.max(
    14,
    minSvgFontSize(12, COMPACT_WIDTH, NARROWEST_RENDER_PX),
  ),
};

type Word = 'sends' | 'gets it' | 'hears nothing' | '';

function wordFor(step: LearningStep, port: number): Word {
  if (step.frame === null || step.decision === null) return '';
  if (step.frame.from === `PC${String(port)}`) return 'sends';
  return step.decision.ports.includes(port) ? 'gets it' : 'hears nothing';
}

function namesOf(ports: readonly number[]): string {
  const names = ports.map((p) => `PC${String(p)}`);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;
}

function frameText(step: LearningStep): string {
  if (step.frame === null || step.decision === null) {
    return 'No frame is being sent.';
  }
  const to =
    step.frame.to === 'broadcast' ? 'everyone (broadcast)' : step.frame.to;
  const verb = step.decision.action === 'flood' ? 'floods it' : 'forwards it';
  return `Frame from ${step.frame.from} to ${to}. Switch1 ${verb} to ${namesOf(step.decision.ports)}.`;
}

/** The switch's table, written out as a real table. */
export function MacTableView({ table, now }: { table: MacTable; now: number }) {
  if (table.length === 0) {
    return <p className={styles.empty}>Switch1&rsquo;s MAC table is empty.</p>;
  }
  return (
    <table className={styles.table}>
      <caption>Switch1&rsquo;s MAC table</caption>
      <thead>
        <tr>
          <th scope="col">Port</th>
          <th scope="col">MAC address</th>
          <th scope="col">Device</th>
          <th scope="col">Age (s)</th>
        </tr>
      </thead>
      <tbody>
        {table.map((e) => {
          const at = COMPUTERS.findIndex(
            (_, i) => macForIndex(i + 1) === e.mac,
          );
          return (
            <tr key={e.mac}>
              <td data-label="Port">{e.port}</td>
              <td data-label="MAC address" className={styles.mac}>
                {formatMac(e.mac, 'windows')}
              </td>
              <td data-label="Device">{COMPUTERS[at] ?? '?'}</td>
              <td data-label="Age (s)">{now - e.learnedAt}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function SwitchDiagram({
  step,
  reducedMotion,
  compact = false,
}: {
  step: LearningStep;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const f = L.fontSize;
  const ports = COMPUTERS.map((name, i) => ({
    name,
    port: i + 1,
    word: wordFor(step, i + 1),
  }));
  const label = `Diagram: Switch1 with four computers on ports 1 to 4. ${frameText(step)} ${ports
    .map(
      (p) => `${p.name} ${p.word === '' ? `port ${String(p.port)}` : p.word}`,
    )
    .join(', ')}.`;

  const boxes = ports.map(({ name, port, word }) => {
    const text = word === '' ? `port ${String(port)}` : word;
    const boxClass = cx(
      styles.box,
      word === 'sends' && styles.sender,
      word === 'gets it' && styles.receiver,
      word === 'hears nothing' && styles.quiet,
    );
    const lineClass = cx(
      styles.cable,
      (word === 'sends' || word === 'gets it') && styles.active,
      (word === 'sends' || word === 'gets it') && !reducedMotion && styles.flow,
    );
    if (compact) {
      const y = 8 + port * PITCH;
      return (
        <g key={name}>
          <line className={lineClass} x1={16} y1={y + 21} x2={40} y2={y + 21} />
          <rect
            className={boxClass}
            x={40}
            y={y}
            width={172}
            height={42}
            rx={6}
          />
          <text
            className={styles.name}
            fontSize={f}
            x={50}
            y={y + 21 + f * 0.35}
          >
            {name}
          </text>
          <text
            className={styles.state}
            fontSize={f}
            x={202}
            y={y + 21 + f * 0.35}
            textAnchor="end"
          >
            {text}
          </text>
        </g>
      );
    }
    const left = port % 2 === 1;
    const top = port <= 2;
    const x = left ? 4 : 216;
    const y = top ? 8 : 178;
    const fromX = x + 50;
    const fromY = top ? y + 44 : y;
    const toX = left ? 120 : 200;
    const toY = top ? 88 : 142;
    return (
      <g key={name}>
        <line className={lineClass} x1={fromX} y1={fromY} x2={toX} y2={toY} />
        <rect className={boxClass} x={x} y={y} width={100} height={44} rx={6} />
        <text
          className={styles.name}
          fontSize={f}
          x={x + 50}
          y={y + 18}
          textAnchor="middle"
        >
          {name}
        </text>
        <text
          className={styles.state}
          fontSize={f}
          x={x + 50}
          y={y + 36}
          textAnchor="middle"
        >
          {text}
        </text>
      </g>
    );
  });

  return (
    <div className={styles.layout}>
      <div>
        <svg
          className={cx(styles.svg, compact && styles.svgCompact)}
          viewBox={`0 0 ${String(L.width)} ${String(L.height)}`}
          role="img"
          aria-label={label}
        >
          {boxes}
          {compact ? (
            <>
              <rect
                className={styles.switchBox}
                x={40}
                y={8}
                width={172}
                height={42}
                rx={6}
              />
              <text
                className={styles.name}
                fontSize={f}
                x={126}
                y={29 + f * 0.35}
                textAnchor="middle"
              >
                Switch1
              </text>
              <line
                className={styles.cable}
                x1={16}
                y1={29}
                x2={16}
                y2={L.height - 31}
              />
              <line className={styles.cable} x1={16} y1={29} x2={40} y2={29} />
            </>
          ) : (
            <>
              <rect
                className={styles.switchBox}
                x={110}
                y={88}
                width={100}
                height={54}
                rx={6}
              />
              <text
                className={styles.name}
                fontSize={f}
                x={160}
                y={120}
                textAnchor="middle"
              >
                Switch1
              </text>
            </>
          )}
        </svg>
        <p className={styles.sum}>
          {frameText(step)} Time: {step.now} s.
        </p>
      </div>
      <MacTableView table={step.table} now={step.now} />
    </div>
  );
}

/**
 * Switch1 with four computers. It learns, forwards, floods and forgets, one
 * frame at a time. Reaching the last step finishes it.
 */
export function SwitchLearningSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={SWITCH_LEARNING_SIM_ID}
      label="Simulation: a switch learns which computer is on which port"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s, { reducedMotion }) => (
        <SwitchDiagram
          step={s}
          reducedMotion={reducedMotion}
          compact={compact}
        />
      )}
      onFinished={markSimFinished}
      stepMs={6000}
    />
  );
}
