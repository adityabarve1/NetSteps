import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { addDevices, cable, node } from '@/labs/builderTestKit';
import {
  address,
  iface,
  paste,
  routerWithTwoPcs,
  routes,
  setup,
} from '@/labs/routerUiTestKit';
import { buildRoutingTable } from '@/netcore/routing';

describe('a router on the canvas', () => {
  it('shows eth0 and eth1 at its cable ends and one fieldset per interface', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    expect(screen.getAllByText('eth0')).toHaveLength(1);
    expect(screen.getAllByText('eth1')).toHaveLength(1);
    expect(screen.queryByText('eth2')).toBeNull();
    expect(iface(/^eth0, cabled to PC1$/)).toBeVisible();
    expect(iface(/^eth1, cabled to PC2$/)).toBeVisible();
    expect(screen.queryAllByRole('group', { name: /^eth\d/ })).toHaveLength(2);
  });

  it('tells a screen reader which port a computer is plugged into', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    expect(
      screen.getByRole('button', { name: /^PC2, computer.*port 2 on Router1/ }),
    ).toBeVisible();
  });

  it('has no Open terminal button for a router', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    expect(screen.queryByRole('button', { name: 'Open terminal' })).toBeNull();
    await user.click(node('PC1'));
    expect(screen.getByRole('button', { name: 'Open terminal' })).toBeVisible();
  });

  it('refuses a fifth cable with a message', async () => {
    const { user, latest } = setup();
    await addDevices(user, 'Add a router');
    await addDevices(user, 'Add a computer', 5);
    for (const name of ['PC1', 'PC2', 'PC3', 'PC4']) {
      await cable(user, name, 'Router1');
    }
    await cable(user, 'PC5', 'Router1');
    expect(
      screen.getByText('A router in this builder has 4 ports.'),
    ).toBeVisible();
    expect(latest().links).toHaveLength(4);
  });
});

describe('interface settings', () => {
  it('sets an address and a mask on eth0', async () => {
    const { user, latest, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    const face = router().interfaces?.find((i) => i.port === 1);
    expect(face?.ip).toBe('192.168.1.1');
    expect(face?.mask).toBe('/24');
    const table = buildRoutingTable(latest(), router().id);
    expect(table.routes).toHaveLength(1);
  });

  it('shows the same inline error as a computer for a bad mask, and installs nothing', async () => {
    const { user, latest, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '255.255.0');
    const mask = within(iface(/^eth0/)).getByLabelText('Subnet mask');
    expect(mask).toHaveAttribute('aria-invalid', 'true');
    const hint = screen.getByText(/not a valid subnet mask yet/);
    expect(mask.getAttribute('aria-describedby')).toContain(hint.id);
    expect(buildRoutingTable(latest(), router().id).routes).toHaveLength(0);
  });

  it('shows the MAC of the interface in the Windows style, read only', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    const group = within(iface(/^eth0/));
    expect(group.getByText(/^MAC address 00-00-5E-00-53-0\d$/)).toBeVisible();
    expect(group.queryByLabelText(/MAC/)).toBeNull();
  });

  it('keeps an interface and its address when the cable is pulled', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to PC1' }),
    );
    expect(iface(/^eth0, not cabled$/)).toBeVisible();
    expect(router().interfaces?.find((i) => i.port === 1)?.ip).toBe(
      '192.168.1.1',
    );
  });
});

describe('static routes', () => {
  it('adds a route that can be installed and lists it as installed', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    const box = within(routes());
    await paste(user, box.getByLabelText('Destination network'), '10.1.0.0');
    await paste(user, box.getByLabelText('Route mask'), '/16');
    await paste(user, box.getByLabelText('Next hop'), '192.168.1.254');
    await user.click(box.getByRole('button', { name: 'Add route' }));
    expect(router().routes).toHaveLength(1);
    expect(box.getByText('Installed')).toBeVisible();
    // The boxes are emptied for the next route.
    expect(box.getByLabelText('Destination network')).toHaveValue('');
  });

  it('lists a route whose next hop is on no connected network as not installed, with the reason', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    const box = within(routes());
    await paste(user, box.getByLabelText('Destination network'), '10.1.0.0');
    await paste(user, box.getByLabelText('Route mask'), '/16');
    await paste(user, box.getByLabelText('Next hop'), '172.16.0.9');
    await user.click(box.getByRole('button', { name: 'Add route' }));
    expect(router().routes).toHaveLength(1);
    expect(
      box.getByText(
        'Not installed. Next hop 172.16.0.9 is not on a network this router is connected to',
      ),
    ).toBeVisible();
  });

  it('refuses a route with host bits, with an error tied to the button', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(routes());
    await paste(user, box.getByLabelText('Destination network'), '10.1.0.5');
    await paste(user, box.getByLabelText('Route mask'), '/16');
    await paste(user, box.getByLabelText('Next hop'), '192.168.1.254');
    const add = box.getByRole('button', { name: 'Add route' });
    await user.click(add);
    expect(router().routes ?? []).toHaveLength(0);
    const error = box.getByText(/host bits set/);
    expect(add.getAttribute('aria-describedby')).toBe(error.id);
    expect(
      box
        .getByLabelText('Destination network')
        .getAttribute('aria-describedby'),
    ).toContain(error.id);
  });

  it('refuses a bad metric and an empty form', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(routes());
    await user.click(box.getByRole('button', { name: 'Add route' }));
    expect(box.getByText(/not a valid IPv4 address/)).toBeVisible();
    await paste(user, box.getByLabelText('Destination network'), '10.1.0.0');
    await paste(user, box.getByLabelText('Route mask'), '/16');
    await paste(user, box.getByLabelText('Next hop'), '192.168.1.254');
    await paste(user, box.getByLabelText('Metric (optional)'), '12x');
    await user.click(box.getByRole('button', { name: 'Add route' }));
    expect(router().routes ?? []).toHaveLength(0);
    expect(box.getAllByText(/metric must be a whole number/).length).toBe(1);
  });

  it('removes a route', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(routes());
    await paste(user, box.getByLabelText('Destination network'), '10.1.0.0');
    await paste(user, box.getByLabelText('Route mask'), '/16');
    await paste(user, box.getByLabelText('Next hop'), '192.168.1.254');
    await user.click(box.getByRole('button', { name: 'Add route' }));
    await user.click(
      box.getByRole('button', { name: 'Remove route to 10.1.0.0 /16' }),
    );
    expect(router().routes).toHaveLength(0);
    expect(box.getByText('No static routes yet.')).toBeVisible();
  });
});
