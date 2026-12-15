import { describe, expect, it } from 'vitest';
import {
  draftToConfig,
  ifaceCaption,
  ignoredRouteMessage,
  leaseLine,
  parseMetric,
  secondsLeftText,
  type DhcpDraft,
} from '@/labs/routerText';
import type { Lease } from '@/netcore/dhcp';

const lease: Lease = {
  ip: '192.168.1.100',
  mask: '255.255.255.0',
  serverIp: '192.168.1.1',
  serverId: 'router1',
  leaseSeconds: 600,
  acquiredAt: 0,
};

describe('secondsLeftText', () => {
  it('writes whole minutes, minutes and seconds, or seconds', () => {
    expect(secondsLeftText(480)).toBe('8 min left');
    expect(secondsLeftText(510)).toBe('8 min 30 s left');
    expect(secondsLeftText(60)).toBe('1 min left');
    expect(secondsLeftText(59)).toBe('59 s left');
    expect(secondsLeftText(1)).toBe('1 s left');
    expect(secondsLeftText(0)).toBe('0 s left');
  });
  it('treats junk as zero', () => {
    expect(secondsLeftText(-5)).toBe('0 s left');
    expect(secondsLeftText(Number.NaN)).toBe('0 s left');
    expect(secondsLeftText(Infinity)).toBe('0 s left');
  });
  it('rounds a fraction down', () => {
    expect(secondsLeftText(59.9)).toBe('59 s left');
  });
});

describe('leaseLine', () => {
  it('names the address, the server and the time left', () => {
    expect(leaseLine(lease, 120)).toBe(
      '192.168.1.100 from 192.168.1.1, 8 min left',
    );
  });
  it('counts down from when the lease was taken', () => {
    expect(leaseLine({ ...lease, acquiredAt: 300 }, 300)).toBe(
      '192.168.1.100 from 192.168.1.1, 10 min left',
    );
    expect(leaseLine(lease, 600)).toBe(
      '192.168.1.100 from 192.168.1.1, 0 s left',
    );
  });
});

describe('ifaceCaption', () => {
  it('says which device the cable goes to', () => {
    expect(ifaceCaption(1, 'PC1')).toBe('eth0, cabled to PC1');
    expect(ifaceCaption(4, 'Switch2')).toBe('eth3, cabled to Switch2');
  });
  it('says so when there is no cable', () => {
    expect(ifaceCaption(2, undefined)).toBe('eth1, not cabled');
  });
  it('never throws for a bad port', () => {
    expect(ifaceCaption(0, 'PC1')).toBe('port 0, cabled to PC1');
    expect(ifaceCaption(9, undefined)).toBe('port 9, not cabled');
    expect(ifaceCaption(Number.NaN, undefined)).toBe('port NaN, not cabled');
  });
});

describe('ignoredRouteMessage', () => {
  const route = {
    id: 'route1',
    dest: '10.1.0.0',
    mask: '/16',
    nextHop: '192.168.1.254',
  };
  it('explains a next hop that is not on a connected network', () => {
    expect(
      ignoredRouteMessage({ route, reason: 'next-hop-not-connected' }),
    ).toBe(
      'Next hop 192.168.1.254 is not on a network this router is connected to',
    );
  });
  it('explains host bits', () => {
    expect(
      ignoredRouteMessage({
        route: { ...route, dest: '10.1.0.5' },
        reason: 'host-bits-set',
      }),
    ).toBe(
      'The destination 10.1.0.5 has host bits set for /16. Use the network address.',
    );
  });
  it('reuses the validator text for an invalid route', () => {
    expect(
      ignoredRouteMessage({
        route: { ...route, nextHop: 'nope' },
        reason: 'invalid',
      }),
    ).toBe('The next hop is not a valid IPv4 address.');
  });
  it('still says something when the validator finds nothing wrong', () => {
    expect(ignoredRouteMessage({ route, reason: 'invalid' })).toBe(
      'This route is not valid.',
    );
  });
  it('explains a down interface and survives junk', () => {
    expect(ignoredRouteMessage({ route, reason: 'interface-down' })).toBe(
      'The interface for next hop 192.168.1.254 is down.',
    );
    const junk = { route: { id: 'x' }, reason: 'invalid' } as never;
    expect(typeof ignoredRouteMessage(junk)).toBe('string');
  });
});

describe('parseMetric', () => {
  it('leaves an empty box as "not given"', () => {
    expect(parseMetric('')).toBeUndefined();
    expect(parseMetric('   ')).toBeUndefined();
  });
  it('reads a whole number', () => {
    expect(parseMetric('5')).toBe(5);
    expect(parseMetric(' 0 ')).toBe(0);
    expect(parseMetric('9999')).toBe(9999);
  });
  it('gives NaN for anything else so the validator complains', () => {
    for (const bad of ['-1', '1.5', 'abc', '1e3', '0x10', '5 5', '+3']) {
      expect(parseMetric(bad)).toBeNaN();
    }
  });
  it('does not turn a huge number into a different one', () => {
    expect(parseMetric('99999999999999999999')).toBeNaN();
  });
});

describe('draftToConfig', () => {
  const draft: DhcpDraft = {
    port: 1,
    poolStart: ' 192.168.1.100 ',
    poolEnd: '192.168.1.199',
    gateway: '192.168.1.1',
    dns: '192.168.1.1',
    lease: '600',
  };
  it('builds a config and trims the text', () => {
    expect(draftToConfig(draft)).toEqual({
      port: 1,
      poolStart: '192.168.1.100',
      poolEnd: '192.168.1.199',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      leaseSeconds: 600,
    });
  });
  it('leaves out an empty gateway, DNS and port', () => {
    const config = draftToConfig({
      ...draft,
      port: undefined,
      gateway: ' ',
      dns: '',
    });
    expect(config).toEqual({
      poolStart: '192.168.1.100',
      poolEnd: '192.168.1.199',
      leaseSeconds: 600,
    });
    expect('port' in config).toBe(false);
    expect('gateway' in config).toBe(false);
    expect('dns' in config).toBe(false);
  });
  it('turns a bad lease into NaN so the validator complains', () => {
    for (const bad of ['', 'abc', '60.5', '-60', '1e3', '12 3']) {
      expect(draftToConfig({ ...draft, lease: bad }).leaseSeconds).toBeNaN();
    }
    expect(draftToConfig({ ...draft, lease: ' 90 ' }).leaseSeconds).toBe(90);
  });
});
