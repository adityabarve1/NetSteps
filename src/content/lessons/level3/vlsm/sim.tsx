import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import type { VlsmAllocation } from '@/netcore/vlsm';
import {
  PLAN_EXAMPLE,
  PLAN_PARENT,
  blockBar,
  planSteps,
  type BarBlock,
  type PlanStep,
} from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const VLSM_PLAN_SIM_ID = 'sim-l3-vlsm-plan';

// Worked out once: the plan never changes.
const STEPS: PlanStep[] = planSteps(PLAN_PARENT, PLAN_EXAMPLE);

const WIDE = {
  width: 380,
  height: 84,
  left: 10,
  run: 360,
  y: 20,
  h: 36,
} as const;
const COMPACT_WIDTH = 240;
const COMPACT = {
  width: COMPACT_WIDTH,
  height: 340,
  left: 8,
  run: 224,
  top: 10,
  scale: 320,
  font: Math.max(13, minSvgFontSize(12, COMPACT_WIDTH)),
} as const;

const prefixOf = (b: BarBlock): string => b.cidr.split('/')[1] ?? '';

function describe(blocks: BarBlock[], parent: string): string {
  const parts = blocks.map((b) => `${b.name ?? 'free'} ${b.cidr}`);
  return `Diagram: the addresses of ${parent} from first to last. ${parts.join(', ')}.`;
}

type BarProps = { blocks: BarBlock[]; focus: string | null; parent: string };

function WideBar({ blocks, focus, parent }: BarProps) {
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(WIDE.width)} ${String(WIDE.height)}`}
      role="img"
      aria-label={describe(blocks, parent)}
    >
      {blocks.map((b) => {
        const x = WIDE.left + b.fractionStart * WIDE.run;
        const w = b.fraction * WIDE.run;
        const isFocus = b.name !== null && b.name === focus;
        const cls =
          b.name === null ? styles.free : isFocus ? styles.focus : styles.block;
        return (
          <g key={b.cidr}>
            <rect className={cls} x={x} y={WIDE.y} width={w} height={WIDE.h} />
            {w >= 20 ? (
              <text
                className={isFocus ? styles.nameFocus : styles.name}
                fontSize={12}
                x={x + w / 2}
                y={WIDE.y + 23}
                textAnchor="middle"
              >
                {b.name ?? (w >= 40 ? 'free' : '')}
              </text>
            ) : null}
            {w >= 40 ? (
              <text
                className={styles.note}
                fontSize={12}
                x={x + w / 2}
                y={WIDE.y + WIDE.h + 16}
                textAnchor="middle"
              >
                /{prefixOf(b)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function CompactBar({ blocks, focus, parent }: BarProps) {
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(COMPACT.width)} ${String(COMPACT.height)}`}
      role="img"
      aria-label={describe(blocks, parent)}
    >
      {blocks.map((b) => {
        const y = COMPACT.top + b.fractionStart * COMPACT.scale;
        const h = b.fraction * COMPACT.scale;
        const isFocus = b.name !== null && b.name === focus;
        const cls =
          b.name === null ? styles.free : isFocus ? styles.focus : styles.block;
        return (
          <g key={b.cidr}>
            <rect
              className={cls}
              x={COMPACT.left}
              y={y}
              width={COMPACT.run}
              height={h}
            />
            {h >= 18 ? (
              <text
                className={isFocus ? styles.nameFocus : styles.name}
                fontSize={COMPACT.font}
                x={COMPACT.left + COMPACT.run / 2}
                y={y + h / 2 + COMPACT.font / 3}
                textAnchor="middle"
              >
                {`${b.name ?? 'free'}  /${prefixOf(b)}`}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/** The bar of one step, plus the list that spells out every block in words. */
export function AddressBar({
  allocations,
  parent,
  focus,
  compact = false,
}: {
  allocations: readonly VlsmAllocation[];
  parent: string;
  focus: string | null;
  compact?: boolean;
}) {
  const blocks = blockBar(allocations, parent);
  const props = { blocks, focus, parent };
  return (
    <>
      {compact ? <CompactBar {...props} /> : <WideBar {...props} />}
      <ul className={styles.list} aria-label="Blocks in this step">
        {blocks.map((b) => (
          <li
            key={b.cidr}
            className={
              b.name !== null && b.name === focus ? styles.current : undefined
            }
          >
            <span className={styles.mono}>{b.cidr}</span>:{' '}
            {b.name === null ? 'free' : `subnet ${b.name}`}
          </li>
        ))}
      </ul>
    </>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function PlanFrame({
  step,
  compact = false,
}: {
  step: PlanStep;
  compact?: boolean;
}) {
  return (
    <AddressBar
      allocations={step.allocations}
      parent={PLAN_PARENT}
      focus={step.focus}
      compact={compact}
    />
  );
}

/**
 * The address bar of 192.168.10.0/24 fills block by block, largest first.
 * Reaching the last step finishes it.
 */
export function VlsmPlanSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={VLSM_PLAN_SIM_ID}
      label="Simulation: the address space fills block by block, largest subnet first"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <PlanFrame step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
