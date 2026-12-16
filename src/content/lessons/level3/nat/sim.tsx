import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import { NatTable } from './NatTable';
import { TRY_HOSTS, natSteps, type NatStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const NAT_SIM_ID = 'sim-l3-nat-table';

// Worked out once: the example never changes.
const STEPS: NatStep[] = natSteps();

type Actor = 'pc1' | 'pc2' | 'router' | 'server' | null;

const NAMES: Record<Exclude<Actor, null>, string> = {
  pc1: 'PC1',
  pc2: 'PC2',
  router: 'Router',
  server: 'Server',
};

/** Which device acts in a step: the sender, the router, or the server. */
function actor(step: NatStep): Actor {
  const p = step.packet;
  if (step.side === 'router') return 'router';
  if (p === null) return step.side === 'inside' ? null : 'router';
  if (step.side === 'inside') return p.srcIp === TRY_HOSTS.PC2 ? 'pc2' : 'pc1';
  return 'server';
}

const WHERE: Record<NatStep['side'], string> = {
  inside: 'On the inside network',
  router: 'Inside the router',
  outside: 'On the outside network',
};

const flowText = (p: NonNullable<NatStep['packet']>): string =>
  `${p.proto} ${p.srcIp}:${String(p.srcPort)} to ${p.dstIp}:${String(p.dstPort)}`;

function describe(step: NatStep): string {
  const who = actor(step);
  const now =
    who === null
      ? 'No device acts yet.'
      : `${NAMES[who]} is the device acting now.`;
  return `Diagram: PC1 and PC2 on the inside network, the router in the middle and the Server on the outside network. ${now}`;
}

type Box = {
  id: Exclude<Actor, null>;
  x: number;
  y: number;
  w: number;
  h: number;
};

const WIDE = { width: 380, height: 150, font: 13 };
type Layout = Record<Box['id'], Box>;

const WIDE_BOXES: Layout = {
  pc1: { id: 'pc1', x: 8, y: 14, w: 64, h: 36 },
  pc2: { id: 'pc2', x: 8, y: 84, w: 64, h: 36 },
  router: { id: 'router', x: 158, y: 49, w: 64, h: 36 },
  server: { id: 'server', x: 308, y: 49, w: 64, h: 36 },
};
const COMPACT_WIDTH = 240;
const COMPACT_FONT = Math.max(13, minSvgFontSize(12, COMPACT_WIDTH));
const COMPACT = { width: COMPACT_WIDTH, height: 330, font: COMPACT_FONT };
const COMPACT_BOXES: Layout = {
  pc1: { id: 'pc1', x: 10, y: 14, w: 100, h: 40 },
  pc2: { id: 'pc2', x: 130, y: 14, w: 100, h: 40 },
  router: { id: 'router', x: 70, y: 140, w: 100, h: 44 },
  server: { id: 'server', x: 70, y: 262, w: 100, h: 44 },
};

const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function Diagram({
  step,
  boxes,
  size,
  vertical,
}: {
  step: NatStep;
  boxes: Layout;
  size: { width: number; height: number; font: number };
  vertical: boolean;
}) {
  const who = actor(step);
  const at = (id: Box['id']): Box => boxes[id];
  const router = at('router');
  const server = at('server');
  const edge = (from: Box, to: Box) =>
    vertical
      ? { x1: centre(from).x, y1: from.y + from.h, x2: centre(to).x, y2: to.y }
      : to.x > from.x
        ? {
            x1: from.x + from.w,
            y1: centre(from).y,
            x2: to.x,
            y2: centre(to).y,
          }
        : { x1: from.x, y1: centre(from).y, x2: to.x + to.w, y2: centre(to).y };
  const cables: {
    key: string;
    line: ReturnType<typeof edge>;
    active: boolean;
  }[] = [
    {
      key: 'pc1',
      line: edge(at('pc1'), router),
      active: step.side === 'inside' && who === 'pc1',
    },
    {
      key: 'pc2',
      line: edge(at('pc2'), router),
      active: step.side === 'inside' && who === 'pc2',
    },
    {
      key: 'server',
      line: edge(router, server),
      active: step.side === 'outside',
    },
  ];
  let marker: { x: number; y: number } | null = null;
  if (step.packet !== null) {
    const live = cables.find((c) => c.active);
    if (live !== undefined) {
      marker = {
        x: (live.line.x1 + live.line.x2) / 2,
        y: (live.line.y1 + live.line.y2) / 2,
      };
    } else {
      marker = { x: centre(router).x, y: router.y - 12 };
    }
  }
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${String(size.width)} ${String(size.height)}`}
      role="img"
      aria-label={describe(step)}
    >
      {cables.map((c) => (
        <line
          key={c.key}
          className={c.active ? styles.cableActive : styles.cable}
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
      {vertical ? (
        <>
          <text
            className={styles.zone}
            fontSize={size.font}
            x={size.width / 2}
            y={104}
            textAnchor="middle"
          >
            Inside network
          </text>
          <text
            className={styles.zone}
            fontSize={size.font}
            x={size.width / 2}
            y={232}
            textAnchor="middle"
          >
            Outside network
          </text>
        </>
      ) : (
        <>
          <text
            className={styles.zone}
            fontSize={size.font}
            x={40}
            y={144}
            textAnchor="middle"
          >
            Inside
          </text>
          <text
            className={styles.zone}
            fontSize={size.font}
            x={340}
            y={144}
            textAnchor="middle"
          >
            Outside
          </text>
        </>
      )}
    </svg>
  );
}

/** One step of the simulation. Exported so tests can check it directly. */
export function NatStepView({
  step,
  compact = false,
}: {
  step: NatStep;
  compact?: boolean;
}) {
  return (
    <>
      {compact ? (
        <Diagram step={step} boxes={COMPACT_BOXES} size={COMPACT} vertical />
      ) : (
        <Diagram step={step} boxes={WIDE_BOXES} size={WIDE} vertical={false} />
      )}
      <div role="group" aria-label="The packet in this step">
        {step.packet === null ? (
          <p className={styles.none}>No packet is shown in this step.</p>
        ) : (
          <dl className={styles.facts}>
            <dt>Packet</dt>
            <dd>{flowText(step.packet)}</dd>
            <dt>Where</dt>
            <dd>{WHERE[step.side]}</dd>
            {step.dropped === undefined ? null : (
              <>
                <dt>Result</dt>
                <dd className={styles.dropped}>Dropped: {step.dropped}</dd>
              </>
            )}
          </dl>
        )}
      </div>
      <NatTable
        caption="The router's translation table"
        rows={step.table}
        now={step.now}
      />
    </>
  );
}

/**
 * Two computers behind one router, a reply, an unsolicited packet and the
 * timeouts, step by step. Reaching the last step finishes it.
 */
export function NatSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  return (
    <SimPlayer
      id={NAT_SIM_ID}
      label="Simulation: one router translates the connections of two computers"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <NatStepView step={s} compact={compact} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
