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
  tabTo,
  type User,
} from '@/labs/builderTestKit';
import { arpKnows, switchLearned, type LabTask } from '@/labs/labTasks';

const panels = { macTables: true, arpCaches: true, clock: true };
const tasks: LabTask[] = [
  {
    id: 'learned',
    description: 'Switch1 learned PC2',
    check: (net, lan) => switchLearned(net, lan, 'Switch1', 'PC2'),
  },
  {
    id: 'arp',
    description: 'PC1 knows PC2',
    check: (net, lan) => arpKnows(net, lan, 'PC1', 'PC2'),
  },
];

async function build(withPanels = true) {
  const user = userEvent.setup();
  const view = render(
    <BuilderLab
      tasks={tasks}
      palette={['pc', 'switch']}
      lanPanels={withPanels ? panels : undefined}
    />,
  );
  await addDevices(user, 'Add a computer', 3);
  await addDevices(user, 'Add a switch');
  for (const name of ['PC1', 'PC2', 'PC3']) await cable(user, name, 'Switch1');
  await configure(user, 'PC1', '192.168.1.1');
  await configure(user, 'PC2', '192.168.1.2');
  await configure(user, 'PC3', '192.168.1.3');
  return { user, container: view.container };
}

async function pingFromPc1(user: User, target = '192.168.1.2') {
  await user.click(node('PC1'));
  const open = screen.queryByRole('button', { name: 'Open terminal' });
  if (open !== null) await user.click(open);
  await user.click(screen.getByLabelText('Command line'));
  await user.paste(`ping ${target}`);
  await user.keyboard('{Enter}');
}

const macTable = () =>
  screen.getByRole('table', { name: 'Switch1 MAC address table' });
const arpCache = (name: string) =>
  screen.getByRole('table', { name: `${name} ARP cache` });
const goal = (text: string) => screen.getByText(text).closest('li');

describe('BuilderLab with LAN panels', () => {
  it('renders no inspector without lanPanels', async () => {
    const { container } = await build(false);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/Time in this lab/)).toBeNull();
    expect(container.textContent).not.toMatch(/Clear all tables/);
  });

  it('starts empty and the goals are not done at mount', async () => {
    await build();
    expect(
      screen.getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeVisible();
    expect(goal('Switch1 learned PC2')).not.toHaveTextContent(/done/i);
  });

  it('a ping from PC1 fills the switch table and PC1 ARP cache', async () => {
    const { user } = await build();
    await pingFromPc1(user);
    const rows = within(macTable()).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(macTable()).toHaveTextContent('00-00-5E-00-53-01');
    expect(macTable()).toHaveTextContent('00-00-5E-00-53-02');
    expect(arpCache('PC1')).toHaveTextContent('192.168.1.2');
    expect(goal('Switch1 learned PC2')).toHaveTextContent(/done/i);
    expect(goal('PC1 knows PC2')).toHaveTextContent(/done/i);
  });

  it('arp -a in the terminal lists PC2 after the ping', async () => {
    const { user } = await build();
    await pingFromPc1(user);
    await user.click(screen.getByLabelText('Command line'));
    await user.paste('arp -a');
    await user.keyboard('{Enter}');
    expect(
      screen.getByRole('log', { name: 'Terminal output' }).textContent,
    ).toMatch(/192\.168\.1\.2\s+00-00-5e-00-53-02/);
  });

  it('Wait 5 minutes empties both tables and un-does the goals', async () => {
    const { user } = await build();
    await pingFromPc1(user);
    await user.click(screen.getByRole('button', { name: 'Wait 5 minutes' }));
    expect(
      screen.getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeVisible();
    expect(
      screen.getByText('Empty. PC1 has not asked anyone yet.'),
    ).toBeVisible();
    expect(screen.getByText(/Time in this lab: 5 min 0\d s/)).toBeVisible();
    expect(goal('Switch1 learned PC2')).not.toHaveTextContent(/done/i);
  });

  it('unplugging PC2 removes only its row, and replugging does not bring it back', async () => {
    const { user } = await build();
    await pingFromPc1(user);
    await user.click(node('PC2'));
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to Switch1' }),
    );
    const text = macTable().textContent;
    expect(text).toContain('00-00-5E-00-53-01');
    expect(text).not.toContain('00-00-5E-00-53-02');
    expect(goal('Switch1 learned PC2')).not.toHaveTextContent(/done/i);
    await cable(user, 'PC2', 'Switch1');
    expect(macTable().textContent).not.toContain('00-00-5E-00-53-02');
    expect(goal('Switch1 learned PC2')).not.toHaveTextContent(/done/i);
  });

  it('Clear all tables empties everything', async () => {
    const { user } = await build();
    await pingFromPc1(user);
    await user.click(screen.getByRole('button', { name: 'Clear all tables' }));
    expect(
      screen.getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeVisible();
    expect(
      screen.getByText('Empty. PC1 has not asked anyone yet.'),
    ).toBeVisible();
  });

  it('keyboard reaches the wait and clear buttons and axe is clean', async () => {
    const { user, container } = await build();
    await pingFromPc1(user);
    await tabTo(user, 'Wait 1 minute');
    await tabTo(user, 'Wait 5 minutes');
    await tabTo(user, 'Clear all tables');
    expect(await axe(container)).toHaveNoViolations();
  });
});
