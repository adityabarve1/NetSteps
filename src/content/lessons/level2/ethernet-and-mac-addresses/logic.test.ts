// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  isBroadcast,
  isMulticast,
  macForIndex,
  macToBits,
} from '@/netcore/mac';
import {
  ADAPTERS,
  deliverySteps,
  inspectMac,
  macMatches,
  nicDecision,
  type Nic,
} from './logic';

const nic = (extra: Partial<Nic> = {}): Nic => ({
  name: 'PC1',
  mac: '00:00:5e:00:53:01',
  ...extra,
});
const MDNS = '01:00:5e:00:00:fb';

describe('nicDecision', () => {
  it('accepts a frame for its own MAC, in any notation', () => {
    expect(nicDecision(nic(), { dst: '00:00:5e:00:53:01' })).toBe('accept');
    expect(nicDecision(nic(), { dst: '00-00-5E-00-53-01' })).toBe('accept');
    expect(
      nicDecision(nic({ mac: '00-00-5E-00-53-01' }), { dst: '0:0:5e:0:53:1' }),
    ).toBe('accept');
  });

  it('accepts broadcast, even with no groups', () => {
    expect(nicDecision(nic(), { dst: 'ff:ff:ff:ff:ff:ff' })).toBe('accept');
    expect(nicDecision(nic(), { dst: 'FF-FF-FF-FF-FF-FF' })).toBe('accept');
  });

  it('accepts a multicast address only when it has joined that group', () => {
    expect(nicDecision(nic({ groups: [MDNS] }), { dst: MDNS })).toBe('accept');
    expect(
      nicDecision(nic({ groups: ['01-00-5E-00-00-FB'] }), { dst: MDNS }),
    ).toBe('accept');
    expect(nicDecision(nic(), { dst: MDNS })).toBe('ignore');
    expect(nicDecision(nic({ groups: [] }), { dst: MDNS })).toBe('ignore');
    expect(
      nicDecision(nic({ groups: ['01:00:5e:00:00:16'] }), { dst: MDNS }),
    ).toBe('ignore');
  });

  it('ignores a unicast frame for another adapter', () => {
    expect(nicDecision(nic(), { dst: '00:00:5e:00:53:02' })).toBe('ignore');
    expect(nicDecision(nic(), { dst: '00:00:5e:00:53:10' })).toBe('ignore');
  });

  it('a unicast address in groups never makes another unicast frame accepted', () => {
    expect(
      nicDecision(nic({ groups: ['00:00:5e:00:53:02'] }), {
        dst: '00:00:5e:00:53:02',
      }),
    ).toBe('ignore');
  });

  it('throws RangeError for an unparseable or non-string MAC', () => {
    expect(() => nicDecision(nic(), { dst: '00:00:5e:00:53' })).toThrow(
      RangeError,
    );
    expect(() => nicDecision(nic(), { dst: '' })).toThrow(RangeError);
    expect(() => nicDecision(nic({ mac: 'nonsense' }), { dst: MDNS })).toThrow(
      RangeError,
    );
    expect(() => nicDecision(nic({ groups: ['zz'] }), { dst: MDNS })).toThrow(
      RangeError,
    );
    expect(() => nicDecision(nic(), { dst: 5 as unknown as string })).toThrow(
      RangeError,
    );
  });

  it('throws RangeError when the adapter own address is multicast', () => {
    expect(() => nicDecision(nic({ mac: MDNS }), { dst: MDNS })).toThrow(
      RangeError,
    );
    expect(() =>
      nicDecision(nic({ mac: 'ff:ff:ff:ff:ff:ff' }), { dst: MDNS }),
    ).toThrow(RangeError);
  });
});

describe('deliverySteps', () => {
  const steps = deliverySteps();

  it('uses four adapters PC1 to PC4 with documentation MACs', () => {
    expect(ADAPTERS.map((a) => a.name)).toEqual(['PC1', 'PC2', 'PC3', 'PC4']);
    expect(ADAPTERS.map((a) => a.mac)).toEqual([1, 2, 3, 4].map(macForIndex));
    expect(ADAPTERS[3]?.groups).toEqual([MDNS]);
    expect(ADAPTERS.slice(0, 3).every((a) => a.groups === undefined)).toBe(
      true,
    );
  });

  it('has 8 steps, the first and the last with no frame', () => {
    expect(steps).toHaveLength(8);
    expect(steps[0]?.frame).toBeNull();
    expect(steps[7]?.frame).toBeNull();
    for (const s of steps) expect(s.caption.length).toBeGreaterThan(20);
  });

  it('every decision equals nicDecision for the frame of that step', () => {
    for (const s of steps) {
      if (s.frame === null) {
        expect(s.decisions).toEqual({});
        continue;
      }
      for (const [name, decision] of Object.entries(s.decisions)) {
        const adapter = ADAPTERS.find((a) => a.name === name);
        expect(adapter, name).toBeDefined();
        if (adapter === undefined) continue;
        expect(decision).toBe(nicDecision(adapter, { dst: s.frame.dst }));
      }
    }
  });

  it('the sender never appears among the deciders', () => {
    for (const s of steps) {
      if (s.frame !== null) {
        expect(s.decisions).not.toHaveProperty(s.frame.from);
      }
    }
  });

  it('unicast PC1 to PC3: only PC3 accepts', () => {
    const wire = steps[1];
    const read = steps[2];
    expect(wire?.frame).toEqual({ from: 'PC1', dst: macForIndex(3) });
    expect(wire?.decisions).toEqual({});
    expect(read?.decisions).toEqual({
      PC2: 'ignore',
      PC3: 'accept',
      PC4: 'ignore',
    });
  });

  it('broadcast: every other adapter accepts', () => {
    expect(steps[3]?.frame?.dst).toBe('ff:ff:ff:ff:ff:ff');
    expect(steps[4]?.decisions).toEqual({
      PC1: 'accept',
      PC3: 'accept',
      PC4: 'accept',
    });
  });

  it('multicast: only PC4, which joined, accepts', () => {
    expect(steps[5]?.frame).toEqual({ from: 'PC3', dst: MDNS });
    expect(steps[6]?.decisions).toEqual({
      PC1: 'ignore',
      PC2: 'ignore',
      PC4: 'accept',
    });
  });

  it('returns fresh objects each call', () => {
    expect(deliverySteps()).toEqual(steps);
    expect(deliverySteps()).not.toBe(steps);
  });
});

describe('inspectMac', () => {
  it('reads a documentation unicast address', () => {
    expect(inspectMac('00-00-5E-00-53-01')).toEqual({
      ok: true,
      canonical: '00:00:5e:00:53:01',
      oui: '00:00:5e',
      scope: 'unicast',
      admin: 'universal',
      firstOctetBits: '00000000',
      styles: {
        windows: '00-00-5E-00-53-01',
        unix: '00:00:5e:00:53:01',
        macos: '0:0:5e:0:53:1',
        cisco: '0000.5e00.5301',
      },
    });
  });

  it('trims the input and accepts any notation', () => {
    const r = inspectMac('  0000.5e00.5301\n');
    expect(r.ok && r.canonical).toBe('00:00:5e:00:53:01');
    const m = inspectMac('0:0:5e:0:53:1');
    expect(m.ok && m.canonical).toBe('00:00:5e:00:53:01');
  });

  it('reads broadcast', () => {
    const r = inspectMac('FF:FF:FF:FF:FF:FF');
    expect(r.ok && r.scope).toBe('broadcast');
    expect(r.ok && r.firstOctetBits).toBe('11111111');
  });

  it('reads a multicast address', () => {
    const r = inspectMac('01-00-5E-00-00-FB');
    expect(r.ok && r.scope).toBe('multicast');
    expect(r.ok && r.admin).toBe('universal');
    expect(r.ok && r.oui).toBe('01:00:5e');
    expect(r.ok && r.firstOctetBits).toBe('00000001');
  });

  it('reads a locally administered (random-looking) address', () => {
    const r = inspectMac('DA-A1-19-00-00-01');
    expect(r.ok && r.admin).toBe('local');
    expect(r.ok && r.scope).toBe('unicast');
    expect(r.ok && r.firstOctetBits).toBe('11011010');
  });

  it('agrees with the mac helpers for many addresses', () => {
    for (let n = 0; n < 256; n += 5) {
      const hex = n.toString(16).padStart(2, '0');
      const r = inspectMac(`${hex}:11:22:33:44:55`);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.firstOctetBits).toBe(macToBits(r.canonical).slice(0, 8));
      expect(r.scope === 'unicast').toBe(!isMulticast(r.canonical));
      expect(r.scope === 'broadcast').toBe(isBroadcast(r.canonical));
    }
  });

  it('gives a friendly message, never a throw, for bad input', () => {
    for (const bad of [
      '',
      ' ',
      '00:00:5e:00:53',
      '00:00:5e:00:53:01:02',
      '00-00:5e-00:53-01',
      'gg:00:5e:00:53:01',
      '00-0-5e-00-53-01',
      'x'.repeat(5000),
      null as unknown as string,
      42 as unknown as string,
    ]) {
      const r = inspectMac(bad);
      expect(r.ok, JSON.stringify(bad)).toBe(false);
      if (!r.ok) expect(r.message.length).toBeGreaterThan(10);
    }
  });

  it('asks for input when blank and explains the shape otherwise', () => {
    const blank = inspectMac('  ');
    const wrong = inspectMac('00:00:5e:00:53');
    expect(!blank.ok && blank.message).toMatch(/^Type a MAC address/);
    expect(!wrong.ok && wrong.message).toMatch(/six pairs/);
  });
});

describe('macMatches', () => {
  it('accepts any notation of the same address', () => {
    const want = '00-00-5E-00-53-02';
    expect(macMatches('0:0:5e:0:53:2', want)).toBe(true);
    expect(macMatches('00:00:5E:00:53:02', want)).toBe(true);
    expect(macMatches('0000.5e00.5302', want)).toBe(true);
    expect(macMatches('  00-00-5e-00-53-02  ', want)).toBe(true);
  });

  it('rejects a different address, an empty answer and junk', () => {
    const want = '00-00-5E-00-53-02';
    expect(macMatches('00-00-5E-00-53-03', want)).toBe(false);
    expect(macMatches('', want)).toBe(false);
    expect(macMatches('   ', want)).toBe(false);
    expect(macMatches('hello', want)).toBe(false);
    expect(macMatches('00-00-5E-00-53', want)).toBe(false);
  });

  it('never matches when the expected address is invalid or non-string input arrives', () => {
    expect(macMatches('', '')).toBe(false);
    expect(macMatches('junk', 'junk')).toBe(false);
    expect(macMatches(null as unknown as string, '00:00:5e:00:53:02')).toBe(
      false,
    );
  });
});
