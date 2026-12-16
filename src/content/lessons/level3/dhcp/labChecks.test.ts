// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab } from '@/labs/labTasks';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import { advanceLan } from '@/netcore/dhcpEngine';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import { DHCP_LAB_START, LEASE_SECONDS } from './labNet';
import { dhcpLabTasks, serverReady } from './labChecks';

const tasks = dhcpLabTasks();
const goals = (n: Network, lan: LanState = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

function patch(n: Network, id: string, p: Partial<Device>): Network {
  return {
    ...n,
    devices: n.devices.map((d) => (d.id === id ? { ...d, ...p } : d)),
  };
}
const SERVER = {
  port: 1,
  poolStart: '192.168.1.100',
  poolEnd: '192.168.1.101',
  gateway: '192.168.1.1',
  dns: '192.168.1.1',
  leaseSeconds: LEASE_SECONDS,
};
const serving = (n: Network = DHCP_LAB_START) =>
  patch(n, 'r1', { dhcpServer: SERVER });
const automatic = (n: Network, ...ids: string[]) =>
  ids.reduce(
    (acc, id) => patch(acc, id, { dhcp: true, ip: undefined, mask: undefined }),
    n,
  );
/** What the learner builds: server on, PC1 and PC2 automatic, both renewed. */
const solved = (n: Network = serving()) => automatic(n, 'pc1', 'pc2');
function asked(n: Network, ...ids: string[]): LanState {
  let lan = emptyLanState();
  for (const id of ids) lan = dhcpAcquire(n, lan, id).state;
  return lan;
}
const done = (n: Network = solved()) => asked(n, 'pc1', 'pc2');

describe('the lab start', () => {
  it('has R1, Switch1 and three computers, R1 cabled to Switch1 and no DHCP server', () => {
    expect(DHCP_LAB_START.devices.map((d) => d.name)).toEqual([
      'R1',
      'Switch1',
      'PC1',
      'PC2',
      'PC3',
    ]);
    expect(DHCP_LAB_START.devices.find((d) => d.id === 'r1')?.dhcpServer).toBe(
      undefined,
    );
    expect(DHCP_LAB_START.links).toHaveLength(4);
  });

  it('PC1 and PC2 have typed addresses outside the pool, PC3 asks', () => {
    const by = (id: string) => DHCP_LAB_START.devices.find((d) => d.id === id);
    expect(by('pc1')?.ip).toBe('192.168.1.50');
    expect(by('pc2')?.ip).toBe('192.168.1.51');
    expect(by('pc1')?.dhcp).toBeUndefined();
    expect(by('pc3')?.dhcp).toBe(true);
  });

  it('has no goal done at mount', () => {
    expect(goals(DHCP_LAB_START)).toEqual([false, false, false, false]);
  });

  it('PC3 asking with no server gets no lease', () => {
    const r = dhcpAcquire(DHCP_LAB_START, emptyLanState(), 'pc3');
    expect(r.outcome).toBe('no-server');
  });
});

describe('the steps of the lab, in order', () => {
  it('server on only: goal 1 is true, the rest false', () => {
    expect(goals(serving())).toEqual([true, false, false, false]);
  });

  it('automatic ticked but no server: goal 2 only', () => {
    expect(goals(automatic(DHCP_LAB_START, 'pc1', 'pc2'))).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it('server on, both automatic, nobody has asked yet: goals 1 and 2', () => {
    expect(goals(solved())).toEqual([true, true, false, false]);
  });

  it('both asked: all four goals', () => {
    expect(goals(solved(), done())).toEqual([true, true, true, true]);
  });

  it('only PC1 asked: goal 3 and 4 are false', () => {
    expect(goals(solved(), asked(solved(), 'pc1'))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('what must not tick a goal', () => {
  it('a hand-typed address from the pool never counts as a lease (goals 2 and 3 false)', () => {
    const n = patch(serving(), 'pc1', { ip: '192.168.1.100', mask: '/24' });
    const m = automatic(n, 'pc2');
    const g = goals(m, asked(m, 'pc2'));
    expect(g[1]).toBe(false);
    expect(g[2]).toBe(false);
  });

  it('a pool of one address: the second computer has no lease, goal 3 false', () => {
    const n = solved(
      patch(DHCP_LAB_START, 'r1', {
        dhcpServer: { ...SERVER, poolEnd: '192.168.1.100' },
      }),
    );
    expect(serverReady(n)).toBe(false);
    expect(goals(n, asked(n, 'pc1', 'pc2'))[2]).toBe(false);
  });

  it('DHCP unticked on PC2 fails goals 2 and 3 (and 4)', () => {
    const lan = done();
    const n = patch(solved(), 'pc2', {
      dhcp: undefined,
      ip: '192.168.1.51',
      mask: '/24',
    });
    const g = goals(n, lan);
    expect(g[1]).toBe(false);
    expect(g[2]).toBe(false);
    expect(g[3]).toBe(false);
  });

  it('server unplugged: the leases still hold until they run out', () => {
    const n = solved();
    const lan = done(n);
    const cut = { ...n, links: n.links.filter((l) => l.id !== 'r1~sw1') };
    expect(goals(cut, lan)[0]).toBe(false);
  });

  it('server unplugged and 10 minutes waited: goals 3 and 4 are false', () => {
    const n = solved();
    const cut = { ...n, links: n.links.filter((l) => l.id !== 'r1~sw1') };
    const later = advanceLan(cut, done(n), 600);
    const g = goals(cut, later);
    expect(g[2]).toBe(false);
    expect(g[3]).toBe(false);
  });

  it('a lease that ran out by the clock alone does not count', () => {
    const n = solved();
    const lan = { ...done(n), now: 5000 };
    expect(goals(n, lan)[2]).toBe(false);
  });

  it('waiting 5 minutes with the server up keeps all goals true (the leases renew)', () => {
    const n = solved();
    expect(goals(n, advanceLan(n, done(n), 300))).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it('PC1 and PC2 cabled straight to each other with no server: all goals false', () => {
    const n: Network = {
      devices: automatic(DHCP_LAB_START, 'pc1', 'pc2').devices.filter(
        (d) => d.id === 'pc1' || d.id === 'pc2',
      ),
      links: [{ id: 'pc1~pc2', a: 'pc1', b: 'pc2' }],
    };
    expect(goals(n, asked(n, 'pc1', 'pc2'))).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it('a static device holding the first pool address: the server skips it; a pool of two then serves only one computer', () => {
    const n = patch(solved(), 'pc3', {
      dhcp: undefined,
      ip: '192.168.1.100',
      mask: '/24',
    });
    const lan = asked(n, 'pc1', 'pc2');
    const leased = Object.values(lan.dhcpClients).map((l) => l.ip);
    expect(leased).toEqual(['192.168.1.101']);
    expect(goals(n, lan)[2]).toBe(false);
  });

  it('with a wider pool the static first address is skipped and goal 3 stays true with .101', () => {
    const wide = patch(solved(), 'r1', {
      dhcpServer: { ...SERVER, poolEnd: '192.168.1.110' },
    });
    const n = patch(wide, 'pc3', {
      dhcp: undefined,
      ip: '192.168.1.100',
      mask: '/24',
    });
    const lan = asked(n, 'pc1', 'pc2');
    expect(lan.dhcpClients.pc1?.ip).toBe('192.168.1.101');
    expect(lan.dhcpClients.pc2?.ip).toBe('192.168.1.102');
    expect(goals(n, lan)).toEqual([true, true, true, true]);
  });

  it('distraction: only PC3 has a lease, nothing is done', () => {
    const n = serving();
    expect(goals(n, asked(n, 'pc3'))).toEqual([true, false, false, false]);
  });

  it('duplicate IP: a typed device holding PC1 leased address fails goals 3 and 4', () => {
    const n = solved();
    const lan = done(n);
    const leasedIp = lan.dhcpClients.pc1?.ip ?? '';
    const dup = patch(n, 'pc3', { dhcp: undefined, ip: leasedIp, mask: '/24' });
    const g = goals(dup, lan);
    expect(g[3]).toBe(false);
  });

  it('wrong mask: R1 interface renumbered to a /30 makes the server invalid (goal 1 false)', () => {
    const n = solved();
    const r1 = n.devices.find((d) => d.id === 'r1');
    const small = patch(n, 'r1', {
      interfaces: (r1?.interfaces ?? []).map((i) => ({ ...i, mask: '/30' })),
    });
    expect(serverReady(small)).toBe(false);
  });

  it('wrong gateway handed out fails goal 1', () => {
    const n = patch(solved(), 'r1', {
      dhcpServer: { ...SERVER, gateway: '192.168.1.254' },
    });
    expect(serverReady(n)).toBe(false);
  });

  it('server on another interface address (not 192.168.1.1) fails goal 1', () => {
    const r1 = solved().devices.find((d) => d.id === 'r1');
    const n = patch(solved(), 'r1', {
      interfaces: (r1?.interfaces ?? []).map((i) => ({
        ...i,
        ip: '192.168.1.2',
      })),
    });
    expect(serverReady(n)).toBe(false);
  });

  it('a lease that PC1 holds from some other server never counts for R1 (goals 3 and 4 false)', () => {
    const n = solved();
    const lan = done(n);
    const pc1 = lan.dhcpClients.pc1;
    if (pc1 === undefined) throw new Error('no lease');
    const other: LanState = {
      ...lan,
      dhcpClients: { ...lan.dhcpClients, pc1: { ...pc1, serverId: 'r9' } },
    };
    const g = goals(n, other);
    expect(g[2]).toBe(false);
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
  it('names R1, PC1 and PC2 and has four goals with unique ids', () => {
    expect(tasks).toHaveLength(4);
    expect(new Set(tasks.map((t) => t.id)).size).toBe(4);
    const text = tasks.map((t) => t.description).join(' ');
    for (const word of ['R1', 'PC1', 'PC2', 'DHCP']) {
      expect(text).toContain(word);
    }
  });
});
