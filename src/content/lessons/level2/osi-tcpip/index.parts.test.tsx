// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise and the tables (split from index.test.tsx to keep each
// test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderLessonPage } from '@/test/renderLessonPage';
import { OSI_LAYERS, osiToTcpIp } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-osi-tcpip');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'OSI and TCP/IP' },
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

describe('lesson: OSI and TCP/IP, parts', () => {
  it('the real-computer exercise starts with the safety line and shows each OS’s own command and output', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    for (const cmd of ['ipconfig /all', 'ifconfig en0', 'ip link']) {
      expect(within(part).getAllByText(cmd).length).toBeGreaterThan(0);
    }
    const samples = Array.from(part.querySelectorAll('pre')).map(
      (p) => p.textContent,
    );
    expect(samples).toHaveLength(3);
    expect(samples[0]).toContain(
      'Physical Address. . . . . . . . . : 00-00-5E',
    );
    expect(samples[1]).toContain('ether 00:00:5e');
    expect(samples[2]).toContain('link/ether 00:00:5e');
    expect(part.textContent).toMatch(/Windows \(an illustration/);
    expect(part.textContent).toMatch(/macOS \(an illustration/);
    expect(part.textContent).toMatch(/Linux \(an illustration/);
    expect(within(part).getByText('Network')).toBeInTheDocument();
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
    );
  });

  it('the layer table, mapping table and device table match the logic', async () => {
    await open();
    const layers = rowsOf(
      screen.getByRole('table', {
        name: /The seven OSI layers, top to bottom/,
      }),
    );
    expect(layers.map((r) => r[0])).toEqual([
      '7. Application',
      '6. Presentation',
      '5. Session',
      '4. Transport',
      '3. Network',
      '2. Data link',
      '1. Physical',
    ]);
    expect(layers.map((r) => r[2])).toEqual(OSI_LAYERS.map((l) => l.pdu));

    const mapping = rowsOf(
      screen.getByRole('table', { name: /map onto the TCP\/IP layers/ }),
    );
    expect(mapping.map((r) => r[1]?.toLowerCase())).toEqual(
      OSI_LAYERS.map((l) => osiToTcpIp(l.number)),
    );

    const devices = rowsOf(
      screen.getByRole('table', { name: /The highest layer each device/ }),
    );
    const at = (name: RegExp) =>
      devices.find((r) => name.test(r[0] ?? ''))?.[1];
    expect(at(/^A hub/)).toBe('Layer 1');
    expect(at(/^A switch$/)).toBe('Layer 2');
    expect(at(/^A router$/)).toBe('Layer 3, using layers 1 and 2 below it');
    expect(at(/^Your computer$/)).toBe('Layer 7, using every layer below it');
  });
});
