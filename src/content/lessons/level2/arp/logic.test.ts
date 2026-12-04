// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { advanceClock, emptyLanState, lanPing } from '@/netcore/lan';
import { macForIndex } from '@/netcore/mac';
import {
  ARP_FIELDS,
  ARP_SIM_NETWORK,
  COMPUTER_NAMES,
  LAB_IPS,
  arpFrameLayout,
  arpSteps,
  tryArp,
  type TryTarget,
} from './logic';

const MAC1 = macForIndex(1);
const MAC2 = macForIndex(2);
const steps = arpSteps();
const at = (i: number) => {
  const s = steps[i];
  if (s === undefined) throw new Error(`no step ${String(i)}`);
  return s;
};
const realPing = () =>
  lanPing(ARP_SIM_NETWORK, emptyLanState(), 'pc1', LAB_IPS.pc2);

describe('arpSteps', () => {
  it('has nine steps with a caption each', () => {
    expect(steps).toHaveLength(9);
    for (const s of steps) expect(s.caption.length).toBeGreaterThan(20);
  });

  it('step 0: PC1 checks its empty cache; nothing is on the wire', () => {
    expect(at(0).trace).toBeNull();
    expect(at(0).caches.pc1).toEqual([]);
    expect(at(0).caches.pc2).toEqual([]);
    expect(at(0).table).toEqual([]);
    expect(at(0).caption).toMatch(/cache is empty/);
  });

  it('the traces equal those of a real lanPing on the same LAN', () => {
    const real = realPing();
    expect(at(1).trace).toEqual(real.traces[0]);
    expect(at(3).trace).toEqual(real.traces[1]);
    expect(at(5).trace).toEqual(real.traces[2]);
    expect(at(6).trace).toEqual(real.traces[3]);
  });

  it('the request is a broadcast flooded to ports 2 and 3; the reply is forwarded to port 1', () => {
    const request = at(1).trace;
    expect(request?.frame.dst).toBe('ff:ff:ff:ff:ff:ff');
    expect(request?.hops.find((h) => h.device === 'sw1')).toEqual({
      device: 'sw1',
      inPort: 1,
      action: 'flooded',
      outPorts: [2, 3],
    });
    const reply = at(3).trace;
    expect(reply?.frame.dst).toBe(MAC1);
    expect(reply?.frame.src).toBe(MAC2);
    expect(reply?.hops.find((h) => h.device === 'sw1')).toEqual({
      device: 'sw1',
      inPort: 2,
      action: 'forwarded',
      outPorts: [1],
    });
  });

  it('PC3 keeps nothing in every step', () => {
    for (const s of steps) expect(s.caches.pc3).toEqual([]);
  });

  it('caches fill in the order of the story', () => {
    expect(at(1).caches.pc2).toEqual([]);
    expect(at(2).caches.pc2).toEqual([
      { ip: LAB_IPS.pc1, mac: MAC1, learnedAt: 0 },
    ]);
    expect(at(2).caches.pc1).toEqual([]);
    expect(at(3).caches.pc1).toEqual([]);
    expect(at(4).caches.pc1).toEqual([
      { ip: LAB_IPS.pc2, mac: MAC2, learnedAt: 0 },
    ]);
  });

  it('the switch table grows from the frames: PC1 after the request, PC2 after the reply', () => {
    expect(at(1).table.map((e) => e.mac)).toEqual([MAC1]);
    expect(at(3).table.map((e) => e.mac)).toEqual([MAC1, MAC2]);
    expect(at(3).table.map((e) => e.port)).toEqual([1, 2]);
  });

  it('the end of the first ping equals the real engine state', () => {
    const real = realPing();
    expect(at(6).caches).toEqual(real.state.arpCaches);
    expect(at(6).table).toEqual(real.state.macTables.sw1);
  });

  it('the second ping uses the cache: an echo, no ARP', () => {
    const second = at(7);
    expect(second.trace?.frame.payload.kind).toBe('icmp-echo');
    expect(second.caption).toMatch(/no ARP question/i);
    expect(second.now).toBe(2);
  });

  it('after step 4 no later trace is ARP, and the last step has no trace', () => {
    for (const s of steps.slice(5)) {
      expect(s.trace?.frame.payload.kind).not.toBe('arp');
    }
    expect(at(8).trace).toBeNull();
  });

  it('is a new array each time but equal in content', () => {
    expect(arpSteps()).toEqual(steps);
    expect(arpSteps()).not.toBe(steps);
  });
});

describe('tryArp', () => {
  it('a first ping to .20 needs ARP and works', () => {
    const r = tryArp(emptyLanState(), LAB_IPS.pc2);
    expect(r.arpNeeded).toBe(true);
    expect(r.outcome).toBe('ok');
    expect(r.summary).toContain(LAB_IPS.pc2);
    expect(r.summary).toMatch(/^ARP needed: yes/);
    expect(r.state.arpCaches.pc1?.map((e) => e.ip)).toEqual([LAB_IPS.pc2]);
  });

  it('the second ping to .20 does not need ARP', () => {
    const first = tryArp(emptyLanState(), LAB_IPS.pc2);
    const second = tryArp(first.state, LAB_IPS.pc2);
    expect(second.arpNeeded).toBe(false);
    expect(second.outcome).toBe('ok');
    expect(second.summary).toMatch(/^ARP needed: no/);
    expect(second.summary).toContain(LAB_IPS.pc2);
  });

  it('.99 gets no answer: arp-failed, and the summary says so', () => {
    const r = tryArp(emptyLanState(), '192.168.1.99');
    expect(r.arpNeeded).toBe(true);
    expect(r.outcome).toBe('arp-failed');
    expect(r.summary).toContain('192.168.1.99');
    expect(r.summary).toMatch(/Destination host unreachable/);
    expect(r.state.arpCaches.pc1 ?? []).toEqual([]);
  });

  it('.30 is a different computer: it needs its own ARP even after .20', () => {
    const first = tryArp(emptyLanState(), LAB_IPS.pc2);
    const third = tryArp(first.state, LAB_IPS.pc3);
    expect(third.arpNeeded).toBe(true);
    expect(third.state.arpCaches.pc1).toHaveLength(2);
  });

  it('a cache entry expires after 60 seconds and ARP is needed again', () => {
    const first = tryArp(emptyLanState(), LAB_IPS.pc2);
    const later = advanceClock(first.state, 60);
    expect(tryArp(later, LAB_IPS.pc2).arpNeeded).toBe(true);
    const sooner = advanceClock(first.state, 50);
    expect(tryArp(sooner, LAB_IPS.pc2).arpNeeded).toBe(false);
  });

  it('does not change the state it was given', () => {
    const start = emptyLanState();
    tryArp(start, LAB_IPS.pc2);
    expect(start).toEqual(emptyLanState());
  });

  it('throws a RangeError for a target the menu does not offer', () => {
    expect(() => tryArp(emptyLanState(), '10.0.0.1' as TryTarget)).toThrow(
      RangeError,
    );
    expect(() => tryArp(emptyLanState(), '' as TryTarget)).toThrow(RangeError);
    expect(() =>
      tryArp(emptyLanState(), undefined as unknown as TryTarget),
    ).toThrow(RangeError);
  });
});

describe('ARP packet sizes', () => {
  it('the fields add up to 28 bytes', () => {
    expect(ARP_FIELDS.reduce((sum, f) => sum + f.bytes, 0)).toBe(28);
    expect(ARP_FIELDS.map((f) => f.name)).toEqual([
      'Hardware type',
      'Protocol type',
      'Hardware address length',
      'Protocol address length',
      'Operation',
      'Sender MAC address',
      'Sender IP address',
      'Target MAC address',
      'Target IP address',
    ]);
  });

  it('inside a frame: 14 + 28 + 18 padding + 4 FCS = 64 bytes', () => {
    expect(arpFrameLayout()).toEqual({
      header: 14,
      arp: 28,
      padding: 18,
      fcs: 4,
      total: 64,
    });
  });

  it('the three computers have the lesson addresses and sit on ports 1 to 3', () => {
    expect(LAB_IPS).toEqual({
      pc1: '192.168.1.10',
      pc2: '192.168.1.20',
      pc3: '192.168.1.30',
    });
    expect(ARP_SIM_NETWORK.devices.map((d) => d.ip)).toEqual([
      '192.168.1.10',
      '192.168.1.20',
      '192.168.1.30',
      undefined,
    ]);
    expect(ARP_SIM_NETWORK.links.map((l) => l.bPort)).toEqual([1, 2, 3]);
  });

  it('names the three computers', () => {
    expect(COMPUTER_NAMES).toEqual({ pc1: 'PC1', pc2: 'PC2', pc3: 'PC3' });
  });
});
