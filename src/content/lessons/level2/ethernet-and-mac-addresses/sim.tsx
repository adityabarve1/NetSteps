import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { formatMac } from '@/netcore/mac';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import {
  ADAPTERS,
  deliverySteps,
  describeDestination,
  type DeliveryStep,
} from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const FRAME_DELIVERY_SIM_ID = 'sim-l2-frame-delivery';

// Worked out once: the journey never changes.
const STEPS: DeliveryStep[] = deliverySteps();

type Layout = { width: number; height: number; fontSize: number };

const WIDE: Layout = { width: 380, height: 176, fontSize: 13 };
const COMPACT_WIDTH = 220;
const PITCH = 52;
// The drawing is shown about 200 to 290 CSS px wide on a phone, so size the
// text for the narrow end.
const NARROWEST_RENDER_PX = 200;
const COMPACT: Layout = {
  width: COMPACT_WIDTH,
  height: 4 * PITCH + 8,
  fontSize: Math.max(
    14,
    minSvgFontSize(12, COMPACT_WIDTH, NARROWEST_RENDER_PX),
  ),
};

type Word = 'sends' | 'hears it' | 'accepts' | 'ignores' | '';

function wordFor(step: DeliveryStep, name: string): Word {
  if (step.frame === null) return '';
  if (step.frame.from === name) return 'sends';
  const decision = step.decisions[name];
  if (decision === undefined) return 'hears it';
  return decision === 'accept' ? 'accepts' : 'ignores';
}

function frameText(step: DeliveryStep): string {
  if (step.frame === null) return 'No frame is on the cable.';
  const to = formatMac(step.frame.dst, 'windows');
  return `Frame from ${step.frame.from} to ${to}, ${describeDestination(step.frame.dst)}.`;
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function FrameDeliveryDiagram({
  step,
  reducedMotion,
  compact = false,
}: {
  step: DeliveryStep;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const f = L.fontSize;
  const words = ADAPTERS.map((a) => ({
    name: a.name,
    word: wordFor(step, a.name),
  }));
  const label = `Diagram: four computers on one shared cable. ${frameText(step)} ${words
    .map((w) => (w.word === '' ? w.name : `${w.name} ${w.word}`))
    .join(', ')}.`;
  const flowing = step.frame !== null && !reducedMotion;

  const boxes = words.map(({ name, word }, i) => {
    const boxClass = cx(
      styles.box,
      word === 'sends' && styles.sender,
      word === 'accepts' && styles.accept,
      word === 'ignores' && styles.ignore,
    );
    if (compact) {
      const y = 8 + i * PITCH;
      return (
        <g key={name}>
          <line
            className={styles.stub}
            x1={16}
            y1={y + 21}
            x2={40}
            y2={y + 21}
          />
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
            {word}
          </text>
        </g>
      );
    }
    const x = 10 + i * 92;
    return (
      <g key={name}>
        <line
          className={styles.stub}
          x1={x + 40}
          y1={62}
          x2={x + 40}
          y2={100}
        />
        <rect
          className={boxClass}
          x={x}
          y={100}
          width={80}
          height={60}
          rx={6}
        />
        <text
          className={styles.name}
          fontSize={f}
          x={x + 40}
          y={124}
          textAnchor="middle"
        >
          {name}
        </text>
        <text
          className={styles.state}
          fontSize={f}
          x={x + 40}
          y={146}
          textAnchor="middle"
        >
          {word}
        </text>
      </g>
    );
  });

  return (
    <>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${String(L.width)} ${String(L.height)}`}
        role="img"
        aria-label={label}
      >
        {compact ? (
          <line
            className={cx(styles.bus, flowing && styles.flow)}
            x1={16}
            y1={8}
            x2={16}
            y2={L.height - 8}
          />
        ) : (
          <>
            <line
              className={cx(styles.bus, flowing && styles.flow)}
              x1={10}
              y1={62}
              x2={370}
              y2={62}
            />
            {step.frame === null ? null : (
              <>
                <rect
                  className={styles.frame}
                  x={90}
                  y={10}
                  width={200}
                  height={30}
                  rx={6}
                />
                <text
                  className={styles.frameText}
                  fontSize={f}
                  x={190}
                  y={30}
                  textAnchor="middle"
                >
                  {`Frame from ${step.frame.from}`}
                </text>
              </>
            )}
          </>
        )}
        {boxes}
      </svg>
      <p className={styles.sum}>{frameText(step)}</p>
    </>
  );
}

/**
 * Four adapters share one cable. A unicast, a broadcast and a multicast frame
 * are sent and every adapter decides. Reaching the last step finishes it.
 */
export function FrameDeliverySim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={FRAME_DELIVERY_SIM_ID}
      label="Simulation: four computers share one cable and each decides which frames to keep"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s, { reducedMotion }) => (
        <FrameDeliveryDiagram
          step={s}
          reducedMotion={reducedMotion}
          compact={compact}
        />
      )}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
