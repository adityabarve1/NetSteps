import { describe, expect, it } from 'vitest';
import {
  addressCountDecimal,
  eui64FromMac,
  formatIPv6,
  inPrefix,
  ipv6Kind,
  linkLocalFromMac,
  networkOf,
  parseCidr6,
  parseIPv6,
  solicitedNode,
  subnetsInside,
  type Ipv6,
} from './ipv6';

function p(s: string): Ipv6 {
  const a = parseIPv6(s);
  if (a === null) throw new Error(`test address does not parse: ${s}`);
  return a;
}

describe('prefixes', () => {
  const a = p('2001:db8:1234:5678:9abc:def0:1234:5678');

  it('networkOf zeroes the host bits', () => {
    expect(formatIPv6(networkOf(a, 64))).toBe('2001:db8:1234:5678::');
    expect(formatIPv6(networkOf(a, 48))).toBe('2001:db8:1234::');
    expect(formatIPv6(networkOf(a, 0))).toBe('::');
    expect(networkOf(a, 128)).toEqual(a);
    expect(formatIPv6(networkOf(a, 60))).toBe('2001:db8:1234:5670::');
    expect(formatIPv6(networkOf(a, 127))).toBe(
      '2001:db8:1234:5678:9abc:def0:1234:5678',
    );
    expect(() => networkOf(a, 129)).toThrow(RangeError);
    expect(() => networkOf(a, -1)).toThrow(RangeError);
    expect(() => networkOf(a, 64.5)).toThrow(RangeError);
  });

  it('inPrefix tests membership', () => {
    const net = p('2001:db8::');
    expect(inPrefix(p('2001:db8:ffff::1'), net, 32)).toBe(true);
    expect(inPrefix(p('2001:db9::1'), net, 32)).toBe(false);
    expect(inPrefix(p('2001:db8::1'), net, 128)).toBe(false);
    expect(inPrefix(p('2001:db8::'), net, 128)).toBe(true);
    expect(inPrefix(p('ffff::1'), net, 0)).toBe(true);
    expect(() => inPrefix(a, net, 200)).toThrow(RangeError);
  });

  it('parseCidr6 reads address and prefix', () => {
    expect(parseCidr6('2001:db8::/32')).toEqual({
      address: p('2001:db8::'),
      prefix: 32,
    });
    expect(parseCidr6('::/0')?.prefix).toBe(0);
    expect(parseCidr6('::1/128')?.prefix).toBe(128);
    // Host bits may be set, as with parseCidr.
    expect(parseCidr6('2001:db8::5/64')?.address).toEqual(p('2001:db8::5'));
    for (const bad of [
      '2001:db8::/129',
      '2001:db8::/064',
      '2001:db8::/-1',
      '2001:db8::/',
      '2001:db8::',
      '/64',
      '2001:db8::/64/1',
      '2001:db8::/6 4',
      ' 2001:db8::/64',
      '2001:db8::/64 ',
      '2001:db8::/+64',
    ]) {
      expect(parseCidr6(bad), bad).toBeNull();
    }
    expect(parseCidr6(undefined as unknown as string)).toBeNull();
  });
});

describe('ipv6Kind', () => {
  const kind = (s: string) => ipv6Kind(p(s)).kind;

  it('classifies by the most specific range, in the planned order', () => {
    expect(kind('::')).toBe('unspecified');
    expect(kind('::1')).toBe('loopback');
    expect(kind('::ffff:192.0.2.128')).toBe('ipv4-mapped');
    expect(kind('fe80::1')).toBe('link-local');
    expect(kind('febf::1')).toBe('link-local');
    expect(kind('fec0::1')).toBe('other');
    expect(kind('fd00::1')).toBe('unique-local');
    expect(kind('fc00::1')).toBe('unique-local');
    expect(kind('ff02::1')).toBe('multicast');
    expect(kind('2001:db8::1')).toBe('documentation');
    expect(kind('2001:db8:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      'documentation',
    );
    expect(kind('2001:db9::1')).toBe('global-unicast');
    expect(kind('2001:db7::1')).toBe('global-unicast');
    expect(kind('2606:4700::1')).toBe('global-unicast');
    // 3fff::/20 is documentation too (RFC 9637); just outside it is not
    expect(kind('3fff::1')).toBe('documentation');
    expect(kind('3fff:fff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      'documentation',
    );
    expect(kind('3fff:1000::1')).toBe('global-unicast');
    expect(kind('3ffe::1')).toBe('global-unicast');
    expect(kind('1fff::1')).toBe('other');
    expect(kind('4000::1')).toBe('other');
    expect(kind('::2')).toBe('other');
    expect(kind('::1:0:0:1')).toBe('other');
    expect(kind('::fffe:0:0')).toBe('other');
  });

  it('names the range and the RFC', () => {
    expect(ipv6Kind(p('::'))).toEqual({
      kind: 'unspecified',
      range: '::/128',
      rfc: 'RFC 4291 section 2.5.2',
    });
    expect(ipv6Kind(p('fe80::1'))).toMatchObject({ range: 'fe80::/10' });
    expect(ipv6Kind(p('fd00::1'))).toMatchObject({
      range: 'fc00::/7',
      rfc: 'RFC 4193',
    });
    expect(ipv6Kind(p('2001:db8::1'))).toMatchObject({
      range: '2001:db8::/32',
      rfc: 'RFC 3849',
    });
    expect(ipv6Kind(p('3fff::1'))).toMatchObject({
      range: '3fff::/20',
      rfc: 'RFC 9637',
    });
    expect(ipv6Kind(p('2606:4700::1'))).toMatchObject({ range: '2000::/3' });
    expect(ipv6Kind(p('ff02::1'))).toMatchObject({ range: 'ff00::/8' });
    expect(ipv6Kind(p('::1'))).toMatchObject({ range: '::1/128' });
    expect(ipv6Kind(p('::ffff:1.2.3.4'))).toMatchObject({
      range: '::ffff:0:0/96',
    });
    expect(ipv6Kind(p('4000::1')).range.length).toBeGreaterThan(0);
  });

  it('throws RangeError for a malformed address', () => {
    expect(() => ipv6Kind([1, 2])).toThrow(RangeError);
  });
});

describe('EUI-64 and solicited-node', () => {
  it('builds the modified EUI-64 identifier', () => {
    expect(eui64FromMac('00:00:5e:00:53:01')).toEqual([
      0, 0, 0, 0, 0x0200, 0x5eff, 0xfe00, 0x5301,
    ]);
    expect(eui64FromMac('52:54:00:12:34:56')?.slice(4)).toEqual([
      0x5054, 0x00ff, 0xfe12, 0x3456,
    ]);
    // The universal/local bit is flipped, so a 1 becomes 0.
    const local = eui64FromMac('02:00:00:00:00:01');
    expect(formatIPv6(local ?? [], 'full')).toBe(
      '0000:0000:0000:0000:0000:00ff:fe00:0001',
    );
  });

  it('accepts every MAC style parseMac accepts and rejects the rest', () => {
    expect(eui64FromMac('00-00-5E-00-53-01')).toEqual(
      eui64FromMac('00:00:5e:00:53:01'),
    );
    expect(eui64FromMac('0000.5e00.5301')).toEqual(
      eui64FromMac('00:00:5e:00:53:01'),
    );
    expect(eui64FromMac('nonsense')).toBeNull();
    expect(eui64FromMac('')).toBeNull();
    expect(eui64FromMac(undefined as unknown as string)).toBeNull();
    expect(linkLocalFromMac('00:00:5e:00:5')).toBeNull();
  });

  it('builds the link-local address', () => {
    const ll = linkLocalFromMac('00:00:5e:00:53:01');
    expect(ll).not.toBeNull();
    expect(formatIPv6(ll ?? [])).toBe('fe80::200:5eff:fe00:5301');
    expect(ipv6Kind(ll ?? []).kind).toBe('link-local');
  });

  it('builds the solicited-node multicast address from the low 24 bits', () => {
    expect(formatIPv6(solicitedNode(p('fe80::200:5eff:fe00:5301')))).toBe(
      'ff02::1:ff00:5301',
    );
    expect(formatIPv6(solicitedNode(p('2001:db8::abcd:ef12:3456')))).toBe(
      'ff02::1:ff12:3456',
    );
    expect(ipv6Kind(solicitedNode(p('::1'))).kind).toBe('multicast');
    expect(() => solicitedNode([1])).toThrow(RangeError);
  });
});

describe('exact counts', () => {
  it('addressCountDecimal is 2^(128 - prefix)', () => {
    expect(addressCountDecimal(0)).toBe(
      '340282366920938463463374607431768211456',
    );
    expect(addressCountDecimal(64)).toBe('18446744073709551616');
    expect(addressCountDecimal(128)).toBe('1');
    expect(addressCountDecimal(127)).toBe('2');
    expect(addressCountDecimal(48)).toBe('1208925819614629174706176');
    expect(addressCountDecimal(56)).toBe('4722366482869645213696');
    expect(() => addressCountDecimal(129)).toThrow(RangeError);
    expect(() => addressCountDecimal(-1)).toThrow(RangeError);
    expect(() => addressCountDecimal(1.5)).toThrow(RangeError);
    expect(() => addressCountDecimal(Number.NaN)).toThrow(RangeError);
  });

  it('subnetsInside is 2^(inner - outer)', () => {
    expect(subnetsInside(48, 64)).toBe('65536');
    expect(subnetsInside(56, 64)).toBe('256');
    expect(subnetsInside(64, 64)).toBe('1');
    expect(subnetsInside(0, 128)).toBe(
      '340282366920938463463374607431768211456',
    );
    expect(() => subnetsInside(64, 48)).toThrow(RangeError);
    expect(() => subnetsInside(-1, 48)).toThrow(RangeError);
    expect(() => subnetsInside(48, 129)).toThrow(RangeError);
    expect(() => subnetsInside(48, 64.5)).toThrow(RangeError);
  });
});
