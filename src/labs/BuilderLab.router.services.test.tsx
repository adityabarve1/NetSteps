import { screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { addDevices, cable, node } from '@/labs/builderTestKit';
import {
  address,
  dhcpBox,
  iface,
  natBox,
  paste,
  routerWithTwoPcs,
  setup,
} from '@/labs/routerUiTestKit';

describe('network address translation and ping replies', () => {
  it('needs two cabled interfaces', async () => {
    const { user, router } = setup();
    await addDevices(user, 'Add a computer');
    await addDevices(user, 'Add a router');
    await cable(user, 'PC1', 'Router1');
    await user.click(node('Router1'));
    const box = within(natBox());
    const tick = box.getByRole('checkbox', { name: /Translate private/ });
    await user.click(tick);
    expect(tick).not.toBeChecked();
    const message = box.getByText(/needs two cabled interfaces/);
    expect(tick.getAttribute('aria-describedby')).toBe(message.id);
    expect(router().nat).toBeUndefined();
  });

  it('turns on with the first two cabled interfaces and lets the learner switch sides', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(natBox());
    await user.click(box.getByRole('checkbox', { name: /Translate private/ }));
    expect(router().nat).toEqual({ insidePort: 1, outsidePort: 2 });
    // Picking the port the other side uses swaps the two sides.
    await user.selectOptions(box.getByLabelText('Inside interface'), '2');
    expect(router().nat).toEqual({ insidePort: 2, outsidePort: 1 });
    expect(box.getByLabelText('Inside interface')).toHaveValue('2');
    expect(box.getByLabelText('Outside interface')).toHaveValue('1');
    expect(box.queryByText(/must be different/)).toBeNull();
    await user.selectOptions(box.getByLabelText('Outside interface'), '2');
    expect(router().nat).toEqual({ insidePort: 1, outsidePort: 2 });
    // Only cabled interfaces can be picked.
    const options = within(box.getByLabelText('Inside interface')).getAllByRole(
      'option',
    );
    expect(options.map((o) => o.getAttribute('value'))).toEqual(['1', '2']);
  });

  it('turns off again', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(natBox());
    const tick = box.getByRole('checkbox', { name: /Translate private/ });
    await user.click(tick);
    await user.click(tick);
    expect(router().nat).toBeUndefined();
    expect(box.queryByLabelText('Inside interface')).toBeNull();
  });

  it('replies to ping by default and can be told to stay quiet', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const tick = screen.getByRole('checkbox', {
      name: 'Reply to ping and traceroute',
    });
    expect(tick).toBeChecked();
    await user.click(tick);
    expect(router().icmp).toBe(false);
    await user.click(tick);
    expect(router().icmp).toBe(true);
  });
});

describe('the DHCP server on a router', () => {
  it('explains what is missing, then accepts a valid pool', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(dhcpBox());
    const tick = box.getByRole('checkbox', { name: /Hand out addresses/ });
    await user.click(tick);
    expect(tick).toBeChecked();
    expect(router().dhcpServer).toBeUndefined();
    expect(box.getByText(/Give that port an IP address/)).toBeVisible();
    expect(tick.getAttribute('aria-describedby')).toBeTruthy();

    await user.click(tick);
    expect(router().dhcpServer).toBeUndefined();
    await address(user, /^eth0/, '192.168.1.1', '/24');
    await user.click(tick);
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    expect(box.getByText(/pool end is not a valid address/)).toBeVisible();
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(router().dhcpServer).toEqual({
      port: 1,
      poolStart: '192.168.1.100',
      poolEnd: '192.168.1.199',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      leaseSeconds: 600,
    });
    expect(box.getByText(/The DHCP server is on/)).toBeVisible();
  });

  it('turns on when the port address is set after the pool was typed', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    const box = within(dhcpBox());
    await user.click(box.getByRole('checkbox', { name: /Hand out addresses/ }));
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(router().dhcpServer).toBeUndefined();
    expect(box.getByText(/Give that port an IP address/)).toBeVisible();
    await address(user, /^eth0/, '192.168.1.1', '/24');
    expect(box.getByText(/The DHCP server is on/)).toBeVisible();
    expect(router().dhcpServer).toMatchObject({
      port: 1,
      poolStart: '192.168.1.100',
      poolEnd: '192.168.1.199',
    });
    // Taking the address away again switches it off, as the panel says.
    await paste(user, within(iface(/^eth0/)).getByLabelText('IP address'), '');
    expect(box.getByText(/stays off/)).toBeVisible();
    expect(router().dhcpServer).toBeUndefined();
  });

  it('keeps the interface the setting uses listed after its cable is pulled', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    await address(user, /^eth1/, '192.168.2.1', '/24');
    const box = within(dhcpBox());
    await user.click(box.getByRole('checkbox', { name: /Hand out addresses/ }));
    await user.selectOptions(
      box.getByLabelText('Interface that hands them out'),
      '2',
    );
    await paste(user, box.getByLabelText('Pool start'), '192.168.2.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.2.199');
    expect(router().dhcpServer?.port).toBe(2);
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to PC2' }),
    );
    const select = within(dhcpBox()).getByLabelText(
      'Interface that hands them out',
    );
    expect(select).toHaveValue('2');
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.getAttribute('value')),
    ).toEqual(['1', '2']);
    await user.selectOptions(select, '1');
    expect(select).toHaveValue('1');
  });

  it('switches the server off again while the settings are wrong', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    const box = within(dhcpBox());
    await user.click(box.getByRole('checkbox', { name: /Hand out addresses/ }));
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(router().dhcpServer).toBeDefined();
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.50');
    expect(box.getByText(/must not be above the pool end/)).toBeVisible();
    expect(router().dhcpServer).toBeUndefined();
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(router().dhcpServer).toBeDefined();
    await paste(user, box.getByLabelText('Lease length (seconds)'), '5');
    expect(router().dhcpServer).toBeUndefined();
    expect(box.getByText(/from 60 to 604800/)).toBeVisible();
  });

  it('refuses a pool outside the interface subnet', async () => {
    const { user, router } = setup();
    await routerWithTwoPcs(user);
    await address(user, /^eth0/, '192.168.1.1', '/24');
    const box = within(dhcpBox());
    await user.click(box.getByRole('checkbox', { name: /Hand out addresses/ }));
    await paste(user, box.getByLabelText('Pool start'), '10.0.0.100');
    await paste(user, box.getByLabelText('Pool end'), '10.0.0.199');
    expect(box.getByText(/inside the subnet/)).toBeVisible();
    expect(router().dhcpServer).toBeUndefined();
  });
});

describe('accessibility', () => {
  it('has no axe violations with a router selected', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('gives every control a name and puts every control in the tab order', async () => {
    const { user } = setup();
    await routerWithTwoPcs(user);
    const panel = screen.getByRole('region', {
      name: 'Router settings for Router1',
    });
    const controls = Array.from(
      panel.querySelectorAll<HTMLElement>('input, select, button'),
    );
    expect(controls.length).toBeGreaterThan(10);
    for (const el of controls) {
      expect(el.tabIndex).toBeGreaterThanOrEqual(0);
      const named =
        (el instanceof HTMLButtonElement && el.textContent !== '') ||
        ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) &&
          (el.labels?.length ?? 0) > 0);
      expect(named).toBe(true);
    }
    // Tab from the first control in the router card: every one is reached, in reading order.
    controls[0]?.focus();
    for (const expected of controls) {
      expect(document.activeElement).toBe(expected);
      await user.tab();
    }
  });
});
