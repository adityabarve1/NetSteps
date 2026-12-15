import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { LanInspector } from '@/labs/LanInspector';
import { emptyLanState, type LanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

const net = (): Network => ({
  devices: [
    { id: 's1', kind: 'switch', name: 'Switch1', x: 0, y: 0 },
    {
      id: 'p1',
      kind: 'pc',
      name: 'PC1',
      ip: '192.168.1.1',
      mac: '00:00:5e:00:53:01',
      x: 0,
      y: 0,
    },
    {
      id: 'p2',
      kind: 'pc',
      name: 'PC2',
      ip: '192.168.1.2',
      mac: '00:00:5e:00:53:02',
      x: 0,
      y: 0,
    },
  ],
  links: [
    { id: 'l1', a: 'p1', b: 's1', bPort: 1 },
    { id: 'l2', a: 'p2', b: 's1', bPort: 2 },
  ],
});

const learned = (): LanState => ({
  now: 65,
  macTables: {
    s1: [
      { mac: '00:00:5e:00:53:01', port: 1, learnedAt: 60 },
      { mac: '00:00:5e:00:53:02', port: 2, learnedAt: 61 },
    ],
  },
  arpCaches: {
    p1: [{ ip: '192.168.1.2', mac: '00:00:5e:00:53:02', learnedAt: 62 }],
  },
  natTables: {},
  dhcpClients: {},
  dhcpBindings: {},
  dhcpFallback: {},
});

const all = { macTables: true, arpCaches: true, clock: true };

function setup(lan: LanState, show = all) {
  const onWait = vi.fn();
  const onClear = vi.fn();
  const view = render(
    <LanInspector
      net={net()}
      lan={lan}
      show={show}
      onWait={onWait}
      onClear={onClear}
    />,
  );
  return {
    onWait,
    onClear,
    container: view.container,
    user: userEvent.setup(),
  };
}

describe('LanInspector', () => {
  it('shows an empty switch table with a friendly line', () => {
    setup(emptyLanState());
    expect(
      screen.getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeVisible();
  });

  it('lists MAC table rows with port, MAC, cable target and age', () => {
    setup(learned());
    const table = screen.getByRole('table', {
      name: 'Switch1 MAC address table',
    });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    const first = within(rows.at(1) ?? document.body)
      .getAllByRole('cell')
      .map((c) => c.textContent);
    expect(first).toEqual(['1', '00-00-5E-00-53-01', 'PC1', '5']);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Port', 'MAC address', 'Cable goes to', 'Age (s)']);
  });

  it('lists an ARP cache per computer', () => {
    setup(learned());
    const table = screen.getByRole('table', { name: 'PC1 ARP cache' });
    expect(within(table).getByText(/192\.168\.1\.2/)).toBeVisible();
    expect(within(table).getByText(/00-00-5E-00-53-02/)).toBeVisible();
    expect(
      screen.getByText('Empty. PC2 has not asked anyone yet.'),
    ).toBeVisible();
  });

  it('shows the clock as minutes and seconds', () => {
    setup(learned());
    expect(screen.getByText('Time in this lab: 1 min 05 s')).toBeVisible();
  });

  it('hides tables and clock that are not asked for', () => {
    setup(learned(), { macTables: true, arpCaches: false, clock: false });
    expect(screen.queryByRole('table', { name: 'PC1 ARP cache' })).toBeNull();
    expect(screen.queryByText(/Time in this lab/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Wait 1 minute' })).toBeNull();
    expect(
      screen.getByRole('table', { name: 'Switch1 MAC address table' }),
    ).toBeVisible();
  });

  it('does not show expired rows', () => {
    setup({ ...learned(), now: 400 });
    expect(
      screen.getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeVisible();
  });

  it('summarises in a status line', () => {
    setup(learned());
    expect(screen.getByRole('status')).toHaveTextContent(
      'Switch1 now knows 2 addresses.',
    );
  });

  it('calls back for waiting and clearing, by keyboard too', async () => {
    const { user, onWait, onClear } = setup(learned());
    await user.click(screen.getByRole('button', { name: 'Wait 1 minute' }));
    await user.click(screen.getByRole('button', { name: 'Wait 5 minutes' }));
    expect(onWait.mock.calls).toEqual([[60], [300]]);
    screen.getByRole('button', { name: 'Clear all tables' }).focus();
    await user.keyboard('{Enter}');
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('survives a broken state', () => {
    setup({ now: Number.NaN } as unknown as LanState);
    expect(screen.getByText('Time in this lab: 0 min 00 s')).toBeVisible();
  });

  it('has no axe violations', async () => {
    const { container } = setup(learned());
    expect(await axe(container)).toHaveNoViolations();
  });
});
