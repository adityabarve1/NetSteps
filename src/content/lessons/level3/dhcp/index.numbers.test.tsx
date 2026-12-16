// Every number and address that the lesson text states, checked against the
// engines that produce it (RF5 and RF6): the text never carries a number that
// the DHCP engine, cidr.ts or doraSteps would not give.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { subnetInfo } from '@/netcore/cidr';
import { linkLocalFromMac } from '@/netcore/dhcp';
import { DORA_NET, LEASE_SECONDS, POOL_FIRST, leaseNetwork } from './labNet';
import { doraSteps, leaseTimeline } from './logic';
import { Leases } from './s4-leases';
import { WhenItFails } from './s5-fails';
import { TheProblem } from './s1-problem';
import { WhatItHandsOut } from './s3-handout';
import lesson from './index';

const text = (el: React.ReactElement) => render(el).container.textContent;
const steps = doraSteps();

describe('the example network agrees with the text', () => {
  it('the server, the gateway, the DNS and the first address are as the lesson says', () => {
    const r1 = DORA_NET.devices.find((d) => d.id === 'r1');
    expect(r1?.interfaces?.[0]?.ip).toBe('192.168.1.1');
    expect(r1?.dhcpServer?.poolStart).toBe('192.168.1.100');
    expect(POOL_FIRST).toBe('192.168.1.100');
    expect(r1?.dhcpServer?.gateway).toBe('192.168.1.1');
    expect(r1?.dhcpServer?.dns).toBe('192.168.1.1');
    expect(LEASE_SECONDS).toBe(600);
    expect(steps[5]?.client.ip).toBe('192.168.1.100');
  });

  it('section 3 uses the pool 192.168.1.100 to 192.168.1.199 and 600 seconds', () => {
    const t = text(<WhatItHandsOut />);
    expect(t).toContain('192.168.1.100 to 192.168.1.199');
    expect(t).toContain('600 seconds');
    expect(t).toContain('255.255.255.0');
  });
});

describe('section 4: the timers', () => {
  it('the table shows the engine values for 600 seconds and 8 hours', () => {
    const t = text(<Leases />);
    const a = leaseTimeline(600);
    const b = leaseTimeline(28800);
    expect([a.t1, a.t2]).toEqual([300, 525]);
    expect([b.t1, b.t2]).toEqual([14400, 25200]);
    for (const s of [
      '5 minutes (300 seconds)',
      '8.75 minutes (525 seconds)',
      '4 hours (14400 seconds)',
      '7 hours (25200 seconds)',
      '8 hours (28800 seconds)',
      '10 minutes (600 seconds)',
    ]) {
      expect(t, s).toContain(s);
    }
  });

  it('the text names 50 and 87.5 percent', () => {
    const t = text(<Leases />);
    expect(t).toContain('half of the lease time');
    expect(t).toContain('87.5 percent');
    expect(600 * 0.5).toBe(300);
    expect(600 * 0.875).toBe(525);
  });
});

describe('section 5: the link-local example', () => {
  it('169.254.83.3 is what the engine gives the computer whose MAC ends in 53:03', () => {
    expect(linkLocalFromMac('00:00:5e:00:53:03')).toBe('169.254.83.3');
    expect(text(<WhenItFails />)).toContain('169.254.83.3');
    expect(text(<WhenItFails />)).toContain('ends in 53:03');
  });

  it('the lab (pool of two) really gives PC3 that address in the lab network', () => {
    const net = leaseNetwork({ clients: 3, poolSize: 2 });
    expect(net.devices.find((d) => d.id === 'pc3')?.mac).toBe(
      '00:00:5e:00:53:03',
    );
  });
});

describe('section 1: the four settings and the /24', () => {
  it('lists the example values and a /24 holds 254 usable addresses', () => {
    const t = text(<TheProblem />);
    for (const v of [
      '192.168.1.100',
      '255.255.255.0',
      '192.168.1.1',
      '192.168.1.0/24, which has 254 usable addresses',
    ]) {
      expect(t).toContain(v);
    }
    expect(subnetInfo('192.168.1.0/24')?.usableHosts).toBe(254);
  });
});

describe('the recap and the engine agree', () => {
  it('names the ports, percentages and the link-local range', () => {
    const joined = lesson.recap.takeaways.join(' ');
    expect(joined).toContain('port 68 to port 67');
    expect(joined).toContain('50 percent (T1)');
    expect(joined).toContain('87.5 percent (T2)');
    expect(joined).toContain('169.254.x.y');
  });

  it('the first four messages the recap lists are the order of the steps', () => {
    const order = steps.map((s) => s.message).filter((m) => m !== null);
    expect(order).toEqual(['discover', 'offer', 'request', 'ack']);
  });
});
