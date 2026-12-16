// Numbers that the lesson text shows, checked against the engine.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RouteTable } from './RouteTable';
import { WhenItGoesWrong } from './s6-wrong';
import { FollowingAPacket, TtlChecksumDeeper } from './s5-following';
import { TheRoutingTable } from './s3-table';
import { GatewayRevisited } from './s2-gateway';
import { LongestMatch } from './s4-longest';
import { lookupTable } from './logic';

const cells = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) => Array.from(r.querySelectorAll('th,td'), (c) => c.textContent));

describe('section 2: the gateway table', () => {
  it('says yes for the same network and no for the far one', () => {
    render(<GatewayRevisited />);
    const t = screen.getByRole('table');
    expect(cells(t)).toEqual([
      ['192.168.1.20', 'Yes', 'the destination itself'],
      ['192.168.2.10', 'No', 'the default gateway, 192.168.1.1'],
    ]);
  });
});

describe('section 3: the routing table of R1', () => {
  it('is the one the engine builds: two connected rows and one static row', () => {
    render(<TheRoutingTable />);
    const t = screen.getByRole('table');
    expect(cells(t)).toEqual([
      ['1', '10.0.0.0/30', 'connected', 'eth1', '0'],
      ['2', '192.168.1.0/24', 'connected', 'eth0', '0'],
      ['3', '192.168.2.0/24', '10.0.0.2', 'eth1', '1'],
    ]);
  });
});

describe('section 4: the worked longest-prefix table', () => {
  it('marks four rows as containing 10.1.2.77 and the /24 as the winner', () => {
    render(<LongestMatch />);
    const t = screen.getByRole('table');
    expect(cells(t).map((r) => [r[1], r.at(-1)])).toEqual([
      ['10.1.2.0/24', 'Yes: this row wins'],
      ['192.168.1.0/24', 'No'],
      ['192.168.2.0/24', 'No'],
      ['10.1.0.0/16', 'Yes'],
      ['10.0.0.0/8', 'Yes'],
      ['0.0.0.0/0', 'Yes'],
    ]);
  });
});

describe('section 5: the frames and the checksum numbers', () => {
  it('prints the three request frames of the engine', () => {
    const { container } = render(<FollowingAPacket />);
    const t = container.querySelector('table');
    if (t === null) throw new Error('no table');
    expect(cells(t)).toEqual([
      [
        '1',
        '00:00:5e:00:53:01',
        '00:00:5e:00:53:11',
        '192.168.1.10 to 192.168.2.10',
        '64',
      ],
      [
        '2',
        '00:00:5e:00:53:12',
        '00:00:5e:00:53:21',
        '192.168.1.10 to 192.168.2.10',
        '63',
      ],
      [
        '3',
        '00:00:5e:00:53:22',
        '00:00:5e:00:53:02',
        '192.168.1.10 to 192.168.2.10',
        '62',
      ],
    ]);
  });

  it('the Go deeper checksums are 0xB861, 0xB961 and 0xBA61, and the shortcut agrees', () => {
    render(<TtlChecksumDeeper />);
    expect(cells(screen.getByRole('table'))).toEqual([
      ['Leaving the sender', '64', '0xB861'],
      ['After router 1', '63', '0xB961'],
      ['After router 2', '62', '0xBA61'],
    ]);
    expect(screen.getByText(/it gives 0xB961, the same/)).toBeInTheDocument();
  });
});

describe('section 6: the failure table', () => {
  it('prints the exact lines of the practice terminal', () => {
    const { container } = render(<WhenItGoesWrong />);
    expect(container.querySelector('pre')?.textContent).toBe(
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=126',
    );
    const t = container.querySelector('table');
    if (t === null) throw new Error('no table');
    expect(cells(t).map((r) => r[1])).toEqual([
      'Reply from 192.168.1.1: Destination net unreachable.',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Request timed out.',
      'Reply from 10.0.0.2: TTL expired in transit.',
    ]);
  });
});

describe('RouteTable', () => {
  it('shows no match column unless asked, and never marks a winner unasked', () => {
    render(<RouteTable caption="x" rows={lookupTable(true)} />);
    expect(screen.queryByText('Contains it?')).toBeNull();
    expect(screen.queryByText(/this row wins/)).toBeNull();
  });
});
