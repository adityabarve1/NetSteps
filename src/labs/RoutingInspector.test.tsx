import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { RoutingInspector } from '@/labs/RoutingInspector';
import { fixtureA, patchDevice } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

const show = (net: Network) =>
  render(<RoutingInspector net={net} lan={emptyLanState()} />);

const table = (name: string) =>
  screen.getByRole('table', { name: `${name} routing table` });

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((c) => c.textContent);

describe('RoutingInspector', () => {
  it('shows the three routes of R1 in display order', () => {
    show(fixtureA());
    const rows = within(table('R1')).getAllByRole('row').slice(1);
    expect(rows.map(cells)).toEqual([
      ['10.0.0.0/30', 'directly connected', 'eth1', 'connected', '0'],
      ['192.168.1.0/24', 'directly connected', 'eth0', 'connected', '0'],
      ['192.168.2.0/24', '10.0.0.2', 'eth1', 'static', '1'],
    ]);
    expect(
      within(table('R1'))
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Network',
      'Next hop',
      'Exit interface',
      'How it got here',
      'Metric',
    ]);
  });

  it('has one table per router and a status line', () => {
    show(fixtureA());
    expect(table('R2')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'R1 has 3 routes. R2 has 3 routes.',
    );
  });

  it('gives every cell a column name for the phone card layout', () => {
    show(fixtureA());
    const row = within(table('R1')).getAllByRole('row')[1];
    if (row === undefined) throw new Error('no row');
    const labels = within(row)
      .getAllByRole('cell')
      .map((c) => c.getAttribute('data-label'));
    expect(labels).toEqual([
      'Network',
      'Next hop',
      'Exit interface',
      'How it got here',
      'Metric',
    ]);
  });

  it('drops the routes of a cable that is gone and lists the static route as not installed', () => {
    const net = fixtureA();
    const cut: Network = {
      ...net,
      links: net.links.filter((l) => l.id !== 'r1~r2'),
    };
    show(cut);
    const rows = within(table('R1')).getAllByRole('row').slice(1);
    expect(rows.map(cells)).toEqual([
      ['192.168.1.0/24', 'directly connected', 'eth0', 'connected', '0'],
    ]);
    expect(screen.getByText('Not installed on R1:')).toBeVisible();
    expect(
      screen.getByText(
        /192\.168\.2\.0 \/24 via 10\.0\.0\.2: Next hop 10\.0\.0\.2 is not on a network/,
      ),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('R1 has 1 route.');
  });

  it('says what to do when a router has no connected networks', () => {
    const net = patchDevice(fixtureA(), 'r1', { routes: [] });
    const bare: Network = { ...net, links: [] };
    show(bare);
    expect(
      screen.getAllByText(
        'Empty. R1 has no connected networks yet. Give an interface an address and cable it.',
      )[0],
    ).toBeVisible();
    expect(
      screen.queryByRole('table', { name: 'R1 routing table' }),
    ).toBeNull();
  });

  it('renders nothing for a network without routers', () => {
    const { container } = show({ devices: [], links: [] });
    expect(container).toBeEmptyDOMElement();
  });

  it('survives a router with junk settings', () => {
    const net = patchDevice(fixtureA(), 'r1', {
      routes: [null, 5, { id: 1 }] as never,
      interfaces: 'junk' as never,
    });
    expect(() => show(net)).not.toThrow();
  });

  it('has no axe violations', async () => {
    const { container } = show(fixtureA());
    expect(await axe(container)).toHaveNoViolations();
  });
});
