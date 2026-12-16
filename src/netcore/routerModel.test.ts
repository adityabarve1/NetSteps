import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LEASE_SECONDS,
  MAX_ROUTES,
  ROUTER_INTERFACES,
  ifaceName,
  validateDhcpServer,
  validateNat,
  validateStaticRoute,
  type DhcpServerConfig,
  type RouterInterface,
  type StaticRoute,
} from './routerModel';

const route = (over: Partial<StaticRoute> = {}): StaticRoute => ({
  id: 'r1',
  dest: '10.1.0.0',
  mask: '/16',
  nextHop: '192.168.1.254',
  ...over,
});

const pool = (over: Partial<DhcpServerConfig> = {}): DhcpServerConfig => ({
  poolStart: '192.168.1.100',
  poolEnd: '192.168.1.199',
  leaseSeconds: 600,
  ...over,
});

const OWNER_IP = '192.168.1.1';
const OWNER_MASK = '255.255.255.0';
const check = (d: DhcpServerConfig, ip = OWNER_IP, mask = OWNER_MASK) =>
  validateDhcpServer(d, ip, mask);

describe('constants and ifaceName', () => {
  it('pins the numbers', () => {
    expect(ROUTER_INTERFACES).toBe(4);
    expect(DEFAULT_LEASE_SECONDS).toBe(600);
    expect(MAX_ROUTES).toBe(32);
  });

  it.each([
    [1, 'eth0'],
    [2, 'eth1'],
    [4, 'eth3'],
  ])('names port %i %s', (port, name) => {
    expect(ifaceName(port)).toBe(name);
  });

  it.each([0, 5, 2.5, NaN, -1])('refuses port %s with a RangeError', (bad) => {
    expect(() => ifaceName(bad)).toThrow(RangeError);
  });
});

describe('validateStaticRoute', () => {
  it('accepts a normal route in /n and dotted mask forms', () => {
    expect(validateStaticRoute(route())).toBeNull();
    expect(validateStaticRoute(route({ mask: '255.255.0.0' }))).toBeNull();
  });

  it('accepts a default route and a host route', () => {
    expect(
      validateStaticRoute(route({ dest: '0.0.0.0', mask: '/0' })),
    ).toBeNull();
    expect(
      validateStaticRoute(route({ dest: '10.1.0.5', mask: '/32' })),
    ).toBeNull();
  });

  it('refuses host bits set in the destination', () => {
    expect(validateStaticRoute(route({ dest: '10.1.0.5' }))).toMatch(
      /host bits/i,
    );
    expect(validateStaticRoute(route({ dest: '0.0.0.1', mask: '/0' }))).toMatch(
      /host bits/i,
    );
  });

  it.each(['255.0.255.0', '/33', '/024', '', '255.255.255.256', ' /24'])(
    'refuses the mask %j',
    (mask) => {
      expect(validateStaticRoute(route({ mask }))).toMatch(/mask/i);
    },
  );

  it.each(['999.1.1.1', '', '192.168.1', ' 10.1.0.0', '10.1.0.0\n'])(
    'refuses the destination %j',
    (dest) => {
      expect(validateStaticRoute(route({ dest }))).toMatch(/destination/i);
    },
  );

  it.each([
    '999.1.1.1',
    '',
    '0.0.0.0',
    '255.255.255.255',
    '224.0.0.5',
    '127.0.0.1',
  ])('refuses the next hop %j', (nextHop) => {
    expect(validateStaticRoute(route({ nextHop }))).toMatch(/next hop/i);
  });

  it('accepts metrics 0 to 9999 and refuses the rest', () => {
    expect(validateStaticRoute(route({ metric: 0 }))).toBeNull();
    expect(validateStaticRoute(route({ metric: 9999 }))).toBeNull();
    for (const metric of [-1, 10000, 1.5, NaN, Infinity]) {
      expect(validateStaticRoute(route({ metric }))).toMatch(/metric/i);
    }
  });

  it('refuses an empty or over-long id', () => {
    expect(validateStaticRoute(route({ id: '' }))).toMatch(/id/i);
    expect(validateStaticRoute(route({ id: 'x'.repeat(41) }))).toMatch(/id/i);
    expect(validateStaticRoute(route({ id: 'x'.repeat(40) }))).toBeNull();
  });

  it('never throws on hostile values', () => {
    const hostile: unknown[] = [
      null,
      undefined,
      42,
      'route',
      [],
      {},
      { id: 1, dest: 2, mask: 3, nextHop: 4 },
      { ...route(), dest: { toString: () => '10.0.0.0' } },
      { ...route(), dest: 'x'.repeat(10_000) },
    ];
    for (const h of hostile) {
      expect(typeof validateStaticRoute(h as StaticRoute)).toBe('string');
    }
  });
});

describe('validateNat', () => {
  const ifaces: RouterInterface[] = [
    { port: 1, ip: '192.168.1.1', mask: '/24', mac: '00:00:5e:00:53:01' },
    { port: 2, ip: '198.51.100.2', mask: '/24', mac: '00:00:5e:00:53:02' },
  ];

  it('accepts two different existing interfaces', () => {
    expect(validateNat({ insidePort: 1, outsidePort: 2 }, ifaces)).toBeNull();
    expect(validateNat({ insidePort: 2, outsidePort: 1 }, ifaces)).toBeNull();
  });

  it('refuses the same port twice', () => {
    expect(validateNat({ insidePort: 1, outsidePort: 1 }, ifaces)).toMatch(
      /different/i,
    );
  });

  it('refuses an interface that does not exist', () => {
    expect(validateNat({ insidePort: 1, outsidePort: 3 }, ifaces)).toMatch(
      /outside/i,
    );
    expect(validateNat({ insidePort: 3, outsidePort: 1 }, ifaces)).toMatch(
      /inside/i,
    );
    expect(validateNat({ insidePort: 1, outsidePort: 2 }, [])).toMatch(
      /inside/i,
    );
  });

  it.each([0, 5, 1.5, NaN, -1, Infinity])('refuses port %s', (bad) => {
    expect(
      validateNat({ insidePort: bad, outsidePort: 2 }, ifaces),
    ).not.toBeNull();
    expect(
      validateNat({ insidePort: 1, outsidePort: bad }, ifaces),
    ).not.toBeNull();
  });

  it('never throws on hostile input', () => {
    for (const h of [null, undefined, 3, 'x', {}, { insidePort: '1' }]) {
      expect(typeof validateNat(h as never, ifaces)).toBe('string');
    }
    expect(
      typeof validateNat({ insidePort: 1, outsidePort: 2 }, null as never),
    ).toBe('string');
  });
});

describe('validateDhcpServer', () => {
  it('accepts a normal pool', () => {
    expect(check(pool())).toBeNull();
    expect(
      check(pool({ port: 1, gateway: '192.168.1.1', dns: '192.168.1.1' })),
    ).toBeNull();
  });

  it('accepts a one-address pool and the first and last usable addresses', () => {
    expect(
      check(pool({ poolStart: '192.168.1.50', poolEnd: '192.168.1.50' })),
    ).toBeNull();
    expect(
      check(pool({ poolStart: '192.168.1.2', poolEnd: '192.168.1.254' })),
    ).toBeNull();
  });

  it('refuses the network and broadcast addresses', () => {
    expect(
      check(pool({ poolStart: '192.168.1.0', poolEnd: '192.168.1.50' })),
    ).toMatch(/network address/i);
    expect(
      check(pool({ poolStart: '192.168.1.100', poolEnd: '192.168.1.255' })),
    ).toMatch(/broadcast/i);
  });

  it('refuses a pool holding the owner address', () => {
    expect(
      check(pool({ poolStart: '192.168.1.1', poolEnd: '192.168.1.50' })),
    ).toMatch(/own address/i);
    expect(
      check(
        pool({ poolStart: '192.168.1.50', poolEnd: '192.168.1.60' }),
        '192.168.1.55',
      ),
    ).toMatch(/own address/i);
  });

  it('refuses a pool outside the subnet, either end', () => {
    expect(
      check(pool({ poolStart: '192.168.2.10', poolEnd: '192.168.2.20' })),
    ).toMatch(/subnet/i);
    expect(
      check(pool({ poolStart: '192.168.1.200', poolEnd: '192.168.2.20' })),
    ).toMatch(/subnet/i);
  });

  it('refuses start above end', () => {
    expect(
      check(pool({ poolStart: '192.168.1.150', poolEnd: '192.168.1.100' })),
    ).toMatch(/start/i);
  });

  it('bounds the lease between 60 and 604800 seconds', () => {
    expect(check(pool({ leaseSeconds: 60 }))).toBeNull();
    expect(check(pool({ leaseSeconds: 604800 }))).toBeNull();
    for (const leaseSeconds of [30, 59, 604801, 1.5, NaN, Infinity, -600]) {
      expect(check(pool({ leaseSeconds }))).toMatch(/lease/i);
    }
  });

  it('refuses bad addresses and bad owner settings', () => {
    expect(check(pool({ poolStart: 'x' }))).toMatch(/start/i);
    expect(check(pool({ poolEnd: '' }))).toMatch(/end/i);
    expect(check(pool({ gateway: '999.1.1.1' }))).toMatch(/gateway/i);
    expect(check(pool({ dns: 'host' }))).toMatch(/dns/i);
    expect(check(pool(), '', OWNER_MASK)).toMatch(/address/i);
    expect(check(pool(), OWNER_IP, '255.0.255.0')).toMatch(/mask/i);
  });

  it('refuses a /31 or /32 owner subnet (no room for a pool)', () => {
    expect(
      check(
        pool({ poolStart: '192.168.1.1', poolEnd: '192.168.1.1' }),
        '192.168.1.0',
        '/31',
      ),
    ).not.toBeNull();
    expect(check(pool(), '192.168.1.1', '/32')).not.toBeNull();
  });

  it('checks the port', () => {
    expect(check(pool({ port: 4 }))).toBeNull();
    for (const port of [0, 5, 1.5, NaN]) {
      expect(check(pool({ port }))).toMatch(/port/i);
    }
  });

  it('never throws on hostile input', () => {
    for (const h of [null, undefined, 1, 'x', [], {}, { poolStart: 1 }]) {
      expect(typeof validateDhcpServer(h as never, OWNER_IP, OWNER_MASK)).toBe(
        'string',
      );
    }
    expect(typeof validateDhcpServer(pool(), 5 as never, null as never)).toBe(
      'string',
    );
  });
});
