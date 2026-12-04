import { describe, expect, it } from 'vitest';
import { arpRequest } from '@/netcore/arp';
import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import { emptyLanState, lanPing, sendFrame } from '@/netcore/lan';
import {
  configure,
  deepFreeze,
  lanFixture,
  macOf,
  withoutLink,
} from '@/netcore/lan.fixtures';

const IP1 = '192.168.1.10';
const IP2 = '192.168.1.20';
const network = lanFixture();
const mac1 = macOf(network, 'pc1');
const mac2 = macOf(network, 'pc2');

function echo(dst: string, src: string): ReturnType<typeof ethernetFrame> {
  return ethernetFrame(dst, src, ETHERTYPE.ipv4, {
    kind: 'icmp-echo',
    op: 'request',
    srcIp: IP1,
    dstIp: IP2,
    seq: 1,
  });
}

describe('sendFrame', () => {
  it('floods a broadcast and teaches the switch the sender', () => {
    const t = sendFrame(
      network,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: IP1, mac: mac1 }, IP2),
    );
    expect(t.trace.deliveredTo).toEqual(['pc2', 'pc3']);
    expect(t.state.macTables.sw1).toEqual([
      { mac: mac1, port: 1, learnedAt: 0 },
    ]);
  });

  it('floods an unknown unicast, but only the owner of the MAC accepts it', () => {
    const t = sendFrame(network, emptyLanState(), 'pc1', echo(mac2, mac1));
    expect(t.trace.hops.map((h) => `${h.device}:${h.action}`)).toEqual([
      'pc1:sent',
      'sw1:flooded',
      'pc2:accepted',
      'pc3:ignored',
    ]);
    expect(t.trace.deliveredTo).toEqual(['pc2']);
  });

  it('filters a frame addressed to the sender itself', () => {
    const t = sendFrame(network, emptyLanState(), 'pc1', echo(mac1, mac1));
    expect(t.trace.hops[1]).toEqual({
      device: 'sw1',
      inPort: 1,
      action: 'filtered',
      outPorts: [],
    });
    expect(t.trace.deliveredTo).toEqual([]);
  });

  it('floods a multicast, which endpoints ignore (no group membership yet)', () => {
    const t = sendFrame(
      network,
      emptyLanState(),
      'pc1',
      echo('01:00:5e:00:00:fb', mac1),
    );
    expect(t.trace.deliveredTo).toEqual([]);
    expect(t.trace.hops.filter((h) => h.action === 'ignored')).toHaveLength(2);
  });

  it('never lets a pc forward: a frame stops at a pc between two cables', () => {
    const chain = {
      devices: network.devices.filter((d) => d.kind !== 'switch'),
      links: [
        { id: 'a', a: 'pc1', b: 'pc2' },
        { id: 'b', a: 'pc2', b: 'pc3' },
      ],
    };
    const t = sendFrame(
      chain,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: IP1, mac: mac1 }, IP2),
    );
    expect(t.trace.deliveredTo).toEqual(['pc2']);
  });

  it('treats a device without a valid MAC as unplugged: no port, no delivery', () => {
    const cfg = configure(network, 'pc2', { mac: undefined });
    const t = sendFrame(
      cfg,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: IP1, mac: mac1 }, IP2),
    );
    expect(t.trace.hops[1]).toMatchObject({ action: 'flooded', outPorts: [3] });
    expect(t.trace.deliveredTo).toEqual(['pc3']);
  });

  it('does nothing for an unknown sender, a switch, a cableless pc or a bad frame', () => {
    const state = emptyLanState();
    const frame = arpRequest({ ip: IP1, mac: mac1 }, IP2);
    const bad = { ...frame, dst: 'zz' };
    for (const [net, from, f] of [
      [network, 'nope', frame],
      [network, 'sw1', frame],
      [withoutLink(network, 'pc1~sw1'), 'pc1', frame],
      [network, 'pc1', bad],
    ] as const) {
      const t = sendFrame(net, state, from, f);
      expect(t.trace.hops).toEqual([]);
      expect(t.trace.deliveredTo).toEqual([]);
      expect(t.state).toBe(state);
    }
  });

  it('never mutates frozen inputs', () => {
    const frozenNet = deepFreeze(lanFixture());
    const frozenState = deepFreeze(emptyLanState());
    expect(() => lanPing(frozenNet, frozenState, 'pc1', IP2)).not.toThrow();
  });
});
