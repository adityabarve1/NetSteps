// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { node } from '@/labs/builderTestKit';
import { natBox, paste, routes } from '@/labs/routerUiTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-nat';
const PATH = `/learn/level-3/${ID}`;
const SIM =
  'Simulation: one router translates the connections of two computers';
const LAB = 'lab-l3-nat-table';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'NAT' },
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

async function ping(user: User, from: string) {
  await user.click(node(from));
  const open = screen.queryByRole('button', { name: 'Open terminal' });
  if (open !== null) await user.click(open);
  await user.click(screen.getByLabelText('Command line'));
  await user.paste('ping 203.0.113.50');
  await user.keyboard('{Enter}');
}

describe('lesson: NAT', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'The problem NAT solves: many devices, few public addresses',
      'What NAT does to a packet, out and back',
      'The translation table: one row for each connection',
      'Why unsolicited packets are dropped, and why NAT is not a firewall',
      'Timeouts and ports: how long rows last and how many fit',
      'What NAT breaks, and port forwarding',
      'Carrier-grade NAT, double NAT and IPv6',
      'Common mistakes and myths about NAT',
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

  it('the simulation has 11 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 11')).toBeInTheDocument();
    for (let i = 0; i < 9; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^Nothing is sent for 2 hours and 4/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 11 of 11')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^In short:/);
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

  it('the try-it changes its verdict when the learner presses Send', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Three computers, one outside address',
    }).parentElement;
    if (card === null) throw new Error('no card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent('Nothing has happened yet');
    await user.click(within(card).getByRole('button', { name: 'Send' }));
    expect(status).toHaveTextContent(/^Sent\./);
    expect(status).toHaveTextContent('198.51.100.7:49152');
  });

  it('the builder lab records completion only after NAT really carries a ping, and labs never complete the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    expect(
      screen.getByRole('group', { name: 'NAT table' }),
    ).toBeInTheDocument();
    await ping(user, 'PC1');
    expect(
      screen.getAllByText(
        /Reply from 192\.168\.1\.1: Destination net unreachable/,
      ),
    ).toHaveLength(4);
    expect(progress.completeLab).not.toHaveBeenCalled();

    await user.click(node('R1'));
    const box = within(routes());
    await paste(user, box.getByLabelText('Destination network'), '0.0.0.0');
    await paste(user, box.getByLabelText('Route mask'), '/0');
    await paste(user, box.getByLabelText('Next hop'), '198.51.100.1');
    await user.click(box.getByRole('button', { name: 'Add route' }));
    await ping(user, 'PC1');
    expect(screen.getAllByText(/Request timed out/).length).toBeGreaterThan(0);
    expect(progress.completeLab).not.toHaveBeenCalled();

    await user.click(node('R1'));
    await user.click(
      within(natBox()).getByRole('checkbox', { name: /Translate private/ }),
    );
    expect(progress.completeLab).not.toHaveBeenCalled();
    await ping(user, 'PC1');
    await waitFor(() => {
      expect(progress.completeLab).toHaveBeenCalledWith(LAB);
    });
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/Reply from 203\.0\.113\.50: bytes=32 .* TTL=126/)
        .length,
    ).toBeGreaterThan(0);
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
