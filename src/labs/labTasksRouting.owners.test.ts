import { describe, expect, it } from 'vitest';
import { ipOwners } from '@/labs/labTasksRouting';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import { fixtureA, patchDevice } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';

const lan0 = emptyLanState();

describe('ipOwners', () => {
  it('counts hosts and router interfaces that hold an address', () => {
    expect(ipOwners(fixtureA(), '192.168.1.10')).toBe(1);
    expect(ipOwners(fixtureA(), '192.168.1.1')).toBe(1);
    expect(ipOwners(fixtureA(), '10.9.9.9')).toBe(0);
    const net = patchDevice(fixtureA(), 'pc2', { ip: '192.168.1.1' });
    expect(ipOwners(net, '192.168.1.1')).toBe(2);
  });

  it('counts a DHCP client by its lease and not its typed address', () => {
    const net = dhcpFixture();
    const got = dhcpAcquire(net, lan0, 'pc1').state;
    expect(ipOwners(net, '192.168.1.100', got)).toBe(1);
    expect(ipOwners(net, '192.168.1.100')).toBe(0);
    const typed = patchDevice(net, 'pc1', { ip: '192.168.1.5' });
    expect(ipOwners(typed, '192.168.1.5', got)).toBe(0);
    expect(ipOwners(typed, '192.168.1.5')).toBe(0);
  });

  it('is 0 for text that is not an address', () => {
    expect(ipOwners(fixtureA(), 'junk')).toBe(0);
    expect(ipOwners(fixtureA(), '')).toBe(0);
  });
});
