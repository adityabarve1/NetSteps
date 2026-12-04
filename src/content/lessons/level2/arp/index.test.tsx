// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { node } from '@/labs/builderTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l2-arp';
const PATH = `/learn/level-2/${ID}`;
const SIM =
  'Simulation: a computer asks who has an IP address and keeps the answer';
const LAB = 'lab-l2-arp-cache';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'ARP' },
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

async function type(user: User, command: string) {
  await user.click(screen.getByLabelText('Command line'));
  await user.paste(command);
  await user.keyboard('{Enter}');
}

async function openTerminalOf(user: User, name: string) {
  await user.click(node(name));
  const openTerminal = screen.queryByRole('button', { name: 'Open terminal' });
  if (openTerminal !== null) await user.click(openTerminal);
}

describe('lesson: ARP', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'The gap ARP fills: you know the IP address, Ethernet needs the MAC',
      'The ARP request: a question for the whole network',
      'The reply and the cache: ask once, remember for a while',
      'How long the cache lasts, and what goes wrong',
      'Talking to another network: ARP for the gateway',
      'Special ARP messages: announcements, probes and IPv6',
      'ARP trusts everyone: why a false answer can work',
      'Common mistakes and myths about ARP',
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

  it('the simulation has 9 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 9')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^PC1 wants to ping 192\.168\.1\.20/);
    await stepToEnd(user, sim, 1);
    expect(caption).toHaveTextContent(/^PC1 sends an ARP request/);
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /ARP request from PC1 to everyone \(broadcast\)\. PC1 sends, PC2 hears it, PC3 hears it/,
    );
    await stepToEnd(user, sim, 2);
    expect(caption).toHaveTextContent(/^PC2 answers with an ARP reply/);
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /ARP reply from PC2 to PC1\. PC1 gets it, PC2 sends, PC3 hears nothing/,
    );
    await stepToEnd(user, sim, 1);
    expect(
      within(sim).getByRole('table', { name: /PC1.s ARP cache/ }),
    ).toBeInTheDocument();
    expect(within(sim).getByText(/PC3.s ARP cache is empty/)).toBeVisible();
    await stepToEnd(user, sim, 3);
    expect(caption).toHaveTextContent(/no ARP question this time/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 9 of 9')).toBeInTheDocument();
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

  it('the try-it changes its verdict: the first ping asks, the second does not, an unused address fails', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Ping from PC1',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^Nothing sent yet/);
    await user.click(within(card).getByRole('button', { name: 'Ping' }));
    expect(status).toHaveTextContent(/^ARP needed: yes/);
    await user.click(within(card).getByRole('button', { name: 'Ping' }));
    expect(status).toHaveTextContent(/^ARP needed: no/);
    await user.selectOptions(
      within(card).getByLabelText('Ping this address'),
      '192.168.1.99',
    );
    await user.click(within(card).getByRole('button', { name: 'Ping' }));
    expect(status).toHaveTextContent(/nobody answered/);
  });

  it('the lab starts cabled with empty caches and records completion only when the caches are right', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const lab = screen.getByRole('group', { name: 'Fill an ARP cache' });
    expect(within(lab).getByText('0 of 3 goals done')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /^Cable between/ })).toHaveLength(
      3,
    );
    expect(progress.completeLab).not.toHaveBeenCalled();

    await openTerminalOf(user, 'PC1');
    await type(user, 'arp -a');
    expect(within(lab).getByText(/No ARP Entries Found/)).toBeInTheDocument();
    await type(user, 'ping 192.168.1.20');
    await type(user, 'arp -a');
    expect(
      within(lab).getByText(/192\.168\.1\.20\s+00-00-5e-00-53-02/),
    ).toBeInTheDocument();
    expect(within(lab).getByText('2 of 3 goals done')).toBeInTheDocument();
    expect(progress.completeLab).not.toHaveBeenCalled();

    await type(user, 'ping 192.168.1.30');
    expect(
      within(lab).getByText('All goals done. Nice work!'),
    ).toBeInTheDocument();
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLab).toHaveBeenCalledWith(LAB);
    expect(progress.completeLesson).not.toHaveBeenCalled();

    // Break it on purpose: an address nobody owns gets no answer.
    await type(user, 'ping 192.168.1.99');
    expect(
      within(lab).getAllByText(/Destination host unreachable/).length,
    ).toBeGreaterThan(0);

    // Waiting a minute empties every cache and turns the goals off again.
    await user.click(
      within(lab).getByRole('button', { name: 'Wait 1 minute' }),
    );
    expect(within(lab).getByText('0 of 3 goals done')).toBeInTheDocument();
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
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
