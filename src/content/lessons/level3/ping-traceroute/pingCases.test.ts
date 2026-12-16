// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { pingCases } from './pingCases';

describe('pingCases', () => {
  const cases = pingCases();
  const by = (id: string) => cases.find((c) => c.id === id);

  it('has five cases in teaching order', () => {
    expect(cases.map((c) => c.id)).toEqual([
      'healthy',
      'own-address',
      'router-net',
      'expired',
      'timeout',
    ]);
  });

  it('prints the exact Windows lines of the practice terminal', () => {
    expect(cases.map((c) => c.windows)).toEqual([
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=126',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Reply from 192.168.1.1: Destination net unreachable.',
      'Reply from 192.168.1.1: TTL expired in transit.',
      'Request timed out.',
    ]);
  });

  it('prints the exact Linux lines, and none for the lost ping', () => {
    expect(cases.slice(0, 4).map((c) => c.unix)).toEqual([
      '64 bytes from 192.168.2.10: icmp_seq=1 ttl=62 time=3 ms',
      'From 192.168.1.10 icmp_seq=1 Destination Host Unreachable',
      'From 192.168.1.1 icmp_seq=1 Destination Net Unreachable',
      'From 192.168.1.1 icmp_seq=1 Time to live exceeded',
    ]);
    expect(by('timeout')?.unix).toContain('prints nothing');
  });

  it('the sender named for each case matches the address in the line', () => {
    expect(by('own-address')?.windows).toContain('192.168.1.10');
    expect(by('router-net')?.windows).toContain('192.168.1.1:');
    expect(by('timeout')?.sender).toBe('nobody');
  });
});
