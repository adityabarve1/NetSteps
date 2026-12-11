import { describe, expect, it } from 'vitest';
import { fixtureA } from '@/netcore/ipEngine.fixtures';
import { ipPing } from '@/netcore/ipEngine';
import { emptyLanState, reconcileLan } from '@/netcore/lan';

describe('reconcileLan and routers', () => {
  it('keeps the ARP cache of a router that is still there and drops one that is gone', () => {
    const state = ipPing(
      fixtureA(),
      emptyLanState(),
      'pc1',
      '192.168.2.10',
    ).state;
    expect(Object.keys(state.arpCaches).sort()).toEqual([
      'pc1',
      'pc2',
      'r1',
      'r2',
    ]);
    expect(reconcileLan(fixtureA(), state)).toBe(state);
    const without = {
      devices: fixtureA().devices.filter((d) => d.id !== 'r2'),
      links: fixtureA().links,
    };
    expect(Object.keys(reconcileLan(without, state).arpCaches).sort()).toEqual([
      'pc1',
      'pc2',
      'r1',
    ]);
  });
});
