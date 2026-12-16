// The lesson rendered through the REAL lesson page, curriculum and loader at
// its real URL (nothing about the lesson is mocked; progress is a fake).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { curriculum } from '@/content/curriculum';
import { node } from '@/labs/builderTestKit';
import { paste } from '@/labs/routerUiTestKit';
import { renderLessonPage } from '@/test/renderLessonPage';
import { quiz } from './quiz';

const ID = 'l3-dhcp';
const PATH = `/learn/level-3/${ID}`;
const SIM = 'Simulation: a new computer gets an address from DHCP';
const LAB = 'lab-l3-dhcp-lease';
const AUTO = 'Obtain an address automatically (DHCP)';

type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const view = renderLessonPage(PATH);
  await screen.findByRole(
    'heading',
    { level: 1, name: 'DHCP' },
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

/** Select `device` in the lab and run `command` in its terminal. */
async function type(user: User, device: string, command: string) {
  await user.click(node(device));
  const opener = screen.queryByRole('button', { name: 'Open terminal' });
  if (opener !== null) await user.click(opener);
  const terminal = screen.getByRole('region', {
    name: `Terminal on ${device}`,
  });
  await user.click(within(terminal).getByLabelText('Command line'));
  await user.paste(command);
  await user.keyboard('{Enter}');
}

describe('lesson: DHCP', () => {
  it('shows every part in the order of the lesson recipe', async () => {
    await open();
    const h2 = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual([
      'Think of it like this',
      'The problem: typing addresses does not scale',
      'Discover, Offer, Request, Acknowledge: the four messages',
      'What the server hands out: pool, gateway, DNS and lease time',
      'Leases, renewal and expiry: what happens as time passes',
      'When DHCP fails: 169.254.x.y, a full pool and a missing server',
      'Where the server lives: the router, a server or a relay',
      'Common mistakes and myths about DHCP',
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

  it('the simulation has 6 steps; with the quiz it completes the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    const sim = screen.getByRole('group', { name: SIM });
    const caption = within(sim).getByRole('status');
    expect(within(sim).getByText('Step 1 of 6')).toBeInTheDocument();
    for (let i = 0; i < 4; i += 1) {
      await user.click(within(sim).getByRole('button', { name: 'Next' }));
    }
    expect(caption).toHaveTextContent(/^Acknowledge\./);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    await user.click(within(sim).getByRole('button', { name: 'Next' }));
    expect(within(sim).getByText('Step 6 of 6')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/^PC1 can now use 192\.168\.1\.100/);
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

  it('the try-it fills the pool and gives the fourth computer a link-local address', async () => {
    const user = userEvent.setup();
    await open();
    const card = screen.getByRole('heading', {
      name: 'A network with a pool of three addresses',
    }).parentElement;
    if (card === null) throw new Error('no card');
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent('Nothing has happened yet');
    const add = within(card).getByRole('button', { name: 'Add a computer' });
    for (let i = 0; i < 3; i += 1) await user.click(add);
    expect(status).toHaveTextContent(/^Added\./);
    expect(status).toHaveTextContent('192.168.1.102');
    await user.click(add);
    expect(status).toHaveTextContent('169.254.83.4');
    expect(status).toHaveTextContent('pool is full');
  });

  it('the builder lab records completion only after both computers really hold a lease, and labs never complete the lesson', async () => {
    const user = userEvent.setup();
    const { progress } = await open();
    expect(
      screen.getByRole('group', { name: 'DHCP lease' }),
    ).toBeInTheDocument();

    for (const pc of ['PC1', 'PC2']) {
      await user.click(node(pc));
      await user.click(screen.getByRole('checkbox', { name: AUTO }));
    }
    await type(user, 'PC1', 'ipconfig /renew');
    expect(
      screen.getAllByText(/unable to contact your DHCP server/).length,
    ).toBeGreaterThan(0);
    expect(progress.completeLab).not.toHaveBeenCalled();

    await user.click(node('R1'));
    const box = within(screen.getByRole('region', { name: 'DHCP server' }));
    await user.click(box.getByRole('checkbox', { name: /Hand out/ }));
    await paste(user, box.getByLabelText('Pool start'), '192.168.1.100');
    await paste(user, box.getByLabelText('Pool end'), '192.168.1.101');
    await paste(user, box.getByLabelText('Gateway to hand out'), '192.168.1.1');
    expect(progress.completeLab).not.toHaveBeenCalled();

    await type(user, 'PC1', 'ipconfig /renew');
    expect(progress.completeLab).not.toHaveBeenCalled();
    await type(user, 'PC2', 'ipconfig /renew');
    await waitFor(() => {
      expect(progress.completeLab).toHaveBeenCalledWith(LAB);
    });
    expect(progress.completeLab).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/IPv4 Address\. .*192\.168\.1\.10[01]/).length,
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
