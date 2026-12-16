// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { runCommand } from '@/netcore/terminal';
import { HOP_NET } from './labNet';
import { failureCases, healthyReply } from './failures';

describe('what ping prints when routing goes wrong (read from the practice terminal)', () => {
  const cases = failureCases();

  it('has the five failures, each with a different cause', () => {
    expect(cases.map((c) => c.id)).toEqual([
      'no-route',
      'wrong-gateway',
      'too-big-mask',
      'no-way-back',
      'loop',
    ]);
    expect(new Set(cases.map((c) => c.cause)).size).toBe(5);
  });

  it('the healthy ping has TTL 126 after two routers (Windows starts at 128)', () => {
    expect(healthyReply()).toBe(
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=126',
    );
    const direct = runCommand(HOP_NET, 'pc1', 'ping 192.168.2.10', 'windows');
    expect(direct.lines[1]).toBe(healthyReply());
  });

  it('shows the exact Windows line for every failure', () => {
    expect(cases.map((c) => c.symptom)).toEqual([
      'Reply from 192.168.1.1: Destination net unreachable.',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Request timed out.',
      'Reply from 10.0.0.2: TTL expired in transit.',
    ]);
  });

  it('no failure looks like the healthy reply', () => {
    for (const c of cases) expect(c.symptom).not.toBe(healthyReply());
  });

  it('every failure names a fix', () => {
    for (const c of cases) expect(c.fix.length).toBeGreaterThan(10);
  });
});
