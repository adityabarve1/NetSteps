// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { formatMac } from '@/netcore/mac';
import { renderLessonPage } from '@/test/renderLessonPage';
import { PC2_MAC } from './labNet';
import { quiz } from './quiz';

const ID = 'l2-ethernet-and-mac-addresses';
const PATH = `/learn/level-2/${ID}`;
const SIM =
  'Simulation: four computers share one cable and each decides which frames to keep';
const PRACTICE_LAB = 'lab-l2-mac-practice';
const FIND_LAB = 'lab-l2-find-mac';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Ethernet and MAC addresses' },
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
  const hex = /octet ([0-9A-F]{2})/.exec(text)?.[1];
  if (hex === undefined) throw new Error('no octet on screen');
  const value = parseInt(hex, 16);
  if (text.includes('in decimal')) return String(value);
  if (text.includes('as 8 bits')) return value.toString(2).padStart(8, '0');
  if (text.includes('unicast or multicast')) return String(value & 1);
  throw new Error('no MAC problem on screen');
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

describe('lesson: Ethernet and MAC addresses', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'What Ethernet is: the common wired language',
      'The MAC address: 48 bits for one adapter',
      'Reading a MAC address: the OUI and the two flag bits',
      'Unicast, broadcast and multicast: who keeps the frame',
      'The Ethernet frame, field by field',
      'Sharing one wire: collisions, CSMA/CD and full duplex',
      'Why a device has both a MAC address and an IP address',
      'Common mistakes and myths about MAC addresses',
      'Try it yourself',
      'Practice lab',
      'On your own computer',
      'Why it matters',
      'Check yourself',
      'Recap',
      'Key terms',
    ]);
    expect(screen.getAllByRole('button', { name: /^Go deeper:/ })).toHaveLength(
      11,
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
    expect(caption).toHaveTextContent(/^Four computers share one cable/);
    await stepToEnd(user, sim, 2);
    expect(caption).toHaveTextContent(/^Each adapter reads the destination/);
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /PC1 sends, PC2 ignores, PC3 accepts, PC4 ignores/,
    );
    await stepToEnd(user, sim, 4);
    expect(caption).toHaveTextContent(/^A multicast address names a group/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 8 of 8')).toBeInTheDocument();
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

  it('the try-it changes its verdict with the address', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Read a MAC address',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^Unicast, set by the maker/);
    await user.click(within(card).getByRole('button', { name: 'Broadcast' }));
    expect(status).toHaveTextContent(/^Broadcast:/);
    await user.click(within(card).getByRole('button', { name: 'Multicast' }));
    expect(status).toHaveTextContent(/^Multicast:/);
    await user.click(
      within(card).getByRole('button', { name: 'Random-looking' }),
    );
    expect(status).toHaveTextContent(/^Unicast, set by software/);
  });

  it('the practice lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'MAC practice' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    await user.type(field, currentAnswer() === '0' ? '1' : '0');
    expect(progress.startLab).toHaveBeenCalledWith(PRACTICE_LAB);
    await user.click(within(frame).getByRole('button', { name: 'Check' }));
    expect(within(frame).getByRole('status')).toHaveTextContent(/Not quite/);
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.clear(field);

    await solveLab(user, 5);
    expect(within(frame).getByRole('status')).toHaveTextContent(
      'You finished 5 problems.',
    );
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLab).toHaveBeenCalledWith(PRACTICE_LAB);
    expect(progress.completeLesson).not.toHaveBeenCalled();
  });

  it('the find-a-MAC lab records completion only for PC2’s address', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const lab = screen.getByRole('group', { name: 'Find a MAC address' });
    await user.click(within(lab).getByLabelText('Command line'));
    await user.paste('getmac');
    await user.keyboard('{Enter}');
    expect(within(lab).getByRole('log')).toHaveTextContent(
      formatMac(PC2_MAC, 'windows'),
    );

    const field = within(lab).getByLabelText(/^PC2.s MAC address$/);
    await user.type(field, '00-00-5E-00-53-01');
    await user.click(within(lab).getByRole('button', { name: 'Check' }));
    expect(progress.completeLab).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, formatMac(PC2_MAC, 'macos'));
    await user.click(within(lab).getByRole('button', { name: 'Check' }));
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLab).toHaveBeenCalledWith(FIND_LAB);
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
