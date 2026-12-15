import { describe, expect, it } from 'vitest';
import { natExpire, natInbound, natOutbound } from '@/netcore/nat';
import type { FlowKey, NatEntry } from '@/netcore/nat';

const OUT = '198.51.100.7';
const good: FlowKey = {
  proto: 'tcp',
  srcIp: '192.168.1.10',
  srcPort: 51000,
  dstIp: '203.0.113.50',
  dstPort: 443,
};

const entry: NatEntry = {
  proto: 'tcp',
  insideIp: '192.168.1.10',
  insidePort: 51000,
  outsideIp: OUT,
  outsidePort: 49152,
  remoteIp: '203.0.113.50',
  remotePort: 443,
  createdAt: 0,
  lastUsedAt: 0,
};

describe('natOutbound rejects what a caller must not pass (RangeError)', () => {
  const bad: [string, Partial<FlowKey>][] = [
    ['source port 0', { srcPort: 0 }],
    ['source port 65536', { srcPort: 65536 }],
    ['source port NaN', { srcPort: NaN }],
    ['source port 1.5', { srcPort: 1.5 }],
    ['destination port 0 for tcp', { dstPort: 0 }],
    ['destination port 65536', { dstPort: 65536 }],
    ['destination port as text', { dstPort: '443' as unknown as number }],
    ['icmp with a destination port', { proto: 'icmp', dstPort: 7 }],
    ['an unknown protocol', { proto: 'sctp' as never }],
    ['an invalid source address', { srcIp: '192.168.1.256' }],
    ['a text source address with spaces', { srcIp: ' 192.168.1.10' }],
    ['an invalid destination address', { dstIp: 'example.com' }],
    ['an empty destination', { dstIp: '' }],
  ];
  for (const [name, patch] of bad) {
    it(`throws for ${name}`, () => {
      expect(() => natOutbound([], { ...good, ...patch }, OUT, 0)).toThrow(
        RangeError,
      );
    });
  }

  it('throws for a bad outside address, clock or port range', () => {
    expect(() => natOutbound([], good, '999.1.1.1', 0)).toThrow(RangeError);
    expect(() => natOutbound([], good, OUT, -1)).toThrow(RangeError);
    expect(() => natOutbound([], good, OUT, 1.5)).toThrow(RangeError);
    expect(() => natOutbound([], good, OUT, NaN)).toThrow(RangeError);
    for (const range of [
      { firstPort: 0 },
      { lastPort: 65536 },
      { firstPort: 10, lastPort: 9 },
      { firstPort: NaN },
      { lastPort: 1.5 },
    ]) {
      expect(() => natOutbound([], good, OUT, 0, range)).toThrow(RangeError);
    }
  });

  it('throws for a table that is not an array', () => {
    expect(() => natOutbound(null as never, good, OUT, 0)).toThrow(RangeError);
    expect(() => natOutbound('x' as never, good, OUT, 0)).toThrow(RangeError);
  });

  it('accepts the boundary ports 1 and 65535', () => {
    const r = natOutbound([], { ...good, srcPort: 1, dstPort: 65535 }, OUT, 0);
    expect(r.ok).toBe(true);
    expect(
      natOutbound([], { ...good, srcPort: 65535, dstPort: 1 }, OUT, 0).ok,
    ).toBe(true);
  });

  it('ignores malformed rows in the table instead of crashing', () => {
    const junk = [null, 7, 'x', {}, { ...entry, outsidePort: 'a' }] as never;
    const r = natOutbound(junk, good, OUT, 0);
    expect(r.ok && r.entry.outsidePort).toBe(49152);
    expect(r.ok && r.table).toHaveLength(1);
  });
});

describe('natInbound never throws: hostile input is no-mapping', () => {
  const table = [entry];
  const inbound = (patch: Partial<FlowKey>): FlowKey => ({
    proto: 'tcp',
    srcIp: '203.0.113.50',
    srcPort: 443,
    dstIp: OUT,
    dstPort: 49152,
    ...patch,
  });

  it('matches the good flow', () => {
    expect(natInbound(table, inbound({}), 0).ok).toBe(true);
  });

  const bad: [string, Partial<FlowKey>][] = [
    ['port 0', { dstPort: 0 }],
    ['port 65536', { dstPort: 65536 }],
    ['port NaN', { dstPort: NaN }],
    ['remote port NaN', { srcPort: NaN }],
    ['an invalid address', { srcIp: '1.2.3' }],
    ['an invalid outside address', { dstIp: 'nope' }],
    ['an unknown protocol', { proto: 'x' as never }],
  ];
  for (const [name, patch] of bad) {
    it(`returns no-mapping for ${name}`, () => {
      expect(natInbound(table, inbound(patch), 0)).toEqual({
        ok: false,
        reason: 'no-mapping',
      });
    });
  }

  it('copes with a bad clock, a bad table and a bad flow', () => {
    expect(natInbound(table, inbound({}), NaN)).toEqual({
      ok: false,
      reason: 'no-mapping',
    });
    expect(natInbound(null as never, inbound({}), 0).ok).toBe(false);
    expect(natInbound(table, null as never, 0).ok).toBe(false);
    expect(natInbound([null, 3, {}] as never, inbound({}), 0).ok).toBe(false);
  });

  it('does not match inherited properties', () => {
    expect(
      natInbound(table, inbound({ proto: 'constructor' as never }), 0).ok,
    ).toBe(false);
  });
});

describe('natExpire is tolerant', () => {
  it('drops malformed rows and keeps good ones', () => {
    expect(
      natExpire([null, 'x', entry, { ...entry, lastUsedAt: 'x' }] as never, 0),
    ).toEqual([entry]);
  });

  it('gives [] for a table that is not an array', () => {
    expect(natExpire(undefined as never, 0)).toEqual([]);
    expect(natExpire({} as never, 0)).toEqual([]);
  });

  it('throws a RangeError for a clock that is not a whole number of 0 or more', () => {
    for (const bad of [-1, 1.5, NaN, Infinity, '5' as never]) {
      expect(() => natExpire([entry], bad)).toThrow(RangeError);
    }
  });

  it('treats an entry from the future as not expired', () => {
    expect(natExpire([{ ...entry, lastUsedAt: 500 }], 10)).toHaveLength(1);
  });
});
