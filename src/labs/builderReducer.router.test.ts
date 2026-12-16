import { describe, expect, it } from 'vitest';
import {
  MAX_DEVICES,
  builderReducer,
  canConnect,
  type BuilderAction,
} from '@/labs/builderReducer';
import { MAX_ROUTER_LINKS } from '@/labs/builderRouter';
import { connectMessage } from '@/labs/builderText';
import { add, empty, run } from '@/labs/builderTestKit';
import { cabled, connect, mac, router1 } from '@/labs/routerTestKit';
import { ifacesOf, routerCablesOf, type Network } from '@/netcore/network';

describe('adding routers', () => {
  it('names routers Router1, Router2 and gives them no MAC until cabled', () => {
    const net = run(
      empty(),
      add('pc'),
      add('pc'),
      add('router'),
      add('router'),
    );
    expect(net.devices.map((d) => d.name)).toEqual([
      'PC1',
      'PC2',
      'Router1',
      'Router2',
    ]);
    expect(net.devices[2]).toEqual({
      id: 'router1',
      kind: 'router',
      name: 'Router1',
      x: 100,
      y: 100,
      interfaces: [],
      icmp: true,
    });
    expect(net.devices[2]).not.toHaveProperty('mac');
  });

  it('reuses the lowest free number after a removal', () => {
    let net = run(empty(), add('router'), add('router'), add('router'));
    net = run(net, { type: 'removeDevice', id: 'router2' }, add('router'));
    expect(net.devices.at(-1)?.name).toBe('Router2');
  });

  it('counts a router against the device cap', () => {
    const full = run(
      empty(),
      ...Array.from({ length: MAX_DEVICES }, () => add('router')),
    );
    expect(builderReducer(full, add('router'))).toBe(full);
  });
});

describe('cabling a router', () => {
  it('creates interface 1 then 2 with the lowest free MACs', () => {
    const net = cabled();
    expect(router1(net)?.interfaces).toEqual([
      { port: 1, mac: mac(3) },
      { port: 2, mac: mac(4) },
    ]);
    expect(net.devices.map((d) => d.mac)).toEqual([mac(1), mac(2), undefined]);
    expect(ifacesOf(net, 'router1').map((i) => i.neighborId)).toEqual([
      'pc1',
      'pc2',
    ]);
  });

  it('numbers the router end of the cable, whichever way it is drawn', () => {
    const net = run(
      empty(),
      add('pc'),
      add('pc'),
      add('router'),
      connect('pc1', 'router1'),
      connect('router1', 'pc2'),
    );
    expect(net.links).toEqual([
      { id: 'link1', a: 'pc1', b: 'router1', bPort: 1 },
      { id: 'link2', a: 'router1', b: 'pc2', aPort: 2 },
    ]);
  });

  it('numbers both ends of a router-to-router cable and a router-to-switch cable', () => {
    const net = run(
      empty(),
      add('router'),
      add('router'),
      add('switch'),
      connect('router1', 'router2'),
      connect('router1', 'switch1'),
    );
    expect(net.links).toEqual([
      { id: 'link1', a: 'router1', b: 'router2', aPort: 1, bPort: 1 },
      { id: 'link2', a: 'router1', b: 'switch1', aPort: 2, bPort: 1 },
    ]);
    expect(router1(net)?.interfaces?.map((i) => i.mac)).toEqual([
      mac(1),
      mac(3),
    ]);
  });

  it('keeps the interface and its settings when the cable is removed', () => {
    let net = run(cabled(), {
      type: 'setInterface',
      deviceId: 'router1',
      port: 1,
      settings: { ip: '192.168.1.1', mask: '/24' },
    });
    net = run(net, { type: 'disconnect', linkId: 'link1' });
    expect(router1(net)?.interfaces?.[0]).toEqual({
      port: 1,
      ip: '192.168.1.1',
      mask: '/24',
      mac: mac(3),
    });
    expect(ifacesOf(net, 'router1').map((i) => i.port)).toEqual([2]);
  });

  it('reuses port 1 and keeps its address when a new device is cabled', () => {
    let net = run(cabled(), {
      type: 'setInterface',
      deviceId: 'router1',
      port: 1,
      settings: { ip: '192.168.1.1', mask: '/24' },
    });
    net = run(
      net,
      { type: 'disconnect', linkId: 'link1' },
      add('pc'),
      connect('pc3', 'router1'),
    );
    const faces = ifacesOf(net, 'router1');
    expect(faces[0]).toMatchObject({
      port: 1,
      neighborId: 'pc3',
      ip: '192.168.1.1',
      mac: mac(3),
    });
    expect(router1(net)?.interfaces).toHaveLength(2);
  });

  it('keeps the interface when the neighbour is removed too', () => {
    const net = run(cabled(), { type: 'removeDevice', id: 'pc1' });
    expect(router1(net)?.interfaces).toHaveLength(2);
    expect(ifacesOf(net, 'router1').map((i) => i.port)).toEqual([2]);
  });

  it('refuses a fifth cable with the plain-English message', () => {
    let net = run(empty(), add('router'));
    for (let i = 1; i <= 5; i += 1) net = run(net, add('pc'));
    for (let i = 1; i <= 4; i += 1) {
      net = run(net, connect(`pc${String(i)}`, 'router1'));
    }
    expect(MAX_ROUTER_LINKS).toBe(4);
    const check = canConnect(net, 'router1', 'pc5');
    expect(check).toEqual({ ok: false, reason: 'a-router-full' });
    expect(canConnect(net, 'pc5', 'router1')).toEqual({
      ok: false,
      reason: 'b-router-full',
    });
    expect(connectMessage(check, 'Router1', 'PC5')).toBe(
      'A router in this builder has 4 ports.',
    );
    expect(builderReducer(net, connect('pc5', 'router1'))).toBe(net);
  });

  it('still reports a full pc or switch the old way', () => {
    const net = run(
      empty(),
      add('pc'),
      add('router'),
      add('router'),
      connect('pc1', 'router1'),
    );
    expect(canConnect(net, 'pc1', 'router2')).toEqual({
      ok: false,
      reason: 'a-full',
    });
  });

  it('gives every interface of 12 fully cabled routers its own MAC', () => {
    let net = run(
      empty(),
      ...Array.from({ length: MAX_DEVICES }, () => add('router')),
    );
    for (let i = 0; i < MAX_DEVICES; i += 1) {
      for (const step of [1, 2]) {
        const a = `router${String(i + 1)}`;
        const b = `router${String(((i + step) % MAX_DEVICES) + 1)}`;
        net = run(net, connect(a, b));
      }
    }
    const all = net.devices.flatMap((d) => d.interfaces ?? []);
    expect(all).toHaveLength(MAX_DEVICES * 4);
    expect(new Set(all.map((i) => i.mac)).size).toBe(MAX_DEVICES * 4);
    for (const d of net.devices) {
      expect(routerCablesOf(net, d.id)).toHaveLength(4);
    }
  });

  it('skips MACs already used by pcs, servers and other interfaces', () => {
    const net = run(
      empty(),
      add('router'),
      add('router'),
      add('pc'),
      connect('router1', 'router2'),
      connect('pc1', 'router2'),
    );
    expect(net.devices[2]?.mac).toBe(mac(1));
    expect(net.devices[0]?.interfaces?.map((i) => i.mac)).toEqual([mac(2)]);
    expect(net.devices[1]?.interfaces?.map((i) => i.mac)).toEqual([
      mac(3),
      mac(4),
    ]);
  });
});

describe('DHCP client and ICMP switches', () => {
  const client = (deviceId: string, enabled: unknown) =>
    ({ type: 'setDhcpClient', deviceId, enabled }) as BuilderAction;
  const icmp = (deviceId: string, enabled: unknown) =>
    ({ type: 'setIcmp', deviceId, enabled }) as BuilderAction;

  it('turns "obtain an address automatically" on and off for pcs and servers', () => {
    let net = run(cabled(), add('server'));
    net = run(net, client('pc1', true), client('server1', true));
    expect(net.devices[0]?.dhcp).toBe(true);
    expect(net.devices.find((d) => d.id === 'server1')?.dhcp).toBe(true);
    net = run(net, client('pc1', false));
    expect(net.devices[0]).not.toHaveProperty('dhcp');
  });

  it('keeps the typed address while the client is on (the engine ignores it)', () => {
    let net = run(cabled(), {
      type: 'setConfig',
      id: 'pc1',
      ip: '192.168.1.10',
      mask: '/24',
    });
    net = run(net, client('pc1', true));
    expect(net.devices[0]).toMatchObject({ ip: '192.168.1.10', dhcp: true });
  });

  it('is a no-op when nothing changes, or for a router, a switch or an unknown device', () => {
    const net = run(cabled(), add('switch'), client('pc1', true));
    expect(builderReducer(net, client('pc1', true))).toBe(net);
    expect(builderReducer(net, client('pc2', false))).toBe(net);
    for (const id of ['router1', 'switch1', 'ghost']) {
      expect(builderReducer(net, client(id, true))).toBe(net);
    }
    expect(builderReducer(net, client('pc2', 'yes'))).toBe(net);
  });

  it('turns ICMP off and on for routers only', () => {
    let net = run(cabled(), icmp('router1', false));
    expect(router1(net)?.icmp).toBe(false);
    net = run(net, icmp('router1', true));
    expect(router1(net)?.icmp).toBe(true);
  });

  it('treats an absent icmp as on, so turning it on changes nothing', () => {
    const net = cabled();
    const bare: Network = {
      ...net,
      devices: net.devices.map((d) => {
        const copy = { ...d };
        if (copy.kind === 'router') delete copy.icmp;
        return copy;
      }),
    };
    expect(builderReducer(bare, icmp('router1', true))).toBe(bare);
    expect(router1(builderReducer(bare, icmp('router1', false)))?.icmp).toBe(
      false,
    );
  });

  it('ICMP is a no-op for a pc, an unknown device or a non-boolean', () => {
    const net = cabled();
    expect(builderReducer(net, icmp('pc1', false))).toBe(net);
    expect(builderReducer(net, icmp('ghost', false))).toBe(net);
    expect(builderReducer(net, icmp('router1', 'no'))).toBe(net);
    expect(builderReducer(net, icmp('router1', true))).toBe(net);
  });
});
