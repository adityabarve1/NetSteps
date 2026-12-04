// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { addDevices, cable, node } from '@/labs/builderTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l2-switches';
const PATH = `/learn/level-2/${ID}`;
const SIM = 'Simulation: a switch learns which computer is on which port';
const LAB = 'lab-l2-switch-table';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Switches' },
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

async function ping(user: User, target: string) {
  await user.click(node('PC1'));
  const openTerminal = screen.queryByRole('button', { name: 'Open terminal' });
  if (openTerminal !== null) await user.click(openTerminal);
  await user.click(screen.getByLabelText('Command line'));
  await user.paste(`ping ${target}`);
  await user.keyboard('{Enter}');
}

describe('lesson: Switches', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'The problem a switch solves: one box instead of a cable to everyone',
      'How a switch learns: it reads the source address',
      'Forward, flood or filter: what a switch does with each frame',
      'Broadcasts, unknown destinations and the two kinds of domain',
      'Forgetting: aging, unplugged cables and moved devices',
      'Inside a switch: store-and-forward, cut-through and managed boxes',
      'More than one switch: trunks, loops and broadcast storms',
      'Common mistakes and myths about switches',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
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

  it('the simulation has 7 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 7')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Switch1 is new, so its MAC table/);
    await stepToEnd(user, sim, 1);
    expect(caption).toHaveTextContent(/^PC1 sends a frame to PC3/);
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /PC1 sends, PC2 gets it, PC3 gets it, PC4 gets it/,
    );
    await stepToEnd(user, sim, 1);
    expect(caption).toHaveTextContent(/forwards the frame to PC1 only/);
    expect(
      within(sim).getByRole('table', { name: /Switch1.s MAC table/ }),
    ).toBeInTheDocument();
    await stepToEnd(user, sim, 3);
    expect(caption).toHaveTextContent(/^Five minutes pass/);
    expect(within(sim).getByText(/MAC table is empty/)).toBeInTheDocument();
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 7 of 7')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Summary:/);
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

  it('the try-it changes its verdict with what is sent', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Send a frame',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^Nothing sent yet/);
    await user.click(within(card).getByRole('button', { name: 'Send frame' }));
    expect(status).toHaveTextContent(/^Flood:/);
    await user.click(within(card).getByLabelText('Hub'));
    await user.click(within(card).getByRole('button', { name: 'Send frame' }));
    expect(status).toHaveTextContent(/^Repeat:/);
  });

  it('the lab records completion only once the table and the pings are right', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const lab = screen.getByRole('group', { name: 'Fill a switch table' });
    expect(within(lab).getByText('0 of 3 goals done')).toBeInTheDocument();

    for (const name of ['PC1', 'PC2', 'PC3']) {
      await cable(user, name, 'Switch1');
    }
    expect(within(lab).getByText('2 of 3 goals done')).toBeInTheDocument();
    expect(progress.startLab).toHaveBeenCalledWith(LAB);
    expect(progress.completeLab).not.toHaveBeenCalled();

    await ping(user, '192.168.1.20');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await ping(user, '192.168.1.30');
    expect(
      within(lab).getByText('All goals done. Nice work!'),
    ).toBeInTheDocument();
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLab).toHaveBeenCalledWith(LAB);
    expect(progress.completeLesson).not.toHaveBeenCalled();

    // Waiting five minutes empties the table and turns the table goal off again.
    await user.click(
      within(lab).getByRole('button', { name: 'Wait 5 minutes' }),
    );
    expect(within(lab).getByText('2 of 3 goals done')).toBeInTheDocument();
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
  });

  it('the lab starts with three addressed computers and a switch, and no cables', async () => {
    await open();
    const lab = screen.getByRole('group', { name: 'Fill a switch table' });
    for (const name of ['PC1', 'PC2', 'PC3', 'Switch1']) {
      expect(
        within(lab).getByRole('button', { name: new RegExp(`^${name},`) }),
      ).toBeInTheDocument();
    }
    expect(
      screen.queryAllByRole('img', { name: /^Cable between/ }),
    ).toHaveLength(0);
    expect(
      within(lab).getByText('Empty. Switch1 has not seen a frame yet.'),
    ).toBeInTheDocument();
    // The palette still lets the learner add devices.
    await addDevices(userEvent.setup(), 'Add a computer');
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
