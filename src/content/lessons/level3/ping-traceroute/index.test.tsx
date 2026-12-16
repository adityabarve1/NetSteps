// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { fill, node } from '@/labs/builderTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-ping-traceroute';
const PATH = `/learn/level-3/${ID}`;
const SIM =
  'Simulation: traceroute sends probes with a growing TTL and each router that drops one reports itself';
const FAULT = 'lab-l3-find-the-fault';
const READ = 'lab-l3-read-traceroute';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'ping and traceroute' },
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

describe('lesson: ping and traceroute', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'Ping: asking "are you there?" with an ICMP echo',
      'Reading ping output: who sent the line?',
      'TTL: the counter that makes a router drop a packet',
      'Traceroute: probes with a growing TTL',
      'Reading a traceroute: rows, times, stars and loops',
      'What ping and traceroute cannot tell you',
      'A troubleshooting routine: from your computer outward',
      'Common mistakes and myths about ping and traceroute',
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

  it('the simulation has 8 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 8')).toBeInTheDocument();
    for (let i = 0; i < 5; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^Probe 3:/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 8 of 8')).toBeInTheDocument();
    expect(caption).toHaveTextContent('The table is complete');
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

  it('the try-it sends a ping with a chosen TTL', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(
      screen
        .getAllByRole('status')
        .some((el) =>
          el.textContent.includes(
            'Reply from 192.168.1.1: TTL expired in transit.',
          ),
        ),
    ).toBe(true);
  });

  it('the fault lab records completion once both faults are fixed, and labs never complete the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    expect(
      screen.getByRole('group', { name: 'Find the fault' }),
    ).toBeInTheDocument();
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.click(node('PC1'));
    await fill(user, 'Gateway (optional)', '192.168.1.1');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.click(node('Server'));
    await fill(user, 'Gateway (optional)', '192.168.2.1');
    await waitFor(() => {
      expect(progress.completeLab).toHaveBeenCalledWith(FAULT);
    });
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('the read-a-traceroute lab: a wrong address does not finish it, the right one does', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'Read a traceroute' });
    const terminal = within(frame).getByLabelText('Command line');
    await user.type(terminal, 'tracert 192.168.2.10{Enter}');
    expect(
      within(frame).getByText(/reports: Destination net unreachable\./),
    ).toBeInTheDocument();
    const box = within(frame).getByLabelText(
      'Address of the router that reports the problem',
    );
    const answerForm = box.closest('form');
    if (answerForm === null) throw new Error('answer form missing');
    await user.type(box, '10.0.0.10');
    await user.click(within(answerForm).getByRole('button', { name: 'Check' }));
    expect(within(frame).getByText(/Not yet\./)).toBeInTheDocument();
    expect(progress.completeLab).not.toHaveBeenCalledWith(READ);
    await user.clear(box);
    await user.type(box, ' 10.0.0.6 ');
    await user.click(within(answerForm).getByRole('button', { name: 'Check' }));
    expect(within(frame).getByText(/Right\./)).toBeInTheDocument();
    expect(progress.completeLab).toHaveBeenCalledWith(READ);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('the read lab has a Linux style and its output ends the row with !N', async () => {
    const user = userEvent.setup();
    await open();
    const frame = screen.getByRole('group', { name: 'Read a traceroute' });
    await user.click(within(frame).getByRole('radio', { name: 'Linux' }));
    await user.type(
      within(frame).getByLabelText('Command line'),
      'traceroute 192.168.2.10{Enter}',
    );
    expect(within(frame).getAllByText(/!N/).length).toBeGreaterThan(0);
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
