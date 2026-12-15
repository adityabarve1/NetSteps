import { describe, expect, it } from 'vitest';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import type { DhcpPayload } from '@/netcore/frames';
import { emptyLanState } from '@/netcore/lanFrames';
import type { FrameTrace } from '@/netcore/lanFrames';
import { configure } from '@/netcore/lan.fixtures';
import type { Device, Network } from '@/netcore/network';
import { link, pc, router } from '@/netcore/network.fixtures';
import {
  POOL,
  dhcpFixture,
  serverFixture,
} from '@/netcore/dhcpEngine.fixtures';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a value');
  return value;
}

function acquire(network: Network, id: string) {
  return dhcpAcquire(network, emptyLanState(), id);
}

function payloadOf(r: { traces: FrameTrace[] }, i: number): DhcpPayload {
  const p = must(r.traces[i]).frame.payload;
  if (p.kind !== 'dhcp') throw new Error('expected a DHCP payload');
  return p;
}

describe('static addresses and several servers', () => {
  it('skips an address a static device already uses', () => {
    const base = dhcpFixture();
    const network: Network = {
      devices: [...base.devices, pc('pc9', '192.168.1.100')],
      links: [...base.links, link('pc9', 'sw1', 'pc9~sw1', { bPort: 6 })],
    };
    expect(acquire(network, 'pc1').lease?.ip).toBe('192.168.1.101');
  });

  /** A second router-server (R2, eth0 192.168.1.2) on Switch1 port `port`. */
  function twoServers(r1Port: number, r2Port: number): Network {
    const base = dhcpFixture();
    const r2: Device = router(
      'r2',
      [{ port: 1, ip: '192.168.1.2', mask: '/24' }],
      {
        dhcpServer: {
          ...POOL,
          poolStart: '192.168.1.150',
          poolEnd: '192.168.1.160',
          gateway: '192.168.1.2',
        },
      },
    );
    return {
      devices: [...base.devices, r2],
      links: [
        ...base.links.filter((l) => l.id !== 'r1~sw1'),
        link('r1', 'sw1', 'r1~sw1', { aPort: 1, bPort: r1Port }),
        link('r2', 'sw1', 'r2~sw1', { aPort: 1, bPort: r2Port }),
      ],
    };
  }

  it('takes the first OFFER in delivery order and the other server binds nothing', () => {
    const network = twoServers(1, 4);
    const r = acquire(network, 'pc1');
    expect(r.lease).toMatchObject({ serverId: 'r1', ip: '192.168.1.100' });
    expect(r.traces.map((_, i) => payloadOf(r, i).msg)).toEqual([
      'discover',
      'offer',
      'offer',
      'request',
      'ack',
    ]);
    expect(payloadOf(r, 3).serverId).toBe('192.168.1.1');
    expect(r.state.dhcpBindings.r2 ?? []).toEqual([]);
  });

  it('with the cables the other way round the other server wins', () => {
    const network = twoServers(4, 1);
    const r = acquire(network, 'pc1');
    expect(r.lease).toMatchObject({
      serverId: 'r2',
      ip: '192.168.1.150',
      gateway: '192.168.1.2',
    });
    expect(r.state.dhcpBindings.r1 ?? []).toEqual([]);
  });
});

describe('a server device', () => {
  it('serves leases from its own static address', () => {
    const network = serverFixture();
    const r = acquire(network, 'pc1');
    expect(r.outcome).toBe('bound');
    expect(r.lease).toMatchObject({
      ip: '192.168.1.50',
      serverIp: '192.168.1.5',
      serverId: 'srv7',
      mask: '255.255.255.0',
    });
    expect(must(r.traces[1]).frame.src).toBe('00:00:5e:00:53:07');
  });

  it('a pc that has a dhcpServer setting never answers', () => {
    const network = configure(dhcpFixture(), 'pc2', {
      dhcpServer: {
        ...POOL,
        poolStart: '192.168.1.150',
        poolEnd: '192.168.1.160',
      },
    });
    const r = acquire(network, 'pc1');
    expect(r.lease?.serverId).toBe('r1');
    expect(r.traces).toHaveLength(4);
  });
});
