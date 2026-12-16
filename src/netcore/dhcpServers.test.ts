import { describe, expect, it } from 'vitest';
import { dhcpAcquire, dhcpRenew } from '@/netcore/dhcpEngine';
import type { DhcpPayload } from '@/netcore/frames';
import { emptyLanState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { configure, withoutLink } from '@/netcore/lan.fixtures';
import type { Network } from '@/netcore/network';
import { link, router } from '@/netcore/network.fixtures';
import {
  POOL,
  client,
  dhcpFixture,
  serverFixture,
} from '@/netcore/dhcpEngine.fixtures';

function acquire(network: Network, id = 'pc1', s = emptyLanState()) {
  return dhcpAcquire(network, s, id);
}

describe('who counts as a DHCP server', () => {
  it('a server that obtains its own address never serves, even holding a lease', () => {
    const network = configure(serverFixture(), 'srv7', { dhcp: true });
    const s: LanState = {
      ...emptyLanState(),
      dhcpClients: {
        srv7: {
          ip: '192.168.1.5',
          mask: '/24',
          serverId: 'nobody',
          serverIp: '192.168.1.254',
          leaseSeconds: 600,
          acquiredAt: 0,
        },
      },
    };
    expect(acquire(network, 'pc1', s).outcome).toBe('no-server');
  });

  it('an address of 0.0.0.0 is not an address to serve from', () => {
    const asServer = configure(serverFixture(), 'srv7', {
      ip: '0.0.0.0',
      dhcpServer: {
        poolStart: '0.0.0.50',
        poolEnd: '0.0.0.60',
        leaseSeconds: 600,
      },
    });
    expect(acquire(asServer).outcome).toBe('no-server');
    const asRouter = configure(dhcpFixture(), 'r1', {
      interfaces: [
        { port: 1, ip: '0.0.0.0', mask: '/24', mac: '00:00:5e:00:53:a1' },
      ],
      dhcpServer: { ...POOL, poolStart: '0.0.0.50', poolEnd: '0.0.0.60' },
    });
    expect(acquire(asRouter).outcome).toBe('no-server');
  });

  it('a server whose pool is outside its own subnet never serves', () => {
    const network = configure(serverFixture(), 'srv7', {
      dhcpServer: {
        poolStart: '10.0.0.5',
        poolEnd: '10.0.0.9',
        leaseSeconds: 600,
      },
    });
    expect(acquire(network).outcome).toBe('no-server');
  });

  it('a router answers only on the interface its pool belongs to', () => {
    const network: Network = {
      devices: [
        router(
          'r1',
          [
            { port: 1, ip: '192.168.1.1', mask: '/24' },
            { port: 2, ip: '192.168.2.1', mask: '/24' },
          ],
          { dhcpServer: POOL },
        ),
        client('pc1'),
      ],
      links: [link('pc1', 'r1', 'pc1~r1', { bPort: 2 })],
    };
    expect(acquire(network).outcome).toBe('no-server');
    const right: Network = {
      ...network,
      links: [link('pc1', 'r1', 'pc1~r1', { bPort: 1 })],
    };
    expect(acquire(right).outcome).toBe('bound');
  });
});

describe('addresses the pool must not hand out', () => {
  it('ignores the typed address of a client that obtains its own', () => {
    const base = dhcpFixture();
    const network: Network = {
      ...base,
      devices: [...base.devices, { ...client('pc9'), ip: '192.168.1.100' }],
    };
    expect(acquire(network).lease?.ip).toBe('192.168.1.100');
  });

  it('keeps out an address a router interface already uses', () => {
    const base = dhcpFixture();
    const network: Network = {
      ...base,
      devices: [
        ...base.devices,
        router('r2', [{ port: 1, ip: '192.168.1.100', mask: '/24' }]),
      ],
    };
    expect(acquire(network).lease?.ip).toBe('192.168.1.101');
  });
});

describe('transactions and recovery', () => {
  it('every message of one exchange carries the same xid, different per client', () => {
    const network = dhcpFixture();
    const xids = (id: string) =>
      acquire(network, id).traces.map(
        (t) => (t.frame.payload as DhcpPayload).xid,
      );
    expect(xids('pc1')).toEqual([3, 3, 3, 3]);
    expect(xids('pc2')).toEqual([4, 4, 4, 4]);
  });

  it('a client that failed once and then succeeds is no longer marked as fallen back', () => {
    const network = dhcpFixture();
    const cut = withoutLink(network, 'r1~sw1');
    const failed = acquire(cut);
    expect(failed.state.dhcpFallback).toEqual({ pc1: true });
    const ok = acquire(network, 'pc1', failed.state);
    expect(ok.outcome).toBe('bound');
    expect(ok.state.dhcpFallback).toEqual({});
  });

  it('a renewed client is no longer marked as fallen back either', () => {
    const network = dhcpFixture();
    const bound = acquire(network).state;
    const marked: LanState = { ...bound, dhcpFallback: { pc1: true } };
    const r = dhcpRenew(network, marked, 'pc1');
    expect(r.outcome).toBe('renewed');
    expect(r.state.dhcpFallback).toEqual({});
  });

  it('a lease without a length is not a lease', () => {
    const network = dhcpFixture();
    const bound = acquire(network).state;
    const broken = { ...(bound.dhcpClients.pc1 ?? {}) } as Record<
      string,
      unknown
    >;
    delete broken.leaseSeconds;
    const s = {
      ...bound,
      dhcpClients: { pc1: broken },
    } as unknown as LanState;
    expect(dhcpRenew(network, s, 'pc1').outcome).toBe('no-lease');
  });
});
