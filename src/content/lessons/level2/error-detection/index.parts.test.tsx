// More checks on the lesson rendered through the REAL lesson page: every
// number the text quotes is recomputed with the maths in src/netcore, and the
// lesson has no real-computer part (split from index.test.tsx to keep each
// test file under the 300-line limit).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  checkParity,
  crc32,
  crcCodeword,
  crcRemainder,
  flipBit,
  internetChecksum,
  parityBit,
} from '@/netcore/checksum';
import { renderLessonPage } from '@/test/renderLessonPage';

async function open() {
  const view = renderLessonPage('/learn/level-2/l2-error-detection');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Error detection: parity, checksum, CRC' },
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

const hex = (n: number, width = 4) =>
  n.toString(16).toUpperCase().padStart(width, '0');

describe('lesson: Error detection, parts', () => {
  it('has no real-computer part, and says where error counting shows up instead', async () => {
    await open();
    expect(
      screen.queryByRole('region', { name: 'On your own computer' }),
    ).toBeNull();
    expect(screen.queryByText('On your own computer')).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Where error counting shows up' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/CRC errors/)).toBeInTheDocument();
  });

  it('the parity table agrees with checkParity for every row', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /The word 10110010 \(even parity\)/ }),
    );
    expect(rows).toHaveLength(4);
    expect(parityBit('1011001', 'even')).toBe(0);
    const flipsOf = (what: string | null | undefined) =>
      (what ?? '').match(/\d/g)?.map(Number) ?? [];
    for (const [what, received, ones, verdict] of rows) {
      const word = flipsOf(what).reduce((w, i) => flipBit(w, i), '10110010');
      expect(received, String(what)).toBe(word);
      const count = word.split('1').length - 1;
      expect(ones).toBe(
        `${String(count)} (${count % 2 === 0 ? 'even' : 'odd'})`,
      );
      if (checkParity(word, 'even')) {
        expect(verdict).toMatch(/^Looks fine/);
      } else {
        expect(verdict).toBe('Error found');
      }
    }
  });

  it('the odd-parity example uses the right bit', async () => {
    await open();
    expect(parityBit('1011001', 'odd')).toBe(1);
    expect(screen.getByText('10110011')).toBeInTheDocument();
  });

  it('the RFC 1071 example and the swapped-words table match internetChecksum', async () => {
    await open();
    const rfc = [0x00, 0x01, 0xf2, 0x03, 0xf4, 0xf5, 0xf6, 0xf7];
    expect(internetChecksum(rfc)).toBe(0x220d);
    expect(screen.getByText(/ddf0 \+ 2 = ddf2/)).toBeInTheDocument();
    expect(
      screen.getByText(/220d\s+flip every bit of ddf2/),
    ).toBeInTheDocument();
    expect(screen.getByText('0x220D')).toBeInTheDocument();
    const rows = rowsOf(
      screen.getByRole('table', { name: /Two orders of the same words/ }),
    );
    expect(rows).toEqual([
      ['0001 then f203', 'f204', `0x${hex(internetChecksum([0, 1, 0xf2, 3]))}`],
      ['f203 then 0001', 'f204', `0x${hex(internetChecksum([0xf2, 3, 0, 1]))}`],
    ]);
  });

  it('the IPv4 header example in Go deeper matches internetChecksum', async () => {
    const user = userEvent.setup();
    await open();
    const header = [
      0x45, 0x00, 0x00, 0x73, 0x00, 0x00, 0x40, 0x00, 0x40, 0x11, 0x00, 0x00,
      0xc0, 0xa8, 0x00, 0x01, 0xc0, 0xa8, 0x00, 0xc7,
    ];
    const sum = internetChecksum(header);
    expect(sum).toBe(0xb861);
    const filled = [...header];
    filled[10] = 0xb8;
    filled[11] = 0x61;
    expect(internetChecksum(filled)).toBe(0);
    await user.click(
      screen.getByRole('button', {
        name: /Go deeper: A real IPv4 header and its checksum 0xB861/,
      }),
    );
    expect(screen.getAllByText(/0xB861/).length).toBeGreaterThan(0);
    expect(screen.getByText(/add up to 2479c/)).toBeInTheDocument();
    expect(screen.getByText(/479c \+ 2 = 479e/)).toBeInTheDocument();
    expect(
      screen.getByText(/sum is 2fffd, which folds to ffff/),
    ).toBeInTheDocument();
  });

  it('the hand example and the simulation numbers match crcRemainder', async () => {
    await open();
    expect(crcRemainder('1001', '1011')).toBe('110');
    expect(crcCodeword('1001', '1011')).toBe('1001110');
    expect(screen.getByText(/0000110\s+remainder: 110/)).toBeInTheDocument();
    expect(crcRemainder('11010011101100', '1011')).toBe('100');
    expect(screen.getAllByText('1001110').length).toBeGreaterThan(0);
  });

  it('the CRC-32 check value in Go deeper is the real one', async () => {
    const user = userEvent.setup();
    await open();
    const ascii = Array.from('123456789', (c) => c.charCodeAt(0));
    expect(crc32(ascii)).toBe(0xcbf43926);
    await user.click(
      screen.getByRole('button', { name: /Go deeper: CRC-32: the generator/ }),
    );
    expect(screen.getAllByText(/0xCBF43926/).length).toBeGreaterThan(0);
  });

  it('the Hamming example in Go deeper is right', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(
      screen.getByRole('button', { name: /Go deeper: Hamming codes/ }),
    );
    // Positions 1 to 7 are p1 p2 d1 p4 d2 d3 d4, with even parity per group.
    const at = (w: string, ...p: number[]) =>
      p.reduce((s, i) => s + Number(w.charAt(i - 1)), 0) % 2;
    const sent = '0110011';
    expect([
      at(sent, 1, 3, 5, 7),
      at(sent, 2, 3, 6, 7),
      at(sent, 4, 5, 6, 7),
    ]).toEqual([0, 0, 0]);
    expect(
      sent.charAt(2) + sent.charAt(4) + sent.charAt(5) + sent.charAt(6),
    ).toBe('1011');
    const got = flipBit(sent, 5);
    expect(got).toBe('0110001');
    expect([
      at(got, 1, 3, 5, 7),
      at(got, 2, 3, 6, 7),
      at(got, 4, 5, 6, 7),
    ]).toEqual([0, 1, 1]);
    expect(screen.getByText('0110011')).toBeInTheDocument();
    expect(screen.getByText('0110001')).toBeInTheDocument();
  });

  it('the cheat sheet has 8 to 10 rows and its numbers are right', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: /Cheat sheet: error detection/ }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.length).toBeLessThanOrEqual(10);
    const example = (term: string) => rows.find((r) => r[0] === term)?.[2];
    expect(example('Internet checksum')).toContain(
      `0x${hex(internetChecksum([0, 1, 0xf2, 3, 0xf4, 0xf5, 0xf6, 0xf7]))}`,
    );
    expect(example('CRC')).toContain(crcRemainder('11010011101100', '1011'));
    expect(example('Where used')).toContain(
      `0x${hex(crc32(Array.from('123456789', (c) => c.charCodeAt(0))), 8)}`,
    );
  });

  it('the 7-apart claim holds for the 11 pairs of a 16-bit message', () => {
    // The text says that two flips 7 places apart (or 14) slip past 1011.
    const msg = '1011001011100101';
    const missed: [number, number][] = [];
    for (let i = 0; i < 16; i += 1) {
      for (let j = i + 1; j < 16; j += 1) {
        const bad = flipBit(flipBit(msg, i), j);
        if (crcRemainder(bad, '1011') === crcRemainder(msg, '1011')) {
          missed.push([i, j]);
        }
      }
    }
    expect(missed).toHaveLength(11);
    expect(missed.every(([i, j]) => (j - i) % 7 === 0)).toBe(true);
  });
});
