import { describe, expect, it } from 'vitest';
import { builderReducer, normalizeNetwork } from '@/labs/builderReducer';
import { add, empty, run } from '@/labs/builderTestKit';
import { portsOf, type Device, type Network } from '@/netcore/network';

const mac = (n: number) => `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;
const macs = (net: Network) => net.devices.map((d) => d.mac);
const connect = (a: string, b: string) => ({ type: 'connect', a, b }) as const;

/** A hand-made pc, with whatever `mac` value (even a wrong type) a caller might pass. */
function dev(id: string, value?: unknown): Device {
  const d: Record<string, unknown> = { id, kind: 'pc', name: id, x: 60, y: 50 };
  if (value !== undefined) d.mac = value;
  return d as unknown as Device;
}

function aSwitch(id: string, extra: Record<string, unknown> = {}): Device {
  return { id, kind: 'switch', name: id, x: 180, y: 50, ...extra };
}

describe('MAC addresses in the builder', () => {
  it('gives pcs and servers the lowest free documentation MAC and switches none', () => {
    const net = run(
      empty(),
      add('pc'),
      add('pc'),
      add('switch'),
      add('server'),
    );
    expect(macs(net)).toEqual([mac(1), mac(2), undefined, mac(3)]);
    expect(net.devices[2]).not.toHaveProperty('mac');
  });

  it('reuses the lowest freed index after a removal', () => {
    let net = run(empty(), add('pc'), add('pc'), add('pc'));
    net = run(net, { type: 'removeDevice', id: 'pc1' }, add('pc'));
    expect(net.devices.at(-1)?.mac).toBe(mac(1));
    expect(new Set(macs(net)).size).toBe(3);
  });

  it('skips an index a hand-made device already uses, in any spelling', () => {
    const start: Network = {
      devices: [dev('a', '00-00-5E-00-53-01')],
      links: [],
    };
    expect(run(start, add('pc')).devices[1]?.mac).toBe(mac(2));
  });

  it('leaves the network unchanged at the device cap', () => {
    const devices = Array.from({ length: 12 }, (_, i) =>
      dev(`p${String(i)}`, mac(i + 1)),
    );
    const net: Network = { devices, links: [] };
    expect(builderReducer(net, add('pc'))).toBe(net);
  });

  it('assigns valid, unique, unicast addresses', () => {
    const net = run(empty(), ...Array.from({ length: 12 }, () => add('pc')));
    const all = macs(net);
    expect(new Set(all).size).toBe(12);
    for (const m of all) expect(m).toMatch(/^00:00:5e:00:53:[0-9a-f]{2}$/);
  });
});

describe('switch ports in the builder', () => {
  const lan = () =>
    run(empty(), add('switch'), add('pc'), add('pc'), add('pc'));

  it('numbers cables 1, 2, 3 at the switch end whichever way round they are drawn', () => {
    const net = run(
      lan(),
      connect('pc1', 'switch1'),
      connect('switch1', 'pc2'),
      connect('pc3', 'switch1'),
    );
    expect(net.links).toEqual([
      { id: 'link1', a: 'pc1', b: 'switch1', bPort: 1 },
      { id: 'link2', a: 'switch1', b: 'pc2', aPort: 2 },
      { id: 'link3', a: 'pc3', b: 'switch1', bPort: 3 },
    ]);
    expect(portsOf(net, 'switch1').map((p) => p.port)).toEqual([1, 2, 3]);
  });

  it('gives a cable between two pcs no port at all', () => {
    const net = run(empty(), add('pc'), add('pc'), connect('pc1', 'pc2'));
    expect(net.links[0]).toEqual({ id: 'link1', a: 'pc1', b: 'pc2' });
  });

  it('gives both ends a port on a switch-to-switch cable', () => {
    let net = run(empty(), add('switch'), add('switch'), add('pc'));
    net = run(net, connect('pc1', 'switch2'), connect('switch1', 'switch2'));
    expect(net.links[1]).toEqual({
      id: 'link2',
      a: 'switch1',
      b: 'switch2',
      aPort: 1,
      bPort: 2,
    });
  });

  it('frees a port on disconnect and the next cable takes the lowest free one', () => {
    let net = run(
      lan(),
      connect('pc1', 'switch1'),
      connect('pc2', 'switch1'),
      connect('pc3', 'switch1'),
    );
    net = run(net, { type: 'disconnect', linkId: 'link2' }, add('pc'));
    net = run(net, connect('pc4', 'switch1'));
    expect(net.links.find((l) => l.a === 'pc4')?.bPort).toBe(2);
    expect(net.links.find((l) => l.a === 'pc3')?.bPort).toBe(3);
  });

  it('frees the port of a removed device too', () => {
    let net = run(lan(), connect('pc1', 'switch1'), connect('pc2', 'switch1'));
    net = run(
      net,
      { type: 'removeDevice', id: 'pc1' },
      connect('pc3', 'switch1'),
    );
    expect(net.links.find((l) => l.a === 'pc3')?.bPort).toBe(1);
  });

  it('a refused connect changes nothing', () => {
    const net = run(lan(), connect('pc1', 'switch1'));
    expect(builderReducer(net, connect('pc1', 'switch1'))).toBe(net);
  });

  it('a new cable avoids ports the existing (hand-made, port-less) cables occupy', () => {
    const start: Network = {
      devices: [aSwitch('s'), dev('p1', mac(1)), dev('p2', mac(2))],
      links: [{ id: 'link1', a: 'p1', b: 's' }],
    };
    const net = run(start, connect('p2', 's'));
    expect(net.links[1]?.bPort).toBe(2);
  });
});

describe('normalizeNetwork with MACs and ports', () => {
  it('canonicalises an uppercase hyphen MAC', () => {
    const n = normalizeNetwork({
      devices: [dev('a', '00-00-5E-00-53-0A')],
      links: [],
    });
    expect(n.devices[0]?.mac).toBe(mac(10));
  });

  it('keeps the first device with a MAC and renumbers the second', () => {
    const n = normalizeNetwork({
      devices: [dev('a', mac(1)), dev('b', '00-00-5E-00-53-01')],
      links: [],
    });
    expect(macs(n)).toEqual([mac(1), mac(2)]);
  });

  it('gives missing and invalid MACs the next free index, skipping ones used later in the list', () => {
    const n = normalizeNetwork({
      devices: [dev('a'), dev('b', 'zz'), dev('c', 42), dev('d', mac(1))],
      links: [],
    });
    expect(macs(n)).toEqual([mac(2), mac(3), mac(4), mac(1)]);
  });

  it('replaces multicast and broadcast MACs with the lowest free documentation MAC', () => {
    const n = normalizeNetwork({
      devices: [
        dev('a', 'ff:ff:ff:ff:ff:ff'),
        dev('b', '01:00:5e:00:00:fb'),
        dev('c', mac(1)),
      ],
      links: [],
    });
    expect(macs(n)).toEqual([mac(2), mac(3), mac(1)]);
  });

  it('gives switches no MAC even when one is supplied', () => {
    const n = normalizeNetwork({
      devices: [aSwitch('s', { mac: mac(1) })],
      links: [],
    });
    expect(n.devices[0]).not.toHaveProperty('mac');
  });

  it('fills missing switch-end ports exactly as portsOf would, and leaves other ends bare', () => {
    const n = normalizeNetwork({
      devices: [
        dev('p1', mac(1)),
        dev('p2', mac(2)),
        dev('p3', mac(3)),
        aSwitch('s'),
      ],
      links: [
        { id: 'l1', a: 'p1', b: 's' },
        { id: 'l2', a: 'p2', b: 's', bPort: 3 },
        { id: 'l3', a: 's', b: 'p3', aPort: 3 },
      ],
    });
    expect(n.links).toEqual([
      { id: 'l1', a: 'p1', b: 's', bPort: 1 },
      { id: 'l2', a: 'p2', b: 's', bPort: 3 },
      { id: 'l3', a: 's', b: 'p3', aPort: 2 },
    ]);
    expect(portsOf(n, 's').map((p) => [p.linkId, p.port])).toEqual([
      ['l1', 1],
      ['l3', 2],
      ['l2', 3],
    ]);
  });

  it('drops a port given on a pc end and treats an invalid switch port as missing', () => {
    const n = normalizeNetwork({
      devices: [dev('p1', mac(1)), aSwitch('s')],
      links: [{ id: 'l1', a: 'p1', b: 's', aPort: 7, bPort: -2 }],
    });
    expect(n.links[0]).toEqual({ id: 'l1', a: 'p1', b: 's', bPort: 1 });
  });

  it('is idempotent on a network the builder made', () => {
    const start = run(
      empty(),
      add('pc'),
      add('switch'),
      add('pc'),
      connect('pc1', 'switch1'),
      connect('pc2', 'switch1'),
    );
    expect(normalizeNetwork(start)).toEqual(start);
    expect(normalizeNetwork(normalizeNetwork(start))).toEqual(start);
  });
});
