import { describe, expect, it } from 'vitest';
import {
  ETHERTYPE,
  describeTypeField,
  ethernetFrame,
  type ArpPayload,
} from '@/netcore/frames';
import { BROADCAST_MAC } from '@/netcore/mac';

const arp: ArpPayload = {
  kind: 'arp',
  op: 'request',
  senderMac: '00:00:5e:00:53:01',
  senderIp: '192.168.1.10',
  targetMac: '00:00:00:00:00:00',
  targetIp: '192.168.1.20',
};
const SRC = '00:00:5e:00:53:01';

describe('ETHERTYPE', () => {
  it('has the registered values', () => {
    expect(ETHERTYPE).toEqual({
      ipv4: 0x0800,
      arp: 0x0806,
      vlanTag: 0x8100,
      ipv6: 0x86dd,
    });
  });
});

describe('describeTypeField', () => {
  it('names EtherTypes', () => {
    expect(describeTypeField(0x0800)).toEqual({
      kind: 'ethertype',
      name: 'IPv4',
    });
    expect(describeTypeField(0x0806)).toEqual({
      kind: 'ethertype',
      name: 'ARP',
    });
    expect(describeTypeField(0x8100)).toEqual({
      kind: 'ethertype',
      name: '802.1Q VLAN tag',
    });
    expect(describeTypeField(0x86dd)).toEqual({
      kind: 'ethertype',
      name: 'IPv6',
    });
    expect(describeTypeField(1536)).toEqual({
      kind: 'ethertype',
      name: 'unknown',
    });
    expect(describeTypeField(0xffff)).toEqual({
      kind: 'ethertype',
      name: 'unknown',
    });
  });
  it('treats 0 to 1500 as a length', () => {
    expect(describeTypeField(0)).toEqual({ kind: 'length', bytes: 0 });
    expect(describeTypeField(46)).toEqual({ kind: 'length', bytes: 46 });
    expect(describeTypeField(1500)).toEqual({ kind: 'length', bytes: 1500 });
  });
  it('flags 1501 to 1535 as undefined', () => {
    expect(describeTypeField(1501)).toEqual({ kind: 'undefined-range' });
    expect(describeTypeField(1535)).toEqual({ kind: 'undefined-range' });
  });
  it('throws RangeError for impossible values', () => {
    for (const bad of [-1, 0x10000, 2.5, NaN, Infinity]) {
      expect(() => describeTypeField(bad), String(bad)).toThrow(RangeError);
    }
    expect(() => describeTypeField('8' as unknown as number)).toThrow(
      RangeError,
    );
  });
});

describe('ethernetFrame', () => {
  it('canonicalises both MACs', () => {
    const f = ethernetFrame(
      'FF-FF-FF-FF-FF-FF',
      '0:0:5e:0:53:1',
      ETHERTYPE.arp,
      arp,
    );
    expect(f.dst).toBe(BROADCAST_MAC);
    expect(f.src).toBe(SRC);
    expect(f.etherType).toBe(0x0806);
    expect(f.payload).toBe(arp);
  });
  it('accepts the 0x0600 and 0xffff boundaries', () => {
    expect(ethernetFrame(BROADCAST_MAC, SRC, 0x0600, arp).etherType).toBe(
      0x0600,
    );
    expect(ethernetFrame(BROADCAST_MAC, SRC, 0xffff, arp).etherType).toBe(
      0xffff,
    );
  });
  it('throws RangeError for bad MACs', () => {
    expect(() => ethernetFrame('nope', SRC, 0x0800, arp)).toThrow(RangeError);
    expect(() => ethernetFrame(BROADCAST_MAC, 'nope', 0x0800, arp)).toThrow(
      RangeError,
    );
  });
  it('throws RangeError for a multicast or broadcast source', () => {
    expect(() =>
      ethernetFrame(BROADCAST_MAC, '01:00:5e:00:00:fb', 0x0800, arp),
    ).toThrow(RangeError);
    expect(() =>
      ethernetFrame(BROADCAST_MAC, BROADCAST_MAC, 0x0800, arp),
    ).toThrow(RangeError);
  });
  it('throws RangeError for a bad etherType', () => {
    for (const bad of [1500, 1535, 0x10000, -1, 2048.5, NaN]) {
      expect(
        () => ethernetFrame(BROADCAST_MAC, SRC, bad, arp),
        String(bad),
      ).toThrow(RangeError);
    }
  });
});
