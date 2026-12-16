// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateLab } from '@/labs/labTasks';
import { advanceClock, emptyLanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import { macForIndex } from '@/netcore/mac';
import { ping, type Device, type Link, type Network } from '@/netcore/network';
import { runCommand } from '@/netcore/terminal';
import { FAULT_LAB_START, READ_ANSWER, READ_NET } from './labNet';
import { faultTasks, traceAnswerRight } from './labChecks';
import { readTrace } from './logic';

const tasks = faultTasks();
const goals = (n: Network, lan = emptyLanState()) =>
  evaluateLab(tasks, n, lan).map((r) => r.done);

function patch(n: Network, id: string, p: Partial<Device>): Network {
  return {
    ...n,
    devices: n.devices.map((d) => (d.id === id ? { ...d, ...p } : d)),
  };
}
function byId(n: Network, id: string): Device {
  const found = n.devices.find((d) => d.id === id);
  if (found === undefined) throw new Error(`no device ${id}`);
  return found;
}
const fixPc1 = (n: Network) => patch(n, 'pc1', { gateway: '192.168.1.1' });
const fixServer = (n: Network) =>
  patch(n, 'server', { gateway: '192.168.2.1' });
const solved = () => fixServer(fixPc1(FAULT_LAB_START));
const faces = (n: Network) =>
  n.devices.find((d) => d.id === 'router1')?.interfaces ?? [];
const withFace = (n: Network, port: number, p: object) =>
  patch(n, 'router1', {
    interfaces: faces(n).map((i) => (i.port === port ? { ...i, ...p } : i)),
  });

describe('the lab start', () => {
  it('has PC1 with a gateway nobody owns, a Server with none, and a cabled Router1', () => {
    expect(byId(FAULT_LAB_START, 'pc1').gateway).toBe('192.168.1.254');
    expect(byId(FAULT_LAB_START, 'server').gateway).toBeUndefined();
    expect(FAULT_LAB_START.devices.map((d) => d.name)).toEqual([
      'PC1',
      'Router1',
      'Server',
    ]);
    expect(FAULT_LAB_START.links).toHaveLength(2);
  });

  it('every goal is false at mount, and the first ping shows the first fault', () => {
    expect(goals(FAULT_LAB_START)).toEqual([false, false, false]);
    const out = runCommand(
      FAULT_LAB_START,
      'pc1',
      'ping 192.168.2.10',
      'windows',
    );
    expect(out.lines[1]).toBe(
      'Reply from 192.168.1.10: Destination host unreachable.',
    );
  });

  it('after the first fix the ping times out, and the trace shows one router then silence', () => {
    const n = fixPc1(FAULT_LAB_START);
    expect(runCommand(n, 'pc1', 'ping 192.168.2.10', 'windows').lines[1]).toBe(
      'Request timed out.',
    );
    const t = readTrace(
      runCommand(n, 'pc1', 'tracert 192.168.2.10', 'windows').lines,
    );
    expect(t).toEqual({
      hops: 30,
      firstSilent: 2,
      stoppedAt: '192.168.1.1',
      reached: false,
    });
  });

  it('has three goals that name the lab devices', () => {
    expect(tasks.map((t) => t.id)).toEqual([
      'pc1-gateway-router1',
      'server-gateway-router1',
      'pc1-server-through-router1',
    ]);
    expect(tasks[0]?.description).toContain('PC1');
    expect(tasks[1]?.description).toContain('Server');
    expect(tasks[2]?.description).toContain('Router1');
  });
});

describe('truth table', () => {
  it('both faults fixed: every goal true, and still true when the clock moves', () => {
    expect(goals(solved())).toEqual([true, true, true]);
    expect(goals(solved(), advanceClock(emptyLanState(), 100000))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('only PC1 fixed: goal 1 true, goals 2 and 3 false', () => {
    expect(goals(fixPc1(FAULT_LAB_START))).toEqual([true, false, false]);
  });

  it('only the Server fixed: goal 2 true, goals 1 and 3 false', () => {
    expect(goals(fixServer(FAULT_LAB_START))).toEqual([false, true, false]);
  });

  it('PC1 pointed at the Router1 address on the Server network: goal 1 false', () => {
    const n = patch(solved(), 'pc1', { gateway: '192.168.2.1' });
    expect(goals(n)[0]).toBe(false);
    expect(goals(n)[2]).toBe(false);
  });

  it("a gateway that is the computer's own address does not count", () => {
    expect(goals(patch(solved(), 'pc1', { gateway: '192.168.1.10' }))[0]).toBe(
      false,
    );
  });

  it('Router1 without a working address on the Server side: goals 2 and 3 false', () => {
    const n = withFace(solved(), 2, { ip: '192.168.3.1' });
    expect(goals(n)).toEqual([true, false, false]);
  });

  it('Router1 with no cable to the Server: goals 2 and 3 false', () => {
    const n = { ...solved(), links: solved().links.slice(0, 1) };
    expect(goals(n)).toEqual([true, false, false]);
  });

  it('a wrong mask on PC1 (it thinks the Server is on its own network): goals 1 and 3 false', () => {
    const n = patch(solved(), 'pc1', { mask: '/16' });
    expect(goals(n)).toEqual([false, true, false]);
  });

  it('a wrong mask on the Server: goal 2 false', () => {
    const n = patch(solved(), 'server', { mask: '/25' });
    expect(goals(n)[1]).toBe(false);
  });

  it('PC1 and the Server cabled straight to each other: goal 3 false although a raw ping works', () => {
    let n = patch(FAULT_LAB_START, 'pc1', { mask: '/16' });
    n = patch(n, 'server', { mask: '/16' });
    const direct: Link = { id: 'd', a: 'pc1', b: 'server' };
    n = { ...n, links: [direct] };
    expect(ping(n, 'pc1', '192.168.2.10').ok).toBe(true);
    expect(goals(n)[2]).toBe(false);
  });

  it('a direct cable added to the solved lab changes nothing', () => {
    const n = solved();
    const withDirect = {
      ...n,
      links: [...n.links, { id: 'd', a: 'pc1', b: 'server' }],
    };
    expect(goals(withDirect)).toEqual([true, true, true]);
  });

  it('a duplicate Server address on another computer: goal 3 false', () => {
    const n = solved();
    const twin: Device = {
      ...byId(n, 'server'),
      id: 'pc3',
      kind: 'pc',
      name: 'PC3',
      mac: macForIndex(9),
    };
    const bad: Network = {
      ...n,
      devices: [...n.devices, twin],
      links: [...n.links, { id: 'l3', a: 'pc3', b: 'router1', bPort: 3 }],
    };
    expect(goals(bad)[2]).toBe(false);
  });

  it('a moved cable (the Server unplugged from Router1 and plugged into PC1): goals 2 and 3 false', () => {
    const n = solved();
    const moved = {
      ...n,
      links: [...n.links.slice(0, 1), { id: 'm', a: 'server', b: 'pc1' }],
    };
    expect(goals(moved)).toEqual([true, false, false]);
  });

  it('names are matched ignoring case', () => {
    const n = patch(solved(), 'router1', { name: 'ROUTER1' });
    expect(goals(n)).toEqual([true, true, true]);
  });

  it('a second working network elsewhere changes nothing, either way', () => {
    const extras: Device[] = [
      {
        id: 'pc4',
        kind: 'pc',
        name: 'PC4',
        ip: '192.168.1.30',
        mask: '/24',
        gateway: '192.168.1.1',
        mac: macForIndex(7),
        x: 0,
        y: 0,
      },
      {
        id: 'server2',
        kind: 'server',
        name: 'Server2',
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
      { id: 'x1', a: 'pc4', b: 'router2', bPort: 1 },
      { id: 'x2', a: 'server2', b: 'router2', bPort: 2 },
    ];
    const start: Network = {
      devices: [...FAULT_LAB_START.devices, ...extras],
      links: [...FAULT_LAB_START.links, ...links],
    };
    expect(ipPing(start, emptyLanState(), 'pc4', '192.168.2.30').outcome).toBe(
      'ok',
    );
    expect(goals(start)).toEqual([false, false, false]);
    const done = { ...start, devices: start.devices.map((d) => d) };
    expect(goals(fixServer(fixPc1(done)))[0]).toBe(true);
  });

  it('a stale ARP cache from an earlier working ping does not help a broken network', () => {
    const lan = ipPing(solved(), emptyLanState(), 'pc1', '192.168.2.10').state;
    const broken = patch(solved(), 'pc1', { gateway: '192.168.1.254' });
    expect(goals(broken, lan)).toEqual([false, true, false]);
  });

  it('survives hostile networks without throwing', () => {
    const hostile = [
      { devices: null, links: null },
      { devices: [null, 3, 'x'], links: [undefined] },
      {},
    ] as unknown as Network[];
    for (const n of hostile) expect(goals(n)).toEqual([false, false, false]);
  });
});

describe('traceAnswerRight (the lab "Read a traceroute")', () => {
  it('accepts the address of the router that reports, with spaces around it', () => {
    expect(traceAnswerRight('10.0.0.6')).toBe(true);
    expect(traceAnswerRight('  10.0.0.6 ')).toBe(true);
    expect(traceAnswerRight('\t10.0.0.6\n')).toBe(true);
  });

  it('rejects the neighbours and other notations', () => {
    for (const wrong of [
      '10.0.0.10', // R4, the next router
      '10.0.0.9', // R3's other address
      '10.0.0.5', // R2
      '192.168.1.1',
      '',
      '   ',
      '10.0.0.06',
      '10.0.0.6/30',
      '10.0.0.6.',
      'R3',
      '10.0.0.6 10.0.0.6',
      'x'.repeat(10000),
    ]) {
      expect(traceAnswerRight(wrong), wrong).toBe(false);
    }
    expect(traceAnswerRight(undefined as unknown as string)).toBe(false);
    expect(traceAnswerRight(6 as unknown as string)).toBe(false);
  });

  it('the right answer is the address on the row that says unreachable, on both systems', () => {
    for (const os of ['windows', 'unix'] as const) {
      const cmd = os === 'windows' ? 'tracert' : 'traceroute';
      const lines = runCommand(
        READ_NET,
        'pc1',
        `${cmd} 192.168.2.10`,
        os,
      ).lines;
      expect(readTrace(lines), os).toEqual({
        hops: 3,
        firstSilent: 2,
        stoppedAt: READ_ANSWER,
        reached: false,
      });
    }
    expect(READ_ANSWER).toBe('10.0.0.6');
  });
});
