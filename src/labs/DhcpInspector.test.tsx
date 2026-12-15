import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { DhcpInspector } from '@/labs/DhcpInspector';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';
import { advanceLan, dhcpAcquire } from '@/netcore/dhcpEngine';
import { fixtureA, patchDevice } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

const show = (lan: LanState, net: Network = dhcpFixture()) =>
  render(<DhcpInspector net={net} lan={lan} />);

const leased = () => dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;

describe('DhcpInspector', () => {
  it('says no address yet and no leases before anyone asked', () => {
    show(emptyLanState());
    expect(screen.getByText('PC1: no address yet')).toBeVisible();
    expect(screen.getByText('PC2: no address yet')).toBeVisible();
    expect(
      screen.getByText('Empty. R1 has not leased an address yet.'),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'R1 has leased 0 addresses. 0 of 2 clients hold an address.',
    );
  });

  it('shows the lease table of the server and the line of the client', () => {
    show(leased());
    const t = screen.getByRole('table', { name: 'R1 DHCP leases' });
    const row = within(t).getAllByRole('row')[1];
    if (row === undefined) throw new Error('no row');
    expect(row.textContent).toContain('00-00-5E-00-53-01');
    expect(row.textContent).toContain('192.168.1.100');
    expect(row.textContent).toContain('10 min left');
    expect(
      screen.getByText(
        'PC1: 192.168.1.100 from 192.168.1.1, renews in 5 min 0 s',
      ),
    ).toBeVisible();
    expect(screen.getByText('PC2: no address yet')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'R1 has leased 1 address. 1 of 2 clients hold an address.',
    );
  });

  it('shows the renewal: the lease is still there after its first lifetime', () => {
    const net = dhcpFixture();
    show(advanceLan(net, leased(), 900));
    expect(screen.getByText(/^PC1: 192\.168\.1\.100 from/)).toBeVisible();
  });

  it('drops the lease when the server cannot be reached for a whole lease', () => {
    const net = dhcpFixture();
    const cut: Network = {
      ...net,
      links: net.links.filter((l) => l.id !== 'r1~sw1'),
    };
    show(advanceLan(cut, leased(), 600), cut);
    expect(
      screen.getByText(
        /^PC1: no DHCP answer, using the link-local address 169\.254\./,
      ),
    ).toBeVisible();
    expect(
      screen.getByText('Empty. R1 has not leased an address yet.'),
    ).toBeVisible();
  });

  it('says when the lease ends if the server stopped answering', () => {
    const net = dhcpFixture();
    const cut: Network = {
      ...net,
      links: net.links.filter((l) => l.id !== 'r1~sw1'),
    };
    show(advanceLan(cut, leased(), 400), cut);
    expect(
      screen.getByText(
        'PC1: 192.168.1.100 from 192.168.1.1, lease ends in 3 min 20 s',
      ),
    ).toBeVisible();
  });

  it('does not list a binding that has run out', () => {
    show({ ...leased(), now: 601 });
    expect(
      screen.getByText('Empty. R1 has not leased an address yet.'),
    ).toBeVisible();
  });

  it('renders nothing without servers or DHCP clients', () => {
    const { container } = show(emptyLanState(), fixtureA());
    expect(container).toBeEmptyDOMElement();
  });

  it('lists a client even when no server exists', () => {
    const net = patchDevice(dhcpFixture(), 'r1', { dhcpServer: undefined });
    show(emptyLanState(), net);
    expect(screen.getByText('PC1: no address yet')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('survives a broken state', () => {
    expect(() =>
      show({ now: Number.NaN } as unknown as LanState),
    ).not.toThrow();
  });

  it('has no axe violations', async () => {
    const { container } = show(leased());
    expect(await axe(container)).toHaveNoViolations();
  });
});
