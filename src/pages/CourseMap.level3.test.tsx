import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/auth/useAuth';
import type { AuthContextValue } from '@/auth/useAuth';
import { curriculum } from '@/content/curriculum';
import { NextLesson } from '@/pages/NextLesson';
import Profile from '@/pages/Profile';
import { emptyProgress } from '@/progress/logic';
import type { ProgressState } from '@/progress/types';
import { ProgressContext } from '@/progress/useProgress';
import type { ProgressContextValue } from '@/progress/useProgress';
import { renderCourseMap } from '@/test/courseMapTestKit';
import {
  builtCount,
  levelsWithoutBuiltLessons,
} from '@/test/curriculumTestKit';
import { done, stateOf, T1 } from '@/test/progressFixtures';

// The real curriculum: Levels 1 to 3 are built (twenty lessons).
const earlierIds = curriculum
  .slice(0, 2)
  .flatMap((level) => level.lessons.map((l) => l.id));
const level3 = curriculum[2];
const doneIds = (ids: string[]) =>
  Object.fromEntries(ids.map((id) => [id, done(T1)]));

function section(n: number): HTMLElement {
  return screen.getByRole('region', {
    name: new RegExp(`^Level ${String(n)}:`),
  });
}

function row(title: string): HTMLElement {
  const item = screen
    .getAllByRole('listitem')
    .find((li) => li.textContent.includes(title));
  if (item === undefined) throw new Error(`No row for ${title}`);
  return item;
}

describe('course map: Level 3 (real curriculum)', () => {
  it('lists eight lesson links with their minutes and no "Coming soon"', () => {
    renderCourseMap({ levels: curriculum });

    const card = section(3);
    expect(level3?.lessons).toHaveLength(8);
    for (const lesson of level3?.lessons ?? []) {
      const rowEl = within(card)
        .getAllByRole('listitem')
        .find((li) => li.textContent.includes(lesson.title));
      expect(rowEl, lesson.id).toBeDefined();
      if (rowEl === undefined) continue;
      expect(within(rowEl).getByRole('link')).toHaveAttribute(
        'href',
        `/learn/level-3/${lesson.id}`,
      );
      expect(rowEl).toHaveTextContent(`${String(lesson.minutes)} min`);
    }
    expect(within(card).getAllByRole('link')).toHaveLength(8);
    expect(within(card).queryByText('Coming soon')).toBeNull();
  });

  it('says "Coming soon" for Levels 4 to 7 only', () => {
    renderCourseMap({ levels: curriculum });

    for (const level of levelsWithoutBuiltLessons()) {
      expect(
        within(section(level.number)).getByText('Coming soon'),
      ).toBeInTheDocument();
    }
    for (const n of [1, 2, 3]) {
      expect(within(section(n)).queryByText('Coming soon')).toBeNull();
    }
  });

  it('counts 0 of the built lessons for a new learner', () => {
    renderCourseMap({ levels: curriculum });

    expect(
      screen.getByText(`0 of ${String(builtCount())} lessons done`),
    ).toBeInTheDocument();
  });

  it('counts 13 with Levels 1 and 2 plus lesson 3.1 done, and a 1/8 ring', () => {
    renderCourseMap({
      levels: curriculum,
      state: stateOf(doneIds([...earlierIds, 'l3-ipv4'])),
    });

    expect(earlierIds).toHaveLength(12);
    expect(
      screen.getByText(`13 of ${String(builtCount())} lessons done`),
    ).toBeInTheDocument();
    expect(
      within(section(3)).getByRole('img', { name: '1 of 8 lessons done' }),
    ).toBeInTheDocument();
  });

  it('continues a learner who finished Levels 1 and 2 into lesson 3.1', () => {
    renderCourseMap({
      levels: curriculum,
      state: stateOf(doneIds(earlierIds)),
    });

    expect(
      screen.getByRole('link', { name: /Start next lesson/ }),
    ).toHaveAttribute('href', '/learn/level-3/l3-ipv4');
  });

  it.each([
    [
      'Routers and routing tables',
      'l3-routers-routing-tables',
      ['lab-l3-join-two-networks', 'lab-l3-which-route'],
    ],
    [
      'ping and traceroute',
      'l3-ping-traceroute',
      ['lab-l3-find-the-fault', 'lab-l3-read-traceroute'],
    ],
  ])(
    'shows the lab dot on %s only when both of its labs are done',
    (title, lessonId, labs) => {
      const lessons = stateOf(doneIds([lessonId]));
      const withLabs = (ids: string[]): ProgressState => ({
        ...lessons,
        labs: Object.fromEntries(
          ids.map((id) => [
            id,
            { status: 'completed' as const, completedAt: T1 },
          ]),
        ),
      });

      const none = renderCourseMap({ levels: curriculum, state: withLabs([]) });
      expect(row(title)).not.toHaveTextContent('Lab done');
      none.unmount();

      const one = renderCourseMap({
        levels: curriculum,
        state: withLabs(labs.slice(0, 1)),
      });
      expect(row(title)).not.toHaveTextContent('Lab done');
      one.unmount();

      renderCourseMap({ levels: curriculum, state: withLabs(labs) });
      expect(row(title)).toHaveTextContent('Lab done');
    },
  );

  it('has no locking: every built lesson is a plain link for a guest', () => {
    renderCourseMap({ levels: curriculum, status: 'signed-out' });

    const links = new Set(
      screen
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'))
        .filter((href) => href?.startsWith('/learn/')),
    );
    expect(links.size).toBe(builtCount());
    expect(links).toContain('/learn/level-3/l3-ping-traceroute');
  });
});

describe('lesson ends: next links across the Level 2 to 3 border', () => {
  const renderNext = (id: string) =>
    render(
      <MemoryRouter>
        <NextLesson lessonId={id} />
      </MemoryRouter>,
    );

  it('lesson 2.6 offers "Next: IPv4"', () => {
    renderNext('l2-error-detection');

    expect(screen.getByRole('link', { name: 'Next: IPv4' })).toHaveAttribute(
      'href',
      '/learn/level-3/l3-ipv4',
    );
  });

  it('each Level 3 lesson links to the next one in course order', () => {
    const lessons = level3?.lessons ?? [];
    lessons.slice(0, -1).forEach((lesson, i) => {
      const next = lessons[i + 1];
      if (next === undefined) return;
      const view = renderNext(lesson.id);
      expect(
        screen.getByRole('link', { name: `Next: ${next.title}` }),
      ).toHaveAttribute('href', `/learn/level-3/${next.id}`);
      view.unmount();
    });
  });

  it('lesson 3.8 ends with "Back to the course map" while Level 4 is unbuilt', () => {
    const level4 = curriculum[3];
    expect(level4?.lessons.some((l) => l.built)).toBe(false);
    renderNext('l3-ping-traceroute');

    expect(
      screen.getByRole('link', { name: 'Back to the course map' }),
    ).toHaveAttribute('href', '/learn');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});

describe('profile: Level 3 counts', () => {
  it('shows Level 3 as "1 of 8 lessons done" and the overall percentage', () => {
    const auth: AuthContextValue = {
      status: 'signed-in',
      user: { id: 'u1', email: 'ada@example.com', displayName: null },
      passwordRecovery: false,
      signUp: vi.fn(),
      signIn: vi.fn(),
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      deleteAccount: vi.fn(),
      registerBeforeSignOut: () => () => undefined,
    };
    const progress: ProgressContextValue = {
      state: { ...emptyProgress(), ...stateOf(doneIds(['l3-ipv4'])) },
      ready: true,
      syncError: false,
      droppedCount: 0,
      openLesson: vi.fn(),
      submitQuiz: vi.fn(),
      completeLesson: vi.fn(),
      startLab: vi.fn(),
      completeLab: vi.fn(),
    };
    render(
      <MemoryRouter>
        <AuthContext value={auth}>
          <ProgressContext value={progress}>
            <Profile />
          </ProgressContext>
        </AuthContext>
      </MemoryRouter>,
    );

    const l3 = screen.getByRole('listitem', { name: /Level 3/ });
    expect(within(l3).getByText('1 of 8 lessons done')).toBeInTheDocument();
    expect(within(l3).queryByText('Coming soon')).toBeNull();
    const percent = Math.round((1 / builtCount()) * 100);
    expect(screen.getByText(`${String(percent)}%`)).toBeInTheDocument();
  });
});
