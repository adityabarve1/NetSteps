// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { crcRemainder, parityBit } from '@/netcore/checksum';
import { renderLessonPage } from '@/test/renderLessonPage';
import { receiverRemainder } from './logic';
import { quiz } from './quiz';

const ID = 'l2-error-detection';
const PATH = `/learn/level-2/${ID}`;
const SIM = 'Simulation: a CRC division, a good codeword and two damaged ones';
const LAB = 'lab-l2-crc-practice';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Error detection: parity, checksum, CRC' },
    { timeout: 5000 },
  );
  return view;
}

async function answerQuiz(user: User) {
  for (const q of quiz) {
    const right = q.options[q.correctIndex] ?? '';
    const card = screen.getByRole('group', {
      name: new RegExp(q.prompt.slice(0, 30)),
    });
    await user.click(within(card).getByRole('radio', { name: right }));
  }
  await user.click(screen.getByRole('button', { name: 'Submit answers' }));
}

async function stepToEnd(user: User, sim: HTMLElement, clicks: number) {
  for (let i = 0; i < clicks; i += 1) {
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
  }
}

// The right answer for the problem on screen, worked out from its own words.
function currentAnswer(): string {
  const lab = screen.getByRole('group', { name: 'Practice problems' });
  const text = lab.textContent;
  const parity = /uses (even|odd) parity\. The data bits are ([01]+)\./.exec(
    text,
  );
  if (parity?.[1] !== undefined && parity[2] !== undefined) {
    return String(parityBit(parity[2], parity[1] as 'even' | 'odd'));
  }
  const rem = /The data is ([01]+) and the generator is ([01]+)\./.exec(text);
  if (rem?.[1] !== undefined && rem[2] !== undefined) {
    return crcRemainder(rem[1], rem[2]);
  }
  const recv = /receives the bits ([01]+) and divides them by ([01]+)\./.exec(
    text,
  );
  if (recv?.[1] !== undefined && recv[2] !== undefined) {
    return receiverRemainder(recv[1], recv[2]);
  }
  throw new Error('no CRC problem on screen');
}

async function solveLab(user: User, count: number) {
  const lab = screen.getByRole('group', { name: 'Practice problems' });
  for (let i = 0; i < count; i += 1) {
    await user.type(within(lab).getByLabelText('Your answer'), currentAnswer());
    await user.click(within(lab).getByRole('button', { name: 'Check' }));
    await user.click(
      within(lab).getByRole('button', {
        name: i === count - 1 ? 'Finish' : 'Next problem',
      }),
    );
  }
}

describe('lesson: Error detection', () => {
  it('shows every part in the order of the lesson recipe, with no real-computer part', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'Why bits go wrong, and the idea of a check value',
      'Parity: one extra bit and the count of 1s',
      'Checksums: add up the words and send the total',
      'CRC: long division with XOR',
      'What a CRC catches, and the damage that slips through',
      'Where each check is used: Ethernet, IP, TCP and UDP',
      'Detecting damage is not repairing it, and not security',
      'Common mistakes and myths about error checks',
      'Try it yourself',
      'Practice lab',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      8,
    );
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the simulation has 15 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 15')).toBeInTheDocument();
    expect(caption).toHaveTextContent(
      /^The sender wants to send 11010011101100/,
    );
    await stepToEnd(user, sim, 2);
    expect(caption).toHaveTextContent(/^The next 1 is at position 1\./);
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /the working bits are 00111011101100000/,
    );
    await stepToEnd(user, sim, 9);
    expect(within(sim).getByText('Step 12 of 15')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^The sender puts the remainder/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 3);
    expect(within(sim).getByText('Step 15 of 15')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/does not notice anything wrong/);
    expect(progress.completeLesson).not.toHaveBeenCalled();

    await answerQuiz(user);
    expect(progress.submitQuiz).toHaveBeenCalledWith(ID, 5, 5);
    expect(progress.completeLesson).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).toHaveBeenCalledWith(ID);
  });

  it('the quiz alone does not complete the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    expect(
      screen.getAllByRole('group', { name: /^Question \d of 5/ }),
    ).toHaveLength(5);
    await answerQuiz(user);
    expect(progress.submitQuiz).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('the try-it changes its verdict as bits are flipped', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Flip a bit',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^No bit is flipped yet/);
    await user.click(
      within(card).getByRole('button', { name: 'Flip one bit' }),
    );
    expect(status).toHaveTextContent('All three checks notice this damage.');
    await user.click(
      within(card).getByRole('button', { name: 'Flip two bits, two apart' }),
    );
    expect(status).toHaveTextContent('Not noticed by: Parity (1 extra bit).');
    await user.click(
      within(card).getByRole('button', { name: 'Flip two bits, seven apart' }),
    );
    expect(status).toHaveTextContent(
      'Not noticed by: Parity (1 extra bit), CRC with generator 1011 (3 bits).',
    );
  });

  it('the practice lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'CRC practice' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    const right = currentAnswer();
    await user.type(field, right === '0' ? '1' : '0'.repeat(right.length + 1));
    expect(progress.startLab).toHaveBeenCalledWith(LAB);
    await user.click(within(frame).getByRole('button', { name: 'Check' }));
    expect(within(frame).getByRole('status')).toHaveTextContent(/Not quite/);
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.clear(field);

    await solveLab(user, 5);
    expect(within(frame).getByRole('status')).toHaveTextContent(
      'You finished 5 problems.',
    );
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLab).toHaveBeenCalledWith(LAB);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('ends with a link to the next built lesson, or back to the course map when there is none', async () => {
    const lessons = curriculum.flatMap((level) => level.lessons);
    const at = lessons.findIndex((lesson) => lesson.id === ID);
    const next = lessons.slice(at + 1).find((lesson) => lesson.built);
    await open();
    if (next === undefined) {
      expect(
        screen.getByRole('link', { name: 'Back to the course map' }),
      ).toHaveAttribute('href', '/learn');
    } else {
      expect(
        screen.getByRole('link', { name: `Next: ${next.title}` }),
      ).toHaveAttribute('href', `/learn/${next.levelId}/${next.id}`);
    }
  });

  it('has no axe violations', async () => {
    const { container } = await open();
    expect(await axe(container)).toHaveNoViolations();
  });
});
