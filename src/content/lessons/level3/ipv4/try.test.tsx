import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { BitToggles } from './try';

const status = () => screen.getByRole('status');
const bit = (i: number, current: string) =>
  screen.getByRole('button', {
    name: `Bit ${String(i)}, currently ${current}`,
  });

describe('BitToggles (try-it)', () => {
  it('starts at 192.168.1.10 with 32 bit buttons named with their value', () => {
    render(<BitToggles />);
    expect(status()).toHaveTextContent(
      /^192\.168\.1\.10: Private \(RFC 1918\)/,
    );
    const names = screen
      .getAllByRole('button', { name: /^Bit \d+, currently [01]$/ })
      .map((b) => b.getAttribute('aria-label'));
    expect(names).toHaveLength(32);
    // 11000000 10101000 00000001 00001010
    expect(bit(0, '1')).toBeInTheDocument();
    expect(bit(2, '0')).toBeInTheDocument();
    expect(bit(23, '1')).toBeInTheDocument();
    expect(bit(31, '0')).toBeInTheDocument();
    expect(screen.getAllByRole('group')).toHaveLength(4);
    expect(screen.getByText('= 168')).toBeInTheDocument();
  });

  it('flipping a bit changes the number, its name and the verdict', async () => {
    const user = userEvent.setup();
    render(<BitToggles />);
    await user.click(bit(31, '0'));
    expect(bit(31, '1')).toBeInTheDocument();
    expect(status()).toHaveTextContent(/^192\.168\.1\.11:/);
    expect(screen.getByText('= 11')).toBeInTheDocument();
    await user.click(bit(31, '1'));
    expect(status()).toHaveTextContent(/^192\.168\.1\.10:/);
  });

  it('flipping bits can leave the private block: 192.168 to 192.40', async () => {
    const user = userEvent.setup();
    render(<BitToggles />);
    await user.click(bit(8, '1'));
    expect(status()).toHaveTextContent(/^192\.40\.1\.10: Public/);
    expect(status()).toHaveTextContent('Not in any private or special range');
  });

  it('the presets set the address and the verdict', async () => {
    const user = userEvent.setup();
    render(<BitToggles />);
    await user.click(screen.getByRole('button', { name: 'Loopback' }));
    expect(status()).toHaveTextContent(/^127\.0\.0\.1: Loopback \(RFC 1122\)/);
    await user.click(screen.getByRole('button', { name: 'No DHCP answer' }));
    expect(status()).toHaveTextContent(
      /^169\.254\.10\.1: Link-local \(RFC 3927\)/,
    );
    expect(status()).toHaveTextContent('finds no DHCP server');
    await user.click(
      screen.getByRole('button', { name: 'One past the private block' }),
    );
    expect(status()).toHaveTextContent(/^172\.32\.0\.1: Public/);
    await user.click(screen.getByRole('button', { name: 'Home address' }));
    expect(status()).toHaveTextContent(/^192\.168\.1\.10: Private/);
  });

  it('shows the historical class of the first number', () => {
    render(<BitToggles />);
    expect(status()).toHaveTextContent('Historical class C (first number 192)');
  });

  it('has no axe violations', async () => {
    const { container } = render(<BitToggles />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
