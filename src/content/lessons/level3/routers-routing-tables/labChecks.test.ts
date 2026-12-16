// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab } from '@/labs/labTasks';
import { advanceClock, emptyLanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import { runCommand } from '@/netcore/terminal';
import { macForIndex } from '@/netcore/mac';
import { ping, type Device, type Link, type Network } from '@/netcore/network';
import { JOIN_LAB_START } from './labNet';
import { joinTasks } from './labChecks';

const tasks = joinTasks();
const goals = (n: Network, lan = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

const GW = { pc1: '192.168.1.1', pc2: '192.168.2.1' } as const;

function patch(n: Network, id: string, p: Partial<Device>): Network {
  return {
    ...n,
    devices: n.devices.map((d) => (d.id === id ? { ...d, ...p } : d)),
  };
}

const facesOk = [
  { port: 1, ip: '192.168.1.1', mask: '/24', mac: macForIndex(3) },
  { port: 2, ip: '192.168.2.1', mask: '255.255.255.0', mac: macForIndex(4) },
];

// What the learner builds: both computers cabled to Router1 (ports 1 and 2),
// interfaces addressed, gateways set.
function solved(): Network {
  let n = patch(JOIN_LAB_START, 'router1', { interfaces: facesOk });
  n = patch(n, 'pc1', { gateway: GW.pc1 });
  n = patch(n, 'pc2', { gateway: GW.pc2 });
  return {
    ...n,
    links: [
      { id: 'l1', a: 'pc1', b: 'router1', bPort: 1 },
      { id: 'l2', a: 'pc2', b: 'router1', bPort: 2 },
    ],
  };
}
function pc2Of(n: Network): Device {
  const found = n.devices.find((d) => d.id === 'pc2');
  if (found === undefined) throw new Error('no pc2');
  return found;
}
const faces = (n: Network) =>
  n.devices.find((d) => d.id === 'router1')?.interfaces ?? [];
const withFace = (n: Network, port: number, p: object) =>
  patch(n, 'router1', {
    interfaces: faces(n).map((i) => (i.port === port ? { ...i, ...p } : i)),
  });

describe('the lab start', () => {
  it('has PC1, PC2 (addressed, no gateway) and an uncabled Router1', () => {
    expect(JOIN_LAB_START.devices.map((d) => d.name)).toEqual([
      'PC1',
      'PC2',
      'Router1',
    ]);
    expect(JOIN_LAB_START.devices.map((d) => d.ip)).toEqual([
      '192.168.1.10',
      '192.168.2.10',
      undefined,
    ]);
    expect(JOIN_LAB_START.devices.every((d) => d.gateway === undefined)).toBe(
      true,
    );
    expect(JOIN_LAB_START.links).toEqual([]);
  });

  it('every goal is false at mount', () => {
    expect(goals(JOIN_LAB_START)).toEqual([false, false, false]);
  });

  it('has three goals that name the lab devices', () => {
    expect(tasks).toHaveLength(3);
    expect(tasks.map((t) => t.id)).toEqual([
      'router1-both-connected',
      'pcs-right-gateway',
      'pcs-reach-through-router1',
    ]);
    expect(tasks[0]?.description).toContain('Router1');
    expect(tasks[2]?.description).toContain('Router1');
  });
});

describe('the finished lab', () => {
  it('ticks every goal (mask written as /24 on one interface and dotted on the other)', () => {
    expect(goals(solved())).toEqual([true, true, true]);
  });

  it('stays true when the clock moves (no stale state is needed)', () => {
    expect(goals(solved(), advanceClock(emptyLanState(), 100000))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('does not depend on the order or case of the names', () => {
    const n = patch(solved(), 'router1', { name: 'ROUTER1' });
    expect(goals(n)).toEqual([true, true, true]);
  });
});

describe('truth table', () => {
  it('no cables at all: every goal is false (an interface with no cable is not up)', () => {
    const n = { ...solved(), links: [] };
    expect(goals(n)).toEqual([false, false, false]);
  });

  it('PC1 cable unplugged: every goal false, because its Router1 interface is down', () => {
    const n = { ...solved(), links: solved().links.slice(1) };
    expect(goals(n)).toEqual([false, false, false]);
  });

  it('wrong gateway on PC1: goals 2 and 3 false, goal 1 true', () => {
    expect(goals(patch(solved(), 'pc1', { gateway: '192.168.1.254' }))).toEqual(
      [true, false, false],
    );
  });

  it('no gateway on PC2: goals 2 and 3 false', () => {
    const n = patch(solved(), 'pc2', { gateway: undefined });
    expect(goals(n)).toEqual([true, false, false]);
  });

  it("a gateway that is the computer's own address does not count", () => {
    expect(goals(patch(solved(), 'pc1', { gateway: '192.168.1.10' }))[1]).toBe(
      false,
    );
  });

  it('a gateway on a different network than the computer fails goal 2', () => {
    const n = withFace(solved(), 1, { ip: '192.168.9.1' });
    expect(goals(n)).toEqual([false, false, false]);
  });

  it('a wrong mask on PC1: goals 2 and 3 false', () => {
    expect(goals(patch(solved(), 'pc1', { mask: '/16' }))).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("a mask on a Router1 interface that differs from the computer's: goal 2 false, but the ping still works", () => {
    const n = withFace(solved(), 2, { mask: '/25' });
    expect(goals(n)[1]).toBe(false);
    expect(goals(n)[2]).toBe(true);
  });

  it('a Router1 interface on the wrong network: goal 1 false', () => {
    const n = withFace(solved(), 2, { ip: '192.168.3.1' });
    expect(goals(n)[0]).toBe(false);
  });

  it('a duplicate IP on another computer makes goal 3 false', () => {
    const n = solved();
    const extra: Device = {
      ...pc2Of(n),
      id: 'pc3',
      name: 'PC3',
      mac: macForIndex(9),
    };
    const bad: Network = {
      ...n,
      devices: [...n.devices, extra],
      links: [...n.links, { id: 'l3', a: 'pc3', b: 'router1', bPort: 3 }],
    };
    expect(goals(bad)[2]).toBe(false);
  });

  it('PC1 and PC2 cabled directly to each other (same subnet): goal 3 false although a raw ping works', () => {
    let n = patch(JOIN_LAB_START, 'pc1', { ip: '192.168.1.10' });
    n = patch(n, 'pc2', { ip: '192.168.1.20' });
    const direct: Link = { id: 'd', a: 'pc1', b: 'pc2' };
    n = { ...n, links: [direct] };
    expect(ping(n, 'pc1', '192.168.1.20').ok).toBe(true);
    expect(goals(n)).toEqual([false, false, false]);
  });

  it('a direct cable added to a solved lab does not tick anything extra and keeps the goals', () => {
    const n = solved();
    const withDirect = {
      ...n,
      links: [...n.links, { id: 'd', a: 'pc1', b: 'pc2' }],
    };
    expect(goals(withDirect)).toEqual([true, true, true]);
  });

  it('a moved cable (PC2 moved from Router1 to PC1): goals false', () => {
    const n = solved();
    const moved = {
      ...n,
      links: [...n.links.slice(0, 1), { id: 'l2', a: 'pc2', b: 'pc1' }],
    };
    expect(goals(moved)).toEqual([false, false, false]);
  });

  it('a second working network elsewhere (Router2, PC3, PC4) changes nothing', () => {
    const extras: Device[] = [
      {
        id: 'pc3',
        kind: 'pc',
        name: 'PC3',
        ip: '192.168.1.30',
        mask: '/24',
        gateway: '192.168.1.1',
        mac: macForIndex(7),
        x: 0,
        y: 0,
      },
      {
        id: 'pc4',
        kind: 'pc',
        name: 'PC4',
        ip: '192.168.2.30',
        mask: '/24',
        gateway: '192.168.2.1',
        mac: macForIndex(8),
        x: 0,
        y: 0,
      },
      {
        id: 'router2',
        kind: 'router',
        name: 'Router2',
        icmp: true,
        x: 0,
        y: 0,
        interfaces: [
          { port: 1, ip: '192.168.1.1', mask: '/24', mac: macForIndex(5) },
          { port: 2, ip: '192.168.2.1', mask: '/24', mac: macForIndex(6) },
        ],
      },
    ];
    const links: Link[] = [
      { id: 'x1', a: 'pc3', b: 'router2', bPort: 1 },
      { id: 'x2', a: 'pc4', b: 'router2', bPort: 2 },
    ];
    const start: Network = {
      devices: [...JOIN_LAB_START.devices, ...extras],
      links,
    };
    expect(goals(start)).toEqual([false, false, false]);
    // the same network, solved, still has Router1 as the only router that counts
    expect(ipPing(start, emptyLanState(), 'pc3', '192.168.2.30').outcome).toBe(
      'ok',
    );
  });

  it('survives hostile networks without throwing', () => {
    const hostile = [
      { devices: null, links: null },
      { devices: [null, 3, 'x'], links: [undefined] },
      {},
    ] as unknown as Network[];
    for (const n of hostile) expect(goals(n)).toEqual([false, false, false]);
  });

  it('a stale ARP cache from an earlier working ping does not help a broken network', () => {
    const good = solved();
    const lan = ipPing(good, emptyLanState(), 'pc1', '192.168.2.10').state;
    const broken = patch(good, 'pc1', { gateway: '192.168.1.254' });
    expect(goals(broken, lan)).toEqual([true, false, false]);
  });

  it('the lab has one router, so the Windows ping shows TTL 127 (the lab text says so)', () => {
    const out = runCommand(solved(), 'pc1', 'ping 192.168.2.10', 'windows');
    const reply = out.lines.find((l) => l.startsWith('Reply from'));
    expect(reply).toMatch(/TTL=127$/);
  });
});
