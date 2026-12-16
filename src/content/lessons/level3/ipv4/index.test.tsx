// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { renderLessonPage } from '@/test/renderLessonPage';
import { addressBits } from './logic';
import { quiz } from './quiz';

const ID = 'l3-ipv4';
const PATH = `/learn/level-3/${ID}`;
const SIM = 'Simulation: an IPv4 address as 32 bits and as four numbers';
const LAB = 'lab-l3-ipv4-practice';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'IPv4' },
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
  const bits = /octet number (\d) of ([\d.]+) in binary/.exec(text);
  if (bits?.[1] !== undefined && bits[2] !== undefined) {
    return addressBits(bits[2])?.octets[Number(bits[1]) - 1]?.bits ?? '';
  }
  const dec = /Convert the octet ([01]{8}) to decimal/.exec(text);
  if (dec?.[1] !== undefined) return String(parseInt(dec[1], 2));
  const scope = /Is ([\d.]+) a private address/.exec(text);
  if (scope?.[1] !== undefined) {
    const code = { private: 0, public: 1, special: 2 } as const;
    return String(code[classifyIPv4(scope[1])?.scope ?? 'special']);
  }
  const count = /addresses are in ([\d./]+)\?/.exec(text);
  if (count?.[1] !== undefined) {
    return String(subnetInfo(count[1])?.totalAddresses);
  }
  throw new Error('no IPv4 problem on screen');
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

describe('lesson: IPv4', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'What an IP address is for: naming a network and a device',
      '32 bits and the dotted quad',
      'Binary to decimal by hand',
      'How many addresses exist, and why they ran out',
      'Public, private and special addresses',
      'Classes A, B and C: the old way, and why CIDR replaced it',
      'How a device gets an address, and what an address does not tell you',
      'Common mistakes and myths about IPv4 addresses',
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

  it('the simulation has 8 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 8')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Here is the address 192\.168\.1\.10/);
    await stepToEnd(user, sim, 2);
    expect(caption).toHaveTextContent('Octet 1 is 11000000: 128 + 64 = 192.');
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /Written so far: 192\.$/,
    );
    await stepToEnd(user, sim, 4);
    expect(within(sim).getByText('Step 7 of 8')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^Write the four numbers/);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 8 of 8')).toBeInTheDocument();
    expect(caption).toHaveTextContent('Private (RFC 1918)');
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

  it('the try-it changes its verdict as bits are flipped', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'Flip the bits of an address',
    }).parentElement;
    if (card === null) throw new Error('no try-it card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent(/^192\.168\.1\.10: Private/);
    await user.click(
      within(card).getByRole('button', { name: 'Bit 8, currently 1' }),
    );
    expect(status).toHaveTextContent(/^192\.40\.1\.10: Public/);
    await user.click(within(card).getByRole('button', { name: 'Loopback' }));
    expect(status).toHaveTextContent(/^127\.0\.0\.1: Loopback/);
  });

  it('the practice lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'IPv4 practice' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    const right = currentAnswer();
    await user.type(field, /^[01]{8}$/.test(right) ? '1'.repeat(9) : '-5');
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
