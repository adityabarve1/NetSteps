// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { cable, fill, node } from '@/labs/builderTestKit';
import { address } from '@/labs/routerUiTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-routers-routing-tables';
const PATH = `/learn/level-3/${ID}`;
const SIM =
  'Simulation: one packet crosses two routers, and the frame changes at each hop';
const JOIN = 'lab-l3-join-two-networks';
const WHICH = 'lab-l3-which-route';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Routers and routing tables' },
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

describe('lesson: Routers and routing tables', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'What a router does, and how it differs from a switch',
      'The default gateway: where a computer sends everything else',
      'The routing table and where its rows come from',
      'Longest prefix match: the most specific row wins',
      'Following one packet, hop by hop',
      'When routing goes wrong: five failures and their messages',
      'Common mistakes and myths about routers',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      5,
    );
  });

  it('opens the lesson once', async () => {
    const { progress } = await open();
    await waitFor(() => {
      expect(progress.openLesson).toHaveBeenCalledTimes(1);
    });
    expect(progress.openLesson).toHaveBeenCalledWith(ID);
  });

  it('the simulation has 11 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 11')).toBeInTheDocument();
    for (let i = 0; i < 9; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^PC2 receives the request/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 11 of 11')).toBeInTheDocument();
    expect(caption).toHaveTextContent('reached PC1 with TTL 62');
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

  it('the builder lab records completion once the two networks are joined, and labs never complete the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    expect(
      screen.getByRole('group', { name: 'Join two networks with a router' }),
    ).toBeInTheDocument();
    await cable(user, 'PC1', 'Router1');
    await cable(user, 'PC2', 'Router1');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.click(node('Router1'));
    await address(user, /^eth0/, '192.168.1.1', '/24');
    await address(user, /^eth1/, '192.168.2.1', '/24');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.click(node('PC1'));
    await fill(user, 'Gateway (optional)', '192.168.1.1');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.click(node('PC2'));
    await fill(user, 'Gateway (optional)', '192.168.2.1');
    await waitFor(() => {
      expect(progress.completeLab).toHaveBeenCalledWith(JOIN);
    });
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('the practice lab starts when the learner types and shows five problems', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'Which route?' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();
    await user.type(within(frame).getByLabelText('Your answer'), '9');
    expect(progress.startLab).toHaveBeenCalledWith(WHICH);
    expect(progress.completeLab).not.toHaveBeenCalled();
  });

  it('says on its first line that the real-computer part is for your own device and network', async () => {
    await open();
    expect(
      screen.getAllByText(/^Only do this on your own device and network\./)
        .length,
    ).toBeGreaterThanOrEqual(1);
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
