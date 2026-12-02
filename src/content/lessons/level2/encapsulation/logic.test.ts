// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRng, isValidProblem, type Rng } from '@/labs/practice';
import { encapsulate, maxAppBytes } from '@/netcore/encapsulation';
import {
  PROBLEM_KINDS,
  encapsulationSteps,
  generateEncapsulationProblem,
  sizeReport,
  sizeVerdict,
} from './logic';

// A generator that returns the given numbers in turn, then 0.
const script = (...values: number[]): Rng => {
  const rest = [...values];
  return () => rest.shift() ?? 0;
};

describe('encapsulationSteps', () => {
  const steps = encapsulationSteps(100, 'tcp');
  const shown = (i: number) => {
    const s = steps[i];
    return s?.layers[s.showing - 1]?.totalBytes;
  };

  it('has 9 steps: four down, the wire, four up', () => {
    expect(steps.map((s) => s.side)).toEqual([
      'sender',
      'sender',
      'sender',
      'sender',
      'wire',
      'receiver',
      'receiver',
      'receiver',
      'receiver',
    ]);
  });

  it('wraps the message layer by layer: 100, 120, 140, 158', () => {
    expect([0, 1, 2, 3].map(shown)).toEqual([100, 120, 140, 158]);
    expect(steps[3]?.layers[3]?.totalBytes).toBe(158);
    expect(steps[3]?.showing).toBe(4);
  });

  it('names each step by its layer and states the added bytes', () => {
    expect(steps[0]?.caption).toMatch(/^Application: .*100-byte message/);
    expect(steps[1]?.caption).toMatch(/^Transport: .*20-byte TCP header/);
    expect(steps[1]?.caption).toContain('The segment is now 120 bytes.');
    expect(steps[2]?.caption).toMatch(/^Internet: .*20-byte IPv4 header/);
    expect(steps[2]?.caption).toContain('The packet is now 140 bytes.');
    expect(steps[3]?.caption).toMatch(/^Link: .*14-byte Ethernet header/);
    expect(steps[3]?.caption).toContain('4-byte');
    expect(steps[3]?.caption).toContain('The frame is now 158 bytes.');
  });

  it('the wire step says 158 bytes and that the preamble and gap are extra', () => {
    expect(steps[4]?.caption).toContain('158 bytes');
    expect(steps[4]?.caption).toContain('8 bytes of preamble');
    expect(steps[4]?.caption).toContain('12-byte gap');
    expect(steps[4]?.showing).toBe(4);
  });

  it('unwraps in the opposite order: 140, 120, 100, 100', () => {
    expect([5, 6, 7, 8].map(shown)).toEqual([140, 120, 100, 100]);
    expect(steps[5]?.caption).toMatch(/^Link, on PC2: /);
    expect(steps[5]?.caption).toContain('0x0800');
    expect(steps[6]?.caption).toMatch(/^Internet, on PC2: /);
    expect(steps[6]?.caption).toContain('protocol number 6');
    expect(steps[7]?.caption).toMatch(/^Transport, on PC2: /);
    expect(steps[7]?.caption).toContain('port number');
    expect(steps[8]?.caption).toMatch(/^Application, on PC2: /);
    expect(steps[8]?.caption).toContain('100-byte message');
  });

  it('every caption is unique and under 60 words', () => {
    expect(new Set(steps.map((s) => s.caption)).size).toBe(9);
    for (const s of steps) {
      expect(s.caption.split(/\s+/).length).toBeLessThanOrEqual(60);
    }
  });

  it('UDP says datagram, 8 bytes and protocol number 17', () => {
    const udp = encapsulationSteps(100, 'udp');
    expect(udp[1]?.caption).toContain('8-byte UDP header');
    expect(udp[1]?.caption).toContain('The datagram is now 108 bytes.');
    expect(udp[5]?.caption).toContain('0x0800');
    expect(udp[6]?.caption).toContain('protocol number 17');
    expect(udp[3]?.layers[3]?.totalBytes).toBe(146);
  });

  it('mentions padding only when there is some, and drops it at the IP layer', () => {
    const small = encapsulationSteps(1, 'udp');
    expect(small[3]?.caption).toContain('17 bytes of padding');
    expect(small[3]?.layers[3]?.totalBytes).toBe(64);
    expect(small[6]?.caption).toContain('padding');
    expect(steps[3]?.caption).not.toContain('padding');
    expect(steps[5]?.caption).not.toContain('padding');
    expect(steps[6]?.caption).not.toContain('padding');
  });

  it('an empty message still makes a frame (0 bytes: padding 6, frame 64)', () => {
    const empty = encapsulationSteps(0, 'tcp');
    expect(empty[3]?.layers[3]?.totalBytes).toBe(64);
    expect(empty[3]?.caption).toContain('6 bytes of padding');
  });

  it('the biggest message that fits still works', () => {
    const big = encapsulationSteps(1460, 'tcp');
    expect(big[3]?.layers[3]?.totalBytes).toBe(1518);
    expect(big[4]?.caption).toContain('1518 bytes');
  });

  it('passes the RangeError through for sizes that do not fit or are not numbers', () => {
    expect(() => encapsulationSteps(1461, 'tcp')).toThrow(RangeError);
    expect(() => encapsulationSteps(1473, 'udp')).toThrow(RangeError);
    expect(() => encapsulationSteps(-1, 'tcp')).toThrow(RangeError);
    expect(() => encapsulationSteps(1.5, 'tcp')).toThrow(RangeError);
    expect(() => encapsulationSteps(Number.NaN, 'tcp')).toThrow(RangeError);
    expect(() => encapsulationSteps(5, 'icmp' as 'tcp')).toThrow(RangeError);
  });
});

describe('sizeReport', () => {
  it('reports the sizes, the overhead and the share of the wire', () => {
    const r = sizeReport(1460, 'tcp');
    expect(r.appBytes).toBe(1460);
    expect(r.frameBytes).toBe(1518);
    expect(r.wireBytes).toBe(1538);
    expect(r.paddingBytes).toBe(0);
    expect(r.overheadPercent).toBeCloseTo(3.8208, 3);
    expect(r.wireSharePercent).toBeCloseTo(94.93, 2);
    expect(r.atMaximum).toBe(true);
    expect(r.layers.map((l) => l.totalBytes)).toEqual([1460, 1480, 1500, 1518]);
  });

  it('a small message is mostly overhead: 1 byte of UDP is 63 of 64 bytes', () => {
    const r = sizeReport(1, 'udp');
    expect(r.frameBytes).toBe(64);
    expect(r.paddingBytes).toBe(17);
    expect(r.overheadPercent).toBeCloseTo((63 / 64) * 100, 6);
    expect(r.atMaximum).toBe(false);
  });

  it('0 bytes is all overhead', () => {
    const r = sizeReport(0, 'tcp');
    expect(r.overheadPercent).toBe(100);
    expect(r.wireSharePercent).toBe(0);
  });

  it('clamps and rounds odd input instead of throwing', () => {
    expect(sizeReport(-5, 'tcp').appBytes).toBe(0);
    expect(sizeReport(99999, 'tcp').appBytes).toBe(1460);
    expect(sizeReport(99999, 'udp').appBytes).toBe(1472);
    expect(sizeReport(10.6, 'tcp').appBytes).toBe(11);
    expect(sizeReport(Number.NaN, 'tcp').appBytes).toBe(0);
    expect(sizeReport(Infinity, 'udp').appBytes).toBe(1472);
    expect(sizeReport(5, 'icmp' as 'tcp').layers[1]?.pdu).toBe('segment');
  });

  it('the maximum differs by transport', () => {
    expect(sizeReport(1472, 'udp').atMaximum).toBe(true);
    expect(sizeReport(1460, 'udp').atMaximum).toBe(false);
    expect(sizeReport(1460, 'tcp').atMaximum).toBe(true);
  });
});

describe('generateEncapsulationProblem', () => {
  it('is deterministic per seed and valid for every seed', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const a = generateEncapsulationProblem(createRng(seed));
      const b = generateEncapsulationProblem(createRng(seed));
      expect(a).toEqual(b);
      expect(isValidProblem(a)).toBe(true);
      expect(a.tolerance).toBe(0);
    }
  });

  it('uses all three kinds within 200 seeds', () => {
    const kinds = new Set<number>();
    for (let seed = 0; seed < 200; seed += 1) {
      const p = generateEncapsulationProblem(createRng(seed));
      kinds.add(p.params.kind ?? -1);
    }
    expect([...kinds].sort()).toEqual([0, 1, 2]);
    expect(PROBLEM_KINDS).toBe(3);
  });

  it('answers always agree with encapsulate()', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      const p = generateEncapsulationProblem(createRng(seed));
      const { kind, bytes, udp } = p.params;
      const transport = udp === 1 ? 'udp' : 'tcp';
      const layers = encapsulate(bytes ?? -1, transport);
      const link = layers[3];
      if (kind === 0) expect(p.answer).toBe(link?.totalBytes);
      if (kind === 1) {
        expect(p.answer).toBe(
          (link?.headerBytes ?? 0) +
            (link?.trailerBytes ?? 0) +
            (layers[1]?.headerBytes ?? 0) +
            (layers[2]?.headerBytes ?? 0),
        );
      }
      if (kind === 2) expect(p.answer).toBe(link?.paddingBytes);
      expect(bytes).toBeLessThanOrEqual(maxAppBytes(transport));
    }
  });

  it('frame size: 500 bytes of TCP is 558, 1 byte of UDP is 64', () => {
    const tcp = generateEncapsulationProblem(script(0, 0, 499.5 / 1460));
    expect(tcp.answer).toBe(558);
    expect(tcp.prompt).toContain('500-byte message');
    expect(tcp.prompt).toContain('TCP');
    expect(tcp.prompt).toContain('not the preamble');
    const udp = generateEncapsulationProblem(script(0, 0.9, 0));
    expect(udp.answer).toBe(64);
    expect(udp.prompt).toContain('1-byte message');
    expect(udp.prompt).toContain('UDP');
  });

  it('header bytes: 58 for TCP and 46 for UDP', () => {
    const tcp = generateEncapsulationProblem(script(0.4, 0, 0.5));
    expect(tcp.answer).toBe(58);
    expect(tcp.prompt).toContain('TCP, IPv4 and Ethernet');
    const udp = generateEncapsulationProblem(script(0.4, 0.9, 0.5));
    expect(udp.answer).toBe(46);
    expect(udp.prompt).toContain('UDP, IPv4 and Ethernet');
  });

  it('padding: always UDP, 1 to 17 bytes of message, answer 17 down to 1', () => {
    const first = generateEncapsulationProblem(script(0.9, 0.1, 0));
    expect(first.answer).toBe(17);
    expect(first.prompt).toContain('1-byte message');
    expect(first.prompt).toContain('UDP');
    const last = generateEncapsulationProblem(script(0.9, 0.1, 0.9999));
    expect(last.answer).toBe(1);
    expect(last.prompt).toContain('17-byte message');
  });

  it('explains the worked sum', () => {
    const p = generateEncapsulationProblem(script(0, 0, 99.5 / 1460));
    expect(p.explanation).toContain('100 + 20 + 20 + 14 + 4 = 158');
  });

  it('survives a hostile generator (0, 1, negative, NaN, Infinity)', () => {
    for (const v of [0, 1, -1, Number.NaN, Infinity, -Infinity, 7]) {
      const p = generateEncapsulationProblem(() => v);
      expect(isValidProblem(p)).toBe(true);
    }
  });
});

describe('sizeVerdict', () => {
  it('starts with a word: Mostly overhead, Mostly data, Half and half', () => {
    expect(sizeVerdict(sizeReport(1, 'udp'))).toBe('Mostly overhead');
    expect(sizeVerdict(sizeReport(0, 'tcp'))).toBe('Mostly overhead');
    expect(sizeVerdict(sizeReport(100, 'tcp'))).toBe('Mostly data');
    expect(sizeVerdict(sizeReport(58, 'tcp'))).toBe('Half and half');
    expect(sizeVerdict(sizeReport(57, 'tcp'))).toBe('Mostly overhead');
    expect(sizeVerdict(sizeReport(59, 'tcp'))).toBe('Mostly data');
  });

  it('names the largest message that fits, for either transport', () => {
    expect(sizeVerdict(sizeReport(1460, 'tcp'))).toBe(
      'Mostly data: the largest message that fits in one frame',
    );
    expect(sizeVerdict(sizeReport(1472, 'udp'))).toBe(
      'Mostly data: the largest message that fits in one frame',
    );
  });
});
