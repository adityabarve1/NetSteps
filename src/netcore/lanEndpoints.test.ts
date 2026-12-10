import { describe, expect, it } from 'vitest';
import {
  hasMac,
  ifaceMacs,
  isRouter,
  unicastMac,
} from '@/netcore/lanEndpoints';
import type { Device } from '@/netcore/network';
import { pc, router } from '@/netcore/network.fixtures';

function withInterfaces(interfaces: unknown): Device {
  return { ...router('r1'), interfaces } as unknown as Device;
}

describe('ifaceMacs', () => {
  it('lists valid interfaces by port, canonicalising the MAC', () => {
    const d = withInterfaces([
      { port: 1, mac: '00:00:5E:00:53:A1' },
      { port: 2, mac: '00-00-5e-00-53-a2' },
    ]);
    expect(ifaceMacs(d)).toEqual([
      { port: 1, mac: '00:00:5e:00:53:a1' },
      { port: 2, mac: '00:00:5e:00:53:a2' },
    ]);
  });

  it('skips a non-integer port, a bad MAC, a multicast MAC and junk', () => {
    const d = withInterfaces([
      { port: 1.5, mac: '00:00:5e:00:53:a1' },
      { port: '2', mac: '00:00:5e:00:53:a2' },
      { port: 3, mac: 'zz' },
      { port: 4, mac: '01:00:5e:00:00:01' },
      null,
      7,
    ]);
    expect(ifaceMacs(d)).toEqual([]);
  });

  it('the first record of a port wins', () => {
    const d = withInterfaces([
      { port: 1, mac: '00:00:5e:00:53:a1' },
      { port: 1, mac: '00:00:5e:00:53:b1' },
    ]);
    expect(ifaceMacs(d)).toEqual([{ port: 1, mac: '00:00:5e:00:53:a1' }]);
  });

  it('is empty for a non-router, a missing list and a malformed list', () => {
    expect(ifaceMacs({ ...pc('pc1'), interfaces: [] })).toEqual([]);
    expect(ifaceMacs(withInterfaces(undefined))).toEqual([]);
    expect(ifaceMacs(withInterfaces('nope'))).toEqual([]);
  });
});

describe('hasMac, isRouter, unicastMac', () => {
  it('a router needs an interface MAC; a pc needs its own', () => {
    expect(hasMac(router('r1', [{ port: 1 }]))).toBe(true);
    expect(hasMac(router('r1'))).toBe(false);
    expect(hasMac(pc('pc1'))).toBe(true);
    expect(hasMac({ ...pc('pc1'), mac: undefined })).toBe(false);
    expect(isRouter(router('r1'))).toBe(true);
    expect(isRouter(pc('pc1'))).toBe(false);
  });

  it('unicastMac refuses multicast, broadcast and non-strings', () => {
    expect(unicastMac('00:00:5e:00:53:01')).toBe('00:00:5e:00:53:01');
    expect(unicastMac('ff:ff:ff:ff:ff:ff')).toBeNull();
    expect(unicastMac('01:00:5e:00:00:01')).toBeNull();
    expect(unicastMac(5)).toBeNull();
    expect(unicastMac(undefined)).toBeNull();
  });
});
