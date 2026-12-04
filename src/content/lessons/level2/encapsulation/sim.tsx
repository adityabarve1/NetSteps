import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { cellsOf, type Cell } from './cells';
import { encapsulationSteps, type EncapsulationStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const ENCAPSULATION_SIM_ID = 'sim-l2-encapsulation';

/** The message the simulation follows: 100 bytes over TCP. */
export const SIM_APP_BYTES = 100;

// Worked out once: the journey never changes.
const STEPS: EncapsulationStep[] = encapsulationSteps(SIM_APP_BYTES, 'tcp');

type Layout = {
  width: number;
  height: number;
  fontSize: number;
  /** Width of each kind of box, in drawing units. */
  cellW: Record<string, number>;
  /** Show the byte count inside the box. */
  withBytes: boolean;
};

const PITCH = 64;
const CELL_H = 34;
const LEFT = 8;

const WIDE: Layout = {
  width: 380,
  height: 4 * PITCH + 8,
  fontSize: 13,
  cellW: { eth: 56, ip: 62, transport: 52, data: 76, pad: 52, fcs: 52 },
  withBytes: true,
};

const COMPACT_WIDTH = 220;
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
  cellW: { eth: 34, ip: 26, transport: 32, data: 44, pad: 32, fcs: 34 },
  withBytes: false,
};

const LAYER_TITLES = [
  'Application: data',
  'Transport',
  'Internet: packet',
  'Link: frame',
] as const;

function titleOf(step: EncapsulationStep, index: number): string {
  const layer = step.layers[index];
  if (layer === undefined) return '';
  const name =
    index === 1
      ? `Transport: ${layer.pdu}`
      : (LAYER_TITLES[index] ?? layer.layer);
  return `${name}, ${String(layer.totalBytes)} bytes`;
}

function whereText(step: EncapsulationStep): string {
  const layer = step.layers[step.showing - 1];
  const chunk = layer === undefined ? 'data' : layer.pdu;
  const size = layer === undefined ? 0 : layer.totalBytes;
  const bytes = `${String(size)} bytes`;
  if (step.side === 'wire') {
    return `The ${chunk} of ${bytes} is crossing the cable.`;
  }
  const computer = step.side === 'sender' ? 'PC1' : 'PC2';
  return `At ${computer} the message is now a ${chunk} of ${bytes}.`;
}

function sumText(cells: Cell[]): string {
  const total = cells.reduce((n, c) => n + c.bytes, 0);
  const parts = cells.map((c) => `${c.name} ${String(c.bytes)}`).join(' + ');
  return `${parts} = ${String(total)} bytes`;
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function EncapsulationDiagram({
  step,
  reducedMotion,
  compact = false,
}: {
  step: EncapsulationStep;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const f = L.fontSize;
  const current = step.showing - 1;
  const label = `Diagram: four rows, one for each layer, showing the message with the headers added so far. ${whereText(step)}`;

  const rows = [0, 1, 2, 3].map((index) => {
    const y = 8 + index * PITCH;
    const present = index < step.showing;
    const title = present
      ? titleOf(step, index)
      : `${(LAYER_TITLES[index] ?? '').split(':')[0] ?? ''}: ${step.side === 'receiver' ? 'removed' : 'not added yet'}`;
    const cells = present ? cellsOf(step.layers, index) : [];
    let x = LEFT;
    return (
      <g key={index}>
        <text
          className={cx(styles.title, !present && styles.titleOff)}
          fontSize={f}
          x={LEFT}
          y={y + f}
        >
          {title}
        </text>
        {present ? (
          cells.map((c) => {
            const w = L.cellW[c.key] ?? 40;
            const cx0 = x;
            x += w;
            const on = index === current;
            return (
              <g key={c.key}>
                <rect
                  className={cx(
                    styles.cell,
                    styles[c.kind],
                    on && styles.cellOn,
                    on && step.side === 'wire' && !reducedMotion && styles.flow,
                  )}
                  x={cx0}
                  y={y + f + 6}
                  width={w}
                  height={CELL_H}
                />
                <text
                  className={styles.cellText}
                  fontSize={f}
                  x={cx0 + w / 2}
                  y={y + f + 6 + CELL_H / 2 + f * 0.35}
                  textAnchor="middle"
                >
                  {L.withBytes
                    ? `${c.short} ${String(c.bytes)}`
                    : compact
                      ? c.tiny
                      : c.short}
                </text>
              </g>
            );
          })
        ) : (
          <rect
            className={styles.ghost}
            x={LEFT}
            y={y + f + 6}
            width={L.width - 2 * LEFT}
            height={CELL_H}
          />
        )}
      </g>
    );
  });

  const currentCells = cellsOf(step.layers, current);
  return (
    <>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${String(L.width)} ${String(L.height)}`}
        role="img"
        aria-label={label}
      >
        {rows}
      </svg>
      <p className={styles.sum}>
        <strong>{whereText(step)}</strong> {sumText(currentCells)}.
      </p>
    </>
  );
}

/**
 * A 100-byte message is wrapped by PC1, crosses the cable and is unwrapped by
 * PC2. Reaching the last step finishes the simulation.
 */
export function EncapsulationSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={ENCAPSULATION_SIM_ID}
      label="Simulation: wrapping a message in headers and unwrapping it"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s, { reducedMotion }) => (
        <EncapsulationDiagram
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
