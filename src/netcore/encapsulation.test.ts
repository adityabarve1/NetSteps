import { describe, expect, it } from 'vitest';
import {
  ETHERNET_MTU,
  HEADER_BYTES,
  INTERFRAME_GAP_BYTES,
  MIN_ETHERNET_PAYLOAD,
  PREAMBLE_SFD_BYTES,
  encapsulate,
  maxAppBytes,
  overheadPercent,
  wireBytes,
} from './encapsulation';
import type { TransportKind } from './encapsulation';

const totals = (n: number, t: TransportKind) =>
  encapsulate(n, t).map((l) => l.totalBytes);

describe('constants', () => {
  it('pins the header sizes', () => {
    expect(HEADER_BYTES).toEqual({
      tcp: 20,
      udp: 8,
      ipv4: 20,
      ethernetHeader: 14,
      ethernetFcs: 4,
    });
    expect(ETHERNET_MTU).toBe(1500);
    expect(MIN_ETHERNET_PAYLOAD).toBe(46);
    expect(PREAMBLE_SFD_BYTES).toBe(8);
    expect(INTERFRAME_GAP_BYTES).toBe(12);
  });
});

describe('encapsulate', () => {
  it('wraps 100 TCP bytes into a 158-byte frame', () => {
    expect(totals(100, 'tcp')).toEqual([100, 120, 140, 158]);
    const link = encapsulate(100, 'tcp')[3];
    expect(link?.paddingBytes).toBe(0);
    expect(link?.headerBytes).toBe(14);
    expect(link?.trailerBytes).toBe(4);
  });

  it('names layers and PDUs', () => {
    const tcp = encapsulate(100, 'tcp');
    expect(tcp.map((l) => l.layer)).toEqual([
      'application',
      'transport',
      'internet',
      'link',
    ]);
    expect(tcp.map((l) => l.pdu)).toEqual([
      'data',
      'segment',
      'packet',
      'frame',
    ]);
    expect(encapsulate(100, 'udp')[1]?.pdu).toBe('datagram');
  });

  it('gives each upper layer its header and no trailer or padding', () => {
    const [app, transport, internet] = encapsulate(100, 'tcp');
    expect(app).toMatchObject({
      headerBytes: 0,
      trailerBytes: 0,
      paddingBytes: 0,
    });
    expect(transport).toMatchObject({
      headerBytes: 20,
      trailerBytes: 0,
      paddingBytes: 0,
    });
    expect(internet).toMatchObject({
      headerBytes: 20,
      trailerBytes: 0,
      paddingBytes: 0,
    });
    expect(encapsulate(100, 'udp')[1]?.headerBytes).toBe(8);
  });

  it('handles the maximum sizes', () => {
    expect(totals(1460, 'tcp')).toEqual([1460, 1480, 1500, 1518]);
    expect(totals(1472, 'udp')).toEqual([1472, 1480, 1500, 1518]);
  });

  it('rejects payloads over one frame', () => {
    expect(() => encapsulate(1461, 'tcp')).toThrow(RangeError);
    expect(() => encapsulate(1473, 'udp')).toThrow(RangeError);
  });

  it('pads short packets to 46 bytes', () => {
    expect(totals(1, 'udp')).toEqual([1, 9, 29, 64]);
    expect(encapsulate(1, 'udp')[3]?.paddingBytes).toBe(17);
    expect(encapsulate(18, 'udp')[2]?.totalBytes).toBe(46);
    expect(encapsulate(18, 'udp')[3]).toMatchObject({
      paddingBytes: 0,
      totalBytes: 64,
    });
    expect(encapsulate(17, 'udp')[3]).toMatchObject({
      paddingBytes: 1,
      totalBytes: 64,
    });
  });

  it('handles a zero-byte payload', () => {
    expect(totals(0, 'tcp')).toEqual([0, 20, 40, 64]);
    expect(encapsulate(0, 'tcp')[3]?.paddingBytes).toBe(6);
  });

  it('rejects hostile sizes', () => {
    for (const bad of [
      -1,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER,
    ]) {
      expect(() => encapsulate(bad, 'tcp')).toThrow(RangeError);
    }
    expect(() => encapsulate('5' as unknown as number, 'tcp')).toThrow(
      RangeError,
    );
    expect(() => encapsulate(undefined as unknown as number, 'tcp')).toThrow(
      RangeError,
    );
  });

  it('rejects an unknown transport', () => {
    expect(() => encapsulate(10, 'icmp' as TransportKind)).toThrow(RangeError);
    expect(() => encapsulate(10, 'toString' as TransportKind)).toThrow(
      RangeError,
    );
    expect(() =>
      encapsulate(10, undefined as unknown as TransportKind),
    ).toThrow(RangeError);
  });
});

describe('maxAppBytes', () => {
  it('is 1460 for TCP and 1472 for UDP', () => {
    expect(maxAppBytes('tcp')).toBe(1460);
    expect(maxAppBytes('udp')).toBe(1472);
    expect(() => maxAppBytes('icmp' as TransportKind)).toThrow(RangeError);
  });
});

describe('overheadPercent', () => {
  it('counts headers, trailer and padding as overhead', () => {
    expect(overheadPercent(1460, 'tcp')).toBeCloseTo(3.8208, 4);
    expect(overheadPercent(100, 'tcp')).toBeCloseTo(36.7089, 4);
    expect(overheadPercent(0, 'tcp')).toBe(100);
    expect(overheadPercent(1, 'udp')).toBeCloseTo((63 / 64) * 100, 6);
  });

  it('throws for bad input', () => {
    expect(() => overheadPercent(NaN, 'tcp')).toThrow(RangeError);
    expect(() => overheadPercent(1461, 'tcp')).toThrow(RangeError);
  });
});

describe('wireBytes', () => {
  it('adds preamble, SFD and gap to the frame', () => {
    expect(wireBytes(1460, 'tcp')).toBe(1538);
    expect((1460 / 1538) * 100).toBeCloseTo(94.93, 2);
    expect(wireBytes(0, 'tcp')).toBe(84);
    expect(() => wireBytes(-1, 'tcp')).toThrow(RangeError);
  });
});
