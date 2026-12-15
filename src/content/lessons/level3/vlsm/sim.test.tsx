import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { PLAN_EXAMPLE, PLAN_PARENT, planSteps } from './logic';
import { PlanFrame, VLSM_PLAN_SIM_ID, VlsmPlanSim } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = planSteps(PLAN_PARENT, PLAN_EXAMPLE);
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

describe('PlanFrame', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(VLSM_PLAN_SIM_ID).toBe('sim-l3-vlsm-plan');
  });

  it.each([0, 1, 2, 3, 4, 5, 6])(
    'step %i: one rect per placed block and per free block, the new one marked',
    (i) => {
      const step = at(i);
      const { container } = render(<PlanFrame step={step} />);
      const rects = container.querySelectorAll('svg rect');
      expect(rects).toHaveLength(step.allocations.length + step.free.length);
      expect(container.querySelectorAll('svg rect.free')).toHaveLength(
        step.free.length,
      );
      expect(container.querySelectorAll('svg rect.focus')).toHaveLength(
        step.focus === null ? 0 : 1,
      );
    },
  );

  it('the list under the bar names every block in words', () => {
    render(<PlanFrame step={at(5)} />);
    const items = screen
      .getByRole('list', { name: 'Blocks in this step' })
      .querySelectorAll('li');
    expect(Array.from(items, (li) => li.textContent)).toEqual([
      '192.168.10.0/25: subnet A',
      '192.168.10.128/26: subnet B',
      '192.168.10.192/27: subnet C',
      '192.168.10.224/28: subnet D',
      '192.168.10.240/30: subnet P1',
      '192.168.10.244/30: subnet P2',
      '192.168.10.248/29: free',
    ]);
  });

  it('names the picture with every block', () => {
    render(<PlanFrame step={at(0)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: the addresses of 192.168.10.0/24 from first to last. A 192.168.10.0/25, free 192.168.10.128/25.',
    );
  });

  it('wide drawing: A fills half of the 360 unit bar', () => {
    const { container } = render(<PlanFrame step={at(0)} />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 84',
    );
    const first = container.querySelector('svg rect');
    expect(Number(first?.getAttribute('width'))).toBe(180);
    expect(Number(first?.getAttribute('x'))).toBe(10);
  });

  it('phone drawing is a tall bar 240 units wide', () => {
    const { container } = render(<PlanFrame step={at(6)} compact />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 340',
    );
    const a = container.querySelector('svg rect');
    expect(Number(a?.getAttribute('height'))).toBe(160);
  });

  it.each([0, 3, 6])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<PlanFrame step={at(i)} compact />);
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

  it.each([0, 3, 6])('step %i has no axe violations', async (i) => {
    const { container } = render(<PlanFrame step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('VlsmPlanSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<VlsmPlanSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 84',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<VlsmPlanSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 340',
    );
  });

  it('starts at the subnet A caption and steps to the last of 7', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<VlsmPlanSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Subnet A needs 100 hosts/,
    );
    for (let i = 0; i < 6; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 7 of 7')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('768 addresses');
  });
});
