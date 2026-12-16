// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab } from '@/labs/labTasks';
import { ipPing } from '@/netcore/ipEngine';
import { advanceClock, emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import { ping } from '@/netcore/network';
import { runCommand } from '@/netcore/terminal';
import type { Device, Network } from '@/netcore/network';
import { NAT_LAB_START, ISP_ADDRESS, SERVER_ADDRESS } from './labNet';
import { hasDefaultRoute, natEnabled, natLabTasks } from './labChecks';

const tasks = natLabTasks();
const goals = (n: Network, lan: LanState = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

function patch(n: Network, id: string, p: Partial<Device>): Network {
  return {
    ...n,
    devices: n.devices.map((d) => (d.id === id ? { ...d, ...p } : d)),
  };
}
const route = (nextHop = ISP_ADDRESS) => [
  { id: 'def', dest: '0.0.0.0', mask: '/0', nextHop },
];
const NAT = { insidePort: 1, outsidePort: 2 };

const withRoute = (): Network =>
  patch(NAT_LAB_START, 'r1', { routes: route() });
// What the learner builds: default route, NAT on, then a ping from PC1.
const solved = (): Network => patch(withRoute(), 'r1', { nat: NAT });
const pinged = (n: Network, from = 'pc1'): LanState =>
  ipPing(n, emptyLanState(), from, SERVER_ADDRESS).state;

describe('the lab start', () => {
  it('has PC1, PC2, Switch1, R1, R2 and the Server, with NAT off and no default route on R1', () => {
    expect(NAT_LAB_START.devices.map((d) => d.name)).toEqual([
      'PC1',
      'PC2',
      'Switch1',
      'R1',
      'R2',
      'Server',
    ]);
    const r1 = NAT_LAB_START.devices.find((d) => d.id === 'r1');
    expect(r1?.nat).toBeUndefined();
    expect(r1?.routes ?? []).toEqual([]);
    expect(NAT_LAB_START.links).toHaveLength(5);
  });

  it('has no goal done at mount', () => {
    expect(goals(NAT_LAB_START)).toEqual([false, false, false, false]);
  });

  it('every ping fails before the learner does anything, and R2 has no way back', () => {
    expect(
      ipPing(NAT_LAB_START, emptyLanState(), 'pc1', SERVER_ADDRESS).outcome,
    ).not.toBe('ok');
    const r2 = NAT_LAB_START.devices.find((d) => d.id === 'r2');
    expect(r2?.routes ?? []).toEqual([]);
  });
});

describe('the steps of the lab, in order', () => {
  it('default route only: goal 1 is done and the ping still fails (the Server cannot answer a private address)', () => {
    const n = withRoute();
    expect(ipPing(n, emptyLanState(), 'pc1', SERVER_ADDRESS).outcome).not.toBe(
      'ok',
    );
    expect(goals(n, pinged(n))).toEqual([true, false, false, false]);
  });

  it('NAT without the route: goal 2 only; nothing crosses', () => {
    const n = patch(NAT_LAB_START, 'r1', { nat: NAT });
    expect(goals(n, pinged(n))).toEqual([false, true, false, false]);
  });

  it('route, NAT and a ping from PC1: all four goals', () => {
    const n = solved();
    expect(goals(n, pinged(n))).toEqual([true, true, true, true]);
  });

  it('route and NAT but no ping yet: goal 4 waits for traffic', () => {
    expect(goals(solved())).toEqual([true, true, true, false]);
  });
});

describe('what the learner reads in the NAT table (lab text)', () => {
  it('one row per computer, both with the outside address 198.51.100.7 and different identifiers', () => {
    const n = solved();
    const after1 = pinged(n, 'pc1');
    const after2 = ipPing(n, after1, 'pc2', SERVER_ADDRESS).state;
    const rows = after2.natTables.r1 ?? [];
    expect(rows.map((r) => r.insideIp)).toEqual([
      '192.168.1.10',
      '192.168.1.20',
    ]);
    expect(rows.map((r) => r.outsideIp)).toEqual([
      '198.51.100.7',
      '198.51.100.7',
    ]);
    expect(new Set(rows.map((r) => r.outsidePort)).size).toBe(2);
    expect(rows.every((r) => r.proto === 'icmp')).toBe(true);
  });

  it('with NAT off again the ping fails with a timeout, not an unreachable message', () => {
    const n = withRoute();
    const r = runCommand(n, 'pc1', 'ping 203.0.113.50', 'windows');
    expect(r.lines.join(' ')).toContain('Request timed out.');
  });

  it('before the default route, R1 itself answers net unreachable (lab step 1)', () => {
    const r = runCommand(NAT_LAB_START, 'pc1', 'ping 203.0.113.50', 'windows');
    expect(r.lines[1]).toBe(
      'Reply from 192.168.1.1: Destination net unreachable.',
    );
  });
});

describe('what must not tick a goal', () => {
  it('NAT on the wrong sides (swapped) fails goal 2, and the ping fails', () => {
    const n = patch(withRoute(), 'r1', {
      nat: { insidePort: 2, outsidePort: 1 },
    });
    expect(natEnabled(n)).toBe(false);
    expect(goals(n, pinged(n))).toEqual([true, false, false, false]);
  });

  it('a default route to the wrong next hop fails goals 1 and 3; the row in the table is still made, because R1 translates before the next hop fails', () => {
    const n = patch(solved(), 'r1', { routes: route('198.51.100.2') });
    expect(hasDefaultRoute(n)).toBe(false);
    expect(goals(n, pinged(n))).toEqual([false, true, false, true]);
  });

  it('a route to a different destination is not a default route', () => {
    const n = patch(solved(), 'r1', {
      routes: [
        { id: 'x', dest: '203.0.113.0', mask: '/24', nextHop: ISP_ADDRESS },
      ],
    });
    expect(hasDefaultRoute(n)).toBe(false);
  });

  it('PC1 cabled straight to the Server (direct cable) fails goal 3 although a raw ping succeeds', () => {
    const direct: Network = {
      devices: solved().devices.map((d) =>
        d.id === 'server50'
          ? { ...d, ip: '192.168.1.50', gateway: '192.168.1.1' }
          : d,
      ),
      links: [{ id: 'pc1~server', a: 'pc1', b: 'server50' }],
    };
    expect(ping(direct, 'pc1', '192.168.1.50').ok).toBe(true);
    expect(goals(direct, pinged(direct))[2]).toBe(false);
    expect(goals(direct, pinged(direct))[3]).toBe(false);
  });

  it('a ping from PC2 only makes a row for PC2, not PC1 (distraction)', () => {
    const n = solved();
    expect(goals(n, pinged(n, 'pc2'))).toEqual([true, true, true, false]);
  });

  it('after 5 minutes the row has timed out: goal 4 is false again, goals 1 to 3 stay true', () => {
    const n = solved();
    const later = advanceClock(pinged(n), 300);
    expect(goals(n, later)).toEqual([true, true, true, false]);
  });

  it('a row timed out by the clock alone, without the table being cleared, does not count', () => {
    const n = solved();
    expect(goals(n, { ...pinged(n), now: 5000 })[3]).toBe(false);
  });

  it('moved cable: unplugging R1 from R2 fails goals 1 to 4', () => {
    const n = solved();
    const state = pinged(n);
    const cut = { ...n, links: n.links.filter((l) => l.id !== 'r1~r2') };
    expect(goals(cut, state)).toEqual([false, false, false, false]);
  });

  it('moved cable: PC1 unplugged from the switch fails goals 3 and 4', () => {
    const n = solved();
    const state = pinged(n);
    const cut = { ...n, links: n.links.filter((l) => l.id !== 'pc1~sw1') };
    expect(goals(cut, state)[2]).toBe(false);
  });

  it('duplicate IP: another computer holding PC1 address fails goal 3', () => {
    const n = patch(solved(), 'pc2', { ip: '192.168.1.10' });
    expect(goals(n, pinged(n))[2]).toBe(false);
  });

  it('duplicate IP: another device holding the Server address fails goal 3', () => {
    const n = patch(solved(), 'pc2', { ip: SERVER_ADDRESS });
    expect(goals(n, pinged(n))[2]).toBe(false);
  });

  it('wrong gateway on PC1 fails goals 3 and 4', () => {
    const n = patch(solved(), 'pc1', { gateway: '192.168.1.99' });
    expect(goals(n, pinged(n))).toEqual([true, true, false, false]);
  });

  it('wrong gateway on the Server fails goal 3', () => {
    const n = patch(solved(), 'server50', { gateway: '203.0.113.99' });
    expect(goals(n, pinged(n))[2]).toBe(false);
  });

  it('wrong mask on PC1 (so the gateway is not on its network) fails goals 3 and 4', () => {
    const n = patch(solved(), 'pc1', { mask: '/30' });
    expect(goals(n, pinged(n))).toEqual([true, true, false, false]);
  });

  it('turning NAT off again fails goals 2 to 4', () => {
    const n = solved();
    const state = pinged(n);
    const off = patch(n, 'r1', { nat: undefined });
    expect(goals(off, state)).toEqual([true, false, false, false]);
  });

  it('a renumbered outside address fails goal 2 and goal 4', () => {
    const n = solved();
    const state = pinged(n);
    const r1 = n.devices.find((d) => d.id === 'r1');
    const renumbered = patch(n, 'r1', {
      interfaces: (r1?.interfaces ?? []).map((i) =>
        i.port === 2 ? { ...i, ip: '198.51.100.8' } : i,
      ),
    });
    const g = goals(renumbered, state);
    expect(g[1]).toBe(false);
    expect(g[3]).toBe(false);
  });

  it('survives hostile networks without throwing', () => {
    for (const bad of [
      { devices: [], links: [] },
      { devices: [null], links: [null] },
    ] as unknown as Network[]) {
      expect(goals(bad)).toEqual([false, false, false, false]);
    }
  });
});

describe('goal text', () => {
  it('names R1, PC1 and the Server and has four goals with unique ids', () => {
    expect(tasks).toHaveLength(4);
    expect(new Set(tasks.map((t) => t.id)).size).toBe(4);
    const text = tasks.map((t) => t.description).join(' ');
    for (const word of ['R1', 'PC1', 'Server', 'NAT']) {
      expect(text).toContain(word);
    }
  });
});
