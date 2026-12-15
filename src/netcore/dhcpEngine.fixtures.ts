// Networks shared by the DHCP engine tests. Not imported by app code.
import type { DhcpServerConfig } from './routerModel';
import type { Device, Network } from './network';
import { link, net, pc, router, server, sw } from './network.fixtures';

export const POOL: DhcpServerConfig = {
  port: 1,
  poolStart: '192.168.1.100',
  poolEnd: '192.168.1.199',
  gateway: '192.168.1.1',
  dns: '192.168.1.1',
  leaseSeconds: 600,
};

/** A pc that asks for its address (`dhcp: true`), with no typed settings. */
export function client(id: string): Device {
  return { ...pc(id), dhcp: true };
}

/**
 * Fixture C: R1 (eth0 192.168.1.1/24, DHCP server for 192.168.1.100 to .199,
 * lease 600) on Switch1 port 1; PC1 (:01) and PC2 (:02) are DHCP clients on
 * Switch1 ports 2 and 3. R1's MAC is `...:a1`.
 */
export function dhcpFixture(pool: Partial<DhcpServerConfig> = {}): Network {
  return net(
    [
      router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }], {
        dhcpServer: { ...POOL, ...pool },
      }),
      sw('sw1'),
      client('pc1'),
      client('pc2'),
    ],
    [
      link('r1', 'sw1', 'r1~sw1', { aPort: 1, bPort: 1 }),
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 2 }),
      link('pc2', 'sw1', 'pc2~sw1', { bPort: 3 }),
    ],
  );
}

/** Fixture C plus `count` extra DHCP clients (`pc3` onwards) on a second switch under Switch1. */
export function crowdFixture(
  count: number,
  pool: Partial<DhcpServerConfig> = {},
) {
  const base = dhcpFixture(pool);
  const devices = [...base.devices, sw('sw2')];
  const links = [
    ...base.links,
    link('sw1', 'sw2', 'sw1~sw2', { aPort: 4, bPort: 1 }),
  ];
  for (let k = 3; k < 3 + count; k += 1) {
    const mac = `02:00:00:00:${String(Math.floor(k / 256)).padStart(2, '0')}:${(k % 256).toString(16).padStart(2, '0')}`;
    devices.push({ ...client(`pc${String(k)}`), mac });
    links.push(
      link(`pc${String(k)}`, 'sw2', `pc${String(k)}~sw2`, { bPort: k }),
    );
  }
  return net(devices, links);
}

/** A DHCP server device (a `server`) with a static address, on Switch1 port 1, and two clients. */
export function serverFixture(): Network {
  return net(
    [
      {
        ...server('srv7', '192.168.1.5'),
        dhcpServer: {
          poolStart: '192.168.1.50',
          poolEnd: '192.168.1.60',
          gateway: '192.168.1.1',
          leaseSeconds: 600,
        },
      },
      sw('sw1'),
      client('pc1'),
      client('pc2'),
    ],
    [
      link('srv7', 'sw1', 'srv7~sw1', { bPort: 1 }),
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 2 }),
      link('pc2', 'sw1', 'pc2~sw1', { bPort: 3 }),
    ],
  );
}
