// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { formatIPv6, ipv6Kind, parseIPv6, subnetsInside } from '@/netcore/ipv6';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-ipv6';
const PATH = `/learn/level-3/${ID}`;
const SIM = 'Simulation: an IPv6 address is shortened step by step';
const LAB = 'lab-l3-ipv6-practice';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'IPv6' },
    { timeout: 5000 },
  );
  return view;
}

async function answerQuiz(user: User) {
  for (const q of quiz) {
    const right = q.options[q.correctIndex] ?? '';
    const card = screen.getByRole('group', {
      name: new RegExp(
        q.prompt.slice(0, 30).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'),
      ),
    });
    await user.click(within(card).getByRole('radio', { name: right }));
  }
  await user.click(screen.getByRole('button', { name: 'Submit answers' }));
}

// The right answer for the problem on screen, worked out from its own words.
function currentAnswer(): string {
  const text = screen.getByRole('group', {
    name: 'Practice problems',
  }).textContent;
  const full = /short form: ((?:[0-9a-f]{4}:){7}[0-9a-f]{4})\./.exec(text)?.[1];
  if (full !== undefined) return formatIPv6(parseIPv6(full) ?? []);
  const zeros = /In the address ([0-9a-f:]+), how many/.exec(text)?.[1];
  if (zeros !== undefined) {
    return String((parseIPv6(zeros) ?? []).filter((g) => g === 0).length);
  }
  const typed = /Look at the address ([0-9a-f:]+) and/.exec(text)?.[1];
  if (typed !== undefined) {
    const kind = ipv6Kind(parseIPv6(typed) ?? []).kind;
    return kind === 'link-local'
      ? '0'
      : kind === 'unique-local'
        ? '1'
        : kind === 'multicast'
          ? '3'
          : '2';
  }
  const outer = Number(/inside a \/(\d+)\?/.exec(text)?.[1]);
  return subnetsInside(outer, 64);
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

describe('lesson: IPv6', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'Why a new version of IP exists',
      'Writing a 128-bit address: groups and ::',
      'Address types and their prefixes',
      'How a device gets its IPv6 address',
      'What changes from IPv4',
      'Living with both: dual stack',
      'Common mistakes and myths about IPv6',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      7,
    );
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the simulation has 5 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 5')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^The address with all eight groups/);
    for (let i = 0; i < 3; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^Rule 3: write :: in place/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 5 of 5')).toBeInTheDocument();
    expect(caption).toHaveTextContent('2001:db8::8:800:200c:417a');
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

  it('the practice lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'IPv6 practice' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();
    const field = within(frame).getByLabelText('Your answer');
    const shown = screen.getByRole('group', {
      name: 'Practice problems',
    }).textContent;
    await user.type(field, shown.includes('short form') ? '::9' : '-5');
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
