import { describe, expect, it } from 'vitest';
import { allocateVlsm } from './vlsm';
import type { VlsmRequest } from './vlsm';

const sixRequests: VlsmRequest[] = [
  { name: 'A', hosts: 100 },
  { name: 'B', hosts: 50 },
  { name: 'C', hosts: 25 },
  { name: 'D', hosts: 10 },
  { name: 'P1', hosts: 2 },
  { name: 'P2', hosts: 2 },
];

describe('allocateVlsm: the lesson example', () => {
  it('places largest first, aligned, lowest address first', () => {
    const result = allocateVlsm('192.168.10.0/24', sixRequests);
    expect(result).toEqual({
      ok: true,
      allocations: [
        {
          name: 'A',
          hosts: 100,
          cidr: '192.168.10.0/25',
          network: '192.168.10.0',
          firstHost: '192.168.10.1',
          lastHost: '192.168.10.126',
          broadcast: '192.168.10.127',
          size: 128,
          usableHosts: 126,
          wasted: 26,
        },
        {
          name: 'B',
          hosts: 50,
          cidr: '192.168.10.128/26',
          network: '192.168.10.128',
          firstHost: '192.168.10.129',
          lastHost: '192.168.10.190',
          broadcast: '192.168.10.191',
          size: 64,
          usableHosts: 62,
          wasted: 12,
        },
        {
          name: 'C',
          hosts: 25,
          cidr: '192.168.10.192/27',
          network: '192.168.10.192',
          firstHost: '192.168.10.193',
          lastHost: '192.168.10.222',
          broadcast: '192.168.10.223',
          size: 32,
          usableHosts: 30,
          wasted: 5,
        },
        {
          name: 'D',
          hosts: 10,
          cidr: '192.168.10.224/28',
          network: '192.168.10.224',
          firstHost: '192.168.10.225',
          lastHost: '192.168.10.238',
          broadcast: '192.168.10.239',
          size: 16,
          usableHosts: 14,
          wasted: 4,
        },
        {
          name: 'P1',
          hosts: 2,
          cidr: '192.168.10.240/30',
          network: '192.168.10.240',
          firstHost: '192.168.10.241',
          lastHost: '192.168.10.242',
          broadcast: '192.168.10.243',
          size: 4,
          usableHosts: 2,
          wasted: 0,
        },
        {
          name: 'P2',
          hosts: 2,
          cidr: '192.168.10.244/30',
          network: '192.168.10.244',
          firstHost: '192.168.10.245',
          lastHost: '192.168.10.246',
          broadcast: '192.168.10.247',
          size: 4,
          usableHosts: 2,
          wasted: 0,
        },
      ],
      freeBlocks: ['192.168.10.248/29'],
      totalWasted: 47,
    });
  });

  it('gives each name the same block whatever the request order, except tied sizes swap', () => {
    const order = ['P2', 'C', 'A', 'D', 'B', 'P1'];
    const shuffled = order.flatMap((n) =>
      sixRequests.filter((r) => r.name === n),
    );
    const a = allocateVlsm('192.168.10.0/24', sixRequests);
    const b = allocateVlsm('192.168.10.0/24', shuffled);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    const byName = (r: typeof a): Record<string, string> =>
      Object.fromEntries(r.allocations.map((x) => [x.name, x.cidr]));
    // P1 and P2 tie (2 hosts each) and ties keep input order, so they swap
    // blocks when listed the other way round; every other name is unchanged.
    expect(byName(b)).toEqual({
      ...byName(a),
      P1: byName(a).P2,
      P2: byName(a).P1,
    });
    expect(b.freeBlocks).toEqual(a.freeBlocks);
  });
});

describe('allocateVlsm: other cases', () => {
  it('keeps input order for ties', () => {
    const result = allocateVlsm('10.0.0.0/24', [
      { name: 'first', hosts: 10 },
      { name: 'second', hosts: 10 },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.allocations.map((a) => [a.name, a.cidr])).toEqual([
      ['first', '10.0.0.0/28'],
      ['second', '10.0.0.16/28'],
    ]);
    expect(result.freeBlocks).toEqual([
      '10.0.0.32/27',
      '10.0.0.64/26',
      '10.0.0.128/25',
    ]);
  });

  it('reports a request that cannot fit', () => {
    const result = allocateVlsm('192.168.10.0/24', [
      { name: 'big', hosts: 200 },
      { name: 'tiny', hosts: 1 },
    ]);
    expect(result).toMatchObject({
      ok: false,
      reason: 'does-not-fit',
      neededAddresses: 260,
      availableAddresses: 256,
    });
    expect(result.ok ? '' : result.message.length).toBeGreaterThan(0);
  });

  it('reports a single request larger than the parent', () => {
    const result = allocateVlsm('192.168.10.0/24', [
      { name: 'huge', hosts: 1000 },
    ]);
    expect(result).toMatchObject({
      ok: false,
      reason: 'does-not-fit',
      neededAddresses: 1024,
      availableAddresses: 256,
    });
  });

  it('fills a parent exactly', () => {
    const result = allocateVlsm('10.0.0.0/24', [
      { name: 'a', hosts: 126 },
      { name: 'b', hosts: 126 },
    ]);
    expect(result).toMatchObject({ ok: true, freeBlocks: [], totalWasted: 0 });
  });

  it('rejects invalid requests', () => {
    const bad: VlsmRequest[][] = [
      [{ name: 'x', hosts: 0 }],
      [{ name: 'x', hosts: -5 }],
      [{ name: 'x', hosts: 1.5 }],
      [{ name: 'x', hosts: NaN }],
      [{ name: 'x', hosts: Infinity }],
      [{ name: 'x', hosts: 4294967295 }],
      [{ name: '', hosts: 5 }],
      [{ name: '   ', hosts: 5 }],
      [{ name: 5 as unknown as string, hosts: 5 }],
      [{ name: 'x', hosts: '5' as unknown as number }],
      [null as unknown as VlsmRequest],
      Array.from({ length: 65 }, (_v, i) => ({
        name: `n${String(i)}`,
        hosts: 1,
      })),
    ];
    for (const requests of bad) {
      const result = allocateVlsm('10.0.0.0/8', requests);
      expect(result, JSON.stringify(requests).slice(0, 60)).toMatchObject({
        ok: false,
        reason: 'invalid-request',
      });
    }
    expect(
      allocateVlsm('10.0.0.0/8', 'x' as unknown as VlsmRequest[]),
    ).toMatchObject({ ok: false, reason: 'invalid-request' });
  });

  it('accepts exactly 64 requests', () => {
    const requests = Array.from({ length: 64 }, (_v, i) => ({
      name: `n${String(i)}`,
      hosts: 2,
    }));
    const result = allocateVlsm('10.0.0.0/16', requests);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.allocations).toHaveLength(64);
  });

  it('rejects an invalid parent', () => {
    for (const parent of ['192.168.10.0/33', 'nope', '', ' 10.0.0.0/8']) {
      expect(allocateVlsm(parent, sixRequests), parent).toMatchObject({
        ok: false,
        reason: 'invalid-parent',
      });
    }
    expect(
      allocateVlsm(undefined as unknown as string, sixRequests),
    ).toMatchObject({ ok: false, reason: 'invalid-parent' });
  });

  it('checks the parent before the requests', () => {
    expect(allocateVlsm('nope', [{ name: '', hosts: 0 }])).toMatchObject({
      reason: 'invalid-parent',
    });
  });

  it('returns the whole parent as free when there are no requests', () => {
    expect(allocateVlsm('192.168.10.0/24', [])).toEqual({
      ok: true,
      allocations: [],
      freeBlocks: ['192.168.10.0/24'],
      totalWasted: 0,
    });
  });

  it('masks a parent with host bits', () => {
    const result = allocateVlsm('192.168.10.77/24', [
      { name: 'a', hosts: 100 },
    ]);
    expect(result).toMatchObject({
      ok: true,
      freeBlocks: ['192.168.10.128/25'],
    });
    if (result.ok) expect(result.allocations[0]?.cidr).toBe('192.168.10.0/25');
  });

  it('turns point-to-point requests into /31 when allowed', () => {
    const result = allocateVlsm(
      '10.0.0.0/29',
      [
        { name: 'p1', hosts: 2 },
        { name: 'p2', hosts: 2 },
      ],
      { allowSlash31: true },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.allocations.map((a) => a.cidr)).toEqual([
      '10.0.0.0/31',
      '10.0.0.2/31',
    ]);
    expect(result.allocations[0]).toMatchObject({
      firstHost: '10.0.0.0',
      lastHost: '10.0.0.1',
      broadcast: '10.0.0.1',
      size: 2,
      usableHosts: 2,
      wasted: 0,
    });
    expect(result.freeBlocks).toEqual(['10.0.0.4/30']);
  });

  it('gives one host a /30 and counts the waste', () => {
    const result = allocateVlsm('10.0.0.0/24', [{ name: 'one', hosts: 1 }]);
    expect(result.ok && result.allocations[0]).toMatchObject({
      cidr: '10.0.0.0/30',
      wasted: 1,
    });
  });

  it('works at the very top and bottom of the address space', () => {
    const top = allocateVlsm('255.255.255.0/24', [{ name: 'a', hosts: 100 }]);
    expect(top).toMatchObject({
      ok: true,
      freeBlocks: ['255.255.255.128/25'],
    });
    const whole = allocateVlsm('0.0.0.0/0', [{ name: 'a', hosts: 4294967294 }]);
    expect(whole).toMatchObject({ ok: true, freeBlocks: [] });
    if (whole.ok) expect(whole.allocations[0]?.cidr).toBe('0.0.0.0/0');
  });
});
