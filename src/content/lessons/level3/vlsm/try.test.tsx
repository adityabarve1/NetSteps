import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

const status = () => screen.getByRole('status');

describe('TryIt planner', () => {
  it('starts with the lesson example and a Fits verdict', () => {
    render(<TryIt />);
    expect(status()).toHaveTextContent(
      'Fits: 6 subnets placed, 192.168.10.248/29 left free, 47 usable addresses not needed yet.',
    );
    expect(status()).toHaveTextContent('6 blocks of /25');
    expect(status()).toHaveTextContent('that does not fit');
    const table = screen.getByRole('table', {
      name: 'The plan, largest block first',
    });
    expect(within(table).getAllByRole('row')).toHaveLength(7);
    expect(within(table).getByText('192.168.10.244/30')).toBeInTheDocument();
  });

  it('a need that is too big gives the does-not-fit message with the numbers', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const hosts = screen.getByLabelText('Hosts for subnet 1');
    await user.clear(hosts);
    await user.type(hosts, '130');
    expect(status()).toHaveTextContent(
      'Does not fit: These requests need 376 addresses but the parent has 256.',
    );
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('bad hosts, a missing name and a bad parent give friendly messages', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const hosts = screen.getByLabelText('Hosts for subnet 2');
    await user.clear(hosts);
    await user.type(hosts, '0');
    expect(status()).toHaveTextContent(
      'Row 2 needs a whole number of hosts from 1 up',
    );
    await user.clear(hosts);
    await user.type(hosts, '1.5');
    expect(status()).toHaveTextContent('Row 2 needs a whole number');
    await user.clear(hosts);
    await user.type(hosts, '50');
    const name = screen.getByLabelText('Name of subnet 3');
    await user.clear(name);
    expect(status()).toHaveTextContent('Row 3 needs a name.');
    await user.type(name, 'C');
    const parent = screen.getByLabelText('Parent network (/16 to /28)');
    await user.clear(parent);
    await user.type(parent, '192.168.10.0/33');
    expect(status()).toHaveTextContent('not a network in CIDR form');
    await user.clear(parent);
    await user.type(parent, '10.0.0.0/8');
    expect(status()).toHaveTextContent('Use a prefix from /16 to /28');
    await user.clear(parent);
    await user.type(parent, '192.168.10.0/28');
    expect(status()).toHaveTextContent('Does not fit');
  });

  it('adds up to 8 rows and removes down to 1', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const add = screen.getByRole('button', { name: 'Add a subnet' });
    await user.click(add);
    await user.click(add);
    expect(
      within(
        screen.getByRole('list', { name: 'Subnets to plan' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(8);
    expect(add).toBeDisabled();
    for (let i = 0; i < 7; i += 1) {
      const [first] = screen.getAllByRole('button', {
        name: /^Remove subnet/,
      });
      if (first === undefined) throw new Error('no remove button');
      await user.click(first);
    }
    expect(
      within(
        screen.getByRole('list', { name: 'Subnets to plan' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Remove subnet 1' }),
    ).toBeDisabled();
  });

  it('reset restores the example', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const parent = screen.getByLabelText('Parent network (/16 to /28)');
    await user.clear(parent);
    await user.type(parent, '10.1.0.0/16');
    expect(status()).toHaveTextContent(
      'Fits: 6 subnets placed, 9 free blocks left, the first at 10.1.0.248/29, 47',
    );
    await user.click(
      screen.getByRole('button', { name: 'Reset to the lesson example' }),
    );
    expect(parent).toHaveValue('192.168.10.0/24');
    expect(status()).toHaveTextContent('47 usable addresses');
  });

  it('a parent with host bits is planned from its network address', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const parent = screen.getByLabelText('Parent network (/16 to /28)');
    await user.clear(parent);
    await user.type(parent, '192.168.10.77/24');
    expect(status()).toHaveTextContent('Fits');
    expect(
      screen.getByText('192.168.10.0/25', { selector: 'td' }),
    ).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
