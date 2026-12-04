import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { formatMac, macForIndex } from '@/netcore/mac';
import { FindMacLab, MacPracticeLab } from './lab';
import { PC2_MAC } from './labNet';

type User = ReturnType<typeof userEvent.setup>;

const answer = () => screen.getByLabelText(/^PC2.s MAC address$/);
const checkButton = () => screen.getByRole('button', { name: 'Check' });
const verdict = () => {
  const box = document.querySelector('form [role="status"]');
  if (box === null) throw new Error('no verdict box');
  return box;
};

async function runCommand(user: User, text: string) {
  await user.click(screen.getByLabelText('Command line'));
  await user.paste(text);
  await user.keyboard('{Enter}');
}

async function submit(user: User, text: string) {
  await user.clear(answer());
  if (text !== '') await user.type(answer(), text);
  await user.click(checkButton());
}

describe('FindMacLab', () => {
  it('does not report done at mount and starts with a hint', () => {
    const onDone = vi.fn();
    render(<FindMacLab onDone={onDone} />);
    expect(onDone).not.toHaveBeenCalled();
    expect(verdict()).toHaveTextContent(/^Run a command in the terminal/);
    expect(screen.getByRole('radio', { name: 'Windows' })).toBeChecked();
  });

  it('PC2 is not one of the lesson’s example addresses', () => {
    expect(PC2_MAC).not.toBe(macForIndex(1));
    expect(PC2_MAC).not.toBe(macForIndex(2));
    expect(PC2_MAC).not.toBe(macForIndex(3));
    expect(PC2_MAC).not.toBe(macForIndex(4));
  });

  it('getmac and ipconfig /all show PC2’s address in the Windows style', async () => {
    const user = userEvent.setup();
    render(<FindMacLab onDone={() => undefined} />);
    await runCommand(user, 'getmac');
    const log = screen.getByRole('log', { name: 'Terminal output' });
    expect(log).toHaveTextContent(formatMac(PC2_MAC, 'windows'));
    await runCommand(user, 'ipconfig /all');
    expect(log).toHaveTextContent(
      `Physical Address. . . . . . . . . : ${formatMac(PC2_MAC, 'windows')}`,
    );
  });

  it('the Linux terminal shows PC2’s address in ip link', async () => {
    const user = userEvent.setup();
    render(<FindMacLab onDone={() => undefined} />);
    await user.click(screen.getByRole('radio', { name: 'Linux' }));
    await runCommand(user, 'ip link');
    expect(
      screen.getByRole('log', { name: 'Terminal output' }),
    ).toHaveTextContent(`link/ether ${PC2_MAC} brd ff:ff:ff:ff:ff:ff`);
  });

  it('a wrong address, PC1’s address and an empty answer do not finish the lab', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(<FindMacLab onDone={onDone} />);
    await submit(user, '');
    expect(verdict()).toHaveTextContent('Type an address first.');
    await submit(user, formatMac(macForIndex(0x1f), 'windows'));
    expect(verdict()).toHaveTextContent(/^Not quite/);
    await submit(user, '00-00-5E-00-53');
    expect(verdict()).toHaveTextContent(/^Not quite/);
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([
    ['windows style', formatMac(PC2_MAC, 'windows')],
    ['linux style', formatMac(PC2_MAC, 'unix')],
    ['macos style', formatMac(PC2_MAC, 'macos')],
    ['cisco style', formatMac(PC2_MAC, 'cisco')],
    ['padded', `  ${formatMac(PC2_MAC, 'windows').toLowerCase()}  `],
  ])('the right address in %s finishes the lab once', async (_name, typed) => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(<FindMacLab onDone={onDone} />);
    await submit(user, typed);
    expect(verdict()).toHaveTextContent(/^Correct\./);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('typing again clears the verdict', async () => {
    const user = userEvent.setup();
    render(<FindMacLab onDone={() => undefined} />);
    await submit(user, 'nope');
    expect(verdict()).toHaveTextContent(/^Not quite/);
    await user.type(answer(), 'x');
    expect(verdict()).toHaveTextContent(/^Run a command/);
  });

  it('has no axe violations', async () => {
    const { container } = render(<FindMacLab onDone={() => undefined} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('MacPracticeLab', () => {
  it('shows the practice problems and the steps', () => {
    render(<MacPracticeLab onDone={() => undefined} />);
    const lab = screen.getByRole('group', { name: 'Practice problems' });
    expect(within(lab).getByText('Problem 1 of 5')).toBeInTheDocument();
    expect(within(lab).getByLabelText('Your answer')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
  });
});
