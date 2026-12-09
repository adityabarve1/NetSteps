// Small builders shared by the netcore tests. Not imported by app code.
import { macForIndex } from './mac';
import type { Device, DeviceKind, Link, Network } from './network';

/** A documentation MAC from the number at the end of an id (`pc2` gives `...:02`), or none. */
function macFromId(id: string): { mac?: string } {
  const n = Number(/(\d{1,3})$/.exec(id)?.[1]);
  return Number.isInteger(n) && n >= 1 && n <= 255
    ? { mac: macForIndex(n) }
    : {};
}

export function device(
  id: string,
  kind: DeviceKind,
  config: { ip?: string; mask?: string; gateway?: string; mac?: string } = {},
): Device {
  return {
    id,
    kind,
    name: id.toUpperCase(),
    x: 0,
    y: 0,
    ...(kind === 'switch' || kind === 'router' ? {} : macFromId(id)),
    ...config,
  };
}

export function pc(id: string, ip?: string, mask = '/24'): Device {
  return ip === undefined ? device(id, 'pc') : device(id, 'pc', { ip, mask });
}

export function server(id: string, ip?: string, mask = '/24'): Device {
  return ip === undefined
    ? device(id, 'server')
    : device(id, 'server', { ip, mask });
}

export function sw(id: string): Device {
  return device(id, 'switch');
}

/**
 * A router. Each interface gets its own documentation MAC, index
 * `160 + 4 * (n - 1) + port` for the number `n` at the end of the id (`r1`
 * port 1 gives `...:a1`), so they never collide with the pcs' `...:01` to
 * `...:9f`. A router has no MAC of its own.
 */
export function router(
  id: string,
  interfaces: { port: number; ip?: string; mask?: string }[] = [],
  extra: Partial<Device> = {},
): Device {
  const n = Number(/(\d{1,2})$/.exec(id)?.[1] ?? 1);
  return {
    ...device(id, 'router'),
    interfaces: interfaces.map((i) => ({
      ...i,
      mac: macForIndex(160 + 4 * (n - 1) + i.port),
    })),
    icmp: true,
    ...extra,
  };
}

export function link(
  a: string,
  b: string,
  id = `${a}~${b}`,
  ports: { aPort?: number; bPort?: number } = {},
): Link {
  return { id, a, b, ...ports };
}

export function net(devices: Device[], links: Link[]): Network {
  return { devices, links };
}

/** pc1 (192.168.1.10) - sw1 - pc2 (192.168.1.20), all /24. */
export function simpleLan(): Network {
  return net(
    [pc('pc1', '192.168.1.10'), sw('sw1'), pc('pc2', '192.168.1.20')],
    [link('pc1', 'sw1'), link('sw1', 'pc2')],
  );
}
