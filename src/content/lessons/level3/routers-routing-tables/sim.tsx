import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { HOP_NAMES } from './labNet';
import { hopSteps, type HopStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const HOP_SIM_ID = 'sim-l3-hop-by-hop';

// Worked out once: the trip never changes.
const STEPS: HopStep[] = hopSteps();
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

const nameOf = (id: string): string => HOP_NAMES[id] ?? id;

function describe(step: HopStep): string {
  const where =
    step.link === null ? '' : ` A frame is on cable ${String(step.link + 1)}.`;
  return `Diagram: PC1, R1, R2 and PC2 joined by three cables.${where} ${nameOf(step.focus)} is the device acting now.`;
}

function WideDiagram({ step }: { step: HopStep }) {
  const x = (i: number) => 8 + i * 118;
  const mid = (i: number) => x(i) + WIDE.box / 2;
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
          className={step.link === i ? styles.cableActive : styles.cable}
          x1={x(i) + WIDE.box}
          x2={x(i + 1)}
          y1={WIDE.y + WIDE.h / 2}
          y2={WIDE.y + WIDE.h / 2}
        />
      ))}
      {step.link === null ? null : (
        <circle
          className={styles.marker}
          cx={(x(step.link) + WIDE.box + x(step.link + 1)) / 2}
          cy={WIDE.y + WIDE.h / 2}
          r={9}
        />
      )}
      {DEVICES.map((id, i) => {
        const focus = id === step.focus;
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
              x={mid(i)}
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

function CompactDiagram({ step }: { step: HopStep }) {
  const x = (COMPACT.width - COMPACT.box) / 2;
  const y = (i: number) => COMPACT.top + i * COMPACT.gap;
  const cx = COMPACT.width / 2;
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
          className={step.link === i ? styles.cableActive : styles.cable}
          x1={cx}
          x2={cx}
          y1={y(i) + COMPACT.h}
          y2={y(i + 1)}
        />
      ))}
      {step.link === null ? null : (
        <circle
          className={styles.marker}
          cx={cx}
          cy={(y(step.link) + COMPACT.h + y(step.link + 1)) / 2}
          r={9}
        />
      )}
      {DEVICES.map((id, i) => {
        const focus = id === step.focus;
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

/** What is on the cable, in words: the MAC pair, the IP pair and the TTL. */
function FrameFacts({ step }: { step: HopStep }) {
  const f = step.frame;
  if (f === null) {
    return <p className={styles.none}>No frame is on a cable in this step.</p>;
  }
  return (
    <div role="group" aria-label="The frame on the cable">
      <dl className={styles.facts}>
        <dt>MAC pair</dt>
        <dd>
          {f.srcMac} to {f.dstMac}
        </dd>
        <dt>IP pair</dt>
        <dd>
          {f.srcIp} to {f.dstIp}
        </dd>
        <dt>TTL</dt>
        <dd>{f.ttl}</dd>
      </dl>
    </div>
  );
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function HopFrameView({
  step,
  compact = false,
}: {
  step: HopStep;
  compact?: boolean;
}) {
  return (
    <>
      {compact ? <CompactDiagram step={step} /> : <WideDiagram step={step} />}
      <FrameFacts step={step} />
    </>
  );
}

/**
 * One echo request from PC1 to PC2 and its reply, hop by hop. Reaching the
 * last step finishes it.
 */
export function HopSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={HOP_SIM_ID}
      label="Simulation: one packet crosses two routers, and the frame changes at each hop"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <HopFrameView step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
