// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab } from '@/labs/labTasks';
import {
  advanceClock,
  emptyLanState,
  lanPing,
  type LanState,
} from '@/netcore/lan';
import { macForIndex } from '@/netcore/mac';
import type { Device, Link, Network } from '@/netcore/network';
import { arpLabTasks } from './labChecks';
import { ARP_LAB_START } from './labNet';

const tasks = arpLabTasks();
const goals = (n: Network, lan: LanState = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

// The builder names devices PC1.. and Switch1.. and gives each its own MAC.
const withMacs = (n: Network): Network => ({
  ...n,
  devices: n.devices.map((d) =>
    d.kind === 'switch' ? d : { ...d, mac: macForIndex(Number(d.id.slice(2))) },
  ),
});
const start = (): Network => withMacs(ARP_LAB_START);

function pc(n: number, ip: string): Device {
  return {
    id: `pc${String(n)}`,
    kind: 'pc',
    name: `PC${String(n)}`,
    ip,
    mask: '255.255.255.0',
    mac: macForIndex(n),
    x: 0,
    y: 0,
  };
}
const sw = (n: number): Device => ({
  id: `switch${String(n)}`,
  kind: 'switch',
  name: `Switch${String(n)}`,
  x: 0,
  y: 0,
});
let counter = 0;
const cable = (a: string, b: string, port?: number): Link => ({
  id: `c${String((counter += 1))}`,
  a,
  b,
  ...(port === undefined ? {} : { bPort: port }),
});

function pings(n: Network, from: string, ...to: string[]): LanState {
  let lan = emptyLanState();
  for (const ip of to) lan = lanPing(n, lan, from, ip).state;
  return lan;
}
const IP2 = '192.168.1.20';
const IP3 = '192.168.1.30';

describe('the lab start', () => {
  it('has PC1, PC2, PC3 and Switch1, addressed in 192.168.1.0/24, already cabled', () => {
    expect(ARP_LAB_START.devices.map((d) => d.name)).toEqual([
      'PC1',
      'PC2',
      'PC3',
      'Switch1',
    ]);
    expect(ARP_LAB_START.devices.map((d) => d.ip)).toEqual([
      '192.168.1.10',
      '192.168.1.20',
      '192.168.1.30',
      undefined,
    ]);
    expect(ARP_LAB_START.links).toHaveLength(3);
    for (const l of ARP_LAB_START.links) expect(l.b).toBe('switch1');
  });

  it('has three goals, none done at mount', () => {
    expect(tasks).toHaveLength(3);
    expect(tasks.map((t) => t.description)).toEqual([
      'PC1’s ARP cache holds PC2’s address',
      'PC2’s ARP cache holds PC1’s address',
      'PC1’s ARP cache holds PC2 and PC3 at the same time',
    ]);
    expect(goals(start())).toEqual([false, false, false]);
  });
});

describe('the goals after pings', () => {
  it('after PC1 pings PC2: goals 1 and 2 are true and goal 3 is not', () => {
    const n = start();
    expect(goals(n, pings(n, 'pc1', IP2))).toEqual([true, true, false]);
  });

  it('after PC1 also pings PC3 within 60 seconds: all three goals', () => {
    const n = start();
    expect(goals(n, pings(n, 'pc1', IP2, IP3))).toEqual([true, true, true]);
  });

  it('PC1 pinging only PC3 teaches PC1 and PC3, so goals 1 and 2 stay false', () => {
    const n = start();
    expect(goals(n, pings(n, 'pc1', IP3))).toEqual([false, false, false]);
  });

  it('PC2 pinging PC1 fills both caches the other way round: goal 2 true, goal 1 true', () => {
    const n = start();
    expect(goals(n, pings(n, 'pc2', '192.168.1.10'))).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('pinging an address nobody owns ticks nothing', () => {
    const n = start();
    expect(goals(n, pings(n, 'pc1', '192.168.1.99'))).toEqual([
      false,
      false,
      false,
    ]);
  });
});

describe('the expired-state case', () => {
  it('after 60 seconds every goal is false again', () => {
    const n = start();
    const lan = pings(n, 'pc1', IP2, IP3);
    expect(goals(n, advanceClock(lan, 60))).toEqual([false, false, false]);
  });

  it('after 50 seconds the answers are still fresh', () => {
    const n = start();
    const lan = pings(n, 'pc1', IP2, IP3);
    expect(goals(n, advanceClock(lan, 50))).toEqual([true, true, true]);
  });

  it('PC1’s answer for PC2 expires first; PC2 keeps PC1 because it heard PC1 ask about PC3 (RFC 826 refresh)', () => {
    const n = start();
    let lan = pings(n, 'pc1', IP2);
    lan = advanceClock(lan, 30);
    lan = lanPing(n, lan, 'pc1', IP3).state;
    lan = advanceClock(lan, 29);
    // PC1's entry for PC2 is 60 seconds old and its entry for PC3 is 29.
    // PC2's entry for PC1 was refreshed 30 seconds ago by the question about PC3.
    expect(goals(n, lan)).toEqual([false, true, false]);
  });
});

describe('the changed-address case', () => {
  it('PC2 getting a new IP after caching makes goal 1 false, and goal 2 stays true', () => {
    const n = start();
    const lan = pings(n, 'pc1', IP2);
    const changed: Network = {
      ...n,
      devices: n.devices.map((d) =>
        d.id === 'pc2' ? { ...d, ip: '192.168.1.25' } : d,
      ),
    };
    expect(goals(changed, lan)).toEqual([false, true, false]);
  });

  it('the cached MAC must be the MAC of the device that has the address now', () => {
    const n = start();
    const lan = pings(n, 'pc1', IP2);
    const swapped: Network = {
      ...n,
      devices: n.devices.map((d) =>
        d.id === 'pc2' ? { ...d, mac: macForIndex(9) } : d,
      ),
    };
    expect(goals(swapped, lan)[0]).toBe(false);
  });
});

describe('the moved-cable case', () => {
  it('moving PC2 behind Switch2 and pinging again gives no answer, so goal 1 is false after the cache expires', () => {
    const n = start();
    const lan = advanceClock(pings(n, 'pc1', IP2), 60);
    const moved: Network = {
      devices: [...n.devices, sw(2)],
      links: [
        cable('pc1', 'switch1', 1),
        cable('pc2', 'switch2', 1),
        cable('pc3', 'switch1', 3),
      ],
    };
    const lan2 = lanPing(moved, lan, 'pc1', IP2).state;
    expect(goals(moved, lan2)).toEqual([false, false, false]);
  });

  it('a pc with no cable at all learns nothing', () => {
    const n: Network = { ...start(), links: [] };
    expect(goals(n, pings(n, 'pc1', IP2))).toEqual([false, false, false]);
  });
});

describe('the duplicate-IP case', () => {
  it('with PC3 also on .20 the last reply wins: PC1 caches PC3’s MAC, so goal 1 is false', () => {
    const n = start();
    const dup: Network = {
      ...n,
      devices: n.devices.map((d) => (d.id === 'pc3' ? { ...d, ip: IP2 } : d)),
    };
    const lan = pings(dup, 'pc1', IP2);
    expect(lan.arpCaches.pc1?.map((e) => e.mac)).toEqual([macForIndex(3)]);
    expect(goals(dup, lan)).toEqual([false, true, false]);
  });
});

describe('the direct-cable case', () => {
  it('a cable straight from PC1 to PC2 fills the caches by itself, and only those two goals tick', () => {
    const n: Network = { ...start(), links: [cable('pc1', 'pc2')] };
    expect(goals(n, pings(n, 'pc1', IP2))).toEqual([true, true, false]);
  });

  it('a direct PC1 to PC3 cable cannot tick the PC2 goals', () => {
    const n: Network = { ...start(), links: [cable('pc1', 'pc3')] };
    expect(goals(n, pings(n, 'pc1', IP2, IP3))).toEqual([false, false, false]);
  });
});

describe('the distraction case', () => {
  it('full caches on PC4 and PC5 behind Switch2 tick nothing', () => {
    const n: Network = {
      devices: [
        ...start().devices,
        pc(4, '192.168.1.40'),
        pc(5, '192.168.1.50'),
        sw(2),
      ],
      links: [
        ...start().links,
        cable('pc4', 'switch2', 1),
        cable('pc5', 'switch2', 2),
      ],
    };
    const lan = pings(n, 'pc4', '192.168.1.50');
    expect(lan.arpCaches.pc4).toHaveLength(1);
    expect(goals(n, lan)).toEqual([false, false, false]);
  });

  it('extra computers on the same switch do not change a true goal', () => {
    const n: Network = {
      devices: [...start().devices, pc(4, '192.168.1.40')],
      links: [...start().links, cable('pc4', 'switch1', 4)],
    };
    const lan = pings(n, 'pc1', IP2, IP3, '192.168.1.40');
    expect(goals(n, lan)).toEqual([true, true, true]);
  });

  it('computers with other names do not stand in for PC1 and PC2', () => {
    const n: Network = {
      devices: [
        pc(4, '192.168.1.40'),
        pc(5, '192.168.1.50'),
        pc(6, '192.168.1.60'),
        sw(1),
      ],
      links: [
        cable('pc4', 'switch1', 1),
        cable('pc5', 'switch1', 2),
        cable('pc6', 'switch1', 3),
      ],
    };
    const lan = pings(n, 'pc4', '192.168.1.50', '192.168.1.60');
    expect(goals(n, lan)).toEqual([false, false, false]);
  });

  it('a malformed network never crashes the checks', () => {
    const bad = { devices: null, links: 3 } as unknown as Network;
    expect(goals(bad)).toEqual([false, false, false]);
  });
});
