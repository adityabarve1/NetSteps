import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { BuilderLab } from '@/labs/BuilderLab';
import { node, tabTo, type User } from '@/labs/builderTestKit';
import type { LabTask } from '@/labs/labTasks';
import { canReach } from '@/labs/labTasksRouting';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';
import { fixtureA, fixtureB } from '@/netcore/ipEngine.fixtures';
import type { Network } from '@/netcore/network';

const PALETTE = ['pc', 'switch', 'router'] as const;

const panels = {
  clock: true,
  routingTables: true,
  natTables: true,
  dhcpLeases: true,
};

function mount(
  initial: Network,
  lanPanels: Parameters<typeof BuilderLab>[0]['lanPanels'] = panels,
  tasks: LabTask[] = [],
) {
  const user = userEvent.setup();
  const view = render(
    <BuilderLab
      initial={initial}
      tasks={tasks}
      palette={[...PALETTE]}
      lanPanels={lanPanels}
    />,
  );
  return { user, container: view.container };
}

async function run(user: User, device: string, command: string) {
  await user.click(node(device));
  const open = screen.queryByRole('button', { name: 'Open terminal' });
  if (open !== null) await user.click(open);
  await user.click(screen.getByLabelText('Command line'));
  await user.paste(command);
  await user.keyboard('{Enter}');
}

const wait = (user: User, label: string) =>
  user.click(screen.getByRole('button', { name: label }));

const rowsOf = (name: string) =>
  within(screen.getByRole('table', { name })).getAllByRole('row').slice(1);

describe('BuilderLab without the new flags', () => {
  it('renders no routing, NAT or DHCP inspector', () => {
    mount(fixtureA(), { clock: true });
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/routing table/)).toBeNull();
  });

  it('renders no inspector at all without lanPanels', () => {
    const { container } = render(
      <BuilderLab initial={fixtureA()} tasks={[]} palette={['pc', 'router']} />,
    );
    expect(container.textContent).not.toMatch(/What the network remembers/);
  });
});

describe('routing inspector in the builder', () => {
  it('shows R1 with its three routes and drops two when the cable goes', async () => {
    const { user } = mount(fixtureA());
    expect(rowsOf('R1 routing table')).toHaveLength(3);
    await user.click(node('R1'));
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to R2' }),
    );
    expect(rowsOf('R1 routing table')).toHaveLength(1);
    expect(screen.getByText('Not installed on R1:')).toBeVisible();
  });
});

describe('NAT inspector in the builder', () => {
  it('stays empty until a ping crosses, then shows one row, and a wait empties it', async () => {
    const { user } = mount(fixtureB());
    expect(
      screen.getByText('Empty. Nothing has crossed R1 yet.'),
    ).toBeVisible();
    await run(user, 'PC1', 'ping 203.0.113.50');
    expect(rowsOf('R1 NAT table')).toHaveLength(1);
    await wait(user, 'Wait 5 minutes');
    expect(
      screen.getByText('Empty. Nothing has crossed R1 yet.'),
    ).toBeVisible();
  });
});

describe('DHCP inspector in the builder', () => {
  it('shows a lease after ipconfig /renew, renews it, and drops it when the server is unplugged', async () => {
    const { user } = mount(dhcpFixture());
    expect(screen.getByText('PC1: no address yet')).toBeVisible();
    await run(user, 'PC1', 'ipconfig /renew');
    expect(
      screen.getByText(/^PC1: 192\.168\.1\.100 from 192\.168\.1\.1, renews in/),
    ).toBeVisible();
    expect(rowsOf('R1 DHCP leases')).toHaveLength(1);
    await wait(user, 'Wait 5 minutes');
    await wait(user, 'Wait 5 minutes');
    await wait(user, 'Wait 5 minutes');
    // renewed twice: the 10 minute lease is still held after 15 minutes
    expect(screen.getByText(/^PC1: 192\.168\.1\.100 from/)).toBeVisible();
    await user.click(node('R1'));
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to SW1' }),
    );
    await wait(user, 'Wait 5 minutes');
    expect(
      screen.getByText(
        /^PC1: 192\.168\.1\.100 from 192\.168\.1\.1, lease ends in/,
      ),
    ).toBeVisible();
    await wait(user, 'Wait 5 minutes');
    await wait(user, 'Wait 5 minutes');
    expect(
      screen.getByText(/^PC1: no DHCP answer, using the link-local/),
    ).toBeVisible();
  });
});

describe('Clear all tables', () => {
  it('forgets learned tables but keeps the time, the NAT-free state and the leases', async () => {
    const { user } = mount(dhcpFixture());
    await run(user, 'PC1', 'ipconfig /renew');
    await wait(user, 'Wait 1 minute');
    await user.click(screen.getByRole('button', { name: 'Clear all tables' }));
    expect(screen.getByText(/Time in this lab: 1 min 0\d s/)).toBeVisible();
    expect(screen.getByText(/^PC1: 192\.168\.1\.100 from/)).toBeVisible();
  });

  it('empties the NAT table too', async () => {
    const { user } = mount(fixtureB());
    await run(user, 'PC1', 'ping 203.0.113.50');
    expect(rowsOf('R1 NAT table')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Clear all tables' }));
    expect(
      screen.getByText('Empty. Nothing has crossed R1 yet.'),
    ).toBeVisible();
  });
});

describe('goals that read routed state', () => {
  const goal: LabTask = {
    id: 'reach',
    description: 'PC1 reaches PC2 through a router',
    check: (net, lan) => canReach(net, lan, 'PC1', 'PC2', { viaRouter: true }),
  };

  it('is not done on an empty lab', () => {
    mount({ devices: [], links: [] }, panels, [goal]);
    expect(
      screen.getByText(goal.description).closest('li'),
    ).not.toHaveTextContent(/done/i);
  });

  it('turns done and back when the cable between the routers is removed', async () => {
    const { user } = mount(fixtureA(), panels, [goal]);
    const item = () => screen.getByText(goal.description).closest('li');
    expect(item()).toHaveTextContent(/done/i);
    await user.click(node('R1'));
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to R2' }),
    );
    expect(item()).not.toHaveTextContent(/done/i);
  });
});

describe('accessibility of the inspectors', () => {
  it('keyboard reaches the clock buttons and axe is clean with data in every table', async () => {
    const { user, container } = mount(dhcpFixture());
    await run(user, 'PC1', 'ipconfig /renew');
    await tabTo(user, 'Wait 1 minute');
    expect(document.activeElement).toHaveTextContent('Wait 1 minute');
    await tabTo(user, 'Wait 5 minutes');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is axe clean for routing and NAT data', async () => {
    const { user, container } = mount(fixtureB());
    await run(user, 'PC1', 'ping 203.0.113.50');
    expect(await axe(container)).toHaveNoViolations();
  });
});
