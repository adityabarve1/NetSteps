import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

type User = ReturnType<typeof userEvent.setup>;
const status = () => screen.getByRole('status');
const rows = () =>
  within(screen.getByRole('table')).getAllByRole('row').slice(1);
const press = (user: User, name: string) =>
  user.click(screen.getByRole('button', { name }));

describe('TryIt DHCP', () => {
  it('starts with no computers and no table', () => {
    render(<TryIt />);
    expect(status()).toHaveTextContent('Nothing has happened yet');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/Clock: 0 min 0 s/)).toBeInTheDocument();
  });

  it('three computers take the pool in order, the fourth falls back', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    for (let i = 0; i < 3; i += 1) await press(user, 'Add a computer');
    expect(rows()).toHaveLength(3);
    expect(rows()[0]).toHaveTextContent('192.168.1.100');
    expect(rows()[2]).toHaveTextContent('192.168.1.102');
    await press(user, 'Add a computer');
    expect(rows()[3]).toHaveTextContent('169.254.83.4');
    expect(rows()[3]).toHaveTextContent('Link-local');
    expect(status()).toHaveTextContent(/cannot reach the other computers/);
  });

  it('waiting 5 minutes renews, and with R1 unplugged 10 minutes end the leases', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await press(user, 'Add a computer');
    await press(user, 'Wait 5 minutes');
    expect(status()).toHaveTextContent(/^Waited\./);
    expect(status()).toHaveTextContent('renewed');
    expect(rows()[0]).toHaveTextContent('600');
    await press(user, 'Unplug R1');
    expect(screen.getByText(/Clock: .* R1 is unplugged./)).toBeInTheDocument();
    await press(user, 'Wait 10 minutes');
    expect(status()).toHaveTextContent('ended');
    expect(rows()[0]).toHaveTextContent('Link-local');
    await press(user, 'Plug R1 back in');
    await press(user, 'Ask again');
    expect(rows()[0]).toHaveTextContent('192.168.1.100');
  });

  it('release gives the address back, a second release is a friendly message', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await press(user, 'Add a computer');
    await press(user, 'Release');
    expect(status()).toHaveTextContent(/^Released\./);
    expect(rows()[0]).toHaveTextContent('No address');
    await press(user, 'Release');
    expect(status()).toHaveTextContent('no address to give back');
  });

  it('Start again clears everything', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await press(user, 'Add a computer');
    await press(user, 'Start again');
    expect(status()).toHaveTextContent('Nothing has happened yet');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('the Add button is disabled once the try-it is full', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    for (let i = 0; i < 6; i += 1) await press(user, 'Add a computer');
    expect(
      screen.getByRole('button', { name: 'Add a computer' }),
    ).toBeDisabled();
  });

  it('is keyboard operable', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    screen.getByRole('button', { name: 'Add a computer' }).focus();
    await user.keyboard('{Enter}');
    expect(rows()).toHaveLength(1);
  });

  it('has no axe violations, with and without rows', async () => {
    const user = userEvent.setup();
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
    await press(user, 'Add a computer');
    expect(await axe(container)).toHaveNoViolations();
  });
});
