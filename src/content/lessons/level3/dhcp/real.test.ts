// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  LINUX_IP_ADDR,
  LINUX_IP_ROUTE,
  MACOS_IFCONFIG,
  WINDOWS_IPCONFIG_ALL,
} from './real';

const ALL = [
  WINDOWS_IPCONFIG_ALL,
  MACOS_IFCONFIG,
  LINUX_IP_ADDR,
  LINUX_IP_ROUTE,
];

const OK = (a: string): boolean =>
  a.startsWith('192.168.1.') || a === '255.255.255.0';

describe('real-computer samples', () => {
  it('every address is a valid private (RFC 1918) address', () => {
    for (const sample of ALL) {
      const found = sample.match(/\b\d+\.\d+\.\d+\.\d+\b/g) ?? [];
      expect(found.length).toBeGreaterThan(0);
      for (const a of found) {
        expect(parseIPv4(a), a).not.toBeNull();
        expect(OK(a), a).toBe(true);
      }
    }
  });

  it('the address is the same on all three systems', () => {
    expect(WINDOWS_IPCONFIG_ALL).toContain('192.168.1.23(Preferred)');
    expect(MACOS_IFCONFIG).toContain('inet 192.168.1.23 netmask 0xffffff00');
    expect(LINUX_IP_ADDR).toContain('inet 192.168.1.23/24');
    expect(LINUX_IP_ROUTE).toContain('src 192.168.1.23');
  });

  it('the Windows sample has the DHCP block and a 24 hour lease', () => {
    for (const label of [
      'DHCP Enabled. . . . . . . . . . . : Yes',
      'Lease Obtained.',
      'Lease Expires .',
      'DHCP Server . . . . . . . . . . . : 192.168.1.1',
      'DNS Servers . . . . . . . . . . . : 192.168.1.1',
    ]) {
      expect(WINDOWS_IPCONFIG_ALL).toContain(label);
    }
    expect(WINDOWS_IPCONFIG_ALL).toContain('December 16, 2026 8:01:12 AM');
    expect(WINDOWS_IPCONFIG_ALL).toContain('December 17, 2026 8:01:12 AM');
  });

  it('the Linux sample has dynamic and a valid_lft below a 24 hour lease', () => {
    expect(LINUX_IP_ADDR).toContain('scope global dynamic');
    const left = Number(/valid_lft (\d+)sec/.exec(LINUX_IP_ADDR)?.[1]);
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThanOrEqual(86400);
    expect(LINUX_IP_ROUTE).toContain('proto dhcp');
  });

  it('labels each command with its system and shows only read-only commands', () => {
    expect(WINDOWS_IPCONFIG_ALL).toContain('C:\\> ipconfig /all');
    expect(MACOS_IFCONFIG).toContain('% ifconfig en0');
    expect(LINUX_IP_ADDR).toContain('$ ip addr');
    expect(LINUX_IP_ROUTE).toContain('$ ip route');
    for (const s of ALL) {
      expect(s).not.toMatch(
        /route (add|delete|change)|ip route (add|del)|ip addr add|sudo|flush|\/renew|\/release|dhclient/i,
      );
    }
  });
});
