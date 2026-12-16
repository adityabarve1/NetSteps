// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  LINUX_IP_ADDR,
  MACOS_IFCONFIG,
  UNIX_TRACEROUTE,
  WINDOWS_IPCONFIG,
  WINDOWS_TRACERT,
} from './real';

const ALL = [
  WINDOWS_IPCONFIG,
  MACOS_IFCONFIG,
  LINUX_IP_ADDR,
  WINDOWS_TRACERT,
  UNIX_TRACEROUTE,
];

const OK = (a: string): boolean =>
  a.startsWith('192.168.1.') ||
  a.startsWith('198.51.100.') ||
  a.startsWith('203.0.113.') ||
  a === '255.255.255.0';

describe('real-computer samples', () => {
  it('every address is a valid private (RFC 1918) or documentation (RFC 5737) address', () => {
    for (const sample of ALL) {
      const found = sample.match(/\b\d+\.\d+\.\d+\.\d+\b/g) ?? [];
      expect(found.length).toBeGreaterThan(0);
      for (const a of found) {
        expect(parseIPv4(a), a).not.toBeNull();
        expect(OK(a), a).toBe(true);
      }
    }
  });

  it('the inside address is the same on all three systems and the first hop is the gateway', () => {
    expect(WINDOWS_IPCONFIG).toContain(
      'IPv4 Address. . . . . . . . . . . : 192.168.1.23',
    );
    expect(MACOS_IFCONFIG).toContain('inet 192.168.1.23 netmask 0xffffff00');
    expect(LINUX_IP_ADDR).toContain('inet 192.168.1.23/24');
    expect(WINDOWS_IPCONFIG).toContain(
      'Default Gateway . . . . . . . . . : 192.168.1.1',
    );
    expect(WINDOWS_TRACERT).toMatch(/\s1\s+.*192\.168\.1\.1/);
    expect(UNIX_TRACEROUTE).toMatch(/ 1 {2}192\.168\.1\.1 /);
  });

  it('labels each command with its system and shows only read-only commands', () => {
    expect(WINDOWS_IPCONFIG).toContain('C:\\> ipconfig');
    expect(MACOS_IFCONFIG).toContain('% ifconfig en0');
    expect(LINUX_IP_ADDR).toContain('$ ip addr');
    expect(WINDOWS_TRACERT).toContain('C:\\> tracert example.com');
    expect(UNIX_TRACEROUTE).toContain('$ traceroute example.com');
    for (const s of ALL) {
      expect(s).not.toMatch(
        /route (add|delete|change)|ip route (add|del)|ip addr add|sudo|flush|\/renew|\/release|dhclient/i,
      );
    }
  });
});
