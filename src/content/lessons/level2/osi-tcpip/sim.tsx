import { useId, useState } from 'react';
import { cx } from '@/lib/cx';
import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { minSvgFontSize } from '@/sim/svgScale';
import { useCompactLayout } from '@/sim/useCompactLayout';
import styles from './sim.module.css';
import {
  OSI_LAYERS,
  TCPIP_LAYERS,
  chunkAt,
  layerJourney,
  type JourneyStep,
  type LayerInfo,
  type ModelKind,
} from './logic';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const LAYERS_SIM_ID = 'sim-l2-layers';

// Worked out once: the journeys never change.
const JOURNEYS: Record<ModelKind, JourneyStep[]> = {
  osi: layerJourney('osi'),
  tcpip: layerJourney('tcpip'),
};

const LAYERS: Record<ModelKind, readonly LayerInfo[]> = {
  osi: OSI_LAYERS,
  tcpip: TCPIP_LAYERS,
};

type Layout = {
  width: number;
  height: number;
  rowW: number;
  /** Top-left of each stack, and the height the rows share. */
  sender: { x: number; y: number };
  receiver: { x: number; y: number };
  area: number;
  fontSize: number;
};

// Wide: PC1 on the left, PC2 on the right, the cable between the bottom rows.
const WIDE: Layout = {
  width: 380,
  height: 270,
  rowW: 150,
  sender: { x: 10, y: 30 },
  receiver: { x: 220, y: 30 },
  area: 224,
  fontSize: 13,
};

const COMPACT_WIDTH = 220;
// The drawing is shown about 200 to 290 CSS px wide on a phone (the lesson
// card has padding), so size the text for the narrow end.
const NARROWEST_RENDER_PX = 200;

// Compact (a phone): PC1 on top and PC2 below, both with the application at the
// top, and the cable running down the right edge. Text is never smaller than
// 12 CSS pixels, even when the drawing is only 200px wide.
const COMPACT: Layout = {
  width: COMPACT_WIDTH,
  height: 424,
  rowW: 178,
  sender: { x: 8, y: 26 },
  receiver: { x: 8, y: 250 },
  area: 168,
  fontSize: Math.max(
    14,
    minSvgFontSize(12, COMPACT_WIDTH, NARROWEST_RENDER_PX),
  ),
};

type Row = { layer: LayerInfo; x: number; y: number; h: number };

function rowsOf(
  model: ModelKind,
  origin: { x: number; y: number },
  L: Layout,
): Row[] {
  const layers = LAYERS[model];
  const pitch = L.area / layers.length;
  return layers.map((layer, i) => ({
    layer,
    x: origin.x,
    y: origin.y + i * pitch,
    h: pitch - 4,
  }));
}

function rowLabel(model: ModelKind, layer: LayerInfo): string {
  return model === 'osi'
    ? `${String(layer.number)}. ${layer.name}`
    : layer.name;
}

function whereText(model: ModelKind, step: JourneyStep): string {
  if (step.side === 'wire') return 'The signal is crossing the cable.';
  const layer = LAYERS[model].find((l) => l.number === step.layer);
  const computer = step.side === 'sender' ? 'PC1' : 'PC2';
  if (layer === undefined) return `The message is at ${computer}.`;
  return model === 'osi'
    ? `The message is at ${computer}, layer ${String(layer.number)}, ${layer.name}.`
    : `The message is at ${computer}, the ${layer.name} layer.`;
}

/** One frame of the simulation. Exported so tests can check it directly. */
export function LayersDiagram({
  model,
  step,
  reducedMotion,
  compact = false,
}: {
  model: ModelKind;
  step: JourneyStep;
  reducedMotion: boolean;
  compact?: boolean;
}) {
  const L = compact ? COMPACT : WIDE;
  const senderRows = rowsOf(model, L.sender, L);
  const receiverRows = rowsOf(model, L.receiver, L);
  const n = senderRows.length;
  const lastSender = senderRows[n - 1];
  const lastReceiver = receiverRows[n - 1];
  const f = L.fontSize;
  const cableOn = step.side === 'wire';

  const mid = (r: Row | undefined) => (r === undefined ? 0 : r.y + r.h / 2);
  const cable =
    lastSender === undefined || lastReceiver === undefined
      ? ''
      : compact
        ? `M${String(lastSender.x + L.rowW)} ${String(mid(lastSender))} H${String(L.width - 8)} V${String(mid(lastReceiver))} H${String(lastReceiver.x + L.rowW)}`
        : `M${String(lastSender.x + L.rowW)} ${String(mid(lastSender))} H${String(lastReceiver.x)}`;

  const label = `Diagram: two computers, PC1 and PC2, each with a stack of ${String(n)} layers, joined by a cable. ${whereText(model, step)}`;

  function stack(rows: Row[], side: 'sender' | 'receiver', name: string) {
    const active = step.side === side ? step.layer : undefined;
    const first = rows[0];
    return (
      <g>
        <text
          className={styles.pcName}
          fontSize={f}
          x={(first?.x ?? 0) + L.rowW / 2}
          y={(first?.y ?? 0) - 8}
          textAnchor="middle"
        >
          {name}
        </text>
        {rows.map((r) => {
          const on = active === r.layer.number;
          return (
            <g key={r.layer.number}>
              <rect
                className={cx(styles.row, on && styles.rowOn)}
                x={r.x}
                y={r.y}
                width={L.rowW}
                height={r.h}
                rx={6}
              />
              <text
                className={cx(styles.rowText, on && styles.rowTextOn)}
                fontSize={f}
                x={r.x + 10}
                y={r.y + r.h / 2 + f * 0.35}
              >
                {rowLabel(model, r.layer)}
              </text>
              {on ? (
                <text
                  className={styles.hi}
                  fontSize={f}
                  x={r.x + L.rowW - 10}
                  y={r.y + r.h / 2 + f * 0.35}
                  textAnchor="end"
                >
                  Hi
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    );
  }

  return (
    <>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${String(L.width)} ${String(L.height)}`}
        role="img"
        aria-label={label}
      >
        <path
          className={cx(
            styles.cable,
            cableOn && styles.cableOn,
            cableOn && !reducedMotion && styles.flow,
          )}
          d={cable}
        />
        {stack(senderRows, 'sender', 'PC1')}
        {stack(receiverRows, 'receiver', 'PC2')}
      </svg>
      <p className={styles.chunk}>
        Chunk of data now: <strong>{chunkAt(model, step)}</strong>
      </p>
    </>
  );
}

const CHOICES: { model: ModelKind; label: string }[] = [
  { model: 'osi', label: 'OSI, 7 layers' },
  { model: 'tcpip', label: 'TCP/IP, 4 layers' },
];

/**
 * “Hi” goes down the layers of PC1, across the cable and up the layers of PC2.
 * The toggle swaps the model and starts the journey again; reaching the last
 * step of either model finishes the simulation.
 */
export function LayersSim() {
  const { markSimFinished } = useLessonRun();
  const compact = useCompactLayout();
  const [model, setModel] = useState<ModelKind>('osi');
  const name = useId();
  return (
    <div className={styles.wrap}>
      <fieldset className={styles.toggle}>
        <legend>Layer model</legend>
        {CHOICES.map((c) => (
          <label key={c.model} className={styles.choice}>
            <input
              type="radio"
              name={name}
              value={c.model}
              checked={model === c.model}
              onChange={() => {
                setModel(c.model);
              }}
            />
            <span>{c.label}</span>
          </label>
        ))}
      </fieldset>
      <SimPlayer
        key={model}
        id={LAYERS_SIM_ID}
        label="Simulation: a message going down and up the layers"
        steps={JOURNEYS[model]}
        caption={(s) => s.caption}
        render={(s, { reducedMotion }) => (
          <LayersDiagram
            model={model}
            step={s}
            reducedMotion={reducedMotion}
            compact={compact}
          />
        )}
        onFinished={markSimFinished}
        stepMs={4800}
      />
    </div>
  );
}
