import { describe, expect, it } from 'vitest';
import {
  NAT_PORT_FIRST,
  NAT_PORT_LAST,
  NAT_TIMEOUT_SECONDS,
  natExpire,
  natInbound,
  natOutbound,
} from '@/netcore/nat';
import type { FlowKey, NatEntry } from '@/netcore/nat';

const OUT = '198.51.100.7';

function tcp(
  src: string,
  srcPort: number,
  dst: string,
  dstPort = 443,
): FlowKey {
  return { proto: 'tcp', srcIp: src, srcPort, dstIp: dst, dstPort };
}

function open(
  table: readonly NatEntry[],
  flow: FlowKey,
  now = 0,
  opts?: { firstPort?: number; lastPort?: number },
) {
  const r = natOutbound(table, flow, OUT, now, opts);
  if (!r.ok) throw new Error('expected a mapping');
  return r;
}

describe('constants', () => {
  it('uses the IANA dynamic port range and the documented timeouts', () => {
    expect(NAT_PORT_FIRST).toBe(49152);
    expect(NAT_PORT_LAST).toBe(65535);
    expect(NAT_TIMEOUT_SECONDS).toEqual({ icmp: 60, udp: 120, tcp: 7440 });
  });
});

describe('natOutbound: the table walk', () => {
  const a = open([], tcp('192.168.1.10', 51000, '203.0.113.50'));

  it('gives the first connection the lowest dynamic port', () => {
    expect(a.created).toBe(true);
    expect(a.entry).toEqual({
      proto: 'tcp',
      insideIp: '192.168.1.10',
      insidePort: 51000,
      outsideIp: OUT,
      outsidePort: 49152,
      remoteIp: '203.0.113.50',
      remotePort: 443,
      createdAt: 0,
      lastUsedAt: 0,
    });
    expect(a.flow).toEqual(tcp(OUT, 49152, '203.0.113.50'));
    expect(a.table).toEqual([a.entry]);
  });

  it('reuses the entry for the same flow and refreshes its time', () => {
    const again = open(a.table, tcp('192.168.1.10', 51000, '203.0.113.50'), 30);
    expect(again.created).toBe(false);
    expect(again.entry.outsidePort).toBe(49152);
    expect(again.entry.createdAt).toBe(0);
    expect(again.entry.lastUsedAt).toBe(30);
    expect(again.table).toHaveLength(1);
  });

  it('tells two inside hosts with the same port apart by the outside port', () => {
    const b = open(a.table, tcp('192.168.1.20', 51000, '203.0.113.50'));
    expect(b.entry.outsidePort).toBe(49153);
    expect(b.flow.srcPort).toBe(49153);
  });

  it('gives a new remote its own entry in this simulation', () => {
    const b = open(a.table, tcp('192.168.1.20', 51000, '203.0.113.50'));
    const c = open(b.table, tcp('192.168.1.10', 51000, '203.0.113.60'));
    expect(c.created).toBe(true);
    expect(c.entry.outsidePort).toBe(49154);
  });

  it('treats a different remote port as a different connection', () => {
    const b = open(a.table, tcp('192.168.1.10', 51000, '203.0.113.50', 80));
    expect(b.entry.outsidePort).toBe(49153);
  });

  it('keeps UDP and TCP with the same ports apart', () => {
    const u = open(a.table, {
      ...tcp('192.168.1.10', 51000, '203.0.113.50'),
      proto: 'udp',
    });
    expect(u.created).toBe(true);
    // lowest free port is per protocol, so UDP starts at the bottom too
    expect(u.entry.outsidePort).toBe(49152);
    expect(u.table).toHaveLength(2);
  });

  it('numbers ports per outside address', () => {
    const other = natOutbound(
      a.table,
      tcp('192.168.1.20', 1, '203.0.113.50'),
      '198.51.100.8',
      0,
    );
    expect(other.ok && other.entry.outsidePort).toBe(49152);
  });

  it('fills a gap before using a higher port', () => {
    const b = open(a.table, tcp('192.168.1.20', 51000, '203.0.113.50'));
    const c = open(b.table, tcp('192.168.1.30', 51000, '203.0.113.50'));
    const hole = c.table.filter((e) => e.outsidePort !== 49153);
    const d = open(hole, tcp('192.168.1.40', 51000, '203.0.113.50'));
    expect(d.entry.outsidePort).toBe(49153);
  });

  it('does not change the table it was given', () => {
    const before = structuredClone(a.table);
    const frozen = Object.freeze(a.table.map((e) => Object.freeze({ ...e })));
    open(frozen, tcp('192.168.1.20', 1, '203.0.113.50'));
    expect(a.table).toEqual(before);
  });

  it('drops expired entries first, so their ports come back', () => {
    const later = open(a.table, tcp('192.168.1.20', 1, '203.0.113.50'), 7440);
    expect(later.table).toHaveLength(1);
    expect(later.entry.outsidePort).toBe(49152);
  });

  it('ends with ports-exhausted and an unchanged table when the range is full', () => {
    const range = { firstPort: 49152, lastPort: 49153 };
    const one = open([], tcp('192.168.1.10', 1, '203.0.113.50'), 0, range);
    const two = open(
      one.table,
      tcp('192.168.1.10', 2, '203.0.113.50'),
      0,
      range,
    );
    expect(two.entry.outsidePort).toBe(49153);
    const three = natOutbound(
      two.table,
      tcp('192.168.1.10', 3, '203.0.113.50'),
      OUT,
      0,
      range,
    );
    expect(three).toEqual({ ok: false, reason: 'ports-exhausted' });
    // a flow that already has an entry still works when the range is full
    expect(
      natOutbound(
        two.table,
        tcp('192.168.1.10', 2, '203.0.113.50'),
        OUT,
        0,
        range,
      ).ok,
    ).toBe(true);
  });

  it('uses a one-port range exactly once', () => {
    const range = { firstPort: 60000, lastPort: 60000 };
    const one = open([], tcp('192.168.1.10', 1, '203.0.113.50'), 0, range);
    expect(one.entry.outsidePort).toBe(60000);
    expect(
      natOutbound(
        one.table,
        tcp('192.168.1.10', 2, '203.0.113.50'),
        OUT,
        0,
        range,
      ).ok,
    ).toBe(false);
  });

  it('survives a table of two thousand entries', () => {
    const range = { firstPort: 49152, lastPort: 49152 + 1999 };
    let table: readonly NatEntry[] = [];
    for (let i = 1; i <= 2000; i += 1) {
      table = open(
        table,
        tcp('192.168.1.10', i, '203.0.113.50'),
        0,
        range,
      ).table;
    }
    expect(table).toHaveLength(2000);
    expect(
      natOutbound(
        table,
        tcp('192.168.1.10', 2001, '203.0.113.50'),
        OUT,
        0,
        range,
      ).ok,
    ).toBe(false);
  });
});

describe('natOutbound: ICMP echo uses the identifier as the port', () => {
  it('maps the identifier and keeps the remote port at 0', () => {
    const r = open([], {
      proto: 'icmp',
      srcIp: '192.168.1.10',
      srcPort: 1000,
      dstIp: '203.0.113.50',
      dstPort: 0,
    });
    expect(r.entry).toMatchObject({
      proto: 'icmp',
      insidePort: 1000,
      outsidePort: 49152,
      remotePort: 0,
    });
    expect(r.flow).toEqual({
      proto: 'icmp',
      srcIp: OUT,
      srcPort: 49152,
      dstIp: '203.0.113.50',
      dstPort: 0,
    });
  });
});

describe('natInbound', () => {
  const a = open([], tcp('192.168.1.10', 51000, '203.0.113.50'));
  const b = open(a.table, tcp('192.168.1.20', 51000, '203.0.113.50'));
  const reply = (src: string, dstPort: number, srcPort = 443): FlowKey =>
    tcp(src, srcPort, OUT, dstPort);

  it('rewrites the destination to the inside host and port', () => {
    const r = natInbound(b.table, reply('203.0.113.50', 49153), 5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.flow).toEqual(tcp('203.0.113.50', 443, '192.168.1.20', 51000));
    expect(r.entry.insideIp).toBe('192.168.1.20');
    expect(r.entry.lastUsedAt).toBe(5);
    expect(r.table.find((e) => e.outsidePort === 49153)?.lastUsedAt).toBe(5);
    expect(r.table.find((e) => e.outsidePort === 49152)?.lastUsedAt).toBe(0);
  });

  it('finds no mapping for a different remote address', () => {
    expect(natInbound(b.table, reply('203.0.113.99', 49153), 0)).toEqual({
      ok: false,
      reason: 'no-mapping',
    });
  });

  it('finds no mapping for a different remote port', () => {
    expect(natInbound(b.table, reply('203.0.113.50', 49153, 444), 0)).toEqual({
      ok: false,
      reason: 'no-mapping',
    });
  });

  it('finds no mapping for an unused outside port', () => {
    expect(natInbound(b.table, reply('203.0.113.50', 49200), 0)).toEqual({
      ok: false,
      reason: 'no-mapping',
    });
  });

  it('finds no mapping for another outside address or another protocol', () => {
    expect(
      natInbound(
        b.table,
        { ...reply('203.0.113.50', 49153), dstIp: '198.51.100.8' },
        0,
      ).ok,
    ).toBe(false);
    expect(
      natInbound(b.table, { ...reply('203.0.113.50', 49153), proto: 'udp' }, 0)
        .ok,
    ).toBe(false);
  });

  it('says expired for an entry past its timeout', () => {
    expect(natInbound(b.table, reply('203.0.113.50', 49153), 7440)).toEqual({
      ok: false,
      reason: 'expired',
    });
    expect(natInbound(b.table, reply('203.0.113.50', 49153), 7439).ok).toBe(
      true,
    );
  });

  it('does not change the table it was given', () => {
    const before = structuredClone(b.table);
    natInbound(b.table, reply('203.0.113.50', 49153), 9);
    expect(b.table).toEqual(before);
  });
});

describe('natExpire', () => {
  const flow = {
    srcIp: '192.168.1.10',
    srcPort: 1000,
    dstIp: '203.0.113.50',
    dstPort: 53,
  };
  const udp = open([], { ...flow, proto: 'udp' });
  const tcpE = open(udp.table, { ...flow, proto: 'tcp', dstPort: 443 });
  const icmp = open(tcpE.table, { ...flow, proto: 'icmp', dstPort: 0 });

  it('removes entries by protocol timeout: icmp 60, udp 120, tcp 7440', () => {
    const at = (now: number) => natExpire(icmp.table, now).map((e) => e.proto);
    expect(at(59)).toEqual(['udp', 'tcp', 'icmp']);
    expect(at(60)).toEqual(['udp', 'tcp']);
    expect(at(119)).toEqual(['udp', 'tcp']);
    expect(at(120)).toEqual(['tcp']);
    expect(at(7439)).toEqual(['tcp']);
    expect(at(7440)).toEqual([]);
  });

  it('measures from the last use, not from creation', () => {
    const used = natExpire(
      open(udp.table, { ...flow, proto: 'udp' }, 100).table,
      200,
    );
    expect(used).toHaveLength(1);
  });

  it('returns a new array and leaves the old one alone', () => {
    const kept = natExpire(icmp.table, 0);
    expect(kept).toEqual(icmp.table);
    expect(kept).not.toBe(icmp.table);
  });
});
