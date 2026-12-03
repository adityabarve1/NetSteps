import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { SwitchTryIt } from './try';

type User = ReturnType<typeof userEvent.setup>;
const status = () => screen.getByRole('status');
const send = (user: User) =>
  user.click(screen.getByRole('button', { name: 'Send frame' }));
const pick = (user: User, label: string, value: string) =>
  user.selectOptions(screen.getByLabelText(label), value);
const rowCount = () =>
  screen.queryByRole('table') === null
    ? 0
    : screen.getAllByRole('row').length - 1;

describe('SwitchTryIt', () => {
  it('starts with nothing sent and an empty table', () => {
    render(<SwitchTryIt />);
    expect(status()).toHaveTextContent(/^Nothing sent yet/);
    expect(status()).toHaveTextContent('Time: 0 s');
    expect(screen.getByLabelText('Switch')).toBeChecked();
    expect(rowCount()).toBe(0);
    expect(screen.getByText(/MAC table is empty/)).toBeInTheDocument();
  });

  it('a first frame floods, the reply is forwarded, and the table fills', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await send(user);
    expect(status()).toHaveTextContent(
      /^Flood: The switch does not know where PC3 is yet, so the frame goes out of every other port, to PC2, PC3 and PC4\./,
    );
    expect(rowCount()).toBe(1);

    await pick(user, 'From', 'PC3');
    await pick(user, 'To', 'PC1');
    await send(user);
    expect(status()).toHaveTextContent(
      /^Forward: PC3's frame goes to PC1 only/,
    );
    expect(rowCount()).toBe(2);
  });

  it('a broadcast floods even when every address is known', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await send(user);
    await pick(user, 'From', 'PC2');
    await pick(user, 'To', 'broadcast');
    await send(user);
    expect(status()).toHaveTextContent(
      /^Flood: A broadcast is for everyone, so the frame goes out of every other port, to PC1, PC3 and PC4\./,
    );
  });

  it('the destination menu never offers the sender, and follows it when it changes', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await pick(user, 'From', 'PC3');
    expect(screen.getByLabelText('To')).toHaveValue('PC1');
    const options = within(screen.getByLabelText('To'))
      .getAllByRole('option')
      .map((o) => o.getAttribute('value'));
    expect(options).toEqual(['PC1', 'PC2', 'PC4', 'broadcast']);
  });

  it('Wait 5 minutes empties the table', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await send(user);
    expect(rowCount()).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Wait 5 minutes' }));
    expect(rowCount()).toBe(0);
    expect(status()).toHaveTextContent(/^Five minutes passed/);
    expect(status()).toHaveTextContent('Time: 300 s');
    await send(user);
    expect(status()).toHaveTextContent(/^Flood:/);
  });

  it('Unplug PC2 removes only its row, and PC2 can no longer send', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await send(user); // learns PC1
    await pick(user, 'From', 'PC2');
    await pick(user, 'To', 'PC1');
    await send(user); // learns PC2
    expect(rowCount()).toBe(2);
    await user.click(screen.getByRole('button', { name: 'Unplug PC2' }));
    expect(rowCount()).toBe(1);
    expect(screen.getByRole('button', { name: 'Unplug PC2' })).toBeDisabled();
    expect(status()).toHaveTextContent(/^PC2 is unplugged/);
    await send(user);
    expect(status()).toHaveTextContent(/^PC2 is unplugged, so it cannot send/);
    expect(rowCount()).toBe(1);
  });

  it('a frame to an unplugged computer floods to the ports that remain', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await user.click(screen.getByRole('button', { name: 'Unplug PC2' }));
    await pick(user, 'To', 'PC2');
    await send(user);
    expect(status()).toHaveTextContent(/to PC3 and PC4\./);
  });

  it('a hub repeats every frame to every other port and keeps no table', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await user.click(screen.getByLabelText('Hub'));
    await send(user);
    expect(status()).toHaveTextContent(
      /^Repeat: a hub copies the frame to every other port, to PC2, PC3 and PC4/,
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/A hub has no table/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Switch'));
    expect(status()).toHaveTextContent(/^Nothing sent yet/);
    expect(screen.getByLabelText('Switch')).toBeChecked();
  });

  it('Reset plugs everything back in', async () => {
    const user = userEvent.setup();
    render(<SwitchTryIt />);
    await user.click(screen.getByRole('button', { name: 'Unplug PC2' }));
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('button', { name: 'Unplug PC2' })).toBeEnabled();
    expect(status()).toHaveTextContent(/^Nothing sent yet/);
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<SwitchTryIt />);
    await send(user);
    expect(await axe(container)).toHaveNoViolations();
  });
});
