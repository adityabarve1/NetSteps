import { describe, expect, it } from 'vitest';
import { overlaps } from './cidr';
import { allocateVlsm, fixedLengthPlan } from './vlsm';
import type { VlsmRequest } from './vlsm';

const sixRequests: VlsmRequest[] = [
  { name: 'A', hosts: 100 },
  { name: 'B', hosts: 50 },
  { name: 'C', hosts: 25 },
  { name: 'D', hosts: 10 },
  { name: 'P1', hosts: 2 },
  { name: 'P2', hosts: 2 },
];

describe('fixedLengthPlan', () => {
  it('shows why a single prefix length is not enough', () => {
    expect(fixedLengthPlan('192.168.10.0/24', sixRequests)).toEqual({
      prefix: 25,
      subnetsAvailable: 2,
      subnetsNeeded: 6,
      fits: false,
    });
  });

  it('fits when there are enough equal subnets', () => {
    expect(
      fixedLengthPlan('192.168.10.0/24', [
        { name: 'a', hosts: 50 },
        { name: 'b', hosts: 40 },
        { name: 'c', hosts: 30 },
      ]),
    ).toEqual({
      prefix: 26,
      subnetsAvailable: 4,
      subnetsNeeded: 3,
      fits: true,
    });
  });

  it('reports zero subnets when the largest request is bigger than the parent', () => {
    expect(
      fixedLengthPlan('192.168.10.0/24', [{ name: 'a', hosts: 1000 }]),
    ).toEqual({
      prefix: 22,
      subnetsAvailable: 0,
      subnetsNeeded: 1,
      fits: false,
    });
  });

  it('gives one subnet when the largest request needs the whole parent', () => {
    expect(
      fixedLengthPlan('192.168.10.0/24', [{ name: 'a', hosts: 200 }]),
    ).toEqual({
      prefix: 24,
      subnetsAvailable: 1,
      subnetsNeeded: 1,
      fits: true,
    });
  });

  it('returns null for a bad parent, bad requests or no requests', () => {
    expect(fixedLengthPlan('nope', sixRequests)).toBeNull();
    expect(fixedLengthPlan('10.0.0.0/8', [])).toBeNull();
    expect(fixedLengthPlan('10.0.0.0/8', [{ name: 'x', hosts: 0 }])).toBeNull();
    expect(
      fixedLengthPlan('10.0.0.0/8', 'x' as unknown as VlsmRequest[]),
    ).toBeNull();
  });
});

describe('allocateVlsm properties', () => {
  it('never overlaps and always stays inside the parent (seeded)', () => {
    let state = 42;
    const next = (): number => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
    for (let i = 0; i < 300; i += 1) {
      const count = 1 + (next() % 8);
      const requests = Array.from({ length: count }, (_v, k) => ({
        name: `r${String(k)}`,
        hosts: 1 + (next() % 60),
      }));
      const result = allocateVlsm('10.20.0.0/22', requests);
      if (!result.ok) continue;
      const blocks = [
        ...result.allocations.map((a) => a.cidr),
        ...result.freeBlocks,
      ];
      const total = [...result.allocations.map((a) => a.size)].reduce(
        (x, y) => x + y,
        0,
      );
      expect(total).toBeLessThanOrEqual(1024);
      for (let a = 0; a < blocks.length; a += 1) {
        for (let b = a + 1; b < blocks.length; b += 1) {
          expect(overlaps(blocks[a] ?? '', blocks[b] ?? '')).toBe(false);
        }
      }
    }
  });
});
