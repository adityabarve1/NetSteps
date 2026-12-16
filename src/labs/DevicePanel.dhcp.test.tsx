import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { BuilderLab } from '@/labs/BuilderLab';
import {
  addDevices,
  cable,
  configure,
  node,
  type User,
} from '@/labs/builderTestKit';
import type { Network } from '@/netcore/network';

function setup() {
  const changes: Network[] = [];
  render(
    <BuilderLab
      tasks={[]}
      palette={['pc', 'server', 'router']}
      onChange={(n) => {
        changes.push(n);
      }}
    />,
  );
  const latest = () => changes.at(-1) ?? { devices: [], links: [] };
  const device = (name: string) =>
    latest().devices.find((d) => d.name === name);
  return { user: userEvent.setup(), device };
}

const tickName = 'Obtain an address automatically (DHCP)';

async function paste(user: User, box: HTMLElement, text: string) {
  await user.clear(box);
  await user.click(box);
  await user.paste(text);
}

describe('obtain an address automatically', () => {
  it('mutes the static boxes while ticked, keeps their values and restores them', async () => {
    const { user, device } = setup();
    await addDevices(user, 'Add a computer');
    await configure(user, 'PC1', '192.168.1.10', '/24');
    const ip = screen.getByLabelText('IP address');
    const mask = screen.getByLabelText('Subnet mask');
    const gateway = screen.getByLabelText('Gateway (optional)');
    expect(ip).toBeEnabled();

    await user.click(screen.getByRole('checkbox', { name: tickName }));
    expect(device('PC1')?.dhcp).toBe(true);
    for (const box of [ip, mask, gateway]) expect(box).toBeDisabled();
    expect(ip).toHaveValue('192.168.1.10');
    expect(mask).toHaveValue('/24');

    await user.click(screen.getByRole('checkbox', { name: tickName }));
    expect(device('PC1')?.dhcp).toBeUndefined();
    for (const box of [ip, mask, gateway]) expect(box).toBeEnabled();
    expect(ip).toHaveValue('192.168.1.10');
    expect(device('PC1')?.ip).toBe('192.168.1.10');
  });

  it('says there is no address yet, then shows the lease after ipconfig /renew', async () => {
    const { user, device } = setup();
    await addDevices(user, 'Add a computer');
    await addDevices(user, 'Add a router');
    await cable(user, 'PC1', 'Router1');
    await user.click(node('Router1'));
    const eth0 = within(screen.getByRole('group', { name: /^eth0/ }));
    await paste(user, eth0.getByLabelText('IP address'), '192.168.1.1');
    await paste(user, eth0.getByLabelText('Subnet mask'), '/24');
    const server = within(screen.getByRole('region', { name: 'DHCP server' }));
    await user.click(server.getByRole('checkbox', { name: /Hand out/ }));
    await paste(user, server.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, server.getByLabelText('Pool end'), '192.168.1.199');
    expect(device('Router1')?.dhcpServer?.poolStart).toBe('192.168.1.100');

    await user.click(node('PC1'));
    await user.click(screen.getByRole('checkbox', { name: tickName }));
    expect(screen.getByText(/Address from DHCP: none yet/)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Open terminal' }));
    await user.click(screen.getByLabelText('Command line'));
    await user.paste('ipconfig /renew');
    await user.keyboard('{Enter}');
    expect(
      screen.getByText(
        'Address from DHCP: 192.168.1.100 from 192.168.1.1, 10 min left',
      ),
    ).toBeVisible();
  });

  it('is offered to computers and servers, not to routers or switches', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a server');
    expect(screen.getByRole('checkbox', { name: tickName })).toBeVisible();
    await addDevices(user, 'Add a router');
    expect(screen.queryByRole('checkbox', { name: tickName })).toBeNull();
  });
});

describe('the DHCP server section of a server', () => {
  it('is on servers only, uses the server own address and has no interface choice', async () => {
    const { user, device } = setup();
    await addDevices(user, 'Add a computer');
    expect(screen.queryByRole('region', { name: 'DHCP server' })).toBeNull();
    await addDevices(user, 'Add a server');
    await configure(user, 'Server1', '192.168.1.5', '/24');
    const box = within(screen.getByRole('region', { name: 'DHCP server' }));
    await user.click(box.getByRole('checkbox', { name: /Hand out/ }));
    expect(box.queryByLabelText(/Interface that hands/)).toBeNull();
    expect(device('Server1')?.dhcpServer).toBeUndefined();
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(device('Server1')?.dhcpServer).toEqual({
      poolStart: '192.168.1.100',
      poolEnd: '192.168.1.199',
      gateway: '192.168.1.5',
      dns: '192.168.1.5',
      leaseSeconds: 600,
    });
  });

  it('refuses a pool that includes the server own address', async () => {
    const { user, device } = setup();
    await addDevices(user, 'Add a server');
    await configure(user, 'Server1', '192.168.1.150', '/24');
    const box = within(screen.getByRole('region', { name: 'DHCP server' }));
    await user.click(box.getByRole('checkbox', { name: /Hand out/ }));
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.199');
    expect(box.getByText(/own address/)).toBeVisible();
    expect(device('Server1')?.dhcpServer).toBeUndefined();
  });

  it('has no axe violations with the section open', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a server');
    const box = within(screen.getByRole('region', { name: 'DHCP server' }));
    await user.click(box.getByRole('checkbox', { name: /Hand out/ }));
    await user.click(screen.getByRole('checkbox', { name: tickName }));
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
