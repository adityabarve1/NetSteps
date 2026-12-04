import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { BitFlipper } from './try';

const status = () => screen.getByRole('status');
const bit = (i: number, current: string) =>
  screen.getByRole('button', {
    name: `Bit ${String(i)}, currently ${current}`,
  });

describe('BitFlipper (try-it)', () => {
  it('starts with nothing flipped and 16 bit buttons named with their value', () => {
    render(<BitFlipper />);
    expect(status()).toHaveTextContent(/^No bit is flipped yet/);
    expect(status().querySelectorAll('li')).toHaveLength(0);
    // 1011001011100101
    expect(bit(0, '1')).toBeInTheDocument();
    expect(bit(1, '0')).toBeInTheDocument();
    expect(bit(15, '1')).toBeInTheDocument();
    const names = screen
      .getAllByRole('button', { name: /^Bit \d+, currently [01]$/ })
      .map((b) => b.getAttribute('aria-label'));
    expect(names).toHaveLength(16);
  });

  it('one flipped bit is caught by all three checks, and its name changes', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(bit(5, '0'));
    expect(bit(5, '1')).toBeInTheDocument();
    expect(status()).toHaveTextContent(/^1 bit flipped: bit 5\./);
    expect(status()).toHaveTextContent('Parity (1 extra bit): caught');
    expect(status()).toHaveTextContent('Internet checksum (16 bits): caught');
    expect(status()).toHaveTextContent(
      'CRC with generator 1011 (3 bits): caught',
    );
    expect(status()).toHaveTextContent('All three checks notice this damage.');
  });

  it('pressing a flipped bit again flips it back', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(bit(5, '0'));
    await user.click(bit(5, '1'));
    expect(bit(5, '0')).toBeInTheDocument();
    expect(status()).toHaveTextContent(/^No bit is flipped yet/);
  });

  it('two bits two apart: parity does not notice, the others do', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(
      screen.getByRole('button', { name: 'Flip two bits, two apart' }),
    );
    expect(status()).toHaveTextContent(/^2 bits flipped: bits 2, 4\./);
    expect(status()).toHaveTextContent('Parity (1 extra bit): not noticed');
    expect(status()).toHaveTextContent('Internet checksum (16 bits): caught');
    expect(status()).toHaveTextContent(
      'CRC with generator 1011 (3 bits): caught',
    );
    expect(status()).toHaveTextContent('Not noticed by: Parity (1 extra bit).');
  });

  it('two bits seven apart: parity and the CRC both miss it', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(
      screen.getByRole('button', { name: 'Flip two bits, seven apart' }),
    );
    expect(status()).toHaveTextContent(
      'CRC with generator 1011 (3 bits): not noticed',
    );
    expect(status()).toHaveTextContent(
      'Not noticed by: Parity (1 extra bit), CRC with generator 1011 (3 bits).',
    );
  });

  it('the one-bit example and Reset change the verdict back and forth', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(screen.getByRole('button', { name: 'Flip one bit' }));
    expect(status()).toHaveTextContent(/^1 bit flipped: bit 3\./);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(status()).toHaveTextContent(/^No bit is flipped yet/);
  });

  it('flips made by hand are kept in order and can be 3 bits (parity catches an odd number)', async () => {
    const user = userEvent.setup();
    render(<BitFlipper />);
    await user.click(bit(9, '1'));
    await user.click(bit(0, '1'));
    await user.click(bit(4, '0'));
    expect(status()).toHaveTextContent(/^3 bits flipped: bits 0, 4, 9\./);
    expect(status()).toHaveTextContent('Parity (1 extra bit): caught');
  });

  it('groups the bits in two bytes', () => {
    render(<BitFlipper />);
    expect(
      screen.getByRole('group', { name: 'Byte 1, bits 0 to 7' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Byte 2, bits 8 to 15' }),
    ).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<BitFlipper />);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(
      screen.getByRole('button', { name: 'Flip two bits, two apart' }),
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
