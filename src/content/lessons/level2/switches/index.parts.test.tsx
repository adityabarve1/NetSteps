// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise, the tables and the numbers (split from
// index.test.tsx to keep each test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatMac, isLocallyAdministered } from '@/netcore/mac';
import { renderLessonPage } from '@/test/renderLessonPage';
import { frameTimeMicroseconds } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-switches');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Switches' },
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

describe('lesson: Switches, parts', () => {
  it('the real-computer exercise starts with the safety line and uses only safe commands', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    for (const command of ['ipconfig /all', 'ifconfig en0', 'ip link']) {
      expect(
        within(part).getAllByText(command, { selector: 'span' }).length,
        command,
      ).toBeGreaterThan(0);
    }
    expect(part.querySelectorAll('pre')).toHaveLength(3);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).toMatch(/unmanaged/);
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
    );
  });

  it('the sample output is in the style of its system, and the Wi-Fi address is a random one', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const [windows, macos, linux] = Array.from(
      part.querySelectorAll('pre'),
    ).map((p) => p.textContent);
    expect(windows).toContain(
      `Physical Address. . . . . . . . . : ${formatMac('00:00:5e:00:53:1a', 'windows')}`,
    );
    expect(windows).toContain(
      `Physical Address. . . . . . . . . : ${formatMac('da:a1:19:00:00:01', 'windows')}`,
    );
    expect(windows).toContain('Media disconnected');
    expect(macos).toContain(`ether ${formatMac('00:00:5e:00:53:1a', 'unix')}`);
    expect(linux).toContain(
      `link/ether ${formatMac('00:00:5e:00:53:1a', 'unix')} brd ff:ff:ff:ff:ff:ff`,
    );
    expect(linux).toContain(
      `link/ether ${formatMac('da:a1:19:00:00:01', 'unix')} brd ff:ff:ff:ff:ff:ff`,
    );
    // The loopback entry on Linux has the all-zero address, as in the real tool.
    expect(linux).toContain('link/loopback 00:00:00:00:00:00');
    expect(isLocallyAdministered('da:a1:19:00:00:01')).toBe(true);
    expect(isLocallyAdministered('00:00:5e:00:53:1a')).toBe(false);
  });

  it('the decision table lists forward, flood, flood and filter', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'What a switch does with a frame' }),
    );
    expect(rows.map((r) => r[1])).toEqual([
      'Forward',
      'Flood',
      'Flood',
      'Filter',
    ]);
    expect(rows[0]?.[2]).toBe('That one port only');
    expect(rows[3]?.[2]).toMatch(/^None/);
  });

  it('the store-and-forward numbers come from frameTimeMicroseconds', async () => {
    await open();
    const text = document.body.textContent;
    expect(frameTimeMicroseconds(1518, 1e9).toFixed(1)).toBe('12.1');
    expect(text).toContain('12,144 bits');
    expect(text).toContain('12.1 microseconds');
    expect(text).toContain(
      `${frameTimeMicroseconds(1518, 1e8).toFixed(1)} microseconds`,
    );
    expect(text).toContain('12.144 microseconds');
    expect(1518 * 8).toBe(12144);
  });

  it('the cheat sheet has 8 to 10 rows', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /Cheat sheet: switches/ }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.length).toBeLessThanOrEqual(10);
  });

  it('the recap agrees with the sections: 300 seconds and the three decisions', async () => {
    await open();
    const recap = screen.getByRole('heading', { name: 'Recap' }).parentElement;
    expect(recap?.textContent).toMatch(/300 seconds/);
    expect(recap?.textContent).toMatch(/forward to one port/i);
    expect(recap?.textContent).toMatch(/flood/i);
    expect(recap?.textContent).toMatch(/filter/i);
  });
});
