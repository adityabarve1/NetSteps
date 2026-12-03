// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab, switchLearned } from '@/labs/labTasks';
import {
  advanceClock,
  emptyLanState,
  lanPing,
  type LanState,
} from '@/netcore/lan';
import { macForIndex } from '@/netcore/mac';
import type { Device, Link, Network } from '@/netcore/network';
import { SWITCH_LAB_START } from './labNet';
import { switchLabTasks } from './labChecks';

const tasks = switchLabTasks();
const goals = (n: Network, lan: LanState = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

// The builder names devices PC1.. and Switch1.. and gives each its own MAC.
const withMacs = (n: Network): Network => ({
  ...n,
  devices: n.devices.map((d) =>
    d.kind === 'switch' ? d : { ...d, mac: macForIndex(Number(d.id.slice(2))) },
  ),
});
const start = (): Network => withMacs(SWITCH_LAB_START);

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

const cabled = (): Network => ({
  ...start(),
  links: [
    cable('pc1', 'switch1', 1),
    cable('pc2', 'switch1', 2),
    cable('pc3', 'switch1', 3),
  ],
});

function pings(n: Network, from: string, ...to: string[]): LanState {
  let lan = emptyLanState();
  for (const ip of to) lan = lanPing(n, lan, from, ip).state;
  return lan;
}
const learnedAll = (n: Network) =>
  pings(n, 'pc1', '192.168.1.20', '192.168.1.30');

describe('the lab start', () => {
  it('has PC1, PC2, PC3 and Switch1, addressed in 192.168.1.0/24, with no cables', () => {
    expect(SWITCH_LAB_START.devices.map((d) => d.name)).toEqual([
      'PC1',
      'PC2',
      'PC3',
      'Switch1',
    ]);
    expect(SWITCH_LAB_START.devices.map((d) => d.ip)).toEqual([
      '192.168.1.10',
      '192.168.1.20',
      '192.168.1.30',
      undefined,
    ]);
    expect(SWITCH_LAB_START.links).toEqual([]);
  });

  it('shows three goals, none done at mount', () => {
    expect(tasks).toHaveLength(3);
    expect(goals(start())).toEqual([false, false, false]);
  });
});

describe('goal 1: each PC is cabled to Switch1', () => {
  it('is true only when PC1, PC2 and PC3 each end on Switch1', () => {
    expect(goals(cabled())[0]).toBe(true);
    const two = { ...start(), links: cabled().links.slice(0, 2) };
    expect(goals(two)[0]).toBe(false);
  });

  it('is false for a direct PC1 to PC3 cable', () => {
    const n: Network = {
      ...cabled(),
      links: [...cabled().links, cable('pc1', 'pc3')],
    };
    expect(goals(n)[0]).toBe(false);
  });

  it('is false when PC2 is cabled to Switch2 instead', () => {
    const n: Network = {
      devices: [...start().devices, sw(2)],
      links: [
        cable('pc1', 'switch1', 1),
        cable('pc2', 'switch2', 1),
        cable('pc3', 'switch1', 3),
      ],
    };
    expect(goals(n)[0]).toBe(false);
  });

  it('is false when the PCs reach Switch1 only through Switch2', () => {
    const n: Network = {
      devices: [...start().devices, sw(2)],
      links: [
        cable('pc1', 'switch2', 1),
        cable('pc2', 'switch2', 2),
        cable('pc3', 'switch2', 3),
        cable('switch2', 'switch1', 4),
      ],
    };
    expect(goals(n)[0]).toBe(false);
  });

  it('does not tick for the right kind of devices under other names', () => {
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
    expect(goals(n)).toEqual([false, false, false]);
  });
});

describe('goals 2 and 3 after the pings', () => {
  it('cabled but nothing sent: the table goal waits for traffic', () => {
    expect(goals(cabled())).toEqual([true, false, true]);
  });

  it('cabled and pinged: all three goals', () => {
    const n = cabled();
    expect(goals(n, learnedAll(n))).toEqual([true, true, true]);
  });

  it('pinging only PC2 leaves PC3 out of the table (goal 2 false)', () => {
    const n = cabled();
    const lan = pings(n, 'pc1', '192.168.1.20');
    expect(goals(n, lan)[1]).toBe(false);
  });

  it('goal 2 reads the table of Switch1 for each PC by MAC and port', () => {
    const n = cabled();
    const lan = learnedAll(n);
    for (const name of ['PC1', 'PC2', 'PC3']) {
      expect(switchLearned(n, lan, 'Switch1', name)).toBe(true);
    }
  });
});

describe('the expired-state case', () => {
  it('after 300 seconds goal 2 is false while goals 1 and 3 stay true', () => {
    const n = cabled();
    const lan = advanceClock(learnedAll(n), 300);
    expect(goals(n, lan)).toEqual([true, false, true]);
  });

  it('20 seconds is not long enough for the rows to expire', () => {
    const n = cabled();
    const lan = advanceClock(learnedAll(n), 20);
    expect(goals(n, lan)[1]).toBe(true);
  });

  it('pinging again after the wait fills the table again', () => {
    const n = cabled();
    let lan = advanceClock(learnedAll(n), 300);
    lan = lanPing(n, lan, 'pc1', '192.168.1.20').state;
    lan = lanPing(n, lan, 'pc1', '192.168.1.30').state;
    expect(goals(n, lan)).toEqual([true, true, true]);
  });
});

describe('the moved-cable case', () => {
  it('moving PC2 to Switch2 makes goals 1 and 2 false', () => {
    const n = cabled();
    const lan = learnedAll(n);
    const moved: Network = {
      devices: [...n.devices, sw(2)],
      links: [
        cable('pc1', 'switch1', 1),
        cable('pc2', 'switch2', 1),
        cable('pc3', 'switch1', 3),
      ],
    };
    const g = goals(moved, lan);
    expect(g[0]).toBe(false);
    expect(g[1]).toBe(false);
  });

  it('moving PC2 to another port of Switch1 makes the old row wrong', () => {
    const n = cabled();
    const lan = learnedAll(n);
    const moved: Network = {
      ...n,
      links: [
        cable('pc1', 'switch1', 1),
        cable('pc2', 'switch1', 4),
        cable('pc3', 'switch1', 3),
      ],
    };
    expect(goals(moved, lan)[1]).toBe(false);
  });
});

describe('the duplicate-IP case', () => {
  it('PC2 and PC3 with the same address do not tick both goals 2 and 3', () => {
    const n: Network = {
      ...cabled(),
      devices: cabled().devices.map((d) =>
        d.id === 'pc3' ? { ...d, ip: '192.168.1.20' } : d,
      ),
    };
    const lan = pings(n, 'pc1', '192.168.1.20');
    const g = goals(n, lan);
    expect(g[1] && g[2]).toBe(false);
  });

  it('PC3 with the address of PC1 does not count as a ping to PC3', () => {
    const n: Network = {
      ...cabled(),
      devices: cabled().devices.map((d) =>
        d.id === 'pc3' ? { ...d, ip: '192.168.1.10' } : d,
      ),
    };
    expect(goals(n, learnedAll(n))[2]).toBe(false);
  });
});

describe('the direct-cable case', () => {
  it('a cable from PC1 straight to PC3 passes no goal', () => {
    const n: Network = { ...start(), links: [cable('pc1', 'pc3')] };
    const lan = pings(n, 'pc1', '192.168.1.30');
    expect(goals(n, lan)).toEqual([false, false, true]);
  });
});

describe('the distraction case', () => {
  it('a learned table on Switch2 for PC4 to PC6 ticks nothing', () => {
    const n: Network = {
      devices: [
        ...start().devices,
        pc(4, '192.168.1.40'),
        pc(5, '192.168.1.50'),
        pc(6, '192.168.1.60'),
        sw(2),
      ],
      links: [
        cable('pc4', 'switch2', 1),
        cable('pc5', 'switch2', 2),
        cable('pc6', 'switch2', 3),
      ],
    };
    const lan = pings(n, 'pc4', '192.168.1.50', '192.168.1.60');
    expect(goals(n, lan)).toEqual([false, false, false]);
  });

  it('three learned rows on Switch1 for other devices do not tick goal 2', () => {
    const n: Network = {
      devices: [
        pc(1, '192.168.1.10'),
        pc(2, '192.168.1.20'),
        pc(3, '192.168.1.30'),
        pc(4, '192.168.1.40'),
        sw(1),
        sw(2),
      ],
      links: [
        cable('pc1', 'switch1', 1),
        cable('pc2', 'switch2', 1),
        cable('pc3', 'switch1', 3),
        cable('pc4', 'switch1', 4),
      ],
    };
    const lan = pings(n, 'pc1', '192.168.1.30', '192.168.1.40');
    expect(lan.macTables.switch1).toHaveLength(3);
    expect(goals(n, lan)[1]).toBe(false);
  });

  it('a malformed network never crashes the checks', () => {
    const bad = { devices: null, links: 3 } as unknown as Network;
    expect(goals(bad)).toEqual([false, false, false]);
  });
});

describe('the ping goal needs both directions', () => {
  it('PC3 on another subnet mask cannot ping back, so goal 3 stays false', () => {
    const n: Network = {
      ...cabled(),
      devices: cabled().devices.map((d) =>
        d.id === 'pc3' ? { ...d, mask: '255.255.255.252' } : d,
      ),
    };
    expect(goals(n, learnedAll(n))[2]).toBe(false);
  });
});
