import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { ArpTryIt } from './try';

type User = ReturnType<typeof userEvent.setup>;
const status = () => screen.getByRole('status');
const ping = (user: User) =>
  user.click(screen.getByRole('button', { name: 'Ping' }));
const pick = (user: User, value: string) =>
  user.selectOptions(screen.getByLabelText('Ping this address'), value);
const rowCount = () =>
  screen.queryByRole('table') === null
    ? 0
    : screen.getAllByRole('row').length - 1;

describe('ArpTryIt', () => {
  it('starts with nothing sent and an empty cache', () => {
    render(<ArpTryIt />);
    expect(status()).toHaveTextContent(/^Nothing sent yet/);
    expect(status()).toHaveTextContent('Time: 0 s');
    expect(screen.getByText(/PC1.s ARP cache is empty/)).toBeInTheDocument();
  });

  it('the first ping needs ARP, the second does not, and the cache has one row', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await ping(user);
    expect(status()).toHaveTextContent(/^ARP needed: yes/);
    expect(rowCount()).toBe(1);
    await ping(user);
    expect(status()).toHaveTextContent(/^ARP needed: no/);
    expect(status()).toHaveTextContent('Time: 2 s');
    expect(rowCount()).toBe(1);
  });

  it('another address needs its own question and adds a row', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await ping(user);
    await pick(user, '192.168.1.30');
    await ping(user);
    expect(status()).toHaveTextContent(/^ARP needed: yes/);
    expect(rowCount()).toBe(2);
  });

  it('an address nobody owns gets no answer and no row', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await pick(user, '192.168.1.99');
    await ping(user);
    expect(status()).toHaveTextContent(/nobody answered/);
    expect(status()).toHaveTextContent(/Destination host unreachable/);
    expect(rowCount()).toBe(0);
  });

  it('waiting a minute empties the cache and the next ping asks again', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await ping(user);
    await user.click(screen.getByRole('button', { name: 'Wait 1 minute' }));
    expect(status()).toHaveTextContent(/^One minute passed/);
    expect(screen.getByText(/PC1.s ARP cache is empty/)).toBeInTheDocument();
    await ping(user);
    expect(status()).toHaveTextContent(/^ARP needed: yes/);
  });

  it('Reset clears the cache, the clock and the message', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await ping(user);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(status()).toHaveTextContent(/^Nothing sent yet/);
    expect(status()).toHaveTextContent('Time: 0 s');
    expect(rowCount()).toBe(0);
  });

  it('is keyboard operable: the buttons are reachable by Tab', async () => {
    const user = userEvent.setup();
    render(<ArpTryIt />);
    await user.tab();
    expect(screen.getByLabelText('Ping this address')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Ping' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(status()).toHaveTextContent(/^ARP needed: yes/);
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<ArpTryIt />);
    await ping(user);
    expect(await axe(container)).toHaveNoViolations();
  });
});
