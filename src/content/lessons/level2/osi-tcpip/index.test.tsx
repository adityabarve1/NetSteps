// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { renderLessonPage } from '@/test/renderLessonPage';
import { LAYER_ITEMS, TRY_ITEMS } from './logic';
import { quiz } from './quiz';

const ID = 'l2-osi-tcpip';
const PATH = `/learn/level-2/${ID}`;
const SIM = 'Simulation: a message going down and up the layers';
const LAB = 'lab-l2-layers';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'OSI and TCP/IP' },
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

// The right layer for the problem on screen, worked out from its own words.
function currentAnswer(): string {
  const lab = screen.getByRole('group', { name: 'Practice problems' });
  const m = /At which OSI layer does (.+?) belong\?/.exec(lab.textContent);
  const item = LAYER_ITEMS.find((i) => i.item === m?.[1]);
  if (item === undefined) throw new Error('no layer problem on screen');
  return String(item.osi);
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

describe('lesson: OSI and TCP/IP', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();

    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'Why networks are built in layers',
      'The seven OSI layers, from cable to application',
      'The TCP/IP model: the four layers the internet uses',
      'A message going down one stack and up the other',
      'Which device works at which layer',
      'Where real protocols fit, and where they do not',
      'Common mistakes and myths about the layers',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      14,
    );
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the OSI journey has 15 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    const picture = within(sim).getByRole('img');

    expect(within(sim).getByText('Step 1 of 15')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Layer 7, Application:/);
    expect(picture).toHaveAccessibleName(
      /PC1 and PC2, each with a stack of 7 layers.*at PC1, layer 7, Application/,
    );
    await stepToEnd(user, sim, 7);
    expect(caption).toHaveTextContent(/^On the wire:/);
    expect(picture).toHaveAccessibleName(/crossing the cable/);
    await stepToEnd(user, sim, 6);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 15 of 15')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Layer 7, Application, on PC2:/);
    expect(progress.completeLesson).not.toHaveBeenCalled();

    await answerQuiz(user);
    expect(progress.submitQuiz).toHaveBeenCalledWith(ID, 5, 5);
    expect(progress.completeLesson).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).toHaveBeenCalledWith(ID);
  });

  it('the TCP/IP journey has 9 steps and also finishes the simulation', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    await user.click(screen.getByRole('radio', { name: 'TCP/IP, 4 layers' }));
    // Changing the model starts a fresh player, so look the group up again.
    const sim = screen.getByRole('group', { name: SIM });
    expect(within(sim).getByText('Step 1 of 9')).toBeInTheDocument();
    expect(within(sim).getByRole('status')).toHaveTextContent(
      /^Application layer:/,
    );
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /a stack of 4 layers/,
    );
    await stepToEnd(user, sim, 8);
    expect(within(sim).getByText('Step 9 of 9')).toBeInTheDocument();
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await answerQuiz(user);
    expect(progress.completeLesson).toHaveBeenCalledTimes(1);
  });

  it('switching the model starts the journey again instead of jumping to the end', async () => {
    const user = userEvent.setup();
    await open();
    const group = () => screen.getByRole('group', { name: SIM });
    await stepToEnd(user, group(), 12);
    expect(within(group()).getByText('Step 13 of 15')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'TCP/IP, 4 layers' }));
    expect(within(group()).getByText('Step 1 of 9')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'OSI, 7 layers' }));
    expect(within(group()).getByText('Step 1 of 15')).toBeInTheDocument();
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

  it('the try-it says how many to fix, with the reason, then all right', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Sort six things into their layers',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent('6 items still need a layer.');

    const selects = within(card).getAllByRole('combobox');
    expect(selects).toHaveLength(6);
    const select = (i: number): HTMLElement => {
      const s = selects[i];
      if (s === undefined) throw new Error(`no select ${String(i)}`);
      return s;
    };
    for (const [i, item] of TRY_ITEMS.entries()) {
      const osi = LAYER_ITEMS.find((l) => l.item === item)?.osi ?? 0;
      // The first item is answered wrongly on purpose (layer 3, not 7).
      await user.selectOptions(select(i), String(i === 0 ? 3 : osi));
    }
    expect(status).toHaveTextContent('1 to fix');
    expect(status).toHaveTextContent(
      'A web page request (HTTP) belongs at layer 7, Application, not layer 3, Network.',
    );
    expect(status).toHaveTextContent('HTTP is the language a browser');

    await user.selectOptions(select(0), '7');
    expect(status).toHaveTextContent('All in the right layer');
  });

  it('the model radios work from the keyboard: arrow keys switch the model', async () => {
    const user = userEvent.setup();
    await open();
    const osi = screen.getByRole('radio', { name: 'OSI, 7 layers' });
    osi.focus();
    expect(osi).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('radio', { name: 'TCP/IP, 4 layers' }),
    ).toBeChecked();
    expect(
      within(screen.getByRole('group', { name: SIM })).getByText('Step 1 of 9'),
    ).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'OSI, 7 layers' })).toBeChecked();
    expect(
      within(screen.getByRole('group', { name: SIM })).getByText(
        'Step 1 of 15',
      ),
    ).toBeInTheDocument();
  });

  it('the lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'Name the layer' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    const wrong = currentAnswer() === '1' ? '2' : '1';
    await user.type(field, wrong);
    expect(progress.startLab).toHaveBeenCalledWith(LAB);
    await user.click(within(frame).getByRole('button', { name: 'Check' }));
    expect(within(frame).getByRole('status')).toHaveTextContent(/Not quite/);
    expect(within(frame).getByRole('status')).toHaveTextContent(
      /whose job is to/,
    );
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
      expect(
        screen.queryByRole('link', { name: /^Next:/ }),
      ).not.toBeInTheDocument();
    } else {
      expect(
        screen.getByRole('link', { name: `Next: ${next.title}` }),
      ).toHaveAttribute('href', `/learn/${next.levelId}/${next.id}`);
      expect(
        screen.queryByRole('link', { name: 'Back to the course map' }),
      ).not.toBeInTheDocument();
    }
  });

  it('has no axe violations', async () => {
    const { container } = await open();
    expect(await axe(container)).toHaveNoViolations();
  });
});
