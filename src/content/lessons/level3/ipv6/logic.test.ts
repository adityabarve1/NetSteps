// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatIPv6, parseIPv6 } from '@/netcore/ipv6';
import {
  FULL_EXAMPLE,
  describeV6,
  eui64Steps,
  expandSteps,
  shortenSteps,
} from './logic';

const last = <T>(list: readonly T[] | null): T => {
  const item = list?.[list.length - 1];
  if (item === undefined) throw new Error('no steps');
  return item;
};

describe('shortenSteps', () => {
  it('the lesson example ends in 2001:db8::8:800:200c:417a', () => {
    expect(FULL_EXAMPLE).toBe('2001:0db8:0000:0000:0008:0800:200c:417a');
    const steps = shortenSteps(FULL_EXAMPLE);
    expect(steps).toHaveLength(5);
    expect(steps?.map((s) => s.text)).toEqual([
      '2001:0db8:0000:0000:0008:0800:200c:417a',
      '2001:db8:0:0:8:800:200c:417a',
      '2001:db8:0:0:8:800:200c:417a',
      '2001:db8::8:800:200c:417a',
      '2001:db8::8:800:200c:417a',
    ]);
  });

  it('highlights the zero run in step 3 and the :: in step 4', () => {
    const steps = shortenSteps(FULL_EXAMPLE) ?? [];
    const run = steps[2];
    expect(run?.highlight).toEqual([9, 12]);
    expect(run?.text.slice(9, 12)).toBe('0:0');
    const colons = steps[3];
    expect(colons?.highlight).toEqual([8, 10]);
    expect(colons?.text.slice(8, 10)).toBe('::');
    expect(steps[0]?.highlight).toBeNull();
    expect(steps[1]?.highlight).toBeNull();
    expect(steps[4]?.highlight).toBeNull();
  });

  it('a tie keeps the first run and a step explains it', () => {
    const steps = shortenSteps('2001:db8:0:0:1:0:0:1');
    expect(last(steps).text).toBe('2001:db8::1:0:0:1');
    expect(steps?.[2]?.caption).toContain('two runs');
    expect(steps?.[2]?.caption).toContain('first');
    expect(steps?.[2]?.highlight).toEqual([9, 12]);
  });

  it('a single zero group is kept', () => {
    const steps = shortenSteps('2001:db8:0:1:1:1:1:1');
    expect(last(steps).text).toBe('2001:db8:0:1:1:1:1:1');
    expect(steps?.[2]?.caption).toContain('single');
    expect(steps?.[2]?.highlight).toBeNull();
    expect(steps?.[3]?.highlight).toBeNull();
  });

  it('the longest of two different runs wins, and a leading run works', () => {
    expect(last(shortenSteps('2001:0:0:1:0:0:0:1')).text).toBe('2001:0:0:1::1');
    const lead = shortenSteps('0:0:0:0:0:0:0:1');
    expect(last(lead).text).toBe('::1');
    expect(lead?.[3]?.highlight).toEqual([0, 2]);
    const trail = shortenSteps('fe80:0:0:0:0:0:0:0');
    expect(last(trail).text).toBe('fe80::');
    expect(trail?.[3]?.highlight).toEqual([4, 6]);
  });

  it('lowercases, and the last text always equals formatIPv6', () => {
    const steps = shortenSteps('2001:DB8:0:0:0:0:0:ABCD');
    expect(last(steps).text).toBe('2001:db8::abcd');
    expect(steps?.[0]?.text).toBe('2001:0db8:0000:0000:0000:0000:0000:abcd');
    for (const text of ['::', '::1', '1::', 'ff02::1:ff00:5301']) {
      const parsed = parseIPv6(text) ?? [];
      expect(last(shortenSteps(text)).text).toBe(formatIPv6(parsed));
    }
  });

  it('an address with no zero run says so', () => {
    const steps = shortenSteps('2001:db8:1:2:3:4:5:6');
    expect(last(steps).text).toBe('2001:db8:1:2:3:4:5:6');
    expect(steps?.[2]?.caption).toContain('No run');
  });

  it('an IPv4-mapped address keeps its dotted tail', () => {
    expect(last(shortenSteps('0:0:0:0:0:ffff:c000:280')).text).toBe(
      '::ffff:192.0.2.128',
    );
  });

  it('returns null for text that is not an address', () => {
    for (const bad of [
      ':::',
      '1::2::3',
      '12345::',
      '1:2:3:4:5:6:7:8:9',
      'fe80::1%eth0',
      '[::1]',
      '',
      ' ::1',
      '::1/64',
    ]) {
      expect(shortenSteps(bad), bad).toBeNull();
    }
    expect(shortenSteps(undefined as unknown as string)).toBeNull();
    expect(shortenSteps('1:'.repeat(5000))).toBeNull();
  });
});

describe('expandSteps', () => {
  it('2001:db8::8:800:200c:417a becomes the full form', () => {
    const steps = expandSteps('2001:db8::8:800:200c:417a');
    expect(last(steps).text).toBe('2001:0db8:0000:0000:0008:0800:200c:417a');
    expect(steps?.map((s) => s.text)).toEqual([
      '2001:db8::8:800:200c:417a',
      '2001:db8::8:800:200c:417a',
      '2001:db8:0:0:8:800:200c:417a',
      '2001:0db8:0000:0000:0008:0800:200c:417a',
    ]);
    expect(steps?.[1]?.caption).toContain('6 groups');
    expect(steps?.[1]?.caption).toContain('stands for 2');
    expect(steps?.[1]?.highlight).toEqual([8, 10]);
  });

  it('::1 stands for 7 groups, :: for 8, and a leading or trailing :: works', () => {
    expect(expandSteps('::1')?.[1]?.caption).toContain('stands for 7');
    expect(last(expandSteps('::1')).text).toBe(
      '0000:0000:0000:0000:0000:0000:0000:0001',
    );
    expect(expandSteps('::')?.[1]?.caption).toContain('stands for 8');
    expect(last(expandSteps('fe80::')).text).toBe(
      'fe80:0000:0000:0000:0000:0000:0000:0000',
    );
  });

  it('a one-group :: and a form without :: both work', () => {
    expect(expandSteps('1:2:3:4:5:6:7::')?.[1]?.caption).toContain(
      'stands for 1',
    );
    const plain = expandSteps('2001:db8:0:0:8:800:200c:417a');
    expect(plain?.[1]?.caption).toContain('no ::');
    expect(plain?.[1]?.highlight).toBeNull();
    expect(last(plain).text).toBe('2001:0db8:0000:0000:0008:0800:200c:417a');
  });

  it('returns null for bad text', () => {
    for (const bad of [':::', '1::2::3', '1:2:3:4:5:6:7:8::', 'x', '', '1:2']) {
      expect(expandSteps(bad), bad).toBeNull();
    }
  });
});

describe('describeV6', () => {
  it('fe80::1 is link-local', () => {
    const d = describeV6('fe80::1');
    expect(d).toMatchObject({
      ok: true,
      full: 'fe80:0000:0000:0000:0000:0000:0000:0001',
      short: 'fe80::1',
      prefix64: 'fe80::/64',
      interfaceId: '::1',
    });
    expect(d.ok && d.kind.kind).toBe('link-local');
  });

  it('2001:db8::1 is documentation; the /64 prefix and the identifier are split', () => {
    const d = describeV6('2001:db8::1');
    expect(d.ok && d.kind.kind).toBe('documentation');
    expect(d.ok && d.prefix64).toBe('2001:db8::/64');
    expect(d.ok && d.interfaceId).toBe('::1');
    const e = describeV6('2001:DB8:0:1:200:5EFF:FE00:5301');
    expect(e).toMatchObject({
      ok: true,
      short: '2001:db8:0:1:200:5eff:fe00:5301',
      prefix64: '2001:db8:0:1::/64',
      interfaceId: '::200:5eff:fe00:5301',
    });
  });

  it('classifies the other kinds', () => {
    const kind = (t: string) => {
      const d = describeV6(t);
      return d.ok ? d.kind.kind : 'bad';
    };
    expect(kind('::1')).toBe('loopback');
    expect(kind('::')).toBe('unspecified');
    expect(kind('fd12:3456:789a::1')).toBe('unique-local');
    expect(kind('ff02::1')).toBe('multicast');
    expect(kind('::ffff:192.0.2.128')).toBe('ipv4-mapped');
    expect(kind('4000::1')).toBe('other');
  });

  it('trims spaces around the text and keeps an IPv4-mapped tail readable', () => {
    expect(describeV6('  ::1  ')).toMatchObject({ ok: true, short: '::1' });
    const m = describeV6('::ffff:192.0.2.128');
    expect(m.ok && m.interfaceId).toBe('0:ffff:c000:280');
  });

  const message = (t: string) => {
    const d = describeV6(t);
    return d.ok ? 'ok' : d.message;
  };

  it('gives one friendly message per failure', () => {
    expect(message('1::2::3')).toBe('More than one :: is not allowed.');
    expect(message(':::')).toBe('More than one :: is not allowed.');
    expect(message('12345::')).toBe('A group has more than four digits.');
    expect(message('1:2:3:4:5:6:7')).toBe(
      'Eight groups are needed (or use ::).',
    );
    expect(message('1:2:3:4:5:6:7:8:9')).toBe(
      'Too many groups: an address has eight, and :: stands for at least one.',
    );
    expect(message('1:2:3:4:5:6:7:8::')).toBe(
      'Too many groups: an address has eight, and :: stands for at least one.',
    );
    expect(message('fe80::1%eth0')).toBe(
      'Zone IDs such as %eth0 are not accepted here.',
    );
    expect(message('[::1]')).toBe('Leave out the square brackets.');
    expect(message('2001:db8::/32')).toBe(
      'Type only the address, without a /prefix.',
    );
    expect(message('2001:db8::g')).toBe(
      'Only the digits 0 to 9 and the letters a to f are allowed.',
    );
    expect(message('1:2 :3')).toBe('Spaces are not allowed inside an address.');
    expect(message('')).toBe('Type an IPv6 address, for example 2001:db8::1.');
    expect(message(':1:2:3:4:5:6:7')).toBe(
      'A single colon cannot start or end an address. Use :: instead.',
    );
    expect(message('1:2:3:4:5:6:7:')).toBe(
      'A single colon cannot start or end an address. Use :: instead.',
    );
    expect(message('1:2::3:')).toBe(
      'A single colon cannot start or end an address. Use :: instead.',
    );
    expect(message('1::2:::3')).toBe('More than one :: is not allowed.');
    expect(message('x'.repeat(10000))).toBe(
      'That is too long to be an IPv6 address.',
    );
    expect(message(undefined as unknown as string)).toBe(
      'Type an IPv6 address, for example 2001:db8::1.',
    );
    expect(message('1:2:3:4:5:6:7:8:')).toMatch(/^A single colon|^Too many/);
    expect(message('::1.2.3')).toBe('That is not a valid IPv6 address.');
  });

  it('every message is a full sentence and never an exception', () => {
    for (const t of ['a', ':', '::::', '1:::2', '0:0:0:0:0:0:0:0:0', '١::']) {
      const d = describeV6(t);
      expect(d.ok, t).toBe(false);
      if (!d.ok) expect(d.message).toMatch(/\.$/);
    }
  });
});

describe('eui64Steps', () => {
  it('00:00:5e:00:53:01 ends at fe80::200:5eff:fe00:5301', () => {
    const steps = eui64Steps('00:00:5e:00:53:01');
    expect(steps?.map((s) => s.text)).toEqual([
      '00:00:5e:00:53:01',
      '00:00:5e | 00:53:01',
      '00:00:5e:ff:fe:00:53:01',
      '02:00:5e:ff:fe:00:53:01',
      '0200:5eff:fe00:5301',
      'fe80::200:5eff:fe00:5301',
    ]);
    expect(steps?.[3]?.caption).toContain('0 becomes 1');
  });

  it('flips a set bit back to 0, accepts other MAC forms and lowercases', () => {
    const steps = eui64Steps('02-00-5E-00-53-01');
    expect(steps?.[0]?.text).toBe('02:00:5e:00:53:01');
    expect(steps?.[3]?.text).toBe('00:00:5e:ff:fe:00:53:01');
    expect(steps?.[3]?.caption).toContain('1 becomes 0');
    expect(last(steps).text).toBe('fe80::5eff:fe00:5301');
  });

  it('returns null for a bad MAC', () => {
    for (const bad of ['', 'nope', '00:00:5e:00:53', '00:00:5e:00:53:01:02']) {
      expect(eui64Steps(bad), bad).toBeNull();
    }
    expect(eui64Steps(undefined as unknown as string)).toBeNull();
  });
});
