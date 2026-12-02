import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { FrameSizeExplorer } from './try';

const slider = () => screen.getByRole('slider', { name: /Message size/ });
const status = () => screen.getByRole('status');
const setSize = (n: number) => {
  fireEvent.change(slider(), { target: { value: String(n) } });
};

describe('FrameSizeExplorer (try-it)', () => {
  it('starts at 100 bytes of TCP: a 158-byte frame, mostly data', () => {
    render(<FrameSizeExplorer />);
    expect(slider()).toHaveValue('100');
    expect(screen.getByRole('radio', { name: /^TCP/ })).toBeChecked();
    expect(status()).toHaveTextContent(/^Mostly data/);
    expect(status()).toHaveTextContent('The frame is 158 bytes');
    expect(status()).toHaveTextContent('36.7% of it is not your message');
    expect(status()).toHaveTextContent('total to 178 bytes');
  });

  it('shows each layer: 100, 120, 140, 158', () => {
    render(<FrameSizeExplorer />);
    const rows = screen.getAllByRole('row').slice(1);
    const bytes = rows.map((r) => r.querySelectorAll('td')[0]?.textContent);
    expect(bytes).toEqual(['100', '120', '140', '158']);
    expect(rows[3]?.querySelectorAll('td')[1]?.textContent).toBe('18');
  });

  it('a tiny message is mostly overhead and shows the padding', () => {
    render(<FrameSizeExplorer />);
    setSize(1);
    expect(status()).toHaveTextContent(/^Mostly overhead/);
    expect(status()).toHaveTextContent('The frame is 64 bytes');
    expect(status()).toHaveTextContent('5 bytes of padding');
    expect(status()).toHaveTextContent('64 bytes.');
  });

  it('the largest message that fits, with the maximum of each protocol', async () => {
    const user = userEvent.setup();
    render(<FrameSizeExplorer />);
    expect(slider()).toHaveAttribute('max', '1460');
    await user.click(screen.getByRole('button', { name: 'Largest that fits' }));
    expect(slider()).toHaveValue('1460');
    expect(status()).toHaveTextContent(
      'Mostly data: the largest message that fits in one frame',
    );
    expect(status()).toHaveTextContent('The frame is 1518 bytes');
    expect(status()).toHaveTextContent('3.8% of it');
    expect(status()).toHaveTextContent('total to 1538 bytes');
    expect(status()).toHaveTextContent('94.9% of that');

    await user.click(screen.getByRole('radio', { name: /^UDP/ }));
    expect(slider()).toHaveAttribute('max', '1472');
    // 1460 is no longer the largest for UDP.
    expect(slider()).toHaveValue('1460');
    expect(status()).not.toHaveTextContent('largest message');
    await user.click(screen.getByRole('button', { name: 'Largest that fits' }));
    expect(slider()).toHaveValue('1472');
    expect(status()).toHaveTextContent('The frame is 1518 bytes');
  });

  it('going from UDP back to TCP clamps a message that no longer fits', async () => {
    const user = userEvent.setup();
    render(<FrameSizeExplorer />);
    await user.click(screen.getByRole('radio', { name: /^UDP/ }));
    await user.click(screen.getByRole('button', { name: 'Largest that fits' }));
    await user.click(screen.getByRole('radio', { name: /^TCP/ }));
    expect(slider()).toHaveValue('1460');
  });

  it('preset buttons set 1 and 100', async () => {
    const user = userEvent.setup();
    render(<FrameSizeExplorer />);
    await user.click(screen.getByRole('button', { name: '1 byte' }));
    expect(slider()).toHaveValue('1');
    await user.click(screen.getByRole('button', { name: '100 bytes' }));
    expect(slider()).toHaveValue('100');
  });

  it('can be used from the keyboard: Tab reaches the radios, slider and buttons', async () => {
    const user = userEvent.setup();
    render(<FrameSizeExplorer />);
    await user.tab();
    expect(screen.getByRole('radio', { name: /^TCP/ })).toHaveFocus();
    await user.tab();
    expect(slider()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '1 byte' })).toHaveFocus();
  });

  it('has no axe violations, at three sizes', async () => {
    const { container } = render(<FrameSizeExplorer />);
    expect(await axe(container)).toHaveNoViolations();
    setSize(1);
    expect(await axe(container)).toHaveNoViolations();
    setSize(1460);
    expect(await axe(container)).toHaveNoViolations();
  });
});
