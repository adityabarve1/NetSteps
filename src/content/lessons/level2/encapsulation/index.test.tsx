// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { encapsulate } from '@/netcore/encapsulation';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l2-encapsulation';
const PATH = `/learn/level-2/${ID}`;
const SIM = 'Simulation: wrapping a message in headers and unwrapping it';
const LAB = 'lab-l2-frame-sizes';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Encapsulation and headers' },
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
  const size = /A (\d+)-byte message/.exec(text)?.[1];
  const named = /with (TCP|UDP) over IPv4/.exec(text)?.[1];
  if (text.includes('padding bytes does Ethernet add') && size !== undefined) {
    return String(encapsulate(Number(size), 'udp')[3]?.paddingBytes);
  }
  if (text.includes('bytes of headers and trailer')) {
    return named === 'UDP' ? '46' : '58';
  }
  if (size !== undefined) {
    const t = named === 'UDP' ? 'udp' : 'tcp';
    return String(encapsulate(Number(size), t)[3]?.totalBytes);
  }
  throw new Error('no frame problem on screen');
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

describe('lesson: Encapsulation and headers', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'What encapsulation is: wrapping data on the way down',
      'What a header holds, and what a trailer is',
      'Wrapping 100 bytes, step by step',
      'Unwrapping: how each layer knows what comes next',
      'Overhead, the MTU and the smallest frame',
      'What changes on the way: switches and routers',
      'Common mistakes and myths about headers',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      10,
    );
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the journey has 9 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 9')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Application:/);
    await stepToEnd(user, sim, 3);
    expect(caption).toHaveTextContent('The frame is now 158 bytes.');
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /At PC1 the message is now a frame of 158 bytes/,
    );
    await stepToEnd(user, sim, 1);
    expect(caption).toHaveTextContent(/^On the wire:/);
    await stepToEnd(user, sim, 3);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 9 of 9')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Application, on PC2:/);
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

  it('the try-it changes its verdict with the message size', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'How big is the frame?',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^Mostly data/);
    expect(status).toHaveTextContent('The frame is 158 bytes');
    await user.click(within(card).getByRole('button', { name: '1 byte' }));
    expect(status).toHaveTextContent(/^Mostly overhead/);
    expect(status).toHaveTextContent('The frame is 64 bytes');
    await user.click(
      within(card).getByRole('button', { name: 'Largest that fits' }),
    );
    expect(status).toHaveTextContent('the largest message that fits');
    expect(status).toHaveTextContent('The frame is 1518 bytes');
  });

  it('the lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'Frame sizes' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    const right = Number(currentAnswer());
    await user.type(field, String(right + 1));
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
