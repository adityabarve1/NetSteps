// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NAT_TIMEOUT_SECONDS } from '@/netcore/nat';
import { OUTSIDE_ADDRESS, SERVER_ADDRESS } from './labNet';
import { TRY_HOSTS, tryNat, type TryAction, type TryState } from './logic';

const start: TryState = { table: [], now: 0 };
const WEB = `${SERVER_ADDRESS}:443`;
const send = (host: 'PC1' | 'PC2' | 'PC3', proto?: 'tcp' | 'udp' | 'icmp') =>
  ({
    kind: 'send',
    host,
    remote: proto === 'icmp' ? SERVER_ADDRESS : WEB,
    ...(proto === undefined ? {} : { proto }),
  }) satisfies TryAction;

function run(...actions: TryAction[]) {
  let state = start;
  let summary = '';
  for (const a of actions) {
    const r = tryNat(state, a);
    state = r.state;
    summary = r.summary;
  }
  return { state, summary };
}

describe('tryNat send', () => {
  it('PC1 gets outside port 49152 and PC2 gets 49153', () => {
    const one = run(send('PC1'));
    expect(one.state.table.map((e) => e.outsidePort)).toEqual([49152]);
    expect(one.state.table[0]?.outsideIp).toBe(OUTSIDE_ADDRESS);
    expect(one.state.table[0]?.insideIp).toBe(TRY_HOSTS.PC1);
    expect(one.summary).toContain('198.51.100.7:49152');
    expect(one.summary).toContain('192.168.1.10:51000');
    const two = run(send('PC1'), send('PC2'));
    expect(two.state.table.map((e) => e.outsidePort)).toEqual([49152, 49153]);
    expect(two.state.table[1]?.insideIp).toBe('192.168.1.20');
  });

  it('the same connection again reuses its row', () => {
    const r = run(send('PC1'), send('PC1'));
    expect(r.state.table).toHaveLength(1);
    expect(r.summary).toMatch(/reused/i);
  });

  it('three PCs get three different outside ports with the same inside port', () => {
    const r = run(send('PC1'), send('PC2'), send('PC3'));
    expect(r.state.table.map((e) => e.outsidePort)).toEqual([
      49152, 49153, 49154,
    ]);
    expect(new Set(r.state.table.map((e) => e.insidePort)).size).toBe(1);
  });

  it('a bad remote gives a friendly summary and keeps the state', () => {
    const r = run({ kind: 'send', host: 'PC1', remote: 'not an address' });
    expect(r.state).toEqual(start);
    expect(r.summary).toMatch(/not a valid/i);
  });

  it('icmp needs no port and keeps its own rows', () => {
    const r = run(send('PC1', 'icmp'));
    expect(r.state.table[0]?.proto).toBe('icmp');
    expect(r.state.table[0]?.outsidePort).toBe(49152);
  });

  it('throws RangeError for an unknown host or protocol', () => {
    expect(() =>
      tryNat(start, { kind: 'send', host: 'PC9' as 'PC1', remote: WEB }),
    ).toThrow(RangeError);
    expect(() =>
      tryNat(start, {
        kind: 'send',
        host: 'PC1',
        remote: WEB,
        proto: 'sctp' as 'tcp',
      }),
    ).toThrow(RangeError);
  });
});

describe('tryNat reply', () => {
  it('translates a reply back to the inside host of that row', () => {
    const r = run(send('PC1'), send('PC2'), { kind: 'reply', row: 2 });
    expect(r.summary).toContain('192.168.1.20:51000');
    expect(r.summary).toContain('PC2');
    expect(r.summary).toContain('198.51.100.7:49153');
  });

  it('a reply for a missing row is a friendly message, not an exception', () => {
    for (const row of [0, 1, 5, -3, 1.5, NaN]) {
      const r = tryNat(start, { kind: 'reply', row });
      expect(r.state).toEqual(start);
      expect(r.summary).toMatch(/no row/i);
    }
  });

  it('a reply refreshes the row age', () => {
    const r = run(
      send('PC1'),
      { kind: 'wait', seconds: 30 },
      { kind: 'reply', row: 1 },
    );
    expect(r.state.table[0]?.lastUsedAt).toBe(30);
  });
});

describe('tryNat unsolicited', () => {
  it('a port nobody holds is dropped with the no-mapping reason', () => {
    const r = run(send('PC1'), { kind: 'unsolicited', port: 49200 });
    expect(r.summary).toMatch(/dropped/i);
    expect(r.summary).toMatch(/no row/i);
    expect(r.state.table).toHaveLength(1);
  });

  it('a port that a row holds is still dropped when the sender is not that row remote', () => {
    const r = run(send('PC1'), { kind: 'unsolicited', port: 49152 });
    expect(r.summary).toMatch(/dropped/i);
    expect(r.summary).toMatch(/row 1/i);
    expect(r.summary).toMatch(/not from the remote/i);
  });

  it('throws RangeError for a port outside 1 to 65535', () => {
    for (const port of [0, -1, 65536, 1.5, NaN]) {
      expect(() => tryNat(start, { kind: 'unsolicited', port })).toThrow(
        RangeError,
      );
    }
  });
});

describe('tryNat wait', () => {
  it('120 seconds removes a UDP row only', () => {
    const r = run(send('PC1', 'udp'), send('PC2', 'tcp'), {
      kind: 'wait',
      seconds: NAT_TIMEOUT_SECONDS.udp,
    });
    expect(r.state.table.map((e) => e.proto)).toEqual(['tcp']);
    expect(r.state.now).toBe(120);
    expect(r.summary).toMatch(/1 row/);
  });

  it('60 seconds removes an ICMP row, and 7440 removes a TCP row', () => {
    const i = run(send('PC1', 'icmp'), { kind: 'wait', seconds: 60 });
    expect(i.state.table).toEqual([]);
    const t = run(send('PC1'), { kind: 'wait', seconds: 7439 });
    expect(t.state.table).toHaveLength(1);
    const u = run(send('PC1'), { kind: 'wait', seconds: 7440 });
    expect(u.state.table).toEqual([]);
  });

  it('says so when nothing timed out, and the freed port is reused', () => {
    const r = run(send('PC1'), { kind: 'wait', seconds: 1 });
    expect(r.summary).toMatch(/no row timed out/i);
    const reuse = run(
      send('PC1', 'udp'),
      { kind: 'wait', seconds: 120 },
      send('PC2', 'udp'),
    );
    expect(reuse.state.table.map((e) => e.outsidePort)).toEqual([49152]);
  });

  it('throws RangeError for a negative or fractional wait', () => {
    for (const seconds of [-1, 0.5, NaN, Infinity]) {
      expect(() => tryNat(start, { kind: 'wait', seconds })).toThrow(
        RangeError,
      );
    }
  });

  it('does not change the state it was given', () => {
    const before = run(send('PC1')).state;
    const copy = structuredClone(before);
    tryNat(before, { kind: 'wait', seconds: 7440 });
    tryNat(before, send('PC2'));
    expect(before).toEqual(copy);
  });
});
