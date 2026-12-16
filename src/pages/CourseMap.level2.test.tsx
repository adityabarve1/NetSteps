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

// The real curriculum: Levels 1 and 2 are built; later levels are built as the
// phases ship, so counts come from the curriculum, never from a number here.
const level1Ids = curriculum[0]?.lessons.map((l) => l.id) ?? [];
const level2 = curriculum[1];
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

describe('course map: Level 2 (real curriculum)', () => {
  it('lists six lesson links with their minutes and no "Coming soon"', () => {
    renderCourseMap({ levels: curriculum });

    const card = section(2);
    expect(level2?.lessons).toHaveLength(6);
    for (const lesson of level2?.lessons ?? []) {
      const rowEl = within(card)
        .getAllByRole('listitem')
        .find((li) => li.textContent.includes(lesson.title));
      expect(rowEl, lesson.id).toBeDefined();
      if (rowEl === undefined) continue;
      expect(within(rowEl).getByRole('link')).toHaveAttribute(
        'href',
        `/learn/level-2/${lesson.id}`,
      );
      expect(rowEl).toHaveTextContent(`${String(lesson.minutes)} min`);
    }
    expect(within(card).getAllByRole('link')).toHaveLength(6);
    expect(within(card).queryByText('Coming soon')).toBeNull();
  });

  it('says "Coming soon" for every level without a built lesson, and lists the built lessons of every other level', () => {
    renderCourseMap({ levels: curriculum });

    const unbuilt = levelsWithoutBuiltLessons();
    for (const level of curriculum) {
      const card = section(level.number);
      if (unbuilt.includes(level)) {
        expect(within(card).getByText('Coming soon')).toBeInTheDocument();
        expect(within(card).queryByRole('link')).toBeNull();
      } else {
        const built = level.lessons.filter((lesson) => lesson.built);
        expect(within(card).getAllByRole('link')).toHaveLength(built.length);
        for (const lesson of built) {
          expect(
            within(card)
              .getAllByRole('link')
              .some(
                (a) =>
                  a.getAttribute('href') === `/learn/${level.id}/${lesson.id}`,
              ),
            lesson.id,
          ).toBe(true);
        }
      }
    }
  });

  it('counts 0 of the built lessons for a new learner', () => {
    renderCourseMap({ levels: curriculum });

    expect(
      screen.getByText(`0 of ${String(builtCount())} lessons done`),
    ).toBeInTheDocument();
  });

  it('counts 7 of the built lessons with Level 1 and lesson 2.1 done, and a 1/6 ring', () => {
    renderCourseMap({
      levels: curriculum,
      state: stateOf(doneIds([...level1Ids, 'l2-osi-tcpip'])),
    });

    expect(
      screen.getByText(`7 of ${String(builtCount())} lessons done`),
    ).toBeInTheDocument();
    expect(
      within(section(2)).getByRole('img', { name: '1 of 6 lessons done' }),
    ).toBeInTheDocument();
  });

  it('continues a finished Level 1 learner into lesson 2.1', () => {
    renderCourseMap({
      levels: curriculum,
      state: stateOf(doneIds(level1Ids)),
    });

    expect(
      screen.getByRole('link', { name: /Start next lesson/ }),
    ).toHaveAttribute('href', '/learn/level-2/l2-osi-tcpip');
  });

  it('shows the lab dot on lesson 2.3 only when both of its labs are done', () => {
    const lessons = stateOf(doneIds(['l2-ethernet-and-mac-addresses']));
    const withLabs = (ids: string[]): ProgressState => ({
      ...lessons,
      labs: Object.fromEntries(
        ids.map((id) => [
          id,
          { status: 'completed' as const, completedAt: T1 },
        ]),
      ),
    });
    const title = 'Ethernet and MAC addresses';

    const none = renderCourseMap({ levels: curriculum, state: withLabs([]) });
    expect(row(title)).not.toHaveTextContent('Lab done');
    none.unmount();

    const one = renderCourseMap({
      levels: curriculum,
      state: withLabs(['lab-l2-mac-practice']),
    });
    expect(row(title)).not.toHaveTextContent('Lab done');
    one.unmount();

    renderCourseMap({
      levels: curriculum,
      state: withLabs(['lab-l2-mac-practice', 'lab-l2-find-mac']),
    });
    expect(row(title)).toHaveTextContent('Lab done');
  });

  it('has no locking: every built lesson is a plain link for a guest', () => {
    renderCourseMap({ levels: curriculum, status: 'signed-out' });

    // One distinct link per built lesson (the start button repeats one of them).
    const links = new Set(
      screen
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'))
        .filter((href) => href?.startsWith('/learn/')),
    );
    expect(links.size).toBe(builtCount());
    expect(links).toContain('/learn/level-2/l2-error-detection');
  });
});

describe('lesson ends: next links across the Level 1 to 2 border', () => {
  const renderNext = (id: string) =>
    render(
      <MemoryRouter>
        <NextLesson lessonId={id} />
      </MemoryRouter>,
    );

  it('lesson 1.6 offers "Next: OSI and TCP/IP"', () => {
    renderNext('l1-packet-vs-circuit');

    expect(
      screen.getByRole('link', { name: 'Next: OSI and TCP/IP' }),
    ).toHaveAttribute('href', '/learn/level-2/l2-osi-tcpip');
  });

  it('lesson 2.6 offers the next built lesson, or the course map when there is none', () => {
    const lessons = curriculum.flatMap((level) => level.lessons);
    const at = lessons.findIndex((l) => l.id === 'l2-error-detection');
    const next = lessons.slice(at + 1).find((l) => l.built);
    renderNext('l2-error-detection');

    if (next === undefined) {
      expect(
        screen.getByRole('link', { name: 'Back to the course map' }),
      ).toHaveAttribute('href', '/learn');
      expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    } else {
      expect(
        screen.getByRole('link', { name: `Next: ${next.title}` }),
      ).toHaveAttribute('href', `/learn/${next.levelId}/${next.id}`);
    }
  });
});

describe('profile: Level 2 counts', () => {
  it('shows Level 2 as "1 of 6 lessons done" and an unbuilt level as coming soon', () => {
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
      state: { ...emptyProgress(), ...stateOf(doneIds(['l2-osi-tcpip'])) },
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

    const l2 = screen.getByRole('listitem', { name: /Level 2/ });
    expect(within(l2).getByText('1 of 6 lessons done')).toBeInTheDocument();
    const unbuilt = levelsWithoutBuiltLessons()[0];
    if (unbuilt === undefined)
      throw new Error('every level has a built lesson');
    const soon = screen.getByRole('listitem', {
      name: new RegExp(`Level ${String(unbuilt.number)}`),
    });
    expect(within(soon).getByText('Coming soon')).toBeInTheDocument();
    const percent = Math.round((1 / builtCount()) * 100);
    expect(screen.getByText(`${String(percent)}%`)).toBeInTheDocument();
  });
});
