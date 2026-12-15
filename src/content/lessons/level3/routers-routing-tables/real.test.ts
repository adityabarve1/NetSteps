// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  LINUX_IP_ROUTE,
  MACOS_NETSTAT,
  UNIX_PING_GATEWAY,
  WINDOWS_PING_GATEWAY,
  WINDOWS_ROUTE_PRINT,
} from './real';

const ALL = [
  WINDOWS_ROUTE_PRINT,
  LINUX_IP_ROUTE,
  MACOS_NETSTAT,
  WINDOWS_PING_GATEWAY,
  UNIX_PING_GATEWAY,
];

describe('real-computer samples', () => {
  it('every address is a valid private (RFC 1918) address', () => {
    for (const sample of ALL) {
      const found = sample.match(/\b\d+\.\d+\.\d+\.\d+\b/g) ?? [];
      expect(found.length).toBeGreaterThan(0);
      for (const a of found) {
        const n = parseIPv4(a);
        expect(n, a).not.toBeNull();
        if (
          a === '0.0.0.0' ||
          a === '255.255.255.0' ||
          a === '255.255.255.255'
        ) {
          continue;
        }
        expect(a.startsWith('192.168.1.'), a).toBe(true);
      }
    }
  });

  it('the default row and the own-network row agree on every system', () => {
    expect(WINDOWS_ROUTE_PRINT).toMatch(
      /0\.0\.0\.0\s+0\.0\.0\.0\s+192\.168\.1\.1\s+192\.168\.1\.23/,
    );
    expect(WINDOWS_ROUTE_PRINT).toMatch(
      /192\.168\.1\.0\s+255\.255\.255\.0\s+On-link/,
    );
    expect(LINUX_IP_ROUTE).toContain('default via 192.168.1.1');
    expect(LINUX_IP_ROUTE).toContain(
      '192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.23',
    );
    expect(MACOS_NETSTAT).toMatch(/default\s+192\.168\.1\.1/);
    expect(MACOS_NETSTAT).toMatch(/192\.168\.1\.0\/24\s+link#/);
  });

  it('pings go only to the router address, with its TTL', () => {
    expect(WINDOWS_PING_GATEWAY).toContain('ping 192.168.1.1');
    expect(UNIX_PING_GATEWAY).toContain('ping -c 4 192.168.1.1');
    expect(UNIX_PING_GATEWAY.match(/ttl=64/g)).toHaveLength(4);
    expect(WINDOWS_PING_GATEWAY.match(/TTL=64/g)).toHaveLength(4);
  });

  it('labels each command with its system and shows only read-only commands', () => {
    expect(WINDOWS_ROUTE_PRINT).toContain('C:\\> route print');
    expect(LINUX_IP_ROUTE).toContain('$ ip route');
    expect(MACOS_NETSTAT).toContain('% netstat -rn');
    for (const s of ALL) {
      expect(s).not.toMatch(
        /route (add|delete|change)|ip route (add|del)|sudo|flush/i,
      );
    }
  });
});
