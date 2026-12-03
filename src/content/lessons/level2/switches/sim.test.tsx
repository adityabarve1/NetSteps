import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { learningSteps } from './logic';
import {
  MacTableView,
  SWITCH_LEARNING_SIM_ID,
  SwitchDiagram,
  SwitchLearningSim,
} from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = learningSteps();
const at = (i: number) => {
  const s = steps[i];
  if (s === undefined) throw new Error('no step');
  return s;
};

function matchCompact(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const svgWords = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('svg text')).map((t) => t.textContent);

describe('SwitchDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(SWITCH_LEARNING_SIM_ID).toBe('sim-l2-switch-learning');
  });

  it('names the picture and says what each computer does (flood)', () => {
    render(<SwitchDiagram step={at(1)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /Switch1 with four computers on ports 1 to 4\. Frame from PC1 to PC3\. Switch1 floods it to PC2, PC3 and PC4\. PC1 sends, PC2 gets it, PC3 gets it, PC4 gets it\./,
    );
  });

  it('names a forward: one computer gets it and the others hear nothing', () => {
    const { container } = render(<SwitchDiagram step={at(2)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /Frame from PC3 to PC1\. Switch1 forwards it to PC1\. PC1 gets it, PC2 hears nothing, PC3 sends, PC4 hears nothing\./,
    );
    expect(container.querySelectorAll('.sender')).toHaveLength(1);
    expect(container.querySelectorAll('.receiver')).toHaveLength(1);
    expect(container.querySelectorAll('.quiet')).toHaveLength(2);
  });

  it('the broadcast goes to all three others', () => {
    const { container } = render(<SwitchDiagram step={at(4)} reducedMotion />);
    expect(container.querySelectorAll('.receiver')).toHaveLength(3);
    expect(container.querySelectorAll('.quiet')).toHaveLength(0);
    expect(container.querySelector('p')?.textContent).toBe(
      'Frame from PC4 to everyone (broadcast). Switch1 floods it to PC1, PC2 and PC3. Time: 15 s.',
    );
  });

  it('with no frame, every computer shows its port number', () => {
    const { container } = render(<SwitchDiagram step={at(0)} reducedMotion />);
    expect(svgWords(container)).toEqual(
      expect.arrayContaining(['port 1', 'port 2', 'port 3', 'port 4']),
    );
    expect(
      container.querySelectorAll('.sender, .receiver, .quiet'),
    ).toHaveLength(0);
    expect(container.querySelector('p')?.textContent).toBe(
      'No frame is being sent. Time: 0 s.',
    );
  });

  it('stops the moving dashes for reduced motion', () => {
    const moving = render(<SwitchDiagram step={at(1)} reducedMotion={false} />);
    expect(moving.container.querySelectorAll('.flow')).toHaveLength(4);
    moving.unmount();
    const still = render(<SwitchDiagram step={at(1)} reducedMotion />);
    expect(still.container.querySelectorAll('.flow')).toHaveLength(0);
    expect(still.container.querySelectorAll('.active')).toHaveLength(4);
  });

  it('draws no moving dashes when no frame is on a cable', () => {
    const { container } = render(
      <SwitchDiagram step={at(5)} reducedMotion={false} />,
    );
    expect(container.querySelectorAll('.flow')).toHaveLength(0);
  });

  it('wide drawing is a square-ish layout; the phone drawing is vertical', () => {
    const wide = render(<SwitchDiagram step={at(1)} reducedMotion />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 320 230',
    );
    wide.unmount();
    const { container } = render(
      <SwitchDiagram step={at(1)} reducedMotion compact />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 268',
    );
    expect(svgWords(container)).toEqual(
      expect.arrayContaining(['Switch1', 'PC4', 'sends', 'gets it']),
    );
  });

  it.each(Array.from({ length: 7 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 200px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 220, 200);
      const { container } = render(
        <SwitchDiagram step={at(i)} reducedMotion compact />,
      );
      const texts = Array.from(container.querySelectorAll('svg text'));
      expect(texts.length).toBeGreaterThan(0);
      for (const t of texts) {
        expect(
          Number(t.getAttribute('font-size')),
          t.textContent,
        ).toBeGreaterThanOrEqual(min);
      }
    },
  );

  it.each([0, 1, 2, 4, 5, 6])('step %i has no axe violations', async (i) => {
    const { container } = render(<SwitchDiagram step={at(i)} reducedMotion />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('MacTableView', () => {
  it('says so when the table is empty', () => {
    render(<MacTableView table={[]} now={0} />);
    expect(screen.getByText(/MAC table is empty/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists port, address, device and age of each row', () => {
    render(<MacTableView table={at(4).table} now={at(4).now} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      '100-00-5E-00-53-01PC15',
      '300-00-5E-00-53-03PC310',
      '400-00-5E-00-53-04PC40',
    ]);
  });
});

describe('SwitchLearningSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<SwitchLearningSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 320 230',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<SwitchLearningSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 268',
    );
  });

  it('starts at the empty-table caption and steps to the last of 7', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<SwitchLearningSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Switch1 is new, so its MAC table is empty/,
    );
    for (let i = 0; i < 6; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 7 of 7')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^Summary:/);
  });
});
