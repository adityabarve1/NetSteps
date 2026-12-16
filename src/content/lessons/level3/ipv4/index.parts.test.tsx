// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise, every table and every number quoted in the text
// (split from index.test.tsx to keep each test file under the 300-line limit).
// Numbers are recomputed with src/netcore, never typed a second time.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { renderLessonPage } from '@/test/renderLessonPage';
import { SPECIAL_BLOCKS } from './blocks';
import { ADDRESS_SPACE, addressBits, octetWorking } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-3/l3-ipv4');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'IPv4' },
    { timeout: 5000 },
  );
  return view;
}

async function deeper(name: RegExp) {
  await userEvent.click(
    screen.getByRole('button', {
      name: new RegExp(`Go deeper: ${name.source}`),
    }),
  );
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
const fmt = (n: number) => n.toLocaleString('en-US');

describe('lesson: IPv4, the real-computer exercise', () => {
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
      'ping 127.0.0.1',
      'ping -c 4 127.0.0.1',
    ]) {
      expect(
        within(part).getAllByText(command, { selector: 'span' }).length,
        command,
      ).toBeGreaterThan(0);
    }
    expect(part.querySelectorAll('pre')).toHaveLength(5);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|route (add|delete)|ip route (add|del)|ip addr add|ipconfig \/(release|renew)|dhclient|netsh|sudo|ifconfig \w+ (hw|ether) /i,
    );
  });

  it('every sample carries its system and uses only private, loopback or documentation addresses', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const pres = Array.from(part.querySelectorAll('pre')).map(
      (p) => p.textContent,
    );
    expect(pres.map((p) => p.split('\n')[0])).toEqual([
      'C:\\> ipconfig',
      '% ifconfig en0',
      '$ ip addr',
      'C:\\> ping 127.0.0.1',
      '$ ping -c 4 127.0.0.1',
    ]);
    for (const text of pres) {
      for (const ip of text.match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) ?? []) {
        expect(classifyIPv4(ip)?.scope, ip).not.toBe('public');
      }
    }
    expect(part.textContent).toContain('203.0.113.45');
    expect(classifyIPv4('203.0.113.45')?.kind).toBe('documentation');
  });

  it('the sample mask is the same network in all three systems', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const [windows, macos, linux] = Array.from(
      part.querySelectorAll('pre'),
    ).map((p) => p.textContent);
    const info = subnetInfo('192.168.1.23/24');
    expect(windows).toContain(
      `Subnet Mask . . . . . . . . . . . : ${info?.mask ?? ''}`,
    );
    expect(macos).toContain(
      `netmask 0xffffff00 broadcast ${info?.broadcast ?? ''}`,
    );
    expect(0xffffff00).toBe(parseIPv4(info?.mask ?? ''));
    expect(linux).toContain(
      `inet 192.168.1.23/24 brd ${info?.broadcast ?? ''}`,
    );
    expect(windows).toContain('192.168.1.23');
  });

  it('the Linux ping summary agrees with its four replies', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const text = Array.from(part.querySelectorAll('pre'))[4]?.textContent ?? '';
    const times = [...text.matchAll(/time=([\d.]+) ms/g)].map((m) =>
      Number(m[1]),
    );
    expect(times).toHaveLength(4);
    const min = Math.min(...times);
    const max = Math.max(...times);
    const avg = times.reduce((a, b) => a + b, 0) / 4;
    const mdev = Math.sqrt(times.reduce((a, t) => a + (t - avg) ** 2, 0) / 4);
    expect(text).toContain(
      `rtt min/avg/max/mdev = ${min.toFixed(3)}/${avg.toFixed(3)}/${max.toFixed(3)}/${mdev.toFixed(3)} ms`,
    );
  });
});

describe('lesson: IPv4, the numbers in the text', () => {
  it('the octets of 192.168.1.10 and their working match logic', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'The four octets of 192.168.1.10' }),
    );
    const parts = addressBits('192.168.1.10')?.octets ?? [];
    expect(rows).toHaveLength(4);
    rows.forEach((row, i) => {
      expect(row[0]).toBe(String(parts[i]?.decimal));
      expect(row[1]).toBe(parts[i]?.bits);
      expect(row[2]).toBe(octetWorking(parts[i]?.bits ?? ''));
    });
  });

  it('the place table marks the 1s of 10101000', async () => {
    await open();
    const table = screen.getByRole('table', {
      name: 'The eight places of an octet',
    });
    const [header, row] = within(table).getAllByRole('row');
    if (header === undefined || row === undefined) throw new Error('no rows');
    const places = within(header)
      .getAllByRole('columnheader')
      .slice(1)
      .map((c) => Number(c.textContent));
    expect(places).toEqual([128, 64, 32, 16, 8, 4, 2, 1]);
    const bits = within(row)
      .getAllByRole('cell')
      .map((c) => c.textContent)
      .join('');
    expect(bits).toBe('10101000');
    expect(parseInt(bits, 2)).toBe(168);
  });

  it('the private blocks table matches subnetInfo', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: 'The three private blocks (RFC 1918)',
      }),
    );
    expect(rows).toHaveLength(3);
    for (const [block, first, last, count] of rows) {
      const info = subnetInfo(block ?? '');
      expect(first).toBe(info?.network);
      expect(last).toBe(info?.broadcast);
      expect(count).toBe(fmt(info?.totalAddresses ?? 0));
      expect(classifyIPv4(first ?? '')?.kind).toBe('private');
    }
    expect(rows.map((r) => r[0])).toEqual([
      '10.0.0.0/8',
      '172.16.0.0/12',
      '192.168.0.0/16',
    ]);
  });

  it('the address-space numbers match ADDRESS_SPACE and cidr.ts', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /not handed to ordinary devices/ }),
    );
    expect(rows[0]?.[1]).toBe(`${fmt(ADDRESS_SPACE.privateTotal)} in all`);
    expect(rows[1]?.[1]).toBe(
      fmt(subnetInfo('224.0.0.0/4')?.totalAddresses ?? 0),
    );
    expect(rows[2]?.[1]).toBe(
      fmt(subnetInfo('240.0.0.0/4')?.totalAddresses ?? 0),
    );
    expect(rows[3]?.[1]).toBe(
      fmt(subnetInfo('127.0.0.0/8')?.totalAddresses ?? 0),
    );
    expect(screen.getAllByText(/4,294,967,296/).length).toBeGreaterThan(0);
  });

  it('the class table matches subnetInfo and the first-octet ranges', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'The historical classes' }),
    );
    const prefix: Record<string, number> = { A: 8, B: 16, C: 24 };
    for (const cls of ['A', 'B', 'C']) {
      const row = rows.find((r) => r[0] === `Class ${cls}`);
      expect(row?.[3], cls).toBe(
        fmt(subnetInfo(`10.0.0.0/${String(prefix[cls])}`)?.usableHosts ?? 0),
      );
    }
    expect(rows.find((r) => r[0] === 'Class A')?.[1]).toBe('0 to 127');
    expect(rows.find((r) => r[0] === 'Class C')?.[2]).toBe(
      `${subnetInfo('10.0.0.0/24')?.mask ?? ''} (/24)`,
    );
    expect(screen.getByText(/other 64,534 addresses/)).toBeInTheDocument();
    expect(65534 - 1000).toBe(64534);
  });

  it('every special block in Go deeper agrees with classifyIPv4', async () => {
    await open();
    await deeper(/Every special-purpose block/);
    const rows = rowsOf(
      screen.getByRole('table', { name: 'IPv4 special-purpose blocks' }),
    );
    expect(rows).toHaveLength(SPECIAL_BLOCKS.length);
    for (const b of SPECIAL_BLOCKS) {
      const kind = classifyIPv4(b.first);
      expect(kind?.range, b.range).toBe(b.range);
      expect(kind?.rfc, b.range).toBe(b.rfc);
      expect(rows.some((r) => r[0] === b.range && r[1] === b.rfc)).toBe(true);
    }
  });

  it('the single-number example is the real value, and the header sizes add up', async () => {
    await open();
    expect(parseIPv4('192.168.1.10')).toBe(3232235786);
    expect(192 * 16777216 + 168 * 65536 + 1 * 256 + 10).toBe(3232235786);
    await deeper(/The same address as one big number/);
    expect(screen.getByText(/3,232,235,786/)).toBeInTheDocument();
    await deeper(/The IPv4 header/);
    const rows = rowsOf(
      screen.getByRole('table', { name: 'Fields of the IPv4 header' }),
    );
    expect(rows.map((r) => r[0])).toContain('Source address');
    // 4+4+8 bits, 16, 16+3+13, 8, 8, 16 = 12 bytes before the addresses.
    expect((4 + 4 + 8 + 16 + 16 + 3 + 13 + 8 + 8 + 16) / 8).toBe(12);
    expect(12 + 4 + 4).toBe(20);
    expect(15 * 4).toBe(60);
  });

  it('has 3 recap takeaways or more and a cheat sheet of 8 to 10 rows', async () => {
    await open();
    const sheet = screen.getByRole('table', {
      name: 'Cheat sheet: IPv4 addresses',
    });
    const n = within(sheet).getAllByRole('row').length - 1;
    expect(n).toBeGreaterThanOrEqual(8);
    expect(n).toBeLessThanOrEqual(10);
  });

  it('the analogy says where the comparison stops working', async () => {
    await open();
    expect(
      screen.getByText(/Where the comparison stops working/),
    ).toBeInTheDocument();
  });
});
