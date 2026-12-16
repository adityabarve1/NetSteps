import { describe, expect, it } from 'vitest';
import { normalizeNetwork } from '@/labs/builderReducer';
import { ifacesOf, type Device, type Network } from '@/netcore/network';

const mac = (n: number) => `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;

/** A hand-made router, with whatever values (even wrong types) a caller might pass. */
function rawRouter(extra: Record<string, unknown> = {}): Device {
  return {
    id: 'r1',
    kind: 'router',
    name: 'R1',
    x: 100,
    y: 100,
    interfaces: [],
    ...extra,
  } as unknown as Device;
}

function rawPc(id: string, extra: Record<string, unknown> = {}): Device {
  return { id, kind: 'pc', name: id, x: 60, y: 50, ...extra };
}

const one = (d: Device, links: Network['links'] = [], more: Device[] = []) =>
  normalizeNetwork({ devices: [d, ...more], links });
const r1 = (net: Network) => net.devices.find((d) => d.id === 'r1');

const IFACE = (port: number, m: string, extra = {}) => ({
  port,
  mac: m,
  ...extra,
});

describe('normalizeNetwork: router interfaces and MACs', () => {
  it('keeps a valid router exactly and gives it no MAC of its own', () => {
    const router = rawRouter({
      mac: mac(9),
      icmp: false,
      interfaces: [IFACE(1, mac(5), { ip: '192.168.1.1', mask: '/24' })],
    });
    const net = one(router);
    expect(r1(net)).toEqual({
      id: 'r1',
      kind: 'router',
      name: 'R1',
      x: 100,
      y: 100,
      interfaces: [IFACE(1, mac(5), { ip: '192.168.1.1', mask: '/24' })],
      icmp: false,
    });
    expect(r1(net)).not.toHaveProperty('mac');
  });

  it('canonicalises interface MACs', () => {
    const net = one(rawRouter({ interfaces: [IFACE(1, '00-00-5E-00-53-0A')] }));
    expect(r1(net)?.interfaces?.[0]?.mac).toBe(mac(10));
  });

  it('keeps the first interface holding a MAC and renumbers the second', () => {
    const net = one(
      rawRouter({
        interfaces: [IFACE(1, mac(7)), IFACE(2, '00-00-5E-00-53-07')],
      }),
    );
    expect(r1(net)?.interfaces?.map((i) => i.mac)).toEqual([mac(7), mac(1)]);
  });

  it('keeps the first device or interface in list order', () => {
    const net = normalizeNetwork({
      devices: [
        rawPc('p1', { mac: mac(3) }),
        rawRouter({ interfaces: [IFACE(1, mac(3)), IFACE(2, mac(4))] }),
        rawPc('p2', { mac: mac(4) }),
      ],
      links: [],
    });
    expect(net.devices[0]?.mac).toBe(mac(3));
    expect(r1(net)?.interfaces?.map((i) => i.mac)).toEqual([mac(1), mac(4)]);
    expect(net.devices[2]?.mac).toBe(mac(2));
  });

  it('replaces missing, invalid, multicast and broadcast interface MACs', () => {
    const net = one(
      rawRouter({
        interfaces: [
          { port: 1 },
          IFACE(2, 'zz'),
          IFACE(3, 'ff:ff:ff:ff:ff:ff'),
          IFACE(4, '01:00:5e:00:00:fb'),
        ],
      }),
    );
    expect(r1(net)?.interfaces?.map((i) => i.mac)).toEqual([
      mac(1),
      mac(2),
      mac(3),
      mac(4),
    ]);
  });

  it('drops interfaces with a port outside 1 to 4, a duplicate port or a bad shape', () => {
    const net = one(
      rawRouter({
        interfaces: [
          IFACE(7, mac(1)),
          IFACE(0, mac(2)),
          IFACE(2.5, mac(3)),
          IFACE(2, mac(4)),
          IFACE(2, mac(5)),
          null,
          'x',
          IFACE(3, mac(6), { ip: 5, mask: {} }),
        ],
      }),
    );
    expect(r1(net)?.interfaces).toEqual([IFACE(2, mac(4)), IFACE(3, mac(6))]);
  });

  it('treats a non-array interfaces value as none', () => {
    for (const bad of [undefined, null, 'x', 5, {}]) {
      expect(r1(one(rawRouter({ interfaces: bad })))?.interfaces).toEqual([]);
    }
  });

  it('creates the interface for a cabled port that has none', () => {
    const net = normalizeNetwork({
      devices: [rawRouter(), rawPc('p1', { mac: mac(1) })],
      links: [{ id: 'l1', a: 'p1', b: 'r1' }],
    });
    expect(r1(net)?.interfaces).toEqual([IFACE(1, mac(2))]);
    expect(net.links[0]).toEqual({ id: 'l1', a: 'p1', b: 'r1', bPort: 1 });
    expect(ifacesOf(net, 'r1')).toHaveLength(1);
  });

  it('fills router cable ports like ifacesOf and keeps explicit ones', () => {
    const net = normalizeNetwork({
      devices: [
        rawRouter({ interfaces: [IFACE(3, mac(9))] }),
        rawPc('p1', { mac: mac(1) }),
        rawPc('p2', { mac: mac(2) }),
      ],
      links: [
        { id: 'l1', a: 'p1', b: 'r1' },
        { id: 'l2', a: 'r1', b: 'p2', aPort: 3 },
      ],
    });
    expect(net.links).toEqual([
      { id: 'l1', a: 'p1', b: 'r1', bPort: 1 },
      { id: 'l2', a: 'r1', b: 'p2', aPort: 3 },
    ]);
  });

  it('enforces the 4-cable limit on routers while loading', () => {
    const pcs = [1, 2, 3, 4, 5].map((n) =>
      rawPc(`p${String(n)}`, { mac: mac(n) }),
    );
    const net = normalizeNetwork({
      devices: [rawRouter(), ...pcs],
      links: pcs.map((p) => ({ id: `l-${p.id}`, a: p.id, b: 'r1' })),
    });
    expect(net.links).toHaveLength(4);
  });

  it('drops router fields from other kinds and pc fields from routers', () => {
    const net = normalizeNetwork({
      devices: [
        rawPc('p1', {
          mac: mac(1),
          interfaces: [IFACE(1, mac(2))],
          routes: [],
          nat: { insidePort: 1, outsidePort: 2 },
          icmp: false,
          dhcp: true,
        }),
        rawRouter({ dhcp: true }),
      ],
      links: [],
    });
    expect(net.devices[0]).toEqual({
      id: 'p1',
      kind: 'pc',
      name: 'p1',
      x: 60,
      y: 50,
      mac: mac(1),
      dhcp: true,
    });
    expect(r1(net)).not.toHaveProperty('dhcp');
  });

  it('keeps dhcp only when it is the boolean true', () => {
    const net = normalizeNetwork({
      devices: [
        rawPc('a', { mac: mac(1), dhcp: true }),
        rawPc('b', { mac: mac(2), dhcp: false }),
        rawPc('c', { mac: mac(3), dhcp: 'yes' }),
      ],
      links: [],
    });
    expect(net.devices.map((d) => d.dhcp)).toEqual([
      true,
      undefined,
      undefined,
    ]);
  });

  it('keeps icmp only when it is a boolean', () => {
    expect(r1(one(rawRouter({ icmp: 'no' })))).not.toHaveProperty('icmp');
    expect(r1(one(rawRouter({ icmp: true })))?.icmp).toBe(true);
  });
});
