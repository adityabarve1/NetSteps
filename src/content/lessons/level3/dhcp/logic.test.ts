// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import { emptyLanState } from '@/netcore/lan';
import { DORA_MESSAGES } from './doraOrder';
import { DORA_NET } from './labNet';
import { doraSteps, leaseTimeline } from './logic';

const steps = doraSteps();
const at = (i: number) => {
  const s = steps[i];
  if (s === undefined) throw new Error(`no step ${String(i)}`);
  return s;
};

describe('doraSteps', () => {
  it('has an opening, the four messages in order, and a closing step', () => {
    expect(steps.map((s) => s.message)).toEqual([
      null,
      'discover',
      'offer',
      'request',
      'ack',
      null,
    ]);
  });

  it('the DISCOVER is a broadcast from 0.0.0.0 to 255.255.255.255 from PC1', () => {
    expect(at(1).frame).toEqual({
      srcMac: '00:00:5e:00:53:01',
      dstMac: 'ff:ff:ff:ff:ff:ff',
      srcIp: '0.0.0.0',
      dstIp: '255.255.255.255',
    });
  });

  it('the OFFER is a unicast to PC1 MAC from the R1 interface and offers 192.168.1.100', () => {
    expect(at(2).frame).toEqual({
      srcMac: '00:00:5e:00:53:11',
      dstMac: '00:00:5e:00:53:01',
      srcIp: '192.168.1.1',
      dstIp: '192.168.1.100',
    });
    expect(at(2).fields).toContainEqual({
      label: 'Your address (yiaddr)',
      value: '192.168.1.100',
    });
  });

  it('the REQUEST is a broadcast that names the server 192.168.1.1 and the address', () => {
    expect(at(3).frame).toEqual({
      srcMac: '00:00:5e:00:53:01',
      dstMac: 'ff:ff:ff:ff:ff:ff',
      srcIp: '0.0.0.0',
      dstIp: '255.255.255.255',
    });
    expect(at(3).fields).toContainEqual({
      label: 'Server identifier',
      value: '192.168.1.1',
    });
    expect(at(3).fields).toContainEqual({
      label: 'Requested address',
      value: '192.168.1.100',
    });
  });

  it('the ACK carries mask, gateway, DNS and lease length from the server settings', () => {
    expect(at(4).frame?.dstMac).toBe('00:00:5e:00:53:01');
    const values = Object.fromEntries(
      at(4).fields.map((f) => [f.label, f.value]),
    );
    expect(values['Subnet mask']).toBe('255.255.255.0');
    expect(values['Router (gateway)']).toBe('192.168.1.1');
    expect(values['DNS server']).toBe('192.168.1.1');
    expect(values['Lease time']).toBe('600 seconds');
  });

  it('PC1 has no address until the ACK, then holds 192.168.1.100', () => {
    expect([0, 1, 2, 3].map((i) => at(i).client.ip)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(at(4).client.ip).toBe('192.168.1.100');
    expect(at(5).client.ip).toBe('192.168.1.100');
    expect(at(5).frame).toBeNull();
  });

  it('R1 records the binding only when it acks', () => {
    expect([0, 1, 2, 3].map((i) => at(i).server.binding)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(at(4).server.binding).toBe('192.168.1.100 for 00:00:5e:00:53:01');
  });

  it('every frame comes from the engine: the same four traces dhcpAcquire returns', () => {
    const r = dhcpAcquire(DORA_NET, emptyLanState(), 'pc1');
    expect(r.outcome).toBe('bound');
    const frames = r.traces.map((t) => t.frame);
    expect(frames.map((f) => f.src)).toEqual([
      '00:00:5e:00:53:01',
      '00:00:5e:00:53:11',
      '00:00:5e:00:53:01',
      '00:00:5e:00:53:11',
    ]);
    expect(frames.map((f) => f.dst)).toEqual([
      'ff:ff:ff:ff:ff:ff',
      '00:00:5e:00:53:01',
      'ff:ff:ff:ff:ff:ff',
      '00:00:5e:00:53:01',
    ]);
  });

  it('every caption is one or two full sentences and the last names the timers', () => {
    for (const s of steps) {
      expect(s.caption.length).toBeGreaterThan(40);
      expect(s.caption).toMatch(/[.]$/);
    }
    expect(at(5).caption).toContain('300 seconds');
    expect(at(5).caption).toContain('525 seconds');
  });

  it('the order list used by the practice problems is the order of the steps', () => {
    expect([...DORA_MESSAGES]).toEqual(
      steps.map((s) => s.message).filter((m) => m !== null),
    );
  });

  it('is the same every time it is built', () => {
    expect(doraSteps()).toEqual(steps);
  });
});

describe('leaseTimeline', () => {
  it('8 hours: renew at 4 hours, rebind at 7 hours', () => {
    const t = leaseTimeline(28800);
    expect(t.t1).toBe(14400);
    expect(t.t2).toBe(25200);
    expect(t.expiresAt).toBe(28800);
  });

  it('600 seconds: renew at 300, rebind at 525', () => {
    const t = leaseTimeline(600);
    expect([t.t1, t.t2, t.expiresAt]).toEqual([300, 525, 600]);
    expect(t.events.map((e) => e.at)).toEqual([0, 300, 525, 600]);
  });

  it('the events say what the client does', () => {
    const texts = leaseTimeline(600).events.map((e) => e.text);
    expect(texts[0]).toMatch(/ACK/);
    expect(texts[1]).toMatch(/renew/i);
    expect(texts[2]).toMatch(/broadcast/i);
    expect(texts[3]).toMatch(/link-local|stops using/i);
  });

  it('60 is the smallest accepted lease', () => {
    expect(leaseTimeline(60).t1).toBe(30);
  });

  it.each([30, 59, 0, -600, 600.5, NaN, Infinity])(
    'throws a RangeError for %s',
    (n) => {
      expect(() => leaseTimeline(n)).toThrow(RangeError);
    },
  );

  it('throws a RangeError for text', () => {
    expect(() => leaseTimeline('600' as unknown as number)).toThrow(RangeError);
  });
});
