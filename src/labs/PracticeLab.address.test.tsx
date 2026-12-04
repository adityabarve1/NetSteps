import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { PracticeLab } from '@/labs/PracticeLab';
import type { Problem } from '@/labs/practice';
import { answerBox, check, typeAnswer } from '@/labs/practiceTestKit';

const make = (
  value: string,
  format: 'ipv4' | 'cidr' | 'ipv6',
  answer: number,
): (() => Problem) => {
  return () => ({
    id: `addr-${format}`,
    prompt: `Write the ${format} address.`,
    answer,
    tolerance: 0,
    explanation: `The short form is ${value}.`,
    params: {},
    answerText: { value, format },
  });
};

const ipv6 = make('2001:db8::1', 'ipv6', 0);

describe('PracticeLab address answers', () => {
  it.each([
    [
      make('192.168.1.64', 'ipv4', 3232235840),
      'Type the address, for example 192.168.1.64.',
    ],
    [
      make('192.168.1.64/26', 'cidr', 26),
      'Type the address and prefix, for example 192.168.1.64/26.',
    ],
    [ipv6, 'Type the address, for example 2001:db8::1.'],
  ])('shows the hint and the input attributes', (generate, hint) => {
    render(<PracticeLab generate={generate} count={1} seed={1} />);
    expect(screen.getByText(hint)).toBeInTheDocument();
    const box = answerBox();
    expect(box).toHaveAttribute('inputmode', 'text');
    expect(box).toHaveAttribute('autocomplete', 'off');
    expect(box).toHaveAttribute('autocapitalize', 'off');
    expect(box).toHaveAttribute('spellcheck', 'false');
    expect(box).toHaveAccessibleDescription(hint);
  });

  it('keeps the number hint for numeric problems', () => {
    const numeric = (): Problem => ({
      id: 'n',
      prompt: 'Type 5',
      answer: 5,
      tolerance: 0,
      explanation: 'e',
      params: {},
    });
    render(<PracticeLab generate={numeric} count={1} seed={1} />);
    expect(
      screen.getByText('Type just a number, with no units.'),
    ).toBeVisible();
    expect(answerBox()).not.toHaveAttribute('autocapitalize');
  });

  it('accepts another way of writing the address, marks a wrong one, fires onDone once', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(<PracticeLab generate={ipv6} count={1} seed={1} onDone={onDone} />);
    await typeAnswer(user, '2001:db8::2');
    await check(user);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Not quite');
    expect(status).toHaveTextContent('The short form is 2001:db8::1.');
    await typeAnswer(user, '2001:DB8:0:0:0:0:0:1');
    await check(user);
    expect(status).toHaveTextContent('Correct');
    expect(onDone).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows the format message for a typo without counting it as a miss', async () => {
    const user = userEvent.setup();
    render(<PracticeLab generate={ipv6} count={1} seed={1} />);
    await typeAnswer(user, ':::');
    await check(user);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Type the address in groups of hex digits separated by colons',
    );
    expect(screen.getByRole('status')).not.toHaveTextContent('short form');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <PracticeLab generate={ipv6} count={1} seed={1} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
