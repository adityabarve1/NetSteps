// The numbers and tables quoted in the lesson text, checked against src/netcore
// through the REAL lesson page (split from index.parts.test.tsx for file size).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { aggregate, splitSubnet, subnetInfo } from '@/netcore/cidr';
import { parseMask } from '@/netcore/ipv4';
import { renderLessonPage } from '@/test/renderLessonPage';
import { andWalk, sameNetwork } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-3/l3-subnetting-cidr');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Subnetting and CIDR' },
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

describe('lesson: Subnetting, the numbers in the text', () => {
  it('section 1 table matches andWalk', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: 'The address 192.168.10.77 seen through the mask 255.255.255.192',
      }),
    );
    const w = andWalk('192.168.10.77', '192.168.10.77', 26);
    expect(rows).toEqual([
      ['Address', w?.aBits, '192.168.10.77'],
      ['Mask', w?.maskBits, '255.255.255.192'],
      ['Address AND mask', w?.aNetwork, '192.168.10.64'],
    ]);
    expect(subnetInfo('192.168.10.77/26')?.mask).toBe('255.255.255.192');
    expect(64 + 13).toBe(77);
    expect(0b01001101 & 0b11000000).toBe(64);
  });

  it('the prefix table matches cidr.ts', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', { name: 'Common prefix lengths' }),
    );
    expect(rows.map((r) => r[0])).toEqual([
      '/8',
      '/16',
      '/24',
      '/25',
      '/26',
      '/27',
      '/28',
      '/29',
      '/30',
    ]);
    for (const [prefix, mask, hostBits, total, usable] of rows) {
      const info = subnetInfo(`10.0.0.0${prefix ?? ''}`);
      expect(mask).toBe(info?.mask);
      expect(hostBits).toBe(String(info?.hostBits));
      expect(total).toBe(fmt(info?.totalAddresses ?? 0));
      expect(usable).toBe(fmt(info?.usableHosts ?? 0));
    }
    expect(
      [24, 25, 26, 27, 28, 29, 30].map(
        (p) => subnetInfo(`10.0.0.0/${String(p)}`)?.usableHosts,
      ),
    ).toEqual([254, 126, 62, 30, 14, 6, 2]);
  });

  it('the special-address table is the /26 block of 192.168.10.77', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: /^The addresses of the subnet 192\.168\.10\.64\/26/,
      }),
    );
    const info = subnetInfo('192.168.10.77/26');
    expect(rows.map((r) => r[1])).toEqual([
      info?.network,
      info?.firstHost,
      info?.lastHost,
      info?.broadcast,
    ]);
    expect(rows.map((r) => r[1])).toEqual([
      '192.168.10.64',
      '192.168.10.65',
      '192.168.10.126',
      '192.168.10.127',
    ]);
    expect(info?.usableHosts).toBe(62);
    expect(screen.getByText(/= 64 addresses/)).toBeInTheDocument();
  });

  it('the four /26 subnets and the block-size walk-through are right', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: '192.168.1.0/24 split into four /26 subnets',
      }),
    );
    const blocks = splitSubnet('192.168.1.0/24', 26) ?? [];
    expect(rows.map((r) => r[1])).toEqual(blocks);
    expect(rows.map((r) => r[1])).toEqual([
      '192.168.1.0/26',
      '192.168.1.64/26',
      '192.168.1.128/26',
      '192.168.1.192/26',
    ]);
    rows.forEach((r, i) => {
      const info = subnetInfo(blocks[i] ?? '');
      expect([r[2], r[3], r[4]]).toEqual([
        info?.firstHost,
        info?.lastHost,
        info?.broadcast,
      ]);
    });
    const text = document.body.textContent;
    expect(text).toContain('256 − 192 = 64');
    expect(text).toContain('256 − 240 = 16');
    expect(text).toContain('the broadcast address is 192.168.10.127');
    expect(text).toContain('The network address is 172.16.32.0');
    expect(text).toContain('the broadcast address is 172.16.47.255');
    expect(subnetInfo('172.16.45.200/20')?.lastHost).toBe('172.16.47.254');
    expect(text).toContain('so the four together hold 248 instead of the 254');
    expect(4 * 62).toBe(248);
  });

  it('the split formula table matches splitSubnet and subnetInfo', async () => {
    await open();
    await deeper(/How many subnets and how many hosts/);
    const rows = rowsOf(
      screen.getByRole('table', { name: 'Splitting 192.168.1.0/24 further' }),
    );
    expect(rows).toEqual([
      ['/25', '2', '126'],
      ['/26', '4', '62'],
      ['/27', '8', '30'],
      ['/28', '16', '14'],
    ]);
    for (const [prefix, subnets, hosts] of rows) {
      expect(subnets).toBe(
        String(
          splitSubnet('192.168.1.0/24', Number((prefix ?? '').slice(1)))
            ?.length,
        ),
      );
      expect(hosts).toBe(
        String(subnetInfo(`192.168.1.0${prefix ?? ''}`)?.usableHosts),
      );
    }
  });

  it('the same-network table agrees with sameNetwork', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: 'What the PC 192.168.1.10 does for three destinations',
      }),
    );
    expect(rows.map((r) => r[2])).toEqual(['Yes', 'No', 'No']);
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 24)).toBe(true);
    expect(sameNetwork('192.168.1.10', '192.168.2.5', 24)).toBe(false);
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 25)).toBe(false);
    expect(rows.map((r) => r[1])).toEqual(['/24', '/24', '/25']);
  });

  it('the aggregation table matches aggregate and the alignment claims hold', async () => {
    await open();
    const rows = rowsOf(
      screen.getByRole('table', {
        name: 'Which networks can be joined into one',
      }),
    );
    expect(rows.map((r) => [r[1], r[2]])).toEqual([
      ['192.168.0.0/22', 'Yes'],
      ['192.168.0.0/23', 'Yes'],
      ['192.168.1.0/24, 192.168.2.0/24', 'No'],
      ['192.168.0.0/24, 192.168.3.0/24', 'No'],
    ]);
    expect(subnetInfo('192.168.0.0/22')?.totalAddresses).toBe(4 * 256);
    expect(aggregate(['192.168.1.0/24', '192.168.2.0/24'])).toHaveLength(2);
    expect(subnetInfo('192.168.0.0/22')?.broadcast).toBe('192.168.3.255');
  });

  it('the myths hold: /23 addresses, the /25 split and masks that are not allowed', async () => {
    await open();
    const info = subnetInfo('192.168.0.0/23');
    expect(info?.broadcast).toBe('192.168.1.255');
    expect(info?.firstHost).toBe('192.168.0.1');
    // .0.255 and .1.0 lie between the first and last host, so they are hosts.
    expect(subnetInfo('192.168.0.255/23')?.network).toBe('192.168.0.0');
    expect(subnetInfo('192.168.1.0/23')?.network).toBe('192.168.0.0');
    expect(subnetInfo('192.168.1.10/25')?.broadcast).toBe('192.168.1.127');
    expect(subnetInfo('10.0.0.0/8')?.totalAddresses).toBe(16777216);
    expect(parseMask('255.0.255.0')).toBeNull();
    expect(screen.getByText(/16,777,216 addresses/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /ordinary hosts, and the broadcast address is 192\.168\.1\.255/,
      ),
    ).toBeInTheDocument();
  });

  it('the wildcard of /26 and the /31 text are right', async () => {
    await open();
    await deeper(/Wildcard masks/);
    expect(
      screen.getByText(/the wildcard mask is 0\.0\.0\.63/),
    ).toBeInTheDocument();
    expect(subnetInfo('192.168.10.64/26')?.wildcard).toBe('0.0.0.63');
    expect(subnetInfo('10.0.0.0/31')?.usableHosts).toBe(2);
    expect(subnetInfo('10.0.0.0/32')?.usableHosts).toBe(1);
    expect(subnetInfo('10.0.0.0/30')?.totalAddresses).toBe(4);
  });

  it('has a cheat sheet of 8 to 10 rows and an analogy with its limit', async () => {
    await open();
    const sheet = screen.getByRole('table', {
      name: 'Cheat sheet: subnets and CIDR',
    });
    const n = within(sheet).getAllByRole('row').length - 1;
    expect(n).toBeGreaterThanOrEqual(8);
    expect(n).toBeLessThanOrEqual(10);
    expect(
      screen.getByText(/Where the comparison stops working/),
    ).toBeInTheDocument();
  });
});
