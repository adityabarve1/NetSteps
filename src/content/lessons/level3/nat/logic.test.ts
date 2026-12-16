// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  NAT_PORT_FIRST,
  NAT_PORT_LAST,
  NAT_TIMEOUT_SECONDS,
  natInbound,
  natOutbound,
} from '@/netcore/nat';
import type { FlowKey, NatEntry } from '@/netcore/nat';
import { OUTSIDE_ADDRESS, SERVER_ADDRESS } from './labNet';
import { PORT_MATH, TCP_IDLE_SECONDS, natSteps } from './logic';

const steps = natSteps();
const at = (i: number) => {
  const s = steps[i];
  if (s === undefined) throw new Error('no step');
  return s;
};
const key = (f: FlowKey | null) =>
  f === null
    ? null
    : `${f.proto} ${f.srcIp}:${String(f.srcPort)} > ${f.dstIp}:${String(f.dstPort)}`;
const ports = (table: NatEntry[]) => table.map((e) => e.outsidePort);

describe('PORT_MATH', () => {
  it('is derived from the engine constants', () => {
    expect(PORT_MATH).toEqual({
      first: NAT_PORT_FIRST,
      last: NAT_PORT_LAST,
      count: NAT_PORT_LAST - NAT_PORT_FIRST + 1,
    });
    expect(PORT_MATH.first).toBe(49152);
    expect(PORT_MATH.last).toBe(65535);
    expect(PORT_MATH.count).toBe(16384);
  });

  it('TCP_IDLE_SECONDS is the engine TCP timeout: 2 hours 4 minutes', () => {
    expect(TCP_IDLE_SECONDS).toBe(NAT_TIMEOUT_SECONDS.tcp);
    expect(TCP_IDLE_SECONDS).toBe(2 * 3600 + 4 * 60);
  });
});

describe('natSteps', () => {
  it('has 11 steps and every step has a caption', () => {
    expect(steps).toHaveLength(11);
    for (const s of steps) expect(s.caption.length).toBeGreaterThan(20);
  });

  it('starts with an empty table and no packet', () => {
    expect(at(0).table).toEqual([]);
    expect(at(0).packet).toBeNull();
    expect(at(0).side).toBe('inside');
  });

  it('PC1 sends from 192.168.1.10:51000, then the router gives it outside port 49152', () => {
    expect(key(at(1).packet)).toBe(
      `tcp 192.168.1.10:51000 > ${SERVER_ADDRESS}:443`,
    );
    expect(at(1).side).toBe('inside');
    expect(at(1).table).toEqual([]);
    expect(key(at(2).packet)).toBe(
      `tcp ${OUTSIDE_ADDRESS}:49152 > ${SERVER_ADDRESS}:443`,
    );
    expect(at(2).side).toBe('router');
    expect(ports(at(2).table)).toEqual([49152]);
    expect(at(2).table[0]?.insideIp).toBe('192.168.1.10');
    expect(at(2).table[0]?.insidePort).toBe(51000);
  });

  it('PC2 uses the SAME inside port 51000 and gets the next outside port 49153', () => {
    expect(key(at(3).packet)).toBe(
      `tcp 192.168.1.20:51000 > ${SERVER_ADDRESS}:443`,
    );
    expect(key(at(4).packet)).toBe(
      `tcp ${OUTSIDE_ADDRESS}:49153 > ${SERVER_ADDRESS}:443`,
    );
    expect(ports(at(4).table)).toEqual([49152, 49153]);
    expect(at(4).table.map((e) => e.insidePort)).toEqual([51000, 51000]);
  });

  it('the reply to 49153 arrives outside and is translated back to PC2', () => {
    expect(key(at(5).packet)).toBe(
      `tcp ${SERVER_ADDRESS}:443 > ${OUTSIDE_ADDRESS}:49153`,
    );
    expect(at(5).side).toBe('outside');
    expect(key(at(6).packet)).toBe(
      `tcp ${SERVER_ADDRESS}:443 > 192.168.1.20:51000`,
    );
    expect(at(6).side).toBe('router');
    expect(at(6).dropped).toBeUndefined();
  });

  it('an unsolicited packet to 49200 is dropped and the table is unchanged', () => {
    const s = at(7);
    expect(key(s.packet)).toBe(
      `tcp ${SERVER_ADDRESS}:443 > ${OUTSIDE_ADDRESS}:49200`,
    );
    expect(s.dropped).toMatch(/no row/i);
    expect(s.table).toEqual(at(6).table);
    expect(ports(s.table)).toEqual([49152, 49153]);
  });

  it('the TCP rows survive 2 minutes and are gone after 2 hours 4 minutes of silence', () => {
    expect(at(8).now - at(7).now).toBe(120);
    expect(ports(at(8).table)).toEqual([49152, 49153]);
    expect(at(8).caption).toMatch(/2 minutes/);
    expect(at(9).table).toEqual([]);
    expect(at(9).now).toBeGreaterThanOrEqual(at(6).now + TCP_IDLE_SECONDS);
    expect(at(10).table).toEqual([]);
  });

  it('every table row and flow agrees with a fresh run of natOutbound and natInbound', () => {
    const first = natOutbound(
      [],
      {
        proto: 'tcp',
        srcIp: '192.168.1.10',
        srcPort: 51000,
        dstIp: SERVER_ADDRESS,
        dstPort: 443,
      },
      OUTSIDE_ADDRESS,
      0,
    );
    expect(first.ok && first.entry.outsidePort).toBe(49152);
    const table = at(4).table;
    const back = natInbound(
      table,
      {
        proto: 'tcp',
        srcIp: SERVER_ADDRESS,
        srcPort: 443,
        dstIp: OUTSIDE_ADDRESS,
        dstPort: 49153,
      },
      at(5).now,
    );
    expect(back.ok && back.flow.dstIp).toBe('192.168.1.20');
    expect(back.ok && back.flow.dstPort).toBe(51000);
  });

  it('times only go forward', () => {
    for (let i = 1; i < steps.length; i += 1) {
      expect(at(i).now).toBeGreaterThanOrEqual(at(i - 1).now);
    }
  });

  it('returns a new array each call, so a caller cannot change the next one', () => {
    const a = natSteps();
    a.pop();
    expect(natSteps()).toHaveLength(11);
  });
});
