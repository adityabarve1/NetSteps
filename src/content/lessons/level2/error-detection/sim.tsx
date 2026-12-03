import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { crcCodeword } from '@/netcore/checksum';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import {
  CRC_GENERATOR,
  CRC_SIM_DATA,
  crcSteps,
  differingBits,
  stepSummary,
  type CrcStep,
} from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const CRC_SIM_ID = 'sim-l2-crc-flip';

// Worked out once: the division never changes.
const STEPS: CrcStep[] = crcSteps();
const SENT = crcCodeword(CRC_SIM_DATA, CRC_GENERATOR);
const WIDTH_OF_CHECK = CRC_GENERATOR.length - 1;

type Layout = {
  width: number;
  height: number;
  cell: number;
  perRow: number;
  fontSize: number;
};

const WIDE: Layout = {
  width: 380,
  height: 72,
  cell: 21,
  perRow: 17,
  fontSize: 14,
};
const COMPACT_WIDTH = 220;
// The drawing is shown about 200 to 290 CSS px wide on a phone, so size the
// text for the narrow end.
const NARROWEST_RENDER_PX = 200;
const COMPACT: Layout = {
  width: COMPACT_WIDTH,
  height: 72,
  cell: 22,
  perRow: 9,
  fontSize: Math.max(
    14,
    minSvgFontSize(12, COMPACT_WIDTH, NARROWEST_RENDER_PX),
  ),
};

/** One frame of the simulation. Exported so tests can check it directly. */
export function CrcDiagram({
  step,
  compact = false,
}: {
  step: CrcStep;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const f = L.fontSize;
  const bits = Array.from(step.working);
  const flipped =
    step.verdict === null ? [] : differingBits(SENT, step.working);
  const left = (L.width - Math.min(bits.length, L.perRow) * L.cell) / 2;
  const cellX = (i: number) => left + (i % L.perRow) * L.cell;
  const cellY = (i: number) => 8 + Math.floor(i / L.perRow) * 30;
  const winStart = step.at;
  const winEnd = winStart === null ? -1 : winStart + CRC_GENERATOR.length - 1;
  const checkStart = bits.length - WIDTH_OF_CHECK;

  const label = `Diagram: the working bits are ${step.working}. ${stepSummary(step)}${flipped.length > 0 ? ` Flipped by noise: position ${flipped.join(' and ')}.` : ''}`;

  return (
    <>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${String(L.width)} ${String(L.height)}`}
        role="img"
        aria-label={label}
      >
        {bits.map((bit, i) => (
          <g key={i}>
            <rect
              className={cx(
                styles.cell,
                i >= checkStart && styles.check,
                winStart !== null && i >= winStart && i <= winEnd && styles.win,
                flipped.includes(i) && styles.flip,
              )}
              x={cellX(i)}
              y={cellY(i)}
              width={L.cell - 2}
              height={24}
              rx={3}
            />
            <text
              className={styles.bit}
              fontSize={f}
              x={cellX(i) + (L.cell - 2) / 2}
              y={cellY(i) + 17}
              textAnchor="middle"
            >
              {bit}
            </text>
          </g>
        ))}
        {!compact && winStart !== null
          ? Array.from(CRC_GENERATOR).map((bit, k) => (
              <g key={`g${String(k)}`}>
                <rect
                  className={styles.gen}
                  x={cellX(winStart + k)}
                  y={40}
                  width={L.cell - 2}
                  height={24}
                  rx={3}
                />
                <text
                  className={styles.bit}
                  fontSize={f}
                  x={cellX(winStart + k) + (L.cell - 2) / 2}
                  y={57}
                  textAnchor="middle"
                >
                  {bit}
                </text>
              </g>
            ))
          : null}
      </svg>
      <p className={styles.sum}>{stepSummary(step)}</p>
    </>
  );
}

/**
 * The long division of a CRC, one XOR at a time, then a good codeword and two
 * damaged ones. Reaching the last step finishes it.
 */
export function CrcSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={CRC_SIM_ID}
      label="Simulation: a CRC division, a good codeword and two damaged ones"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <CrcDiagram step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
