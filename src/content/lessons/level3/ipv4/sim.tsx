import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import {
  SIM_ADDRESS,
  addressBits,
  bitsSteps,
  writtenSoFar,
  type BitsStep,
} from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const IPV4_BITS_SIM_ID = 'sim-l3-ipv4-bits';

// Worked out once: the address never changes.
const STEPS: BitsStep[] = bitsSteps(SIM_ADDRESS);
const PARTS = addressBits(SIM_ADDRESS);
const OCTETS = PARTS?.octets ?? [];

const WIDE = { width: 380, height: 86, cell: 10, gap: 12, font: 11 } as const;
const COMPACT_WIDTH = 240;
const COMPACT = {
  width: COMPACT_WIDTH,
  height: 148,
  cell: 20,
  font: Math.max(13, minSvgFontSize(12, COMPACT_WIDTH)),
  decFont: Math.max(16, minSvgFontSize(12, COMPACT_WIDTH)),
} as const;

function describe(step: BitsStep): string {
  const bits = OCTETS.map((o) => o.bits).join(' ');
  return `Diagram: the 32 bits of ${SIM_ADDRESS} in four groups of 8: ${bits}. ${writtenSoFar(step)}`;
}

function WideDiagram({ step }: { step: BitsStep }) {
  const grouped = step.phase !== 'bits';
  const gap = grouped ? WIDE.gap : 0;
  const run = 32 * WIDE.cell + 3 * gap;
  const left = (WIDE.width - run) / 2;
  const groupX = (g: number) => left + g * (8 * WIDE.cell + gap);
  const showDots = step.phase === 'dotted' || step.phase === 'kind';
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(WIDE.width)} ${String(WIDE.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {OCTETS.map((o, g) =>
        Array.from(o.bits).map((bit, k) => {
          const x = groupX(g) + k * WIDE.cell;
          return (
            <g key={`${String(g)}-${String(k)}`}>
              <rect
                className={cx(
                  styles.cell,
                  bit === '1' && styles.one,
                  step.octet === g && styles.win,
                )}
                x={x}
                y={14}
                width={WIDE.cell - 1}
                height={22}
                rx={2}
              />
              <text
                className={styles.bit}
                fontSize={WIDE.font}
                x={x + (WIDE.cell - 1) / 2}
                y={29}
                textAnchor="middle"
              >
                {bit}
              </text>
            </g>
          );
        }),
      )}
      {OCTETS.map((o, g) =>
        g < step.decimals ? (
          <text
            key={`d${String(g)}`}
            className={styles.dec}
            fontSize={18}
            x={groupX(g) + 4 * WIDE.cell}
            y={68}
            textAnchor="middle"
          >
            {o.decimal}
          </text>
        ) : null,
      )}
      {showDots
        ? [0, 1, 2].map((g) => (
            <text
              key={`p${String(g)}`}
              className={styles.dot}
              fontSize={18}
              x={groupX(g) + 8 * WIDE.cell + gap / 2 - 0.5}
              y={68}
              textAnchor="middle"
            >
              .
            </text>
          ))
        : null}
    </svg>
  );
}

function CompactDiagram({ step }: { step: BitsStep }) {
  const rowY = (g: number) => 8 + g * 35;
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(COMPACT.width)} ${String(COMPACT.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {OCTETS.map((o, g) => (
        <g key={g}>
          {Array.from(o.bits).map((bit, k) => (
            <g key={k}>
              <rect
                className={cx(
                  styles.cell,
                  bit === '1' && styles.one,
                  step.octet === g && styles.win,
                )}
                x={6 + k * COMPACT.cell}
                y={rowY(g)}
                width={COMPACT.cell - 1}
                height={26}
                rx={2}
              />
              <text
                className={styles.bit}
                fontSize={COMPACT.font}
                x={6 + k * COMPACT.cell + (COMPACT.cell - 1) / 2}
                y={rowY(g) + 18}
                textAnchor="middle"
              >
                {bit}
              </text>
            </g>
          ))}
          {g < step.decimals ? (
            <text
              className={styles.dec}
              fontSize={COMPACT.decFont}
              x={204}
              y={rowY(g) + 19}
              textAnchor="middle"
            >
              {o.decimal}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function BitsDiagram({
  step,
  compact = false,
}: {
  step: BitsStep;
  compact?: boolean;
}) {
  return (
    <>
      {compact ? <CompactDiagram step={step} /> : <WideDiagram step={step} />}
      <p className={styles.sum}>
        {compact && step.phase === 'bits'
          ? 'On a phone the 32 bits are drawn as four lines of 8. '
          : ''}
        {writtenSoFar(step)}
      </p>
    </>
  );
}

/**
 * One address as 32 bits, then four octets, then four numbers with dots.
 * Reaching the last step finishes it.
 */
export function BitsSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={IPV4_BITS_SIM_ID}
      label="Simulation: an IPv4 address as 32 bits and as four numbers"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <BitsDiagram step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={4800}
    />
  );
}
