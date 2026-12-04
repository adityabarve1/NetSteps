import { describe, expect, it } from 'vitest';
import {
  BROADCAST_MAC,
  ZERO_MAC,
  formatMac,
  isBroadcast,
  isLocallyAdministered,
  isMulticast,
  macForIndex,
  macToBits,
  ouiOf,
  parseMac,
} from '@/netcore/mac';

describe('parseMac', () => {
  it('accepts Windows, macOS and Cisco styles in any case', () => {
    expect(parseMac('00-00-5E-00-53-01')).toBe('00:00:5e:00:53:01');
    expect(parseMac('0:0:5e:0:53:1')).toBe('00:00:5e:00:53:01');
    expect(parseMac('0000.5e00.5301')).toBe('00:00:5e:00:53:01');
    expect(parseMac('00:00:5E:00:53:01')).toBe('00:00:5e:00:53:01');
    expect(parseMac('0000.5E00.5301')).toBe('00:00:5e:00:53:01');
    expect(parseMac('FF:FF:FF:FF:FF:FF')).toBe(BROADCAST_MAC);
  });

  it('rejects malformed input with null', () => {
    for (const bad of [
      '00:00:5e:00:53',
      '00:00:5e:00:53:01:02',
      '0-0-5e-0-53-1',
      '00-00-5e:00-53-01',
      ' 00:00:5e:00:53:01',
      '00:00:5e:00:53:01\n',
      'gg:00:5e:00:53:01',
      '000:00:5e:00:53:01',
      '',
      '0000.5e00.530',
      '0000.5e00.5301.0000',
      '000.05e0.05301',
      '00:00:5e:00:53:',
      'x'.repeat(10000),
    ]) {
      expect(parseMac(bad), bad.slice(0, 30)).toBeNull();
    }
    expect(parseMac(undefined as unknown as string)).toBeNull();
    expect(parseMac(5 as unknown as string)).toBeNull();
  });

  it('rejects non-ASCII lookalike digits', () => {
    expect(parseMac('٠٠:00:5e:00:53:01')).toBeNull();
  });
});

describe('formatMac', () => {
  const mac = '00:00:5e:00:53:01';
  it('formats every style', () => {
    expect(formatMac(mac, 'windows')).toBe('00-00-5E-00-53-01');
    expect(formatMac(mac, 'windows-arp')).toBe('00-00-5e-00-53-01');
    expect(formatMac(mac, 'unix')).toBe('00:00:5e:00:53:01');
    expect(formatMac(mac, 'macos')).toBe('0:0:5e:0:53:1');
    expect(formatMac(mac, 'cisco')).toBe('0000.5e00.5301');
    expect(formatMac('ff:ff:ff:ff:ff:ff', 'macos')).toBe('ff:ff:ff:ff:ff:ff');
  });
  it('accepts any parseable input form', () => {
    expect(formatMac('00-00-5E-00-53-01', 'unix')).toBe(mac);
  });
  it('throws RangeError for a bad MAC or style', () => {
    expect(() => formatMac('nope', 'unix')).toThrow(RangeError);
    expect(() => formatMac(mac, 'dos' as 'unix')).toThrow(RangeError);
  });
});

describe('classification', () => {
  it('knows the I/G bit', () => {
    expect(isMulticast('01:00:5e:00:00:fb')).toBe(true);
    expect(isMulticast('33:33:00:00:00:01')).toBe(true);
    expect(isMulticast('00:00:5e:00:53:01')).toBe(false);
    expect(isBroadcast(BROADCAST_MAC)).toBe(true);
    expect(isMulticast(BROADCAST_MAC)).toBe(true);
    expect(isBroadcast('01:00:5e:00:00:fb')).toBe(false);
    expect(isBroadcast('FF-FF-FF-FF-FF-FF')).toBe(true);
    expect(isMulticast(ZERO_MAC)).toBe(false);
  });
  it('knows the U/L bit', () => {
    expect(isLocallyAdministered('02:00:00:00:00:01')).toBe(true);
    expect(isLocallyAdministered('da:a1:19:00:00:01')).toBe(true);
    expect(isLocallyAdministered('00:00:5e:00:53:01')).toBe(false);
    expect(isLocallyAdministered('01:00:00:00:00:01')).toBe(false);
  });
  it('extracts the OUI and bits', () => {
    expect(ouiOf('00-00-5E-00-53-01')).toBe('00:00:5e');
    const bits = macToBits('00:00:5e:00:53:01');
    expect(bits).toBe('000000000000000001011110000000000101001100000001');
    expect(bits).toHaveLength(48);
    expect(macToBits(BROADCAST_MAC)).toBe('1'.repeat(48));
  });
});

describe('macForIndex', () => {
  it('builds RFC 7042 documentation MACs', () => {
    expect(macForIndex(1)).toBe('00:00:5e:00:53:01');
    expect(macForIndex(10)).toBe('00:00:5e:00:53:0a');
    expect(macForIndex(255)).toBe('00:00:5e:00:53:ff');
  });
  it('throws RangeError outside 1..255', () => {
    for (const bad of [0, 256, 1.5, NaN, -1, Infinity]) {
      expect(() => macForIndex(bad), String(bad)).toThrow(RangeError);
    }
    expect(() => macForIndex('1' as unknown as number)).toThrow(RangeError);
  });
});
