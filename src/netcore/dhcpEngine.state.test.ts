import { describe, expect, it } from 'vitest';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import { advanceClock, reconcileLan } from '@/netcore/lan';
import { emptyLanState, usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';

const network = dhcpFixture();
const bound = dhcpAcquire(network, emptyLanState(), 'pc1').state;

describe('the DHCP part of LanState', () => {
  it('starts empty', () => {
    const s = emptyLanState();
    expect(s.dhcpClients).toEqual({});
    expect(s.dhcpBindings).toEqual({});
    expect(s.dhcpFallback).toEqual({});
  });

  it('a state saved before DHCP existed gets empty DHCP records', () => {
    const old = { now: 5, macTables: {}, arpCaches: {}, natTables: {} };
    const s = usableState(old as unknown as LanState);
    expect(s.now).toBe(5);
    expect(s.dhcpClients).toEqual({});
    expect(s.dhcpBindings).toEqual({});
    expect(s.dhcpFallback).toEqual({});
  });

  it('junk DHCP records are replaced, never thrown on', () => {
    const junk = {
      ...emptyLanState(),
      dhcpClients: { pc1: 5, pc2: null, pc3: { ip: '1.2.3.4' } },
      dhcpBindings: { r1: 'x', r2: [] },
      dhcpFallback: { pc1: false, pc2: true, pc3: 'yes' },
    } as unknown as LanState;
    const s = usableState(junk);
    expect(Object.keys(s.dhcpClients)).toEqual(['pc3']);
    expect(s.dhcpBindings).toEqual({ r1: [], r2: [] });
    expect(s.dhcpFallback).toEqual({ pc2: true });
    expect(
      usableState({
        ...emptyLanState(),
        dhcpClients: [],
      } as unknown as LanState).dhcpClients,
    ).toEqual({});
  });

  it('junk bindings alone are enough to rebuild the state', () => {
    const s = usableState({
      ...emptyLanState(),
      dhcpBindings: { r1: 'x' },
    } as unknown as LanState);
    expect(s.dhcpBindings).toEqual({ r1: [] });
  });

  it('returns the same object when nothing is wrong', () => {
    expect(usableState(bound)).toBe(bound);
  });

  it('advanceClock keeps leases, bindings and markers', () => {
    const s = advanceClock(bound, 10);
    expect(s.dhcpClients).toEqual(bound.dhcpClients);
    expect(s.dhcpBindings).toEqual(bound.dhcpBindings);
    const marked: LanState = { ...bound, dhcpFallback: { pc2: true } };
    expect(advanceClock(marked, 1).dhcpFallback).toEqual({ pc2: true });
  });
});

describe('reconcileLan and DHCP', () => {
  it('keeps everything when no device is gone (same object)', () => {
    expect(reconcileLan(network, bound)).toBe(bound);
  });

  it('drops the lease of a removed client and the bindings of a removed server', () => {
    const withoutPc1 = {
      ...network,
      devices: network.devices.filter((d) => d.id !== 'pc1'),
    };
    const a = reconcileLan(withoutPc1, bound);
    expect(a.dhcpClients.pc1).toBeUndefined();
    expect(a.dhcpBindings.r1).toHaveLength(1);

    const withoutR1 = {
      ...network,
      devices: network.devices.filter((d) => d.id !== 'r1'),
    };
    const b = reconcileLan(withoutR1, bound);
    expect(b.dhcpBindings.r1).toBeUndefined();
    expect(b.dhcpClients.pc1).toBeDefined();
  });

  it('drops a marker and a lease whose device is no longer a pc or server', () => {
    const marked: LanState = { ...bound, dhcpFallback: { sw1: true } };
    const s = reconcileLan(network, marked);
    expect(s.dhcpFallback).toEqual({});
    const asSwitch: LanState = {
      ...bound,
      dhcpClients: { sw1: bound.dhcpClients.pc1 as never },
    };
    expect(reconcileLan(network, asSwitch).dhcpClients).toEqual({});
  });

  it('keeps the other tables when it drops DHCP state', () => {
    const withoutPc1 = {
      ...network,
      devices: network.devices.filter((d) => d.id !== 'pc1'),
    };
    const s = reconcileLan(withoutPc1, bound);
    expect(s.now).toBe(bound.now);
    expect(s.dhcpBindings).toEqual(bound.dhcpBindings);
  });
});
