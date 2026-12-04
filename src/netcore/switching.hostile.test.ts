import { describe, expect, it } from 'vitest';
import { BROADCAST_MAC, macForIndex } from '@/netcore/mac';
import { switchFrame, type MacTable } from '@/netcore/switching';

const A = macForIndex(1);
const B = macForIndex(2);
const base = {
  table: [] as MacTable,
  src: A,
  dst: B,
  inPort: 1,
  ports: [1, 2, 3, 4],
  now: 0,
};

describe('switchFrame hostile input', () => {
  it.each([
    ['inPort not in ports', { inPort: 5 }],
    ['inPort 0', { inPort: 0, ports: [0, 1] }],
    ['duplicate ports', { ports: [1, 1] }],
    ['non-integer port', { ports: [1, 1.5] }],
    ['negative port', { ports: [1, -2] }],
    ['empty ports', { ports: [] }],
    ['negative time', { now: -1 }],
    ['NaN time', { now: NaN }],
    ['infinite time', { now: Infinity }],
    ['zero aging', { agingSeconds: 0 }],
    ['negative aging', { agingSeconds: -5 }],
    ['NaN aging', { agingSeconds: NaN }],
    ['bad source', { src: 'zz' }],
    ['bad destination', { dst: '00:00:5e:00:53' }],
  ])('throws RangeError for %s', (_name, patch) => {
    expect(() => switchFrame({ ...base, ...patch })).toThrow(RangeError);
  });

  it('never learns a multicast or broadcast source but still delivers', () => {
    for (const src of [BROADCAST_MAC, '01:00:5e:00:00:fb']) {
      const r = switchFrame({ ...base, src, dst: B });
      expect(r.learned).toBe('not-learned');
      expect(r.table).toEqual([]);
      expect(r.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
    }
  });

  it('does not mutate frozen inputs', () => {
    const table: MacTable = Object.freeze([
      Object.freeze({ mac: A, port: 1, learnedAt: 0 }),
      Object.freeze({ mac: B, port: 2, learnedAt: 0 }),
    ]);
    const ports = Object.freeze([1, 2, 3, 4]);
    const before = JSON.stringify({ table, ports });
    const r = switchFrame({ ...base, table, ports, src: A, dst: B, now: 400 });
    switchFrame({ ...base, table, ports, src: B, dst: A, inPort: 3, now: 5 });
    expect(JSON.stringify({ table, ports })).toBe(before);
    expect(r.table).not.toBe(table);
  });
});

describe('switchFrame multicast destination', () => {
  it('floods even if a corrupt table holds the multicast address', () => {
    const group = '01:00:5e:00:00:fb';
    const r = switchFrame({
      ...base,
      table: [{ mac: group, port: 2, learnedAt: 0 }],
      dst: group,
    });
    expect(r.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
  });
});
