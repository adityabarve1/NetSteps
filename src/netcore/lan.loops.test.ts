import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  emptyLanState,
  lanPing,
  reconcileLan,
  sendFrame,
} from '@/netcore/lan';
import {
  chainFixture,
  configure,
  lanFixture,
  macOf,
  triangleFixture,
} from '@/netcore/lan.fixtures';
import { arpRequest } from '@/netcore/arp';
import { macForIndex } from '@/netcore/mac';
import type { Network } from '@/netcore/network';
import { device, link, net, sw } from '@/netcore/network.fixtures';

const IP1 = '192.168.1.10';
const IP2 = '192.168.1.20';

describe('two switches in a chain', () => {
  const network = chainFixture();
  const r = lanPing(network, emptyLanState(), 'pc1', IP2);

  it('pings across both switches in three link hops', () => {
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'sw1', 'sw2', 'pc2']);
    expect(r.rttMs).toBe(3);
  });

  it('teaches both switches both MACs on the right ports', () => {
    const mac1 = macOf(network, 'pc1');
    const mac2 = macOf(network, 'pc2');
    expect(r.state.macTables.sw1).toEqual([
      { mac: mac1, port: 1, learnedAt: 0 },
      { mac: mac2, port: 2, learnedAt: 0 },
    ]);
    // On Switch2, port 1 is the trunk back towards PC1.
    expect(r.state.macTables.sw2).toEqual([
      { mac: mac1, port: 1, learnedAt: 0 },
      { mac: mac2, port: 2, learnedAt: 0 },
    ]);
  });

  it('has no loop', () => {
    expect(r.traces.every((t) => !t.loop)).toBe(true);
  });
});

describe('three switches in a triangle (RF8)', () => {
  const network = triangleFixture();
  const r = lanPing(network, emptyLanState(), 'pc1', IP2);

  it('terminates and still pings', () => {
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'sw1', 'sw2', 'pc2']);
  });

  it('flags the loop on the ARP request, and drops later copies', () => {
    const request = r.traces[0];
    expect(request?.loop).toBe(true);
    const dropped = request?.hops.filter((h) => h.action === 'loop-dropped');
    expect((dropped?.length ?? 0) > 0).toBe(true);
  });

  it('handles each switch once per frame, however many copies arrive', () => {
    const request = r.traces[0];
    for (const id of ['sw1', 'sw2', 'sw3']) {
      const handled = request?.hops.filter(
        (h) => h.device === id && h.action !== 'loop-dropped',
      );
      expect(handled).toHaveLength(1);
    }
  });

  it('does not loop a unicast frame once the tables are learned', () => {
    const second = lanPing(network, r.state, 'pc1', IP2);
    expect(second.outcome).toBe('ok');
    expect(second.traces.every((t) => !t.loop)).toBe(true);
  });

  it('stops at 1000 hops for a hostile full mesh of 50 switches', () => {
    // 50 switches each cabled to the other 49 is 2450 frame copies. Each
    // switch handles a frame once, but every handled switch still sends a copy
    // down all its ports, so only the hop cap keeps this to 1000.
    const count = 50;
    const names = Array.from({ length: count }, (_, i) => `s${String(i)}`);
    const devices: Network['devices'] = [
      ...lanFixture().devices.filter((d) => d.id === 'pc1'),
      ...names.map((id) => ({
        id,
        kind: 'switch' as const,
        name: id,
        x: 0,
        y: 0,
      })),
    ];
    const links: Network['links'] = [{ id: 'in', a: 'pc1', b: 's0' }];
    names.forEach((a, i) => {
      names.slice(i + 1).forEach((b) => links.push({ id: `${a}~${b}`, a, b }));
    });
    const frame = arpRequest({ ip: IP1, mac: macOf(lanFixture(), 'pc1') }, IP2);
    const t = sendFrame({ devices, links }, emptyLanState(), 'pc1', frame);
    // the cap really bit (otherwise there would be about 2450 hops) and held
    expect(t.trace.hops.length).toBeGreaterThan(1000);
    expect(t.trace.hops.length).toBeLessThanOrEqual(1001);
    expect(t.trace.loop).toBe(true);
  });
});

describe('an endpoint with two cables', () => {
  it('answers on its FIRST cable, so a reply that goes astray is never learned', () => {
    // PC2 hears the ARP request on its second cable (to Switch1) but, like
    // every endpoint, sends on its first cable (to a dead-end Switch9).
    const base = lanFixture();
    const network: Network = {
      devices: [...base.devices, sw('sw9')],
      links: [{ id: 'pc2~sw9', a: 'pc2', b: 'sw9', bPort: 1 }, ...base.links],
    };
    const r = lanPing(network, emptyLanState(), 'pc1', IP2);
    expect(r.outcome).toBe('arp-failed');
    expect(r.traces).toHaveLength(2); // the request, and a reply that went astray
    expect(r.traces[1]?.deliveredTo).toEqual([]);
    expect(r.state.arpCaches.pc1 ?? []).toEqual([]);
  });
});

describe('duplicate IP addresses', () => {
  it('pins that the reply processed last wins the sender cache (pc3, by link order)', () => {
    const base = lanFixture();
    const network = configure(base, 'pc3', { ip: IP2 });
    const r = lanPing(network, emptyLanState(), 'pc1', IP2);
    expect(r.traces.map((t) => t.frame.payload.kind)).toEqual([
      'arp',
      'arp',
      'arp',
      'icmp-echo',
      'icmp-echo',
    ]);
    expect(r.state.arpCaches.pc1).toEqual([
      { ip: IP2, mac: macOf(base, 'pc3'), learnedAt: 0 },
    ]);
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'sw1', 'pc3']);
  });
});

describe('hostile input (RF8): never throws', () => {
  const network = lanFixture();
  const targets = [
    '',
    ' ',
    '1.2.3',
    '1.2.3.4.5',
    '256.1.1.1',
    '01.2.3.4',
    '0x7f.0.0.1',
    '192.168.1.20\n',
    'a'.repeat(100_000),
    '\u0000',
    '١٩٢.١٦٨.١.٢٠',
  ];

  it.each(targets)('target %j gives bad-target', (target) => {
    const r = lanPing(network, emptyLanState(), 'pc1', target.slice(0, 40));
    expect(r.outcome).toBe('bad-target');
  });

  it('survives wrong runtime types and odd ids', () => {
    const state = emptyLanState();
    const weird: unknown[] = [
      undefined,
      null,
      5,
      {},
      [],
      '__proto__',
      'constructor',
    ];
    for (const id of weird) {
      expect(() => lanPing(network, state, id as string, IP2)).not.toThrow();
      expect(() => lanPing(network, state, 'pc1', id as string)).not.toThrow();
    }
    expect(lanPing(network, state, '__proto__', IP2).outcome).toBe(
      'no-ip-config',
    );
  });

  it('survives an empty or malformed network', () => {
    const state = emptyLanState();
    const bad: unknown[] = [
      { devices: [], links: [] },
      { devices: undefined, links: undefined },
      {},
      null,
    ];
    for (const n of bad) {
      expect(lanPing(n as Network, state, 'pc1', IP2).outcome).toBe(
        'no-ip-config',
      );
    }
  });

  it('survives links to unknown devices and cables from a device to itself', () => {
    const noisy: Network = {
      devices: network.devices,
      // the bad cables come FIRST, so "use the first cable" would pick them
      links: [
        { id: 'self', a: 'pc1', b: 'pc1' },
        { id: 'ghost', a: 'pc1', b: 'ghost' },
        ...network.links,
      ],
    };
    expect(lanPing(noisy, emptyLanState(), 'pc1', IP2).outcome).toBe('ok');
  });

  it('works when device ids look like Object.prototype keys', () => {
    // A plain-object lookup would find inherited properties for these ids.
    const weird = net(
      [
        device('constructor', 'pc', {
          ip: IP1,
          mask: '/24',
          mac: macForIndex(1),
        }),
        device('__proto__', 'pc', {
          ip: IP2,
          mask: '/24',
          mac: macForIndex(2),
        }),
        device('toString', 'switch'),
      ],
      [
        link('constructor', 'toString', 'a', { bPort: 1 }),
        link('__proto__', 'toString', 'b', { bPort: 2 }),
      ],
    );
    const first = lanPing(weird, emptyLanState(), 'constructor', IP2);
    expect(first.outcome).toBe('ok');
    expect(first.path).toEqual(['constructor', 'toString', '__proto__']);
    const second = lanPing(
      weird,
      advanceClock(reconcileLan(weird, first.state), 1),
      'constructor',
      IP2,
    );
    expect(second.outcome).toBe('ok');
    expect(second.traces).toHaveLength(2);
  });

  it('survives duplicate device ids (the first one wins)', () => {
    const pc2 = network.devices.find((d) => d.id === 'pc2');
    if (pc2 === undefined) throw new Error('fixture has no pc2');
    const clash: Network = {
      devices: [...network.devices, { ...pc2, ip: '9.9.9.9' }],
      links: network.links,
    };
    expect(lanPing(clash, emptyLanState(), 'pc1', IP2).outcome).toBe('ok');
  });
});
