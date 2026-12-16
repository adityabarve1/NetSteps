import { describe, expect, it } from 'vitest';
import {
  ackOrNak,
  chooseOffer,
  leaseRemaining,
  leaseTimes,
  linkLocalFromMac,
} from '@/netcore/dhcp';
import type { Binding, Lease } from '@/netcore/dhcp';
import type { DhcpServerConfig } from '@/netcore/routerModel';

const config: DhcpServerConfig = {
  port: 1,
  poolStart: '192.168.1.100',
  poolEnd: '192.168.1.102',
  gateway: '192.168.1.1',
  leaseSeconds: 600,
};
const MAC1 = '00:00:5e:00:53:01';
const MAC2 = '00:00:5e:00:53:02';
const MAC3 = '00:00:5e:00:53:03';
const none: ReadonlySet<string> = new Set();

function server(cfg = config, staticIps: ReadonlySet<string> = none) {
  return { config: cfg, staticIps };
}

function bound(mac: string, ip: string, acquiredAt = 0, leaseSeconds = 600) {
  return { mac, ip, acquiredAt, leaseSeconds } satisfies Binding;
}

describe('chooseOffer', () => {
  it('offers the lowest address of the pool to a new client', () => {
    expect(chooseOffer(server(), [], MAC1, undefined, 0)).toEqual({
      ip: '192.168.1.100',
    });
  });

  it('skips addresses bound to other clients', () => {
    const b = [bound(MAC2, '192.168.1.100')];
    expect(chooseOffer(server(), b, MAC1, undefined, 0)).toEqual({
      ip: '192.168.1.101',
    });
  });

  it('offers a client its own binding again, even when lower ones are free', () => {
    const b = [bound(MAC1, '192.168.1.102')];
    expect(chooseOffer(server(), b, MAC1, undefined, 0)).toEqual({
      ip: '192.168.1.102',
    });
  });

  it('honours a requested address that is free and in the pool', () => {
    expect(chooseOffer(server(), [], MAC1, '192.168.1.101', 0)).toEqual({
      ip: '192.168.1.101',
    });
  });

  it('ignores a requested address outside the pool, bound to another, or static', () => {
    const b = [bound(MAC2, '192.168.1.101')];
    expect(chooseOffer(server(), b, MAC1, '192.168.1.101', 0)?.ip).toBe(
      '192.168.1.100',
    );
    expect(chooseOffer(server(), [], MAC1, '192.168.1.50', 0)?.ip).toBe(
      '192.168.1.100',
    );
    expect(chooseOffer(server(), [], MAC1, 'nonsense', 0)?.ip).toBe(
      '192.168.1.100',
    );
    const s = server(config, new Set(['192.168.1.101']));
    expect(chooseOffer(s, [], MAC1, '192.168.1.101', 0)?.ip).toBe(
      '192.168.1.100',
    );
  });

  it('ignores a requested address above the end of the pool', () => {
    expect(chooseOffer(server(), [], MAC1, '192.168.1.150', 0)?.ip).toBe(
      '192.168.1.100',
    );
    expect(ackOrNak(server(), [], MAC1, '192.168.1.103', 0).kind).toBe('nak');
    expect(ackOrNak(server(), [], MAC1, '192.168.1.102', 0).kind).toBe('ack');
  });

  it('skips static addresses', () => {
    const s = server(config, new Set(['192.168.1.100']));
    expect(chooseOffer(s, [], MAC1, undefined, 0)?.ip).toBe('192.168.1.101');
  });

  it('treats an expired binding as free, and the boundary second as expired', () => {
    const b = [bound(MAC2, '192.168.1.100', 0, 600)];
    expect(chooseOffer(server(), b, MAC1, undefined, 599)?.ip).toBe(
      '192.168.1.101',
    );
    expect(chooseOffer(server(), b, MAC1, undefined, 600)?.ip).toBe(
      '192.168.1.100',
    );
  });

  it('is null when the pool is full', () => {
    const b = [
      bound(MAC2, '192.168.1.100'),
      bound(MAC3, '192.168.1.101'),
      bound('00:00:5e:00:53:04', '192.168.1.102'),
    ];
    expect(chooseOffer(server(), b, MAC1, undefined, 0)).toBeNull();
  });

  it('gives a one-address pool one offer', () => {
    const one = { ...config, poolEnd: '192.168.1.100' };
    expect(chooseOffer(server(one), [], MAC1, undefined, 0)?.ip).toBe(
      '192.168.1.100',
    );
    const b = [bound(MAC2, '192.168.1.100')];
    expect(chooseOffer(server(one), b, MAC1, undefined, 0)).toBeNull();
  });

  it('is null for a pool that starts above its end, or has junk addresses', () => {
    const flipped = {
      ...config,
      poolStart: '192.168.1.102',
      poolEnd: '192.168.1.100',
    };
    expect(chooseOffer(server(flipped), [], MAC1, undefined, 0)).toBeNull();
    const junk = { ...config, poolStart: 'x' };
    expect(chooseOffer(server(junk), [], MAC1, undefined, 0)).toBeNull();
  });

  it('is null for a lease of 0, NaN or a fraction', () => {
    for (const leaseSeconds of [0, -5, NaN, Infinity, 1.5]) {
      const cfg = { ...config, leaseSeconds };
      expect(chooseOffer(server(cfg), [], MAC1, undefined, 0)).toBeNull();
    }
  });

  it('is null for a client MAC that does not parse, and accepts other MAC spellings', () => {
    expect(chooseOffer(server(), [], 'nope', undefined, 0)).toBeNull();
    const b = [bound(MAC1, '192.168.1.102')];
    expect(
      chooseOffer(server(), b, '00-00-5E-00-53-01', undefined, 0)?.ip,
    ).toBe('192.168.1.102');
  });

  it('terminates on a pool of four billion addresses full of static ones', () => {
    const huge = {
      ...config,
      poolStart: '0.0.0.1',
      poolEnd: '255.255.255.254',
    };
    expect(chooseOffer(server(huge), [], MAC1, undefined, 0)?.ip).toBe(
      '0.0.0.1',
    );
  });

  it('survives junk in the binding list', () => {
    const junk = [null, 5, { mac: 1 }] as unknown as Binding[];
    expect(chooseOffer(server(), junk, MAC1, undefined, 0)?.ip).toBe(
      '192.168.1.100',
    );
  });
});

describe('ackOrNak', () => {
  it('acks a free address and records a binding with the lease length', () => {
    const r = ackOrNak(server(), [], MAC1, '192.168.1.101', 50);
    expect(r).toEqual({
      kind: 'ack',
      ip: '192.168.1.101',
      bindings: [
        { mac: MAC1, ip: '192.168.1.101', acquiredAt: 50, leaseSeconds: 600 },
      ],
    });
  });

  it('renews in place: the same client keeps one binding with new times', () => {
    const b = [bound(MAC1, '192.168.1.101', 0)];
    const r = ackOrNak(server(), b, MAC1, '192.168.1.101', 300);
    expect(r.kind).toBe('ack');
    if (r.kind === 'ack') {
      expect(r.bindings).toEqual([bound(MAC1, '192.168.1.101', 300)]);
    }
  });

  it('naks an address bound to someone else, outside the pool, static, or junk', () => {
    const b = [bound(MAC2, '192.168.1.101')];
    expect(ackOrNak(server(), b, MAC1, '192.168.1.101', 0).kind).toBe('nak');
    expect(ackOrNak(server(), [], MAC1, '192.168.1.5', 0).kind).toBe('nak');
    expect(ackOrNak(server(), [], MAC1, 'junk', 0).kind).toBe('nak');
    const s = server(config, new Set(['192.168.1.100']));
    expect(ackOrNak(s, [], MAC1, '192.168.1.100', 0).kind).toBe('nak');
    expect(ackOrNak(server(), [], 'bad mac', '192.168.1.100', 0).kind).toBe(
      'nak',
    );
  });

  it('naks when the pool settings are unusable', () => {
    const cfg = { ...config, leaseSeconds: 0 };
    expect(ackOrNak(server(cfg), [], MAC1, '192.168.1.100', 0).kind).toBe(
      'nak',
    );
  });

  it('drops expired bindings of other clients and moves a client to a new address', () => {
    const b = [
      bound(MAC2, '192.168.1.100', 0, 100),
      bound(MAC1, '192.168.1.101', 0, 600),
    ];
    const r = ackOrNak(server(), b, MAC1, '192.168.1.102', 200);
    expect(r.kind).toBe('ack');
    if (r.kind === 'ack') {
      expect(r.bindings).toEqual([bound(MAC1, '192.168.1.102', 200)]);
    }
  });

  it('does not change the list it was given', () => {
    const b = Object.freeze([Object.freeze(bound(MAC2, '192.168.1.100'))]);
    expect(() => ackOrNak(server(), b, MAC1, '192.168.1.101', 0)).not.toThrow();
  });
});

describe('linkLocalFromMac', () => {
  it('uses the last two bytes, as a deterministic stand-in for a random pick', () => {
    expect(linkLocalFromMac('00:00:5e:00:53:01')).toBe('169.254.83.1');
    expect(linkLocalFromMac('00:00:5e:00:53:03')).toBe('169.254.83.3');
  });

  it('keeps the third byte inside 1 to 254 (RFC 3927 reserves the first and last 256)', () => {
    expect(linkLocalFromMac('00:00:5e:00:00:07')).toBe('169.254.1.7');
    expect(linkLocalFromMac('00:00:5e:00:ff:07')).toBe('169.254.254.7');
    expect(linkLocalFromMac('00:00:5e:00:01:07')).toBe('169.254.1.7');
    expect(linkLocalFromMac('00:00:5e:00:fe:07')).toBe('169.254.254.7');
  });

  it('accepts other MAC spellings', () => {
    expect(linkLocalFromMac('00-00-5E-00-53-09')).toBe('169.254.83.9');
  });

  it('throws a RangeError for text that is not a MAC', () => {
    for (const bad of ['', 'nope', '00:00:5e:00:53', 5 as unknown as string]) {
      expect(() => linkLocalFromMac(bad)).toThrow(RangeError);
    }
  });
});

const lease: Lease = {
  ip: '192.168.1.100',
  mask: '255.255.255.0',
  serverIp: '192.168.1.1',
  serverId: 'r1',
  leaseSeconds: 600,
  acquiredAt: 100,
};

describe('leaseTimes and leaseRemaining', () => {
  it('renews at half, rebinds at seven eighths, expires at the end (RFC 2131 4.4.5)', () => {
    expect(leaseTimes(lease)).toEqual({ t1: 300, t2: 525, expiresAt: 700 });
  });

  it('keeps fractions for odd lease lengths', () => {
    expect(leaseTimes({ ...lease, leaseSeconds: 61 })).toEqual({
      t1: 30.5,
      t2: 53.375,
      expiresAt: 161,
    });
  });

  it('counts down and never goes below zero', () => {
    expect(leaseRemaining(lease, 100)).toBe(600);
    expect(leaseRemaining(lease, 400)).toBe(300);
    expect(leaseRemaining(lease, 700)).toBe(0);
    expect(leaseRemaining(lease, 9999)).toBe(0);
  });

  it('gives 0 remaining for a lease with junk numbers', () => {
    expect(leaseRemaining({ ...lease, leaseSeconds: NaN }, 0)).toBe(0);
    expect(leaseRemaining({ ...lease, acquiredAt: NaN }, 0)).toBe(0);
  });
});
