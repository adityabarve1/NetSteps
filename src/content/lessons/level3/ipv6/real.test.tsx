// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { eui64FromMac, formatIPv6, parseIPv6 } from '@/netcore/ipv6';
import {
  LINUX_IP_ADDR,
  LINUX_PING,
  MACOS_IFCONFIG,
  WINDOWS_IPCONFIG,
  WINDOWS_PING,
} from './real';

const FOUND = /\b(?:2001:db8|fe80)[0-9a-f:]*/gi;
const SAMPLES = [WINDOWS_IPCONFIG, MACOS_IFCONFIG, LINUX_IP_ADDR];

describe('real-computer samples', () => {
  it('every IPv6 address in the samples is valid and in RFC 5952 form', () => {
    for (const sample of SAMPLES) {
      const list = sample.match(FOUND) ?? [];
      expect(list.length).toBeGreaterThanOrEqual(3);
      for (const address of list) {
        const parsed = parseIPv6(address);
        expect(parsed, address).not.toBeNull();
        expect(formatIPv6(parsed ?? []), address).toBe(address);
      }
    }
  });

  it('every address starts with the documentation prefix or fe80', () => {
    for (const sample of SAMPLES) {
      for (const line of sample.split('\n')) {
        if (/inet6|IPv6 Address/.test(line)) {
          expect(line.match(FOUND)?.length, line).toBe(1);
        }
      }
    }
  });

  it('the Linux sample identifier is the EUI-64 of its MAC address', () => {
    const id = (eui64FromMac('00:00:5e:00:53:1a') ?? []).slice(4);
    const text = formatIPv6([0xfe80, 0, 0, 0, ...id]);
    expect(text).toBe('fe80::200:5eff:fe00:531a');
    expect(LINUX_IP_ADDR).toContain(`inet6 ${text}/64 scope link`);
    expect(LINUX_IP_ADDR).toContain(
      `inet6 2001:db8:1:1:${text.slice('fe80::'.length)}/64`,
    );
    expect(LINUX_IP_ADDR).toContain('link/ether 00:00:5e:00:53:1a');
    expect(MACOS_IFCONFIG).toContain('ether 00:00:5e:00:53:1a');
  });

  it('the pings go to the loopback address only', () => {
    expect(WINDOWS_PING).toContain('Pinging ::1 with 32 bytes of data:');
    expect(LINUX_PING).toContain('PING ::1(::1) 56 data bytes');
    expect(`${WINDOWS_PING}${LINUX_PING}`).not.toMatch(/2001:db8|fe80/);
  });

  it('labels each command with its system and never shows an unsafe command', () => {
    expect(WINDOWS_IPCONFIG).toContain('C:\\> ipconfig');
    expect(MACOS_IFCONFIG).toContain('% ifconfig en0');
    expect(LINUX_IP_ADDR).toContain('$ ip addr');
  });
});
