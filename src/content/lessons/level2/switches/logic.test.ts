// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { macForIndex } from '@/netcore/mac';
import { MAC_AGING_SECONDS } from '@/netcore/switching';
import {
  PORT_COUNT,
  frameTimeMicroseconds,
  initialTry,
  learningSteps,
  trySend,
  tryUnplug,
  tryWait,
  trySummary,
  type TryState,
} from './logic';

const mac = (n: number) => macForIndex(n);

describe('learningSteps', () => {
  const steps = learningSteps();

  it('has seven steps with unique captions', () => {
    expect(steps).toHaveLength(7);
    expect(new Set(steps.map((s) => s.caption)).size).toBe(7);
  });

  it('starts with an empty table and no frame', () => {
    expect(steps[0]?.table).toEqual([]);
    expect(steps[0]?.decision).toBeNull();
    expect(steps[0]?.frame).toBeNull();
    expect(steps[0]?.now).toBe(0);
  });

  it('PC1 to PC3: learns PC1 on port 1 and floods to ports 2, 3 and 4', () => {
    const s = steps[1];
    expect(s?.frame).toEqual({ from: 'PC1', to: 'PC3' });
    expect(s?.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
    expect(s?.table).toEqual([{ mac: mac(1), port: 1, learnedAt: 0 }]);
  });

  it('PC3 to PC1: learns PC3 on port 3 and forwards to port 1 only', () => {
    const s = steps[2];
    expect(s?.frame).toEqual({ from: 'PC3', to: 'PC1' });
    expect(s?.decision).toEqual({ action: 'forward', ports: [1] });
    expect(s?.table).toEqual([
      { mac: mac(1), port: 1, learnedAt: 0 },
      { mac: mac(3), port: 3, learnedAt: 5 },
    ]);
  });

  it('PC1 to PC3 again: forwards to port 3 only and refreshes PC1', () => {
    const s = steps[3];
    expect(s?.decision).toEqual({ action: 'forward', ports: [3] });
    expect(s?.table).toEqual([
      { mac: mac(1), port: 1, learnedAt: 10 },
      { mac: mac(3), port: 3, learnedAt: 5 },
    ]);
  });

  it('PC4 broadcast: learns PC4 and floods to ports 1, 2 and 3', () => {
    const s = steps[4];
    expect(s?.frame).toEqual({ from: 'PC4', to: 'broadcast' });
    expect(s?.decision).toEqual({ action: 'flood', ports: [1, 2, 3] });
    expect(s?.table.map((e) => [e.mac, e.port])).toEqual([
      [mac(1), 1],
      [mac(3), 3],
      [mac(4), 4],
    ]);
  });

  it('never learns PC2, which never sent a frame', () => {
    for (const s of steps) {
      expect(s.table.some((e) => e.mac === mac(2))).toBe(false);
    }
  });

  it('five minutes later the table is empty, and the summary keeps it so', () => {
    expect(steps[5]?.now).toBe(15 + MAC_AGING_SECONDS);
    expect(steps[5]?.table).toEqual([]);
    expect(steps[5]?.frame).toBeNull();
    expect(steps[6]?.table).toEqual([]);
    expect(steps[6]?.caption).toMatch(/^Summary:/);
  });

  it('is the same every time it is called', () => {
    expect(learningSteps()).toEqual(steps);
  });
});

describe('trySend', () => {
  const start = (mode: TryState['mode'] = 'switch') => initialTry(mode);

  it('starts empty, with four ports and the chosen mode', () => {
    expect(PORT_COUNT).toBe(4);
    expect(start().table).toEqual([]);
    expect(start().now).toBe(0);
    expect(start('hub').mode).toBe('hub');
  });

  it('a switch floods an unknown destination and learns the sender', () => {
    const r = trySend(start(), 'PC1', 'PC3');
    expect(r.action).toBe('flood');
    expect(r.ports).toEqual([2, 3, 4]);
    expect(r.state.table).toEqual([{ mac: mac(1), port: 1, learnedAt: 0 }]);
  });

  it('then forwards to one port once the destination has spoken', () => {
    let s = trySend(start(), 'PC1', 'PC3').state;
    s = trySend(s, 'PC3', 'PC1').state;
    const r = trySend(s, 'PC1', 'PC3');
    expect(r.action).toBe('forward');
    expect(r.ports).toEqual([3]);
  });

  it('floods a broadcast even when every address is known', () => {
    let s = trySend(start(), 'PC1', 'PC3').state;
    s = trySend(s, 'PC3', 'PC1').state;
    const r = trySend(s, 'PC2', 'broadcast');
    expect(r.action).toBe('flood');
    expect(r.ports).toEqual([1, 3, 4]);
  });

  it('hub mode repeats to every other port and learns nothing', () => {
    const r = trySend(start('hub'), 'PC2', 'PC3');
    expect(r.action).toBe('repeat');
    expect(r.ports).toEqual([1, 3, 4]);
    expect(r.state.table).toEqual([]);
    const again = trySend(r.state, 'PC3', 'PC2');
    expect(again.action).toBe('repeat');
    expect(again.ports).toEqual([1, 2, 4]);
    expect(again.state.table).toEqual([]);
  });

  it('a hub repeats a broadcast to every other port too', () => {
    const r = trySend(start('hub'), 'PC4', 'broadcast');
    expect(r.ports).toEqual([1, 2, 3]);
  });

  it('does not change the state it was given', () => {
    const s = start();
    const copy = JSON.stringify(s);
    trySend(s, 'PC1', 'PC2');
    expect(JSON.stringify(s)).toBe(copy);
  });

  it('throws RangeError for an unknown name or a frame to yourself', () => {
    expect(() => trySend(start(), 'PC9', 'PC1')).toThrow(RangeError);
    expect(() => trySend(start(), 'PC1', 'PC9')).toThrow(RangeError);
    expect(() => trySend(start(), 'broadcast', 'PC1')).toThrow(RangeError);
    expect(() => trySend(start(), 'PC1', 'PC1')).toThrow(RangeError);
    expect(() => trySend(start(), '', '')).toThrow(RangeError);
  });
});

describe('tryWait', () => {
  it('moves the clock on and forgets entries 300 seconds old', () => {
    const s = trySend(initialTry('switch'), 'PC1', 'PC2').state;
    expect(tryWait(s, 299).table).toHaveLength(1);
    expect(tryWait(s, 299).now).toBe(299);
    expect(tryWait(s, 300).table).toEqual([]);
    expect(tryWait(s, MAC_AGING_SECONDS).now).toBe(300);
  });

  it('after waiting, a frame to the forgotten device floods again', () => {
    let s = trySend(initialTry('switch'), 'PC1', 'PC2').state;
    s = trySend(s, 'PC2', 'PC1').state;
    expect(trySend(s, 'PC1', 'PC2').action).toBe('forward');
    s = tryWait(s, 300);
    const r = trySend(s, 'PC1', 'PC2');
    expect(r.action).toBe('flood');
    expect(r.state.table).toEqual([{ mac: mac(1), port: 1, learnedAt: 300 }]);
  });

  it('throws RangeError for negative, fractional or non-numeric seconds', () => {
    const s = initialTry('switch');
    expect(() => tryWait(s, -1)).toThrow(RangeError);
    expect(() => tryWait(s, 1.5)).toThrow(RangeError);
    expect(() => tryWait(s, Number.NaN)).toThrow(RangeError);
  });
});

describe('tryUnplug', () => {
  function learnedAll(): TryState {
    let s = trySend(initialTry('switch'), 'PC1', 'PC2').state;
    s = trySend(s, 'PC2', 'PC1').state;
    return trySend(s, 'PC3', 'PC1').state;
  }

  it('removes only the row of the unplugged port', () => {
    const s = tryUnplug(learnedAll(), 2);
    expect(s.table.map((e) => e.port)).toEqual([1, 3]);
  });

  it('the next frame to the unplugged device floods to the ports that remain', () => {
    const s = tryUnplug(learnedAll(), 2);
    const r = trySend(s, 'PC1', 'PC2');
    expect(r.action).toBe('flood');
    expect(r.ports).toEqual([3, 4]);
  });

  it('an unplugged device cannot send', () => {
    const s = tryUnplug(learnedAll(), 2);
    expect(() => trySend(s, 'PC2', 'PC1')).toThrow(RangeError);
  });

  it('throws RangeError for a port that does not exist', () => {
    expect(() => tryUnplug(initialTry('switch'), 0)).toThrow(RangeError);
    expect(() => tryUnplug(initialTry('switch'), 5)).toThrow(RangeError);
    expect(() => tryUnplug(initialTry('switch'), 1.5)).toThrow(RangeError);
  });

  it('is fine to unplug the same port twice', () => {
    const once = tryUnplug(learnedAll(), 2);
    expect(tryUnplug(once, 2)).toEqual(once);
  });
});

describe('trySummary', () => {
  it('names the action and the computers that receive the frame', () => {
    expect(trySummary('forward', [3], 'PC1', 'PC3')).toMatch(
      /^Forward: .*PC3 only/,
    );
    expect(trySummary('flood', [2, 3, 4], 'PC1', 'PC3')).toMatch(
      /^Flood: .*PC2, PC3 and PC4/,
    );
    expect(trySummary('repeat', [2, 3, 4], 'PC1', 'PC3')).toMatch(
      /^Repeat: .*every other port/,
    );
    expect(trySummary('filter', [], 'PC1', 'PC2')).toMatch(/^Filter: /);
  });

  it('says when nobody else is plugged in', () => {
    expect(trySummary('flood', [], 'PC1', 'PC2')).toMatch(/no other port/);
  });
});

describe('frameTimeMicroseconds', () => {
  it('a full 1518-byte frame at 1 Gb/s takes about 12.1 microseconds', () => {
    expect(frameTimeMicroseconds(1518, 1e9)).toBeCloseTo(12.144, 6);
  });

  it('scales with size and speed', () => {
    expect(frameTimeMicroseconds(64, 1e9)).toBeCloseTo(0.512, 6);
    expect(frameTimeMicroseconds(1518, 1e8)).toBeCloseTo(121.44, 6);
  });

  it('throws RangeError for non-positive or non-finite input', () => {
    expect(() => frameTimeMicroseconds(0, 1e9)).toThrow(RangeError);
    expect(() => frameTimeMicroseconds(-5, 1e9)).toThrow(RangeError);
    expect(() => frameTimeMicroseconds(64, 0)).toThrow(RangeError);
    expect(() => frameTimeMicroseconds(64, Number.NaN)).toThrow(RangeError);
    expect(() => frameTimeMicroseconds(Infinity, 1e9)).toThrow(RangeError);
  });
});
