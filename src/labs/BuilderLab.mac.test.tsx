import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { BuilderLab } from '@/labs/BuilderLab';
import { addDevices, cable, node } from '@/labs/builderTestKit';
import { twoPcsCanPingTask } from '@/labs/labTasks';

function setup() {
  const view = render(
    <BuilderLab
      tasks={[twoPcsCanPingTask()]}
      palette={['pc', 'server', 'switch']}
    />,
  );
  return { user: userEvent.setup(), container: view.container };
}

describe('MAC address and switch ports in the builder', () => {
  it('shows the MAC in Windows style as read-only text, not an input', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a computer');
    await user.click(node('PC1'));
    expect(screen.getByText('MAC address 00-00-5E-00-53-01')).toBeVisible();
    expect(screen.queryByLabelText(/MAC/)).toBeNull();
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
  });

  it('gives the second computer the next address', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a computer', 2);
    await user.click(node('PC2'));
    expect(screen.getByText('MAC address 00-00-5E-00-53-02')).toBeVisible();
  });

  it('shows no MAC line for a switch', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a switch');
    await user.click(node('Switch1'));
    expect(screen.queryByText(/MAC address/)).toBeNull();
  });

  it('draws the port number at the switch end and names it in the computer label', async () => {
    const { user, container } = setup();
    await addDevices(user, 'Add a computer', 3);
    await addDevices(user, 'Add a switch');
    await cable(user, 'PC1', 'Switch1');
    await cable(user, 'PC2', 'Switch1');
    await cable(user, 'PC3', 'Switch1');
    const drawn = Array.from(container.querySelectorAll('svg text'))
      .filter((t) => t.getAttribute('aria-hidden') === 'true')
      .map((t) => t.textContent);
    expect(drawn).toEqual(['1', '2', '3']);
    expect(node('PC1')).toHaveAccessibleName(/port 1 on Switch1$/);
    expect(node('PC2')).toHaveAccessibleName(/port 2 on Switch1$/);
    expect(node('PC3')).toHaveAccessibleName(/port 3 on Switch1$/);
    expect(node('Switch1')).not.toHaveAccessibleName(/port/);
  });

  it('a computer with no cable has no port in its label, and a freed port is reused', async () => {
    const { user } = setup();
    await addDevices(user, 'Add a computer', 3);
    await addDevices(user, 'Add a switch');
    expect(node('PC1')).not.toHaveAccessibleName(/port/);
    await cable(user, 'PC1', 'Switch1');
    await cable(user, 'PC2', 'Switch1');
    await user.click(node('PC1'));
    await user.click(
      screen.getByRole('button', { name: 'Remove cable to Switch1' }),
    );
    await cable(user, 'PC3', 'Switch1');
    expect(node('PC3')).toHaveAccessibleName(/port 1 on Switch1$/);
    expect(node('PC2')).toHaveAccessibleName(/port 2 on Switch1$/);
  });

  it('has no axe violations with ports and the MAC line showing', async () => {
    const { user, container } = setup();
    await addDevices(user, 'Add a computer', 2);
    await addDevices(user, 'Add a switch');
    await cable(user, 'PC1', 'Switch1');
    await cable(user, 'PC2', 'Switch1');
    await user.click(node('PC1'));
    expect(await axe(container)).toHaveNoViolations();
  });
});
