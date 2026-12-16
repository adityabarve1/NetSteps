// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise, every table and every number quoted in the text
// (split from index.test.tsx to keep each test file under the 300-line limit).
// Numbers are recomputed with src/netcore, never typed a second time.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { renderLessonPage } from '@/test/renderLessonPage';

async function open() {
  const view = renderLessonPage('/learn/level-3/l3-subnetting-cidr');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Subnetting and CIDR' },
    { timeout: 5000 },
  );
  return view;
}

describe('lesson: Subnetting, the real-computer exercise', () => {
  it('starts with the safety line and uses only safe commands', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    for (const command of [
      'ipconfig',
      'ifconfig en0',
      'ip addr',
      'route print',
      'netstat -rn',
      'ip route',
    ]) {
      expect(
        within(part).getAllByText(command, { selector: 'span' }).length,
        command,
      ).toBeGreaterThan(0);
    }
    expect(part.querySelectorAll('pre')).toHaveLength(6);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|route (add|delete)|ip route (add|del)|ip addr add|ipconfig \/(release|renew)|dhclient|netsh|sudo|ifconfig \w+ (hw|ether) /i,
    );
  });

  it('every sample carries its system and uses only private addresses', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const pres = Array.from(part.querySelectorAll('pre')).map(
      (p) => p.textContent,
    );
    expect(pres.map((p) => p.split('\n')[0])).toEqual([
      'C:\\> ipconfig',
      '% ifconfig en0',
      '$ ip addr',
      'C:\\> route print',
      '% netstat -rn',
      '$ ip route',
    ]);
    for (const text of pres) {
      for (const ip of text.match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) ?? []) {
        expect(classifyIPv4(ip)?.scope, ip).not.toBe('public');
      }
    }
  });

  it('all six samples describe the same network, 192.168.1.0/24', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const [win, mac, linux, winRoute, macRoute, linuxRoute] = Array.from(
      part.querySelectorAll('pre'),
    ).map((p) => p.textContent);
    const info = subnetInfo('192.168.1.23/24');
    expect(info?.network).toBe('192.168.1.0');
    expect(win).toContain(
      `Subnet Mask . . . . . . . . . . . : ${info?.mask ?? ''}`,
    );
    expect(mac).toContain(
      `netmask 0xffffff00 broadcast ${info?.broadcast ?? ''}`,
    );
    expect(0xffffff00).toBe(parseIPv4(info?.mask ?? ''));
    expect(0xfffffff0).toBe(parseIPv4('255.255.255.240'));
    expect(linux).toContain(
      `inet 192.168.1.23/24 brd ${info?.broadcast ?? ''}`,
    );
    expect(winRoute).toContain(
      `${info?.network ?? ''}    ${info?.mask ?? ''}         On-link`,
    );
    expect(macRoute).toMatch(/^192\.168\.1\s+link#/m);
    expect(linuxRoute).toContain(`${info?.network ?? ''}/24 dev eth0`);
    for (const text of [win, winRoute, macRoute, linuxRoute]) {
      expect(text).toContain('192.168.1.1');
    }
    expect(subnetInfo('192.168.1.1/24')?.network).toBe(info?.network);
  });

  it('the text about the sample network matches cidr.ts', async () => {
    await open();
    const info = subnetInfo('192.168.1.23/24');
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(part.textContent).toContain(
      `the network address is ${info?.network ?? ''}`,
    );
    expect(part.textContent).toContain(
      `broadcast address is ${info?.broadcast ?? ''}`,
    );
    expect(part.textContent).toContain(
      `from ${info?.firstHost ?? ''} to ${info?.lastHost ?? ''}`,
    );
    expect(subnetInfo('10.0.0.0/28')?.mask).toBe('255.255.255.240');
  });
});
