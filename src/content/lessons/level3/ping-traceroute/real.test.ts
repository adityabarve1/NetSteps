// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  LINUX_PING_ROUTER,
  LINUX_TRACEROUTE,
  LINUX_TTL_ONE,
  NSLOOKUP_SAMPLE,
  WINDOWS_PING_ROUTER,
  WINDOWS_TRACERT,
  WINDOWS_TTL_ONE,
} from './real';

const ALL = [
  WINDOWS_PING_ROUTER,
  LINUX_PING_ROUTER,
  WINDOWS_TTL_ONE,
  LINUX_TTL_ONE,
  WINDOWS_TRACERT,
  LINUX_TRACEROUTE,
  NSLOOKUP_SAMPLE,
];

// RFC 1918 for the home router, RFC 5737 for everything beyond it.
const ALLOWED = ['192.168.1.1', '198.51.100.1', '203.0.113.80'];

describe('real-computer samples', () => {
  it('every address is valid and either the private router or a documentation address', () => {
    for (const sample of ALL) {
      const found = sample.match(/\b\d+\.\d+\.\d+\.\d+\b/g) ?? [];
      expect(found.length).toBeGreaterThan(0);
      for (const a of found) {
        expect(parseIPv4(a), a).not.toBeNull();
        expect(ALLOWED, a).toContain(a);
      }
    }
  });

  it('every sample names its system by its prompt and shows only read-only commands', () => {
    for (const s of [WINDOWS_PING_ROUTER, WINDOWS_TTL_ONE, WINDOWS_TRACERT]) {
      expect(s.startsWith('C:\\> ')).toBe(true);
    }
    for (const s of [
      LINUX_PING_ROUTER,
      LINUX_TTL_ONE,
      LINUX_TRACEROUTE,
      NSLOOKUP_SAMPLE,
    ]) {
      expect(s.startsWith('$ ')).toBe(true);
    }
    for (const s of ALL) {
      expect(s).not.toMatch(
        /ping -f|ping .*-l |ping .*-s |route (add|delete)|sudo|nmap|-t \d+ -c|flood/i,
      );
    }
  });

  it('uses the right TTL flag on each system', () => {
    expect(WINDOWS_TTL_ONE).toContain('ping -n 1 -i 1 example.com');
    expect(LINUX_TTL_ONE).toContain('ping -c 1 -t 1 example.com');
  });

  it('the commands go only to the home router or to example.com', () => {
    for (const s of ALL) {
      const commands = s
        .split('\n')
        .filter((l) => /^(C:\\> |\$ )/.test(l))
        .map((l) => l.replace(/^(C:\\> |\$ )/, ''));
      expect(commands.length).toBe(1);
      for (const c of commands) {
        expect(c).toMatch(/192\.168\.1\.1$|example\.com$/);
      }
    }
  });

  it('the failed-ping samples say a router answered, and name the router', () => {
    expect(WINDOWS_TTL_ONE).toContain(
      'Reply from 192.168.1.1: TTL expired in transit.',
    );
    expect(LINUX_TTL_ONE).toContain(
      'From 192.168.1.1 icmp_seq=1 Time to live exceeded',
    );
  });

  it('the traceroute samples have the same path and a silent row 3', () => {
    expect(WINDOWS_TRACERT).toMatch(/\* +\* +\* +Request timed out\./);
    expect(LINUX_TRACEROUTE).toContain(' 3  * * *');
    for (const a of ALLOWED.slice(0, 3)) {
      expect(WINDOWS_TRACERT).toContain(a);
      expect(LINUX_TRACEROUTE).toContain(a);
    }
  });
});
