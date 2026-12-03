import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/auth/useAuth';
import type { AuthContextValue } from '@/auth/useAuth';
import Landing from '@/pages/Landing';
import { emptyProgress } from '@/progress/logic';
import { ProgressContext } from '@/progress/useProgress';
import type { ProgressContextValue } from '@/progress/useProgress';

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

describe('landing page with Levels 1 and 2 built (real curriculum)', () => {
  it('says "Coming soon" for exactly five levels', () => {
    renderLanding();

    expect(screen.getAllByText('Coming soon')).toHaveLength(5);
  });

  it('links Levels 1 and 2 to the course map, and not Levels 3 to 7', () => {
    renderLanding();

    for (const n of [1, 2]) {
      expect(
        screen.getByRole('link', { name: `Open Level ${String(n)}` }),
      ).toHaveAttribute('href', '/learn');
    }
    for (const n of [3, 4, 5, 6, 7]) {
      expect(
        screen.queryByRole('link', { name: `Open Level ${String(n)}` }),
      ).toBeNull();
    }
    const level2Card = screen.getByText('Level 2').closest('li');
    expect(level2Card).not.toBeNull();
    if (level2Card === null) return;
    expect(within(level2Card).queryByText('Coming soon')).toBeNull();
  });
});
