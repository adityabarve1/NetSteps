import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import {
  SLIDER_ADDRESS,
  bitColumns,
  sliderSteps,
  type SliderStep,
} from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const PREFIX_SLIDER_SIM_ID = 'sim-l3-prefix-slider';

// Worked out once: the address and the prefixes never change.
const STEPS: SliderStep[] = sliderSteps();

const WIDE = { width: 380, height: 78, cell: 10, gap: 8, font: 11 } as const;
const COMPACT_WIDTH = 240;
const COMPACT = {
  width: COMPACT_WIDTH,
  height: 140,
  cell: 20,
  font: Math.max(13, minSvgFontSize(12, COMPACT_WIDTH)),
} as const;

function describe(step: SliderStep): string {
  const { prefix, mask, info } = step.state;
  return `Diagram: the 32 bits of ${SLIDER_ADDRESS}. The first ${String(prefix)} are the network part and the last ${String(32 - prefix)} are the host part. Mask ${mask}, ${String(info.usableHosts)} usable hosts.`;
}

function bitOf(step: SliderStep, i: number): string {
  return (step.state.networkBits + step.state.hostBits)[i] ?? '0';
}

function WideDiagram({ step }: { step: SliderStep }) {
  const columns = bitColumns(step.state.prefix);
  const prefix = step.state.prefix;
  const run = 32 * WIDE.cell + 3 * WIDE.gap;
  const left = (WIDE.width - run) / 2;
  const xOf = (i: number) =>
    left + i * WIDE.cell + Math.floor(i / 8) * WIDE.gap;
  const netWidth = prefix * WIDE.cell;
  const hostWidth = (32 - prefix) * WIDE.cell;
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(WIDE.width)} ${String(WIDE.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {prefix > 0 ? (
        <text
          className={styles.label}
          fontSize={12}
          x={(xOf(0) + xOf(prefix - 1) + WIDE.cell) / 2}
          y={16}
          textAnchor="middle"
        >
          {netWidth >= 70 ? 'network part' : 'network'}
        </text>
      ) : null}
      {prefix < 32 ? (
        <text
          className={styles.label}
          fontSize={12}
          x={(xOf(prefix) + xOf(31) + WIDE.cell) / 2}
          y={16}
          textAnchor="middle"
        >
          {hostWidth >= 70 ? 'host part' : 'host'}
        </text>
      ) : null}
      {columns.map((col, i) => (
        <g key={i}>
          <rect
            className={col === 'network' ? styles.net : styles.host}
            x={xOf(i)}
            y={24}
            width={WIDE.cell - 1}
            height={24}
            rx={2}
          />
          <text
            className={styles.bit}
            fontSize={WIDE.font}
            x={xOf(i) + (WIDE.cell - 1) / 2}
            y={40}
            textAnchor="middle"
          >
            {bitOf(step, i)}
          </text>
        </g>
      ))}
      <text
        className={styles.label}
        fontSize={14}
        x={WIDE.width / 2}
        y={70}
        textAnchor="middle"
      >
        {`/${String(prefix)}  mask ${step.state.mask}`}
      </text>
    </svg>
  );
}

function CompactDiagram({ step }: { step: SliderStep }) {
  const columns = bitColumns(step.state.prefix);
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(COMPACT.width)} ${String(COMPACT.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {columns.map((col, i) => {
        const x = 40 + (i % 8) * COMPACT.cell;
        const y = 6 + Math.floor(i / 8) * 34;
        return (
          <g key={i}>
            <rect
              className={col === 'network' ? styles.net : styles.host}
              x={x}
              y={y}
              width={COMPACT.cell - 1}
              height={28}
              rx={2}
            />
            <text
              className={styles.bit}
              fontSize={COMPACT.font}
              x={x + (COMPACT.cell - 1) / 2}
              y={y + 19}
              textAnchor="middle"
            >
              {bitOf(step, i)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function PrefixDiagram({
  step,
  compact = false,
}: {
  step: SliderStep;
  compact?: boolean;
}) {
  const { prefix, mask } = step.state;
  return (
    <>
      {compact ? <CompactDiagram step={step} /> : <WideDiagram step={step} />}
      <p className={styles.sum}>
        {compact ? `/${String(prefix)}, mask ${mask}. ` : ''}
        Network part: the first {prefix} bits. Host part: the last {32 - prefix}{' '}
        bits.
      </p>
    </>
  );
}

/**
 * The line between the network part and the host part moves along 32 bits.
 * Reaching the last step finishes it.
 */
export function PrefixSliderSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={PREFIX_SLIDER_SIM_ID}
      label="Simulation: the prefix slider moves the line between network bits and host bits"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <PrefixDiagram step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={4800}
    />
  );
}
