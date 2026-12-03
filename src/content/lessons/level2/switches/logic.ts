// Pure logic for lesson 2.4 "Switches". No React. Every table here comes from
// the shared learning-switch model (`switchFrame`); nothing is typed in by hand.
import { BROADCAST_MAC, macForIndex, preview } from '@/netcore/mac';
import {
  ageMacTable,
  flushPort,
  MAC_AGING_SECONDS,
  switchFrame,
  type MacTable,
  type SwitchDecision,
} from '@/netcore/switching';

/** Switch1 in the simulation and the try-it has four ports. */
export const PORT_COUNT = 4;
const PORTS: readonly number[] = [1, 2, 3, 4];

/** PC1 to PC4 sit on ports 1 to 4. A name is also its port number. */
export const COMPUTERS = ['PC1', 'PC2', 'PC3', 'PC4'] as const;
export type ComputerName = (typeof COMPUTERS)[number];

/** The MAC address of PC<n>: the documentation address ending in n. */
const macOfPc = (n: number): string => macForIndex(n);

function portOfName(name: unknown): number {
  const at = COMPUTERS.findIndex((c) => c === name);
  if (at < 0) {
    throw new RangeError(
      `Expected one of ${COMPUTERS.join(', ')}, got ${preview(name)}`,
    );
  }
  return at + 1;
}

export type LearningStep = {
  caption: string;
  table: MacTable;
  decision: SwitchDecision | null;
  frame: { from: string; to: string } | null;
  now: number;
};

/** One text for the ports a frame leaves on: "PC2", "PC2 and PC3", "PC2, PC3 and PC4". */
function namesOf(ports: readonly number[]): string {
  const names = ports.map((p) => `PC${String(p)}`);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;
}

type Send = { from: ComputerName; to: ComputerName | 'broadcast'; at: number };

/**
 * The steps of the primary simulation. The tables come from `switchFrame`
 * and `ageMacTable`, one frame at a time, so the picture cannot drift from the
 * model. PC2 never sends, so Switch1 never learns it.
 */
export function learningSteps(): LearningStep[] {
  const steps: LearningStep[] = [];
  let table: MacTable = [];

  const send = (s: Send, caption: (d: SwitchDecision) => string) => {
    const result = switchFrame({
      table,
      src: macOfPc(portOfName(s.from)),
      dst: s.to === 'broadcast' ? BROADCAST_MAC : macOfPc(portOfName(s.to)),
      inPort: portOfName(s.from),
      ports: PORTS,
      now: s.at,
    });
    table = result.table;
    steps.push({
      caption: caption(result.decision),
      table,
      decision: result.decision,
      frame: { from: s.from, to: s.to },
      now: s.at,
    });
  };

  steps.push({
    caption:
      'Switch1 is new, so its MAC table is empty. PC1 to PC4 are cabled to ports 1 to 4. A switch starts out knowing nothing about who is where.',
    table,
    decision: null,
    frame: null,
    now: 0,
  });
  send(
    { from: 'PC1', to: 'PC3', at: 0 },
    (d) =>
      `PC1 sends a frame to PC3. Switch1 reads the source address and learns that PC1 is on port 1. It does not know where PC3 is, so it floods: the frame goes out of every other port (${namesOf(d.ports)}).`,
  );
  send(
    { from: 'PC3', to: 'PC1', at: 5 },
    (d) =>
      `PC3 replies to PC1. Switch1 learns that PC3 is on port 3. It already knows PC1, so it forwards the frame to ${namesOf(d.ports)} only. PC2 and PC4 hear nothing.`,
  );
  send(
    { from: 'PC1', to: 'PC3', at: 10 },
    (d) =>
      `PC1 sends to PC3 again. Both are in the table now, so Switch1 forwards the frame to ${namesOf(d.ports)} only and refreshes the row for PC1.`,
  );
  send(
    { from: 'PC4', to: 'broadcast', at: 15 },
    (d) =>
      `PC4 sends a broadcast frame. Switch1 learns that PC4 is on port 4. A broadcast is meant for everyone, so it floods to ${namesOf(d.ports)}.`,
  );

  const later = 15 + MAC_AGING_SECONDS;
  table = ageMacTable(table, later);
  steps.push({
    caption:
      'Five minutes pass and nobody sends anything. Switch1 forgets a row once it is 300 seconds old, which is a common default, so the table is empty again.',
    table,
    decision: null,
    frame: null,
    now: later,
  });
  steps.push({
    caption:
      'Summary: a switch learns from the source address of every frame. It forwards to one port when it knows the destination, floods when it does not or when the frame is a broadcast, and forgets quiet devices after a while.',
    table,
    decision: null,
    frame: null,
    now: later,
  });
  return steps;
}

export type TryState = {
  table: MacTable;
  now: number;
  mode: 'switch' | 'hub';
  /** Ports whose cable has been pulled. */
  unplugged: readonly number[];
};
export type TryAction = 'forward' | 'flood' | 'filter' | 'repeat';

/** A fresh try-it: empty table, clock at 0, every cable plugged in. */
export function initialTry(mode: TryState['mode'] = 'switch'): TryState {
  return { table: [], now: 0, mode, unplugged: [] };
}

/**
 * Send one frame in the try-it. A switch learns the sender and then forwards,
 * floods or filters. A hub repeats the frame to every other port and learns
 * nothing. Only ports that still have a cable receive anything.
 * @throws RangeError for a name that is not PC1 to PC4, a frame to the sender
 *   itself, or a sender whose cable is unplugged. The page uses fixed menus.
 */
export function trySend(
  s: TryState,
  from: string,
  to: string,
): { state: TryState; ports: number[]; action: TryAction } {
  const inPort = portOfName(from);
  const dstPort = to === 'broadcast' ? null : portOfName(to);
  if (dstPort === inPort) {
    throw new RangeError('A computer does not send a frame to itself');
  }
  const live = PORTS.filter((p) => !s.unplugged.includes(p));
  if (!live.includes(inPort)) {
    throw new RangeError(`${from} is unplugged, so it cannot send`);
  }
  if (s.mode === 'hub') {
    return {
      state: s,
      ports: live.filter((p) => p !== inPort),
      action: 'repeat',
    };
  }
  const result = switchFrame({
    table: s.table,
    src: macOfPc(inPort),
    dst: dstPort === null ? BROADCAST_MAC : macOfPc(dstPort),
    inPort,
    ports: live,
    now: s.now,
  });
  return {
    state: { ...s, table: result.table },
    ports: result.decision.ports,
    action: result.decision.action,
  };
}

/**
 * Let `seconds` pass. Rows 300 seconds old or older are forgotten.
 * @throws RangeError unless `seconds` is a whole number of 0 or more.
 */
export function tryWait(s: TryState, seconds: number): TryState {
  if (
    typeof (seconds as unknown) !== 'number' ||
    !Number.isSafeInteger(seconds) ||
    seconds < 0
  ) {
    throw new RangeError(
      `Waiting needs whole seconds of 0 or more, got ${preview(seconds)}`,
    );
  }
  const now = s.now + seconds;
  return { ...s, now, table: ageMacTable(s.table, now) };
}

/**
 * Pull the cable out of `port`: the switch forgets what it learned there and
 * nothing is sent to or from that port until the try-it is reset.
 * @throws RangeError unless `port` is 1 to 4.
 */
export function tryUnplug(s: TryState, port: number): TryState {
  if (!PORTS.includes(port)) {
    throw new RangeError(
      `Port must be 1 to ${String(PORT_COUNT)}, got ${preview(port)}`,
    );
  }
  return {
    ...s,
    table: flushPort(s.table, port),
    unplugged: s.unplugged.includes(port)
      ? s.unplugged
      : [...s.unplugged, port],
  };
}

/** One or two sentences for the try-it's verdict box. */
export function trySummary(
  action: TryAction,
  ports: readonly number[],
  from: string,
  to: string,
): string {
  const who = namesOf(ports);
  switch (action) {
    case 'forward':
      return `Forward: ${from}'s frame goes to ${who} only. The switch knows where ${to} is, so nobody else hears it.`;
    case 'flood': {
      const why =
        to === 'broadcast'
          ? 'A broadcast is for everyone'
          : `The switch does not know where ${to} is yet`;
      return ports.length === 0
        ? `Flood: ${why}, but no other port has a cable, so the frame goes nowhere.`
        : `Flood: ${why}, so the frame goes out of every other port, to ${who}.`;
    }
    case 'repeat':
      return ports.length === 0
        ? `Repeat: a hub copies a frame to every other port, but no other port has a cable.`
        : `Repeat: a hub copies the frame to every other port, to ${who}, and learns nothing. Every computer hears everything.`;
    case 'filter':
      return `Filter: ${to} is on the same port the frame came from, so the switch drops it.`;
  }
}

/**
 * How long a frame of `bytes` takes to send at `bitsPerSecond`, in
 * microseconds: bits divided by the bit rate. A store-and-forward switch must
 * wait this long to receive a whole frame before it can send it on.
 * @throws RangeError unless both numbers are finite and above 0.
 */
export function frameTimeMicroseconds(
  bytes: number,
  bitsPerSecond: number,
): number {
  for (const [name, value] of [
    ['bytes', bytes],
    ['bitsPerSecond', bitsPerSecond],
  ] as const) {
    if (
      typeof (value as unknown) !== 'number' ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      throw new RangeError(
        `${name} must be a finite number above 0, got ${preview(value)}`,
      );
    }
  }
  return ((bytes * 8) / bitsPerSecond) * 1e6;
}
