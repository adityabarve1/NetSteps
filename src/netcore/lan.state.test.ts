import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  emptyLanState,
  lanPing,
  reconcileLan,
} from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import { usableState } from '@/netcore/lanState';
import { runCommand } from '@/netcore/terminal';
import {
  configure,
  deepFreeze,
  lanFixture,
  macOf,
  withoutLink,
} from '@/netcore/lan.fixtures';

const network = lanFixture();
const warm = lanPing(network, emptyLanState(), 'pc1', '192.168.1.20').state;

describe('emptyLanState', () => {
  it('starts at second 0 with no tables and no caches', () => {
    expect(emptyLanState()).toEqual({
      now: 0,
      macTables: {},
      arpCaches: {},
      natTables: {},
      dhcpClients: {},
      dhcpBindings: {},
      dhcpFallback: {},
    });
  });

  it('returns a fresh object each time', () => {
    expect(emptyLanState()).not.toBe(emptyLanState());
  });
});

describe('advanceClock', () => {
  it('adds whole seconds', () => {
    expect(advanceClock(emptyLanState(), 5).now).toBe(5);
    expect(advanceClock(emptyLanState(), 0).now).toBe(0);
  });

  it('keeps entries just under their age limit and drops them at it', () => {
    // warm learned everything at second 0 and is now at second 1
    const justBeforeArp = advanceClock(warm, 58); // now 59
    expect(justBeforeArp.arpCaches.pc1).toHaveLength(1);
    const atArp = advanceClock(warm, 59); // now 60
    expect(atArp.arpCaches.pc1 ?? []).toEqual([]);
    expect(atArp.macTables.sw1).toHaveLength(2);
    const justBeforeMac = advanceClock(warm, 298); // now 299
    expect(justBeforeMac.macTables.sw1).toHaveLength(2);
  });

  it('empties every MAC table and ARP cache after 300 seconds', () => {
    const s = advanceClock(warm, 300);
    expect(s.now).toBe(301);
    for (const table of Object.values(s.macTables)) expect(table).toEqual([]);
    for (const cache of Object.values(s.arpCaches)) expect(cache).toEqual([]);
  });

  it('throws a RangeError for anything but whole seconds of 0 or more', () => {
    for (const bad of [
      -1,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      2 ** 53,
      '5' as unknown as number,
    ]) {
      expect(() => advanceClock(emptyLanState(), bad)).toThrow(RangeError);
    }
  });

  it('does not mutate a frozen state', () => {
    expect(() =>
      advanceClock(deepFreeze(structuredClone(warm)), 300),
    ).not.toThrow();
  });
});

describe('hostile state shapes', () => {
  const hostile = {
    now: 0,
    macTables: { sw1: 5 },
    arpCaches: { pc1: 'x' },
  } as unknown as LanState;

  it('treats a non-array table or cache as empty', () => {
    expect(() =>
      lanPing(network, hostile, 'pc1', '192.168.1.20'),
    ).not.toThrow();
    expect(() => advanceClock(hostile, 5)).not.toThrow();
    expect(() =>
      runCommand(network, 'pc1', 'arp -a', 'windows', hostile),
    ).not.toThrow();
  });
});

describe('reconcileLan', () => {
  it('returns the very same object when nothing changed', () => {
    expect(reconcileLan(network, warm)).toBe(warm);
    const empty = emptyLanState();
    expect(reconcileLan(network, empty)).toBe(empty);
  });

  it('drops the MAC-table entry of a cable that is gone and keeps the rest', () => {
    const cut = withoutLink(network, 'pc2~sw1');
    const next = reconcileLan(cut, warm);
    expect(next).not.toBe(warm);
    expect(next.macTables.sw1).toEqual([
      { mac: macOf(network, 'pc1'), port: 1, learnedAt: 0 },
    ]);
  });

  it('keeps ARP entries: hosts keep them until they expire', () => {
    const cut = withoutLink(network, 'pc2~sw1');
    expect(reconcileLan(cut, warm).arpCaches).toEqual(warm.arpCaches);
  });

  it('drops the entry when the cable moves to another port', () => {
    const moved = {
      ...network,
      links: network.links.map((l) =>
        l.id === 'pc2~sw1' ? { ...l, bPort: 7 } : l,
      ),
    };
    const next = reconcileLan(moved, warm);
    expect(next.macTables.sw1?.some((e) => e.port === 2)).toBe(false);
  });

  it('removes tables and caches of devices that no longer exist', () => {
    const gone: LanState = {
      ...warm,
      macTables: { ...warm.macTables, sw9: [] },
      arpCaches: { ...warm.arpCaches, pc9: [] },
    };
    const next = reconcileLan(network, gone);
    expect(Object.keys(next.macTables)).toEqual(['sw1']);
    // pc3 is a real device that heard the broadcast, so its (empty) cache stays
    expect(Object.keys(next.arpCaches).sort()).toEqual(['pc1', 'pc2', 'pc3']);
  });

  it('removes a table whose device is no longer a switch, and a cache whose device is not a host', () => {
    const asPc = configure(network, 'sw1', { kind: 'pc' });
    expect(reconcileLan(asPc, warm).macTables.sw1).toBeUndefined();
    const asSwitch = configure(network, 'pc1', { kind: 'switch' });
    expect(reconcileLan(asSwitch, warm).arpCaches.pc1).toBeUndefined();
  });

  it('copes with a malformed network without throwing', () => {
    expect(() => reconcileLan({ devices: [], links: [] }, warm)).not.toThrow();
    expect(reconcileLan({ devices: [], links: [] }, warm).macTables).toEqual(
      {},
    );
  });

  it('does not mutate a frozen state or network', () => {
    const cut = deepFreeze(withoutLink(network, 'pc2~sw1'));
    expect(() =>
      reconcileLan(cut, deepFreeze(structuredClone(warm))),
    ).not.toThrow();
  });
});

describe('usableState clock', () => {
  it('replaces a clock that is not a whole, safe, non-negative number', () => {
    for (const now of [1.5, 1e300, -1, NaN, Infinity, 2 ** 53]) {
      expect(usableState({ ...emptyLanState(), now }).now).toBe(0);
    }
  });

  it('keeps a whole clock', () => {
    expect(usableState({ ...emptyLanState(), now: 12 }).now).toBe(12);
  });
});
