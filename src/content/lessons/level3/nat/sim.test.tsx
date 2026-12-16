import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { natSteps } from './logic';
import { NAT_SIM_ID, NatSim, NatStepView } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = natSteps();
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

describe('NatStepView', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(NAT_SIM_ID).toBe('sim-l3-nat-table');
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'step %i: four devices, three cables, at most one device marked',
    (i) => {
      const { container } = render(<NatStepView step={at(i)} />);
      expect(container.querySelectorAll('svg rect')).toHaveLength(4);
      expect(container.querySelectorAll('svg line')).toHaveLength(3);
      const marked = container.querySelectorAll('svg rect.deviceFocus').length;
      expect(marked).toBe(i === 0 ? 0 : 1);
      expect(container.querySelectorAll('svg circle')).toHaveLength(
        at(i).packet === null ? 0 : 1,
      );
    },
  );

  it('spells out the packet in words and shows the table of that step', () => {
    render(<NatStepView step={at(4)} />);
    const facts = screen.getByRole('group', {
      name: 'The packet in this step',
    });
    expect(facts).toHaveTextContent(
      'tcp 198.51.100.7:49153 to 203.0.113.50:443',
    );
    expect(facts).toHaveTextContent('Inside the router');
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('198.51.100.7:49153')).toBeInTheDocument();
  });

  it('says the stranger packet is dropped, with the reason', () => {
    render(<NatStepView step={at(7)} />);
    expect(
      screen.getByText(/Dropped: no row for this port/),
    ).toBeInTheDocument();
  });

  it('says so when no packet is shown, and when the table is empty', () => {
    render(<NatStepView step={at(0)} />);
    expect(
      screen.getByText('No packet is shown in this step.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/empty\. The router has no rows/),
    ).toBeInTheDocument();
  });

  it('names the picture and the device that acts', () => {
    render(<NatStepView step={at(3)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: PC1 and PC2 on the inside network, the router in the middle and the Server on the outside network. PC2 is the device acting now.',
    );
  });

  it('wide drawing and phone drawing have their own view boxes', () => {
    const wide = render(<NatStepView step={at(2)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 150',
    );
    wide.unmount();
    const phone = render(<NatStepView step={at(2)} compact />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it.each([0, 5, 9])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<NatStepView step={at(i)} compact />);
      const texts = Array.from(container.querySelectorAll('svg text'));
      expect(texts.length).toBe(6);
      for (const t of texts) {
        expect(
          Number(t.getAttribute('font-size')),
          t.textContent,
        ).toBeGreaterThanOrEqual(min);
      }
    },
  );

  it.each([0, 2, 7, 9])('step %i has no axe violations', async (i) => {
    const { container } = render(<NatStepView step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('NatSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<NatSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 150',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<NatSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it('starts at the first caption and steps to the last of 11', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<NatSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Two computers share one home network/,
    );
    for (let i = 0; i < 10; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 11 of 11')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^In short:/);
  });
});
