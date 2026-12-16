import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

const status = () => screen.getByRole('status');
const rows = () =>
  within(screen.getByRole('table')).getAllByRole('row').slice(1);
const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole('button', { name }));

describe('TryIt NAT', () => {
  it('starts with nothing sent and an empty table', () => {
    render(<TryIt />);
    expect(status()).toHaveTextContent('Nothing has happened yet');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/Router clock: 0 min 0 s/)).toBeInTheDocument();
  });

  it('PC1 gets 49152, PC2 gets 49153, and a reply goes to the right computer', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await press(user, 'Send');
    expect(status()).toHaveTextContent(/^Sent\./);
    expect(status()).toHaveTextContent('198.51.100.7:49152');
    await user.selectOptions(
      screen.getByLabelText('Which computer sends'),
      'PC2',
    );
    await press(user, 'Send');
    expect(status()).toHaveTextContent('198.51.100.7:49153');
    expect(rows()).toHaveLength(2);
    await user.selectOptions(screen.getByLabelText('Row to answer'), '2');
    await press(user, 'Server replies');
    expect(status()).toHaveTextContent(/^Reply\./);
    expect(status()).toHaveTextContent('192.168.1.20:51000');
  });

  it('an unsolicited packet is dropped, and a bad port gets a friendly message', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await press(user, 'Unsolicited packet');
    expect(status()).toHaveTextContent(/^Unsolicited packet\./);
    expect(status()).toHaveTextContent(/no row for port 49200/);
    const port = screen.getByLabelText('Outside port');
    await user.clear(port);
    await user.type(port, '70000');
    await press(user, 'Unsolicited packet');
    expect(status()).toHaveTextContent('whole number from 1 to 65535');
  });

  it('waiting 2 minutes removes a UDP row and keeps a TCP row, 2 hours 5 minutes removes both', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.selectOptions(screen.getByLabelText('What it sends'), 'dns');
    await press(user, 'Send');
    await user.selectOptions(screen.getByLabelText('What it sends'), 'web');
    await user.selectOptions(
      screen.getByLabelText('Which computer sends'),
      'PC2',
    );
    await press(user, 'Send');
    expect(rows()).toHaveLength(2);
    await press(user, 'Wait 2 minutes');
    expect(status()).toHaveTextContent(/^Waited\./);
    expect(status()).toHaveTextContent('1 row timed out');
    expect(rows()).toHaveLength(1);
    expect(screen.getByText(/Router clock: 2 min 0 s/)).toBeInTheDocument();
    await press(user, 'Wait 2 hours 5 minutes');
    expect(screen.queryByRole('table')).toBeNull();
    await press(user, 'Start again');
    expect(status()).toHaveTextContent('Nothing has happened yet');
  });

  it('is keyboard operable', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    screen.getByRole('button', { name: 'Send' }).focus();
    await user.keyboard('{Enter}');
    expect(rows()).toHaveLength(1);
  });

  it('has no axe violations, with and without rows', async () => {
    const user = userEvent.setup();
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
    await press(user, 'Send');
    expect(await axe(container)).toHaveNoViolations();
  });
});
