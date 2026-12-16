// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { hostsToPrefix, maskToPrefix, subnetInfo } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { renderLessonPage } from '@/test/renderLessonPage';
import { sameNetwork } from './logic';
import { quiz } from './quiz';

const ID = 'l3-subnetting-cidr';
const PATH = `/learn/level-3/${ID}`;
const SIM =
  'Simulation: the prefix slider moves the line between network bits and host bits';
const LAB = 'lab-l3-subnet-practice';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Subnetting and CIDR' },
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

async function stepToEnd(user: User, sim: HTMLElement, clicks: number) {
  for (let i = 0; i < clicks; i += 1) {
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
  }
}

// The right answer for the problem on screen, worked out from its own words
// with cidr.ts. Returns a text a learner could type.
function currentAnswer(): string {
  const lab = screen.getByRole('group', { name: 'Practice problems' });
  const text = lab.textContent;
  const addr =
    /What is the (network|broadcast|first usable host) address.* of ([\d./]+)\?/.exec(
      text,
    );
  if (addr?.[1] !== undefined && addr[2] !== undefined) {
    const info = subnetInfo(addr[2]);
    if (addr[1] === 'network') return info?.network ?? '';
    if (addr[1] === 'broadcast') return info?.broadcast ?? '';
    return info?.firstHost ?? '';
  }
  const hosts = /usable host addresses are in ([\d./]+)\?/.exec(text);
  if (hosts?.[1] !== undefined)
    return String(subnetInfo(hosts[1])?.usableHosts);
  const mask = /uses the mask ([\d.]+)\./.exec(text);
  if (mask?.[1] !== undefined) {
    return String(maskToPrefix(parseIPv4(mask[1]) ?? 0));
  }
  const same =
    /Are ([\d.]+) and ([\d.]+) on the same subnet with the prefix \/(\d+)\?/.exec(
      text,
    );
  if (
    same?.[1] !== undefined &&
    same[2] !== undefined &&
    same[3] !== undefined
  ) {
    return sameNetwork(same[1], same[2], Number(same[3])) ? '1' : '0';
  }
  const fit = /at least (\d+) usable hosts/.exec(text);
  if (fit?.[1] !== undefined) return String(hostsToPrefix(Number(fit[1])));
  const cidr = /Write the network of ([\d./]+) in CIDR form/.exec(text);
  if (cidr?.[1] !== undefined) return subnetInfo(cidr[1])?.cidr ?? '';
  throw new Error('no subnet problem on screen');
}

// A valid answer that is certainly wrong for the problem on screen.
function wrongAnswer(): string {
  const text = screen.getByRole('group', {
    name: 'Practice problems',
  }).textContent;
  if (text.includes('four numbers with dots')) return '0.0.0.0';
  if (text.includes('CIDR form')) return '0.0.0.0/0';
  return '-5';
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

describe('lesson: Subnetting and CIDR', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'Network part and host part: the mask as a stencil',
      'The prefix length and CIDR notation',
      'Three kinds of address in every subnet',
      'The bit slider: moving the line',
      'Worked subnetting: finding a subnet and splitting one',
      'Same network or not: the check every device makes',
      'Summarising networks: supernetting and route aggregation',
      'Common mistakes and myths about subnets',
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

  it('the simulation has 6 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');

    expect(within(sim).getByText('Step 1 of 6')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^\/24: 24 network bits and 8 host bits/);
    await stepToEnd(user, sim, 2);
    expect(caption).toHaveTextContent('62 usable hosts');
    expect(within(sim).getByRole('img')).toHaveAccessibleName(
      /The first 26 are the network part and the last 6 are the host part\. Mask 255\.255\.255\.192/,
    );
    await stepToEnd(user, sim, 2);
    expect(within(sim).getByText('Step 5 of 6')).toBeInTheDocument();
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await stepToEnd(user, sim, 1);
    expect(within(sim).getByText('Step 6 of 6')).toBeInTheDocument();
    expect(caption).toHaveTextContent('65,536 networks of /24 size');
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

  it('the try-it cards change their verdicts', async () => {
    const user = userEvent.setup();
    await open();
    const calc = screen.getByRole('heading', {
      name: 'Slide the prefix, read the subnet',
    }).parentElement;
    const same = screen.getByRole('heading', {
      name: 'Are these two on the same network?',
    }).parentElement;
    if (calc === null || same === null) throw new Error('no try-it card');
    expect(within(calc).getByRole('status')).toHaveTextContent(
      '192.168.10.77/26 is in the network 192.168.10.64/26 with 62 usable hosts.',
    );
    fireEvent.change(within(calc).getByRole('slider'), {
      target: { value: '28' },
    });
    expect(within(calc).getByRole('status')).toHaveTextContent(
      'network 192.168.10.64/28 with 14 usable hosts',
    );
    expect(within(same).getByRole('status')).toHaveTextContent(/^Same network/);
    const prefix = within(same).getByLabelText('Prefix length (0 to 32)');
    await user.clear(prefix);
    await user.type(prefix, '25');
    expect(within(same).getByRole('status')).toHaveTextContent(
      /^Different networks/,
    );
  });

  it('the practice lab records completion after five right answers and not before', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const frame = screen.getByRole('group', { name: 'Subnetting practice' });
    expect(within(frame).getByText('Problem 1 of 5')).toBeInTheDocument();

    const field = within(frame).getByLabelText('Your answer');
    await user.type(field, wrongAnswer());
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
