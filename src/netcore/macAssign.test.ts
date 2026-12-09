import { describe, expect, it } from 'vitest';
import { macForIndex } from './mac';
import { canonicalMacs, lowestFreeMac, networkMacs } from './macAssign';

describe('lowestFreeMac', () => {
  it('starts at index 1 and skips taken addresses', () => {
    expect(lowestFreeMac(new Set())).toBe(macForIndex(1));
    expect(lowestFreeMac(new Set([macForIndex(1), macForIndex(3)]))).toBe(
      macForIndex(2),
    );
  });

  it('can hand out index 255 and then runs out with null', () => {
    const all = (upTo: number) =>
      new Set(Array.from({ length: upTo }, (_, i) => macForIndex(i + 1)));
    expect(lowestFreeMac(all(254))).toBe(macForIndex(255));
    expect(lowestFreeMac(all(255))).toBeNull();
  });
});

describe('canonicalMacs', () => {
  it('canonicalises valid values and ignores everything else', () => {
    const got = canonicalMacs([
      '00-00-5E-00-53-01',
      'zz',
      undefined,
      42,
      null,
      '0:0:5e:0:53:2',
    ]);
    expect([...got]).toEqual(['00:00:5e:00:53:01', '00:00:5e:00:53:02']);
  });

  it('treats the same address in two spellings as one', () => {
    expect(canonicalMacs(['00:00:5E:00:53:01', '00-00-5e-00-53-01']).size).toBe(
      1,
    );
  });
});

describe('networkMacs', () => {
  it('collects device MACs and router interface MACs, canonicalised', () => {
    const got = networkMacs([
      { id: 'a', kind: 'pc', name: 'a', x: 0, y: 0, mac: macForIndex(1) },
      {
        id: 'r',
        kind: 'router',
        name: 'r',
        x: 0,
        y: 0,
        interfaces: [
          { port: 1, mac: '00-00-5E-00-53-02' },
          { port: 2, mac: 'zz' },
        ],
      },
      { id: 's', kind: 'switch', name: 's', x: 0, y: 0 },
    ]);
    expect([...got].sort()).toEqual([macForIndex(1), macForIndex(2)]);
  });

  it('ignores hostile interface lists', () => {
    const base = { id: 'r', kind: 'router', name: 'r', x: 0, y: 0 } as const;
    for (const interfaces of [null, 'x', 5, [null, 7, {}]]) {
      const device = { ...base, interfaces } as never;
      expect(networkMacs([device]).size).toBe(0);
    }
  });
});
