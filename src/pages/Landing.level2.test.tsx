import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/auth/useAuth';
import type { AuthContextValue } from '@/auth/useAuth';
import Landing from '@/pages/Landing';
import { emptyProgress } from '@/progress/logic';
import { ProgressContext } from '@/progress/useProgress';
import type { ProgressContextValue } from '@/progress/useProgress';
import { curriculum } from '@/content/curriculum';
import { levelsWithoutBuiltLessons } from '@/test/curriculumTestKit';

const auth: AuthContextValue = {
  status: 'signed-out',
  user: null,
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
  state: emptyProgress(),
  ready: true,
  syncError: false,
  droppedCount: 0,
  openLesson: vi.fn(),
  submitQuiz: vi.fn(),
  completeLesson: vi.fn(),
  startLab: vi.fn(),
  completeLab: vi.fn(),
};

function renderLanding() {
  return render(
    <MemoryRouter>
      <AuthContext value={auth}>
        <ProgressContext value={progress}>
          <Landing />
        </ProgressContext>
      </AuthContext>
    </MemoryRouter>,
  );
}

describe('landing page (real curriculum)', () => {
  it('says "Coming soon" for exactly the levels without a built lesson', () => {
    renderLanding();

    const unbuilt = levelsWithoutBuiltLessons();
    expect(unbuilt.length).toBeLessThan(curriculum.length);
    expect(screen.getAllByText('Coming soon')).toHaveLength(unbuilt.length);
  });

  it('links Levels 1 and 2 to the course map, and no level without a built lesson', () => {
    renderLanding();

    for (const n of [1, 2]) {
      expect(
        screen.getByRole('link', { name: `Open Level ${String(n)}` }),
      ).toHaveAttribute('href', '/learn');
    }
    for (const level of levelsWithoutBuiltLessons()) {
      expect(
        screen.queryByRole('link', {
          name: `Open Level ${String(level.number)}`,
        }),
      ).toBeNull();
    }
    const level2Card = screen.getByText('Level 2').closest('li');
    expect(level2Card).not.toBeNull();
    if (level2Card === null) return;
    expect(within(level2Card).queryByText('Coming soon')).toBeNull();
  });
});
