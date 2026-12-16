import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/auth/useAuth';
import type { AuthContextValue } from '@/auth/useAuth';
import Landing from '@/pages/Landing';
import { emptyProgress } from '@/progress/logic';
import { ProgressContext } from '@/progress/useProgress';
import type { ProgressContextValue } from '@/progress/useProgress';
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

describe('landing page: Level 3 (real curriculum)', () => {
  it('says "Coming soon" for the four levels without a built lesson', () => {
    renderLanding();

    expect(levelsWithoutBuiltLessons().map((l) => l.number)).toEqual([
      4, 5, 6, 7,
    ]);
    expect(screen.getAllByText('Coming soon')).toHaveLength(4);
  });

  it('opens Level 3 from the landing page and does not mark it coming soon', () => {
    renderLanding();

    expect(screen.getByRole('link', { name: 'Open Level 3' })).toHaveAttribute(
      'href',
      '/learn',
    );
    const card = screen.getByText('Level 3').closest('li');
    expect(card).not.toBeNull();
    if (card === null) return;
    expect(within(card).queryByText('Coming soon')).toBeNull();
  });
});
