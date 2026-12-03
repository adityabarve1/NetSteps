import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { COMPUTER_NAMES, arpSteps, type ArpStep } from './logic';
import { ArpCacheView } from './ArpCacheView';
import { IDS, frameText, tableText, wordFor } from './simText';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const ARP_SIM_ID = 'sim-l2-arp';

// Worked out once: the story never changes.
const STEPS: ArpStep[] = arpSteps();

type Layout = { width: number; height: number; fontSize: number };

const WIDE: Layout = { width: 320, height: 230, fontSize: 13 };
const COMPACT_WIDTH = 220;
const PITCH = 52;
const NARROWEST_RENDER_PX = 200;
const COMPACT: Layout = {
  width: COMPACT_WIDTH,
  height: 4 * PITCH + 8,
  fontSize: Math.max(
    14,
    minSvgFontSize(12, COMPACT_WIDTH, NARROWEST_RENDER_PX),
  ),
};

/** One picture of the simulation. Exported so tests can check it directly. */
export function ArpDiagram({
  step,
  reducedMotion,
  compact = false,
}: {
  step: ArpStep;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const f = L.fontSize;
  const computers = IDS.map((id, i) => ({
    id,
    name: COMPUTER_NAMES[id],
    port: i + 1,
    word: wordFor(step.trace, id),
  }));
  const label = `Diagram: Switch1 with three computers on ports 1 to 3. ${frameText(step.trace)} ${computers
    .map(
      (c) => `${c.name} ${c.word === '' ? `port ${String(c.port)}` : c.word}`,
    )
    .join(', ')}.`;

  const boxes = computers.map(({ id, name, port, word }) => {
    const text = word === '' ? `port ${String(port)}` : word;
    const boxClass = cx(
      styles.box,
      word === 'sends' && styles.sender,
      (word === 'gets it' || word === 'hears it') && styles.receiver,
      word === 'hears nothing' && styles.quiet,
    );
    const live = word === 'sends' || word === 'gets it' || word === 'hears it';
    const lineClass = cx(
      styles.cable,
      live && styles.active,
      live && !reducedMotion && styles.flow,
    );
    if (compact) {
      const y = 8 + port * PITCH;
      return (
        <g key={id}>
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
    const spots = [
      { x: 4, y: 8, fromX: 54, fromY: 52, toX: 120, toY: 88 },
      { x: 216, y: 8, fromX: 266, fromY: 52, toX: 200, toY: 88 },
      { x: 110, y: 178, fromX: 160, fromY: 178, toX: 160, toY: 142 },
    ] as const;
    const s = spots[port - 1] ?? spots[0];
    return (
      <g key={id}>
        <line
          className={lineClass}
          x1={s.fromX}
          y1={s.fromY}
          x2={s.toX}
          y2={s.toY}
        />
        <rect
          className={boxClass}
          x={s.x}
          y={s.y}
          width={100}
          height={44}
          rx={6}
        />
        <text
          className={styles.name}
          fontSize={f}
          x={s.x + 50}
          y={s.y + 18}
          textAnchor="middle"
        >
          {name}
        </text>
        <text
          className={styles.state}
          fontSize={f}
          x={s.x + 50}
          y={s.y + 36}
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
          {frameText(step.trace)} Time: {step.now} s.
        </p>
        <p className={styles.sum}>{tableText(step.table)}</p>
      </div>
      <div className={styles.caches}>
        {IDS.map((id) => (
          <ArpCacheView
            key={id}
            name={COMPUTER_NAMES[id]}
            cache={step.caches[id]}
            now={step.now}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * PC1 asks "who has 192.168.1.20?", gets an answer, and keeps it. Reaching the
 * last step finishes it.
 */
export function ArpSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={ARP_SIM_ID}
      label="Simulation: a computer asks who has an IP address and keeps the answer"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s, { reducedMotion }) => (
        <ArpDiagram step={s} reducedMotion={reducedMotion} compact={compact} />
      )}
      onFinished={markSimFinished}
      stepMs={6000}
    />
  );
}
