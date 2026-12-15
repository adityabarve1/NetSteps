// Helpers shared by the router builder UI tests. Not imported by app code.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BuilderLab } from '@/labs/BuilderLab';
import { addDevices, cable, node, type User } from '@/labs/builderTestKit';
import type { Device, Network } from '@/netcore/network';

export function setup() {
  const changes: Network[] = [];
  render(
    <BuilderLab
      tasks={[]}
      palette={['pc', 'server', 'switch', 'router']}
      onChange={(n) => {
        changes.push(n);
      }}
    />,
  );
  const latest = () => changes.at(-1) ?? { devices: [], links: [] };
  const router = (): Device => {
    const found = latest().devices.find((d) => d.kind === 'router');
    if (found === undefined) throw new Error('no router yet');
    return found;
  };
  return { user: userEvent.setup(), latest, router };
}

/** PC1 and PC2 cabled to Router1, Router1 selected. */
export async function routerWithTwoPcs(user: User) {
  await addDevices(user, 'Add a computer', 2);
  await addDevices(user, 'Add a router');
  await cable(user, 'PC1', 'Router1');
  await cable(user, 'PC2', 'Router1');
  await user.click(node('Router1'));
}

export const iface = (name: RegExp) => screen.getByRole('group', { name });

export async function paste(user: User, box: HTMLElement, text: string) {
  await user.clear(box);
  await user.click(box);
  await user.paste(text);
}

export async function address(
  user: User,
  face: RegExp,
  ip: string,
  mask: string,
) {
  const group = within(iface(face));
  await paste(user, group.getByLabelText('IP address'), ip);
  await paste(user, group.getByLabelText('Subnet mask'), mask);
}

export const routes = () =>
  screen.getByRole('region', { name: 'Static routes' });
export const natBox = () =>
  screen.getByRole('region', { name: 'Network address translation' });
export const dhcpBox = () =>
  screen.getByRole('region', { name: 'DHCP server' });
