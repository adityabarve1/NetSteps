import { describe, expect, it } from 'vitest';
import {
  ETHERTYPE,
  ethernetFrame,
  type DhcpPayload,
  type EchoPayload,
  type IcmpErrorPayload,
} from '@/netcore/frames';

const SRC = '00:00:5e:00:53:01';
const DST = '00:00:5e:00:53:02';

function echo(extra: Partial<EchoPayload> = {}): EchoPayload {
  return {
    kind: 'icmp-echo',
    op: 'request',
    srcIp: '192.168.1.10',
    dstIp: '192.168.2.10',
    seq: 1,
    ...extra,
  };
}

function icmpError(extra: Partial<IcmpErrorPayload> = {}): IcmpErrorPayload {
  return {
    kind: 'icmp-error',
    icmpType: 'time-exceeded',
    code: 0,
    srcIp: '192.168.1.1',
    dstIp: '192.168.1.10',
    ttl: 64,
    quoted: { srcIp: '192.168.1.10', dstIp: '192.168.2.10', seq: 1 },
    ...extra,
  };
}

describe('echo payload with ttl and id', () => {
  it('round-trips ttl and id', () => {
    const f = ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo({ ttl: 64, id: 7 }));
    expect(f.payload).toEqual(echo({ ttl: 64, id: 7 }));
    expect(f.etherType).toBe(0x0800);
  });

  it('adds nothing the caller did not pass (Phase 2 frames are unchanged)', () => {
    const f = ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo());
    expect(Object.keys(f.payload)).not.toContain('ttl');
    expect(Object.keys(f.payload)).not.toContain('id');
  });

  it.each([1, 255])('accepts ttl %i', (ttl) => {
    expect(() =>
      ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo({ ttl })),
    ).not.toThrow();
  });

  it.each([0, 256, 1.5, -1, NaN, Infinity])('rejects ttl %f', (ttl) => {
    expect(() =>
      ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo({ ttl })),
    ).toThrow(RangeError);
  });

  it.each([1, 65535])('accepts id %i', (id) => {
    expect(() =>
      ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo({ id })),
    ).not.toThrow();
  });

  it.each([0, 65536, 2.5, -3, NaN])('rejects id %f', (id) => {
    expect(() => ethernetFrame(DST, SRC, ETHERTYPE.ipv4, echo({ id }))).toThrow(
      RangeError,
    );
  });
});

describe('icmp-error payload', () => {
  it('builds with etherType 0x0800', () => {
    const f = ethernetFrame(DST, SRC, ETHERTYPE.ipv4, icmpError());
    expect(f.etherType).toBe(0x0800);
    expect(f.payload.kind).toBe('icmp-error');
  });

  it('carries destination-unreachable code 1 and the quoted id', () => {
    const p = icmpError({
      icmpType: 'dest-unreachable',
      code: 1,
      quoted: { srcIp: '10.0.0.1', dstIp: '10.0.0.9', seq: 4, id: 1001 },
    });
    expect(ethernetFrame(DST, SRC, ETHERTYPE.ipv4, p).payload).toEqual(p);
  });

  it('rejects a ttl or quoted id out of range', () => {
    expect(() =>
      ethernetFrame(DST, SRC, ETHERTYPE.ipv4, icmpError({ ttl: 0 })),
    ).toThrow(RangeError);
    expect(() =>
      ethernetFrame(DST, SRC, ETHERTYPE.ipv4, icmpError({ ttl: 256 })),
    ).toThrow(RangeError);
    expect(() =>
      ethernetFrame(
        DST,
        SRC,
        ETHERTYPE.ipv4,
        icmpError({ quoted: { srcIp: 'a', dstIp: 'b', seq: 1, id: 0 } }),
      ),
    ).toThrow(RangeError);
  });
});

describe('dhcp payload', () => {
  const discover: DhcpPayload = {
    kind: 'dhcp',
    msg: 'discover',
    xid: 1,
    clientMac: SRC,
    srcIp: '0.0.0.0',
    dstIp: '255.255.255.255',
  };

  it('builds with etherType 0x0800', () => {
    const f = ethernetFrame('ff:ff:ff:ff:ff:ff', SRC, ETHERTYPE.ipv4, discover);
    expect(f.etherType).toBe(0x0800);
    expect(f.payload).toEqual(discover);
  });

  it('carries an offer with every option', () => {
    const offer: DhcpPayload = {
      ...discover,
      msg: 'offer',
      srcIp: '192.168.1.1',
      dstIp: '255.255.255.255',
      yiaddr: '192.168.1.100',
      serverId: '192.168.1.1',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      leaseSeconds: 600,
    };
    expect(ethernetFrame(DST, SRC, ETHERTYPE.ipv4, offer).payload).toEqual(
      offer,
    );
  });
});
