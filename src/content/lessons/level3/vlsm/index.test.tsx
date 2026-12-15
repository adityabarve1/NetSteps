// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { hostsToPrefix } from '@/netcore/cidr';
import { allocateVlsm } from '@/netcore/vlsm';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-vlsm';
const PATH = `/learn/level-3/${ID}`;
const SIM =
  'Simulation: the address space fills block by block, largest subnet first';
const LAB = 'lab-l3-vlsm-plan';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'VLSM' },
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
  const hold = /must hold (\d[\d,]*) hosts?\./.exec(text);
  if (hold?.[1] !== undefined) {
    return String(hostsToPrefix(Number(hold[1].replace(/,/g, ''))));
  }
  const parent = /(\d+\.\d+\.\d+\.\d+\/\d+)/.exec(text)?.[1] ?? '';
  const requests = [...text.matchAll(/\b([A-E]) needs (\d+) hosts?/g)].map(
    (m) => ({ name: m[1] ?? '', hosts: Number(m[2]) }),
  );
  const plan = allocateVlsm(parent, requests);
  if (text.includes('Type 1 for yes')) return plan.ok ? '1' : '0';
  if (!plan.ok) throw new Error('plan must fit');
  if (text.includes('network address of the second')) {
    return plan.allocations[1]?.network ?? '';
  }
  if (text.includes('not inside any subnet block')) {
    return String(256 - plan.allocations.reduce((s, a) => s + a.size, 0));
  }
  return String(plan.totalWasted);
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

describe('lesson: VLSM', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'The problem: one size for every subnet',
      'The VLSM idea: a different prefix for each subnet',
      'The recipe: add 2, round up, largest first, place',
      'A worked plan: six subnets in one /24',
      'Links between routers: /30 and /31',
      'Leaving room to grow',
      'Common mistakes and myths about VLSM',
      'Try it yourself',
      'Practice lab',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      6,
    );
    expect(
      screen.queryByRole('heading', { name: 'On your own computer' }),
    ).toBeNull();
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the simulation has 7 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 7')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Subnet A needs 100 hosts/);
    for (let i = 0; i < 5; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^Subnet P2 needs 2 hosts/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 7 of 7')).toBeInTheDocument();
    expect(caption).toHaveTextContent('47 usable addresses');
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
    const frame = screen.getByRole('group', { name: 'VLSM planning' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();
    const field = within(frame).getByLabelText('Your answer');
    const shown = screen.getByRole('group', {
      name: 'Practice problems',
    }).textContent;
    await user.type(
      field,
      shown.includes('four numbers with dots') ? '0.0.0.0' : '-5',
    );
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
