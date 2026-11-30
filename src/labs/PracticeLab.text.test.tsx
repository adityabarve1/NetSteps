import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { PracticeLab } from '@/labs/PracticeLab';
import type { Problem } from '@/labs/practice';
import { answerBox, check, typeAnswer } from '@/labs/practiceTestKit';

const hexProblem = (): Problem => ({
  id: 'hex-5e',
  prompt: 'Write 94 in hex.',
  answer: 0x5e,
  tolerance: 0,
  explanation: '94 is 5 sixteens and 14 ones, so 5E.',
  params: {},
  answerText: { value: '5e', format: 'hex' },
});
const bitsProblem = (): Problem => ({
  id: 'bits-1011',
  prompt: 'Write 11 in binary.',
  answer: 11,
  tolerance: 0,
  explanation: '11 is 8 + 2 + 1, so 1011.',
  params: {},
  answerText: { value: '1011', format: 'bits' },
});

describe('PracticeLab text answers', () => {
  it('shows the hex hint and input attributes', () => {
    render(<PracticeLab generate={hexProblem} count={1} seed={1} />);
    expect(
      screen.getByText('Type hex digits, for example 5E.'),
    ).toBeInTheDocument();
    const box = answerBox();
    expect(box).toHaveAttribute('inputmode', 'text');
    expect(box).toHaveAttribute('autocomplete', 'off');
    expect(box).toHaveAttribute('spellcheck', 'false');
    expect(box).toHaveAccessibleDescription('Type hex digits, for example 5E.');
  });

  it('shows the bits hint', () => {
    render(<PracticeLab generate={bitsProblem} count={1} seed={1} />);
    expect(
      screen.getByText('Type the bits, for example 1011.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Type just a number/)).not.toBeInTheDocument();
  });

  it('accepts 0x5E, marks 05e wrong with the explanation, and fires onDone once', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <PracticeLab generate={hexProblem} count={1} seed={1} onDone={onDone} />,
    );
    await typeAnswer(user, '05e');
    await check(user);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Not quite');
    expect(status).toHaveTextContent('94 is 5 sixteens');
    await typeAnswer(user, '0x5E');
    await check(user);
    expect(screen.getByRole('status')).toHaveTextContent('Correct');
    expect(onDone).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(
      '0 were right on the first try',
    );
  });

  it('treats invalid text as a typo: friendly message, no explanation, not a miss', async () => {
    const user = userEvent.setup();
    render(<PracticeLab generate={hexProblem} count={1} seed={1} />);
    await typeAnswer(user, 'g1');
    await check(user);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Type hex digits 0 to 9 and A to F.');
    expect(status).not.toHaveTextContent('94 is 5 sixteens');
    await typeAnswer(user, '5e');
    await check(user);
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 was right on the first try',
    );
  });

  it('bits: a leading zero is wrong, not invalid', async () => {
    const user = userEvent.setup();
    render(<PracticeLab generate={bitsProblem} count={1} seed={1} />);
    await typeAnswer(user, '01011');
    await check(user);
    expect(screen.getByRole('status')).toHaveTextContent('11 is 8 + 2 + 1');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <PracticeLab generate={hexProblem} count={1} seed={1} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
