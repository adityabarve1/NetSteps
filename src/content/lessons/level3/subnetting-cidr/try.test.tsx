import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { subnetInfo } from '@/netcore/cidr';
import { PrefixCalculator, SameNetworkCheck, TryIt } from './try';

const statuses = () => screen.getAllByRole('status');

describe('PrefixCalculator (try-it 1)', () => {
  it('starts at 192.168.10.77/26 with the worked answer of the lesson', () => {
    render(<PrefixCalculator />);
    const info = subnetInfo('192.168.10.77/26');
    const status = statuses()[0];
    expect(status).toHaveTextContent(
      '192.168.10.77/26 is in the network 192.168.10.64/26 with 62 usable hosts.',
    );
    expect(status).toHaveTextContent(`Subnet mask ${info?.mask ?? ''}`);
    expect(status).toHaveTextContent('Broadcast address 192.168.10.127');
    expect(status).toHaveTextContent(
      'First and last host 192.168.10.65 to 192.168.10.126',
    );
    expect(status).toHaveTextContent('64 (2 to the power 6)');
  });

  it('the slider is a labelled range from 0 to 32 and changes the answer', () => {
    render(<PrefixCalculator />);
    const slider = screen.getByRole('slider', { name: 'Prefix length: /26' });
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '32');
    fireEvent.change(slider, { target: { value: '27' } });
    expect(
      screen.getByRole('slider', { name: 'Prefix length: /27' }),
    ).toBeInTheDocument();
    expect(statuses()[0]).toHaveTextContent(
      '192.168.10.77/27 is in the network 192.168.10.64/27 with 30 usable hosts.',
    );
    fireEvent.change(slider, { target: { value: '24' } });
    expect(statuses()[0]).toHaveTextContent(
      'network 192.168.10.0/24 with 254 usable hosts',
    );
  });

  it('explains /0, /31 and /32', () => {
    render(<PrefixCalculator />);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '31' } });
    expect(statuses()[0]).toHaveTextContent('2 usable hosts');
    expect(statuses()[0]).toHaveTextContent('RFC 3021');
    fireEvent.change(slider, { target: { value: '32' } });
    expect(statuses()[0]).toHaveTextContent('1 usable host.');
    expect(statuses()[0]).toHaveTextContent('one single address');
    fireEvent.change(slider, { target: { value: '0' } });
    expect(statuses()[0]).toHaveTextContent('whole address space');
  });

  it('a bad address gives a friendly message, not a crash', async () => {
    const user = userEvent.setup();
    render(<PrefixCalculator />);
    const field = screen.getByLabelText('Address');
    await user.clear(field);
    await user.type(field, '192.168.10.300');
    expect(statuses()[0]).toHaveTextContent('That is not an address.');
    await user.clear(field);
    expect(statuses()[0]).toHaveTextContent('That is not an address.');
    await user.type(field, '  10.1.2.3 ');
    expect(statuses()[0]).toHaveTextContent(
      '10.1.2.3/26 is in the network 10.1.2.0/26',
    );
  });
});

describe('SameNetworkCheck (try-it 2)', () => {
  it('starts with .10 and .200 in a /24: the same network', () => {
    render(<SameNetworkCheck />);
    expect(statuses()[0]).toHaveTextContent(
      /^Same network: 192\.168\.1\.10 is in 192\.168\.1\.0\/24 and 192\.168\.1\.200 is in 192\.168\.1\.0\/24\./,
    );
    expect(statuses()[0]).toHaveTextContent('without a router');
  });

  it('a /25 splits them: different networks, with the AND in bits', async () => {
    const user = userEvent.setup();
    render(<SameNetworkCheck />);
    const prefix = screen.getByLabelText('Prefix length (0 to 32)');
    await user.clear(prefix);
    await user.type(prefix, '25');
    const status = statuses()[0];
    if (status === undefined) throw new Error('no status');
    expect(status).toHaveTextContent(
      /^Different networks: 192\.168\.1\.10 is in 192\.168\.1\.0\/25 and 192\.168\.1\.200 is in 192\.168\.1\.128\/25\./,
    );
    expect(status).toHaveTextContent('must go through a router');
    const groups = within(status)
      .getAllByText(/^[01]{8}$/)
      .map((g) => g.textContent);
    // five rows of four groups
    expect(groups).toHaveLength(20);
    expect(groups.slice(8, 12)).toEqual([
      '11111111',
      '11111111',
      '11111111',
      '10000000',
    ]);
  });

  it('bad prefix or bad address gives a message', async () => {
    const user = userEvent.setup();
    render(<SameNetworkCheck />);
    const prefix = screen.getByLabelText('Prefix length (0 to 32)');
    for (const bad of ['33', '-1', '024', '', 'abc', '2.5']) {
      await user.clear(prefix);
      if (bad !== '') await user.type(prefix, bad);
      expect(statuses()[0]).toHaveTextContent(
        'Type a prefix length from 0 to 32',
      );
    }
    await user.clear(prefix);
    await user.type(prefix, '24');
    const first = screen.getByLabelText('First address');
    await user.clear(first);
    await user.type(first, '1.2.3');
    expect(statuses()[0]).toHaveTextContent('That is not an address.');
  });

  it('has no axe violations (both cards together)', async () => {
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
