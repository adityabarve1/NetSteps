// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise and the tables (split from index.test.tsx to keep each
// test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  formatMac,
  isBroadcast,
  isLocallyAdministered,
  isMulticast,
  macToBits,
  parseMac,
} from '@/netcore/mac';
import { renderLessonPage } from '@/test/renderLessonPage';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-ethernet-and-mac-addresses');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Ethernet and MAC addresses' },
    { timeout: 5000 },
  );
  return view;
}

const rowsOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) => [
      within(r).getByRole('rowheader').textContent,
      ...within(r)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ]);

describe('lesson: Ethernet and MAC addresses, parts', () => {
  it('the real-computer exercise starts with the safety line and uses only safe commands', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    for (const command of [
      'getmac',
      'ipconfig /all',
      'ifconfig en0',
      'ip link',
    ]) {
      expect(
        within(part).getAllByText(command, { selector: 'span' }).length,
        command,
      ).toBeGreaterThan(0);
    }
    expect(part.querySelectorAll('pre')).toHaveLength(4);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).toMatch(/random MAC address/);
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
    );
  });

  it('every address in the sample output is a documentation address in the style of its system', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const [getmac, ipconfig, macos, linux] = Array.from(
      part.querySelectorAll('pre'),
    ).map((p) => p.textContent);
    expect(getmac).toContain(formatMac('00:00:5e:00:53:1a', 'windows'));
    expect(ipconfig).toContain(
      `Physical Address. . . . . . . . . : ${formatMac('00:00:5e:00:53:1a', 'windows')}`,
    );
    expect(macos).toContain(`ether ${formatMac('00:00:5e:00:53:1a', 'unix')}`);
    expect(linux).toContain(
      `link/ether ${formatMac('00:00:5e:00:53:1a', 'unix')} brd ff:ff:ff:ff:ff:ff`,
    );
    // The loopback entry on Linux has the all-zero address, as in the real tool.
    expect(linux).toContain('link/loopback 00:00:00:00:00:00');
  });

  it('the writing-styles table matches formatMac', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /How systems write/ }),
    );
    const mac = '00:00:5e:00:53:01';
    const shown = (system: string, where: string) =>
      rows.find((r) => r[0] === system && r[1] === where)?.[2];
    expect(shown('Windows', 'getmac and ipconfig /all')).toMatch(
      new RegExp(`^${formatMac(mac, 'windows')} `),
    );
    expect(shown('Windows', 'arp -a')).toMatch(
      new RegExp(`^${formatMac(mac, 'windows-arp')} `),
    );
    expect(shown('Linux', 'ip link')).toMatch(
      new RegExp(`^${formatMac(mac, 'unix')} `),
    );
    expect(shown('macOS', 'ifconfig en0')).toMatch(
      new RegExp(`^${formatMac(mac, 'unix')} `),
    );
    expect(shown('macOS', 'arp -a')).toMatch(
      new RegExp(`^${formatMac(mac, 'macos')} `),
    );
    expect(
      shown('Network equipment, Cisco style', 'Switch and router screens'),
    ).toMatch(new RegExp(`^${formatMac(mac, 'cisco')} `));
  });

  it('the flag-bit table matches the mac helpers', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /first octet of four addresses/ }),
    );
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      const [address, bits, ig, ul, meaning] = row;
      const mac = parseMac(address ?? '');
      expect(mac, String(address)).not.toBeNull();
      if (mac === null) continue;
      expect(bits).toBe(macToBits(mac).slice(0, 8));
      expect(ig).toBe(isMulticast(mac) ? '1' : '0');
      expect(ul).toBe(isLocallyAdministered(mac) ? '1' : '0');
      if (isBroadcast(mac)) expect(meaning).toMatch(/^Broadcast/);
      else if (isMulticast(mac)) expect(meaning).toMatch(/^Multicast/);
      else if (isLocallyAdministered(mac)) expect(meaning).toMatch(/software/);
      else expect(meaning).toMatch(/maker/);
    }
  });

  it('the frame table sums to the sizes the lesson quotes', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'The fields of an Ethernet frame' }),
    );
    const size = (name: RegExp) => rows.find((r) => name.test(r[0] ?? ''))?.[1];
    expect(size(/^Destination MAC$/)).toBe('6 bytes');
    expect(size(/^Source MAC$/)).toBe('6 bytes');
    expect(size(/^Type$/)).toBe('2 bytes');
    expect(size(/^Data/)).toBe('46 to 1500 bytes');
    expect(size(/^FCS$/)).toBe('4 bytes');
    expect(6 + 6 + 2 + 46 + 4).toBe(64);
    expect(6 + 6 + 2 + 1500 + 4).toBe(1518);
    expect(14 + 100 + 4).toBe(118);
    expect(screen.getByText(/14 \+ 46 \+ 4 = 64 bytes/)).toBeInTheDocument();
    expect(
      screen.getByText(/14 \+ 1500 \+ 4 = 1518 bytes/),
    ).toBeInTheDocument();
    expect(screen.getByText(/14 \+ 100 \+ 4 = 118 bytes/)).toBeInTheDocument();
  });

  it('the cheat sheet has 8 to 10 rows', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /Cheat sheet: Ethernet/ }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.length).toBeLessThanOrEqual(10);
  });
});
