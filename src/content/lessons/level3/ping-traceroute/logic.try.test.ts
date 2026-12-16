// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { tryPing } from './logic';
import type { TryOptions } from './logic';

const base: TryOptions = {
  ttl: 64,
  silentR2: false,
  brokenReturn: false,
  os: 'windows',
};
const run = (p: Partial<TryOptions>) => tryPing({ ...base, ...p });

describe('tryPing, healthy network', () => {
  it('TTL 1 dies at R1 and R1 answers', () => {
    const r = run({ ttl: 1 });
    expect(r.verdict).toBe('expired');
    expect(r.from).toBe('192.168.1.1');
    expect(r.line).toBe('Reply from 192.168.1.1: TTL expired in transit.');
  });

  it('TTL 2 dies at R2 and R2 answers from its address on the R1 link', () => {
    const r = run({ ttl: 2 });
    expect(r.verdict).toBe('expired');
    expect(r.from).toBe('10.0.0.2');
    expect(r.line).toBe('Reply from 10.0.0.2: TTL expired in transit.');
  });

  it('TTL 3 reaches PC2 and the reply has TTL 1', () => {
    const r = run({ ttl: 3 });
    expect(r.verdict).toBe('reply');
    expect(r.from).toBe('192.168.2.10');
    expect(r.line).toBe('Reply from 192.168.2.10: bytes=32 time=3ms TTL=1');
  });

  it('TTL 64 reaches PC2 and the reply has TTL 62', () => {
    expect(run({ ttl: 64 }).line).toContain('TTL=62');
  });

  it('Linux words: time exceeded and the reply line', () => {
    expect(run({ ttl: 1, os: 'unix' }).line).toBe(
      'From 192.168.1.1 icmp_seq=1 Time to live exceeded',
    );
    expect(run({ ttl: 64, os: 'unix' }).line).toBe(
      '64 bytes from 192.168.2.10: icmp_seq=1 ttl=62 time=3 ms',
    );
  });
});

describe('tryPing, broken networks', () => {
  it('a silent R2 gives no answer for TTL 2 but the others still answer', () => {
    const silent = run({ ttl: 2, silentR2: true });
    expect(silent.verdict).toBe('timeout');
    expect(silent.from).toBeNull();
    expect(silent.line).toBe('Request timed out.');
    expect(silent.meaning).toContain('R2');
    expect(run({ ttl: 1, silentR2: true }).verdict).toBe('expired');
    expect(run({ ttl: 3, silentR2: true }).verdict).toBe('reply');
  });

  it('with no way back through R2: R1 still answers, everything after is silent', () => {
    expect(run({ ttl: 1, brokenReturn: true }).verdict).toBe('expired');
    for (const ttl of [2, 3, 64]) {
      const r = run({ ttl, brokenReturn: true });
      expect(r.verdict, String(ttl)).toBe('timeout');
      expect(r.meaning).toContain('way back');
    }
  });

  it('Linux prints nothing for a lost ping and says so', () => {
    const r = run({ ttl: 2, silentR2: true, os: 'unix' });
    expect(r.line).toContain('prints nothing');
  });

  it('throws a RangeError for a TTL that is not a whole number from 1 to 255', () => {
    for (const ttl of [0, -3, 256, 1.5, NaN, Infinity]) {
      expect(() => run({ ttl }), String(ttl)).toThrow(RangeError);
    }
  });
});
