import { describe, expect, it } from 'vitest';
import {
  advanceLan,
  dhcpAcquire,
  dhcpRelease,
  dhcpRenew,
} from '@/netcore/dhcpEngine';
import { hostConfig } from '@/netcore/hostConfig';
import { emptyLanState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { configure, deepFreeze } from '@/netcore/lan.fixtures';
import type { Network } from '@/netcore/network';
import { link, pc, router } from '@/netcore/network.fixtures';
import {
  POOL,
  client,
  crowdFixture,
  dhcpFixture,
} from '@/netcore/dhcpEngine.fixtures';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a value');
  return value;
}

function acquire(network: Network, id = 'pc1', s = emptyLanState()) {
  return dhcpAcquire(network, s, id);
}

describe('bad server settings give no offers and never throw', () => {
  const cases: [string, Parameters<typeof dhcpFixture>[0]][] = [
    [
      'pool start above end',
      { poolStart: '192.168.1.199', poolEnd: '192.168.1.100' },
    ],
    ['pool outside the subnet', { poolStart: '10.0.0.5', poolEnd: '10.0.0.9' }],
    [
      'pool with the network address',
      { poolStart: '192.168.1.0', poolEnd: '192.168.1.9' },
    ],
    [
      'pool with the router own address',
      { poolStart: '192.168.1.1', poolEnd: '192.168.1.9' },
    ],
    ['lease of 0 seconds', { leaseSeconds: 0 }],
    ['lease of NaN seconds', { leaseSeconds: NaN }],
    ['junk pool text', { poolStart: 'x', poolEnd: '1.2.3' }],
    ['port 0', { port: 0 }],
    ['port 9', { port: 9 }],
  ];
  for (const [name, pool] of cases) {
    it(name, () => {
      const r = acquire(dhcpFixture(pool));
      expect(r.outcome).toBe('no-server');
      expect(r.lease).toBeUndefined();
      expect(r.state.dhcpBindings).toEqual({});
    });
  }

  it('a router DHCP port that points at an interface with no IP', () => {
    const network = configure(dhcpFixture(), 'r1', {
      interfaces: [{ port: 1, mac: '00:00:5e:00:53:a1' }],
    });
    expect(acquire(network).outcome).toBe('no-server');
  });

  it('a router DHCP port that points at an interface that does not exist', () => {
    expect(acquire(dhcpFixture({ port: 3 })).outcome).toBe('no-server');
  });

  it('a router DHCP setting without a port', () => {
    const network = configure(dhcpFixture(), 'r1', {
      dhcpServer: {
        poolStart: POOL.poolStart,
        poolEnd: POOL.poolEnd,
        leaseSeconds: 600,
      },
    });
    expect(acquire(network).outcome).toBe('no-server');
  });

  it('a dhcpServer setting that is not an object', () => {
    const network = configure(dhcpFixture(), 'r1', {
      dhcpServer: 7 as never,
    });
    expect(acquire(network).outcome).toBe('no-server');
  });

  it('a server that is itself set to obtain its address never serves', () => {
    const network: Network = {
      devices: [
        ...dhcpFixture().devices.filter((d) => d.id !== 'r1'),
        {
          ...client('pc7'),
          dhcpServer: {
            poolStart: '192.168.1.50',
            poolEnd: '192.168.1.60',
            leaseSeconds: 600,
          },
        },
      ],
      links: [
        ...dhcpFixture().links.filter((l) => l.id !== 'r1~sw1'),
        link('pc7', 'sw1', 'pc7~sw1', { bPort: 1 }),
      ],
    };
    expect(acquire(network).outcome).toBe('no-server');
  });
});

describe('bad clients', () => {
  it('a client with no MAC gets no-server and no configuration', () => {
    const network = configure(dhcpFixture(), 'pc1', { mac: undefined });
    const r = acquire(network);
    expect(r.outcome).toBe('no-server');
    expect(r.traces).toEqual([]);
    const d = network.devices.find((x) => x.id === 'pc1');
    expect(d && hostConfig(network, r.state, d)).toBeNull();
  });

  it('a client with a multicast MAC sends nothing', () => {
    const network = configure(dhcpFixture(), 'pc1', {
      mac: '01:00:5e:00:00:01',
    });
    expect(acquire(network).outcome).toBe('no-server');
  });

  it('300 clients on a pool of 100: the first 100 bind, the rest get no-offer', () => {
    const network = crowdFixture(300);
    let s = emptyLanState();
    const outcomes: string[] = [];
    for (let k = 3; k < 303; k += 1) {
      const r = dhcpAcquire(network, s, `pc${String(k)}`);
      s = r.state;
      outcomes.push(r.outcome);
    }
    expect(outcomes.filter((o) => o === 'bound')).toHaveLength(100);
    expect(outcomes.slice(0, 100).every((o) => o === 'bound')).toBe(true);
    expect(outcomes.slice(100).every((o) => o === 'no-offer')).toBe(true);
    const ips = new Set(Object.values(s.dhcpClients).map((l) => l.ip));
    expect(ips.size).toBe(100);
  });

  it('a duplicate MAC on two clients shares one binding (the second keeps the first address)', () => {
    const network = configure(dhcpFixture(), 'pc2', {
      mac: '00:00:5e:00:53:01',
    });
    let s = acquire(network, 'pc1').state;
    s = acquire(network, 'pc2', s).state;
    expect(s.dhcpClients.pc1?.ip).toBe(s.dhcpClients.pc2?.ip);
  });

  it('a duplicate device id uses the first device', () => {
    const base = dhcpFixture();
    const network: Network = {
      ...base,
      devices: [...base.devices, pc('pc1', '10.9.9.9')],
    };
    expect(acquire(network).outcome).toBe('bound');
  });
});

describe('hostile input', () => {
  it('junk network, state and ids never throw', () => {
    const junkState = { now: 'x', macTables: 5 } as unknown as LanState;
    const nets = [
      null,
      undefined,
      {},
      { devices: [null, 3], links: [undefined] },
      { devices: 'x', links: 7 },
    ] as unknown as Network[];
    for (const n of nets) {
      for (const s of [emptyLanState(), junkState]) {
        for (const id of [
          'pc1',
          '',
          '__proto__',
          'constructor',
          5 as unknown as string,
        ]) {
          expect(() => dhcpAcquire(n, s, id)).not.toThrow();
          expect(() => dhcpRelease(n, s, id)).not.toThrow();
          expect(() => dhcpRenew(n, s, id)).not.toThrow();
          expect(() => advanceLan(n, s, 5)).not.toThrow();
        }
      }
    }
  });

  it('a lease whose server id is a prototype key finds no server', () => {
    const network = dhcpFixture();
    const s = acquire(network).state;
    const bad: LanState = {
      ...s,
      dhcpClients: {
        pc1: {
          ...must(s.dhcpClients.pc1),
          serverId: '__proto__',
        },
      },
    };
    expect(dhcpRenew(network, bad, 'pc1').outcome).toBe('no-server');
    expect(() => advanceLan(network, bad, 1000)).not.toThrow();
  });

  it('a NAK at T1 restarts DISCOVER: the client ends with the new pool address', () => {
    const s = acquire(dhcpFixture()).state;
    const moved = dhcpFixture({ poolStart: '192.168.1.150' });
    const after = advanceLan(moved, s, 300);
    expect(after.dhcpClients.pc1).toMatchObject({
      ip: '192.168.1.150',
      acquiredAt: 300,
    });
    expect(after.dhcpFallback.pc1).toBeUndefined();
    // and it keeps working for a long jump
    expect(advanceLan(moved, s, 100000).dhcpClients.pc1?.ip).toBe(
      '192.168.1.150',
    );
  });

  it('a NAK at T1 with nothing to offer ends link-local, without looping', () => {
    const s = acquire(dhcpFixture()).state;
    const moved = dhcpFixture({
      poolStart: '192.168.1.150',
      poolEnd: '192.168.1.150',
    });
    const taken = acquire(moved, 'pc2', s).state;
    const after = advanceLan(moved, taken, 300);
    expect(after.dhcpClients.pc1).toBeUndefined();
    expect(after.dhcpFallback.pc1).toBe(true);
  });

  it('a lease with fractional times is junk and is dropped, never a throw', () => {
    const network = dhcpFixture();
    const s = acquire(network).state;
    const lease = must(s.dhcpClients.pc1);
    const junk: Partial<typeof lease>[] = [
      { serverId: 'nobody', leaseSeconds: 600.5 },
      { serverId: 'nobody', acquiredAt: 0.5 },
      { leaseSeconds: -600 },
      { leaseSeconds: 1e300 },
      { acquiredAt: -5 },
    ];
    for (const patch of junk) {
      const bad: LanState = {
        ...s,
        dhcpClients: { pc1: { ...lease, ...patch } },
      };
      let after: LanState | undefined;
      expect(() => {
        after = advanceLan(network, bad, 1000);
      }).not.toThrow();
      expect(after?.dhcpClients.pc1).toBeUndefined();
    }
  });

  it('does not modify frozen inputs', () => {
    const network = deepFreeze(dhcpFixture());
    const s = deepFreeze(acquire(network).state);
    expect(() => dhcpRenew(network, s, 'pc1')).not.toThrow();
    expect(() => dhcpRelease(network, s, 'pc1')).not.toThrow();
    expect(() => advanceLan(network, s, 700)).not.toThrow();
    expect(() => dhcpAcquire(network, s, 'pc2')).not.toThrow();
  });

  it('a router interface inside a bigger tree: a router with no interfaces never serves', () => {
    const network: Network = {
      devices: [router('r1', [], { dhcpServer: POOL }), client('pc1')],
      links: [link('r1', 'pc1', 'r1~pc1', { aPort: 1 })],
    };
    expect(acquire(network).outcome).toBe('no-server');
  });
});
