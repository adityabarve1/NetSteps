// More checks on the lesson rendered through the REAL lesson page: the
// real-computer exercise and the tables (split from index.test.tsx to keep each
// test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { encapsulate } from '@/netcore/encapsulation';
import { renderLessonPage } from '@/test/renderLessonPage';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-encapsulation');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Encapsulation and headers' },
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

describe('lesson: Encapsulation and headers, parts', () => {
  it('the real-computer exercise starts with the safety line and uses only the browser tools', async () => {
    await open();
    const part = screen.getByRole('region', { name: 'On your own computer' });
    expect(
      part.textContent.startsWith(
        'On your own computerOnly do this on your own device and network.',
      ),
    ).toBe(true);
    expect(
      within(part).getByText(/^Network$/, { selector: 'strong' }),
    ).toBeInTheDocument();
    expect(within(part).getAllByText(/example\.com/).length).toBeGreaterThan(0);
    expect(part.querySelectorAll('pre')).toHaveLength(1);
    expect(part.textContent).toMatch(/an illustration/);
    expect(part.textContent).toMatch(
      /do not see the TCP, IP or Ethernet headers/i,
    );
    expect(part.textContent).not.toMatch(
      /localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
    );
  });

  it('the overhead table matches the size model', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: /How much of the frame is not your message/,
      }),
    );
    const cases = [
      [1, 'udp'],
      [100, 'tcp'],
      [1460, 'tcp'],
    ] as const;
    expect(rows).toHaveLength(3);
    cases.forEach(([bytes, t], i) => {
      const link = encapsulate(bytes, t)[3];
      const row = rows[i];
      expect(row?.[1]).toBe(`${String(link?.totalBytes)} bytes`);
      const pct =
        (((link?.totalBytes ?? 0) - bytes) / (link?.totalBytes ?? 1)) * 100;
      expect(row?.[3]).toBe(`${pct.toFixed(1)}%`);
      expect(row?.[2]).toBe(
        (link?.paddingBytes ?? 0) > 0
          ? `${String(link?.paddingBytes)} bytes of padding`
          : 'none',
      );
    });
  });

  it('the header table sums to the numbers the lesson quotes', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /The headers in this lesson/ }),
    );
    const size = (name: RegExp) => rows.find((r) => name.test(r[0] ?? ''))?.[2];
    expect(size(/^Ethernet header$/)).toBe('14 bytes');
    expect(size(/^IPv4 header$/)).toMatch(/^20 bytes/);
    expect(size(/^TCP header$/)).toMatch(/^20 bytes/);
    expect(size(/^UDP header$/)).toBe('8 bytes');
    expect(size(/FCS/)).toMatch(/^4 bytes/);
  });
});
