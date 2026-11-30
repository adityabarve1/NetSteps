import { describe, expect, it } from 'vitest';
import { BROADCAST_MAC, macForIndex } from '@/netcore/mac';
import {
  MAC_AGING_SECONDS,
  ageMacTable,
  flushPort,
  lookupPort,
  switchFrame,
  type MacTable,
} from '@/netcore/switching';

const A = macForIndex(1);
const B = macForIndex(2);
const C = macForIndex(3);
const E = macForIndex(5);
const PORTS = [1, 2, 3, 4];

describe('MAC_AGING_SECONDS', () => {
  it('is the 802.1D default of 300', () => {
    expect(MAC_AGING_SECONDS).toBe(300);
  });
});

describe('switchFrame: one scenario, step by step', () => {
  it('learns, forwards, floods, filters and moves', () => {
    let table: MacTable = [];

    let r = switchFrame({
      table,
      src: A,
      dst: B,
      inPort: 1,
      ports: PORTS,
      now: 0,
    });
    expect(r.table).toEqual([{ mac: A, port: 1, learnedAt: 0 }]);
    expect(r.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
    expect(r.learned).toBe('new');
    table = r.table;

    r = switchFrame({ table, src: B, dst: A, inPort: 2, ports: PORTS, now: 5 });
    expect(r.table).toEqual([
      { mac: A, port: 1, learnedAt: 0 },
      { mac: B, port: 2, learnedAt: 5 },
    ]);
    expect(r.decision).toEqual({ action: 'forward', ports: [1] });
    expect(r.learned).toBe('new');
    table = r.table;

    r = switchFrame({
      table,
      src: A,
      dst: B,
      inPort: 1,
      ports: PORTS,
      now: 10,
    });
    expect(r.decision).toEqual({ action: 'forward', ports: [2] });
    expect(r.table).toEqual([
      { mac: A, port: 1, learnedAt: 10 },
      { mac: B, port: 2, learnedAt: 5 },
    ]);
    expect(r.learned).toBe('refreshed');
    table = r.table;

    r = switchFrame({
      table,
      src: C,
      dst: BROADCAST_MAC,
      inPort: 3,
      ports: PORTS,
      now: 12,
    });
    expect(r.decision).toEqual({ action: 'flood', ports: [1, 2, 4] });
    expect(r.table).toContainEqual({ mac: C, port: 3, learnedAt: 12 });
    expect(r.learned).toBe('new');
    table = r.table;

    r = switchFrame({
      table,
      src: E,
      dst: A,
      inPort: 1,
      ports: PORTS,
      now: 13,
    });
    expect(r.decision).toEqual({ action: 'filter', ports: [] });
    expect(r.table).toContainEqual({ mac: E, port: 1, learnedAt: 13 });
    table = r.table;
    expect(table.map((e) => `${String(e.port)}:${e.mac}`)).toEqual([
      `1:${A}`,
      `1:${E}`,
      `2:${B}`,
      `3:${C}`,
    ]);

    r = switchFrame({
      table,
      src: A,
      dst: B,
      inPort: 4,
      ports: PORTS,
      now: 20,
    });
    expect(r.learned).toBe('moved');
    expect(r.table).toContainEqual({ mac: A, port: 4, learnedAt: 20 });
    expect(r.table.filter((e) => e.mac === A)).toHaveLength(1);
    expect(r.decision).toEqual({ action: 'forward', ports: [2] });
  });

  it('floods a multicast destination', () => {
    const r = switchFrame({
      table: [],
      src: A,
      dst: '01:00:5e:00:00:fb',
      inPort: 1,
      ports: PORTS,
      now: 0,
    });
    expect(r.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
  });

  it('accepts any MAC notation and stores the canonical form', () => {
    const r = switchFrame({
      table: [],
      src: '00-00-5E-00-53-01',
      dst: B,
      inPort: 1,
      ports: PORTS,
      now: 0,
    });
    expect(r.table[0]?.mac).toBe(A);
  });

  it('never floods out of the ingress port, even with one port', () => {
    const r = switchFrame({
      table: [],
      src: A,
      dst: B,
      inPort: 1,
      ports: [1],
      now: 0,
    });
    expect(r.decision).toEqual({ action: 'flood', ports: [] });
  });
});

describe('aging', () => {
  const table: MacTable = [{ mac: A, port: 1, learnedAt: 0 }];

  it('keeps an entry while now - learnedAt < agingSeconds', () => {
    expect(lookupPort(table, A, 299)).toBe(1);
    expect(lookupPort(table, A, 300)).toBeNull();
    expect(ageMacTable(table, 299)).toEqual(table);
    expect(ageMacTable(table, 300)).toEqual([]);
  });

  it('honours a custom aging time', () => {
    expect(lookupPort(table, A, 9, 10)).toBe(1);
    expect(lookupPort(table, A, 10, 10)).toBeNull();
  });

  it('re-learns a forgotten source as new', () => {
    const r = switchFrame({
      table,
      src: A,
      dst: B,
      inPort: 1,
      ports: PORTS,
      now: 300,
    });
    expect(r.learned).toBe('new');
    expect(r.table).toEqual([{ mac: A, port: 1, learnedAt: 300 }]);
  });

  it('treats an aged destination as unknown and floods', () => {
    const r = switchFrame({
      table: [{ mac: B, port: 2, learnedAt: 0 }],
      src: A,
      dst: B,
      inPort: 1,
      ports: PORTS,
      now: 300,
    });
    expect(r.decision).toEqual({ action: 'flood', ports: [2, 3, 4] });
  });

  it('lookupPort returns null for an unknown or unparseable MAC', () => {
    expect(lookupPort(table, B, 0)).toBeNull();
    expect(lookupPort(table, 'zz', 0)).toBeNull();
  });
});

describe('flushPort', () => {
  it('removes only the entries of that port', () => {
    const t: MacTable = [
      { mac: A, port: 1, learnedAt: 0 },
      { mac: B, port: 2, learnedAt: 0 },
      { mac: C, port: 2, learnedAt: 0 },
    ];
    expect(flushPort(t, 2)).toEqual([{ mac: A, port: 1, learnedAt: 0 }]);
    expect(flushPort(t, 9)).toEqual(t);
  });
});
