import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { doraSteps, type DoraMessage, type DoraStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const DORA_SIM_ID = 'sim-l3-dora';

// Worked out once: the example never changes.
const STEPS: DoraStep[] = doraSteps();

type Actor = 'pc1' | 'switch' | 'r1';
const NAMES: Record<Actor, string> = {
  pc1: 'PC1',
  switch: 'Switch1',
  r1: 'R1',
};
const MESSAGE_NAMES: Record<DoraMessage, string> = {
  discover: 'DHCPDISCOVER',
  offer: 'DHCPOFFER',
  request: 'DHCPREQUEST',
  ack: 'DHCPACK',
};

/** Who sends in a step: the client for Discover and Request, the server for Offer and Ack. */
function sender(step: DoraStep): Actor | null {
  if (step.message === 'discover' || step.message === 'request') return 'pc1';
  if (step.message === 'offer' || step.message === 'ack') return 'r1';
  return step.client.ip === null ? null : 'pc1';
}

const isBroadcast = (step: DoraStep): boolean =>
  step.frame?.dstMac === 'ff:ff:ff:ff:ff:ff';

function describe(step: DoraStep): string {
  const who = sender(step);
  const now =
    who === null
      ? 'No device acts yet.'
      : `${NAMES[who]} is the device acting now.`;
  return `Diagram: PC1 and R1 joined through Switch1. ${now}`;
}

type Box = { id: Actor; x: number; y: number; w: number; h: number };
type Layout = Record<Actor, Box>;

const WIDE = { width: 380, height: 110, font: 13 };
const WIDE_BOXES: Layout = {
  pc1: { id: 'pc1', x: 8, y: 34, w: 64, h: 40 },
  switch: { id: 'switch', x: 148, y: 34, w: 84, h: 40 },
  r1: { id: 'r1', x: 308, y: 34, w: 64, h: 40 },
};
const COMPACT_WIDTH = 240;
const COMPACT = {
  width: COMPACT_WIDTH,
  height: 300,
  font: Math.max(13, minSvgFontSize(12, COMPACT_WIDTH)),
};
const COMPACT_BOXES: Layout = {
  pc1: { id: 'pc1', x: 60, y: 14, w: 120, h: 44 },
  switch: { id: 'switch', x: 60, y: 126, w: 120, h: 44 },
  r1: { id: 'r1', x: 60, y: 238, w: 120, h: 44 },
};

const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function Diagram({
  step,
  boxes,
  size,
  vertical,
}: {
  step: DoraStep;
  boxes: Layout;
  size: { width: number; height: number; font: number };
  vertical: boolean;
}) {
  const who = sender(step);
  const edge = (from: Box, to: Box) =>
    vertical
      ? { x1: centre(from).x, y1: from.y + from.h, x2: centre(to).x, y2: to.y }
      : {
          x1: from.x + from.w,
          y1: centre(from).y,
          x2: to.x,
          y2: centre(to).y,
        };
  const cables = [
    { key: 'pc1', line: edge(boxes.pc1, boxes.switch) },
    { key: 'r1', line: edge(boxes.switch, boxes.r1) },
  ];
  // The message is drawn on the cable next to the device that sends it.
  const onCable = step.frame === null ? null : who === 'r1' ? 1 : 0;
  const marker =
    onCable === null
      ? null
      : {
          x:
            ((cables[onCable]?.line.x1 ?? 0) +
              (cables[onCable]?.line.x2 ?? 0)) /
            2,
          y:
            ((cables[onCable]?.line.y1 ?? 0) +
              (cables[onCable]?.line.y2 ?? 0)) /
            2,
        };
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(size.width)} ${String(size.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {cables.map((c, i) => (
        <line
          key={c.key}
          className={onCable === i ? styles.cableActive : styles.cable}
          {...c.line}
        />
      ))}
      {marker === null ? null : (
        <circle className={styles.marker} cx={marker.x} cy={marker.y} r={9} />
      )}
      {Object.values(boxes).map((b) => (
        <g key={b.id}>
          <rect
            className={who === b.id ? styles.deviceFocus : styles.device}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={6}
          />
          <text
            className={who === b.id ? styles.nameFocus : styles.name}
            fontSize={size.font}
            x={centre(b).x}
            y={centre(b).y + size.font / 3}
            textAnchor="middle"
          >
            {NAMES[b.id]}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** One step of the simulation. Exported so tests can check it directly. */
export function DoraStepView({
  step,
  compact = false,
}: {
  step: DoraStep;
  compact?: boolean;
}) {
  const f = step.frame;
  return (
    <>
      {compact ? (
        <Diagram step={step} boxes={COMPACT_BOXES} size={COMPACT} vertical />
      ) : (
        <Diagram step={step} boxes={WIDE_BOXES} size={WIDE} vertical={false} />
      )}
      <div role="group" aria-label="The message in this step">
        {f === null || step.message === null ? (
          <p className={styles.none}>No message is shown in this step.</p>
        ) : (
          <dl className={styles.facts}>
            <dt>Message</dt>
            <dd>{MESSAGE_NAMES[step.message]}</dd>
            <dt>Frame</dt>
            <dd>
              {f.srcMac} to {f.dstMac}
              {isBroadcast(step) ? ' (broadcast)' : ' (unicast)'}
            </dd>
            <dt>Packet</dt>
            <dd>
              {f.srcIp} to {f.dstIp}, UDP port{' '}
              {step.message === 'discover' || step.message === 'request'
                ? '68 to 67'
                : '67 to 68'}
            </dd>
            {step.fields.map((x) => (
              <div key={x.label} className={styles.pair}>
                <dt>{x.label}</dt>
                <dd>{x.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <dl className={[styles.facts, styles.state].join(' ')}>
        <dt>PC1</dt>
        <dd>{step.client.note}</dd>
        <dt>R1&rsquo;s lease table</dt>
        <dd>{step.server.binding ?? 'empty'}</dd>
      </dl>
    </>
  );
}

/**
 * The four DHCP messages of a new computer, step by step. Reaching the last
 * step finishes it.
 */
export function DoraSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={DORA_SIM_ID}
      label="Simulation: a new computer gets an address from DHCP"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <DoraStepView step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
