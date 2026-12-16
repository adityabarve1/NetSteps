import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

const status = () => screen.getByRole('status');
const rows = () =>
  within(screen.getByRole('table')).getAllByRole('row').slice(1);

describe('TryIt route finder', () => {
  it('starts with 10.1.2.77: four rows contain it and the /24 wins', () => {
    render(<TryIt />);
    expect(status()).toHaveTextContent(/^Forwarded\./);
    expect(status()).toHaveTextContent('10.1.2.0/24 via 192.168.1.4');
    expect(rows()).toHaveLength(6);
    const answers = rows().map(
      (r) => within(r).getAllByRole('cell').at(-1)?.textContent,
    );
    expect(answers).toEqual([
      'Yes: this row wins',
      'No',
      'No',
      'Yes',
      'Yes',
      'Yes',
    ]);
  });

  it('a more specific row wins for 10.1.9.5, and the connected network wins for 192.168.2.10', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.click(screen.getByRole('radio', { name: /^10\.1\.9\.5/ }));
    expect(status()).toHaveTextContent('10.1.0.0/16 via 192.168.1.3');
    await user.click(screen.getByRole('radio', { name: /^192\.168\.2\.10/ }));
    expect(status()).toHaveTextContent('192.168.2.0/24 connected');
  });

  it('only the default matches 203.0.113.9, and removing it makes the packet dropped', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.click(screen.getByRole('radio', { name: /^203\.0\.113\.9/ }));
    expect(status()).toHaveTextContent(/^Forwarded\./);
    expect(status()).toHaveTextContent('0.0.0.0/0 via 192.168.1.254');
    await user.click(
      screen.getByRole('checkbox', { name: 'Remove the default route' }),
    );
    expect(status()).toHaveTextContent(/^Dropped\./);
    expect(status()).toHaveTextContent('network unreachable');
    expect(rows()).toHaveLength(5);
  });

  it('is keyboard operable: the radio group moves with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    screen.getByRole('radio', { name: /^10\.1\.2\.77/ }).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: /^10\.1\.9\.5/ })).toBeChecked();
  });

  it('has no axe violations', async () => {
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
