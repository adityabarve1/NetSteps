// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise, the tables and the numbers (split from
// index.test.tsx to keep each test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { formatMac, macForIndex } from '@/netcore/mac';
import { renderLessonPage } from '@/test/renderLessonPage';
import { ARP_FIELDS, arpFrameLayout } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-arp');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'ARP' },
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

describe('lesson: ARP, parts', () => {
  it('the real-computer exercise starts with the safety line and uses only safe commands', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    for (const command of ['arp -a', 'ip neigh', 'ipconfig']) {
      expect(
        within(part).getAllByText(command, { selector: 'span' }).length,
        command,
      ).toBeGreaterThan(0);
    }
    expect(part.querySelectorAll('pre')).toHaveLength(4);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
    );
  });

  it('the sample output is in the style of its system', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    const [windows, macos, linux, linuxArp] = Array.from(
      part.querySelectorAll('pre'),
    ).map((p) => p.textContent);
    // Windows lists the router as dynamic and four built-in static rows.
    expect(windows).toContain('00-00-5e-00-53-c8     dynamic');
    expect(windows?.match(/static/g)).toHaveLength(4);
    for (const row of [
      '192.168.1.255         ff-ff-ff-ff-ff-ff     static',
      '224.0.0.22            01-00-5e-00-00-16     static',
      '239.255.255.250       01-00-5e-7f-ff-fa     static',
      '255.255.255.255       ff-ff-ff-ff-ff-ff     static',
    ]) {
      expect(windows).toContain(row);
    }
    // macOS drops leading zeros.
    expect(macos).toContain('at 0:0:5e:0:53:c8 on en0 ifscope [ethernet]');
    expect(linux).toContain('lladdr 00:00:5e:00:53:c8 REACHABLE');
    expect(linuxArp).toContain('at 00:00:5e:00:53:c8 [ether] on enp3s0');
    // The same address in every style, from the shared formatter.
    expect(formatMac('00:00:5e:00:53:c8', 'windows-arp')).toBe(
      '00-00-5e-00-53-c8',
    );
    expect(formatMac('00:00:5e:00:53:c8', 'macos')).toBe('0:0:5e:0:53:c8');
    expect(formatMac('00:00:5e:00:53:c8', 'unix')).toBe('00:00:5e:00:53:c8');
  });

  it('the request table says broadcast, 0x0806 and a zero target MAC', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'What an ARP request says' }),
    );
    expect(rows).toHaveLength(7);
    const text = rows.map((r) => r.join(' | ')).join('\n');
    expect(text).toContain('FF-FF-FF-FF-FF-FF (everyone)');
    expect(text).toContain('0x0806');
    expect(text).toContain('00-00-00-00-00-00');
    expect(text).toContain(formatMac(macForIndex(1), 'windows'));
  });

  it('the 28-byte table and the 64-byte frame come from the logic', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(
      screen.getByRole('button', {
        name: /Go deeper: The 28-byte ARP message/,
      }),
    );
    const rows = rowsOf(
      screen.getByRole('table', { name: 'The 28-byte ARP message' }),
    );
    expect(rows).toHaveLength(ARP_FIELDS.length);
    expect(rows.map((r) => Number(r[1]))).toEqual([2, 2, 1, 1, 2, 6, 4, 6, 4]);
    expect(arpFrameLayout().total).toBe(64);
    expect(document.body.textContent).toContain('14 + 28 + 18 + 4 = 64');
  });

  it('the gateway example asks for the gateway, not the far computer', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /pings 203\.0\.113\.5/ }),
    );
    expect(rows).toHaveLength(4);
    expect(rows[1]?.[1]).toMatch(/ARP request for 192\.168\.1\.1/);
    expect(rows[2]?.[1]).toMatch(/still 203\.0\.113\.5/);
  });

  it('the cheat sheet has 8 to 10 rows', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /Cheat sheet: ARP/ }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.length).toBeLessThanOrEqual(10);
  });

  it('the recap agrees with the sections: broadcast, cache, gateway and NDP', async () => {
    await open();
    const recap = screen.getByRole('heading', { name: 'Recap' }).parentElement;
    expect(recap?.textContent).toMatch(/broadcast/);
    expect(recap?.textContent).toMatch(/cache/);
    expect(recap?.textContent).toMatch(/default gateway/);
    expect(recap?.textContent).toMatch(/NDP/);
  });
});
