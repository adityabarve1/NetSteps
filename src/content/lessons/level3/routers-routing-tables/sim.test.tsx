import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { hopSteps } from './logic';
import { HOP_SIM_ID, HopFrameView, HopSim } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = hopSteps();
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

describe('HopFrameView', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(HOP_SIM_ID).toBe('sim-l3-hop-by-hop');
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'step %i: four devices, three cables, the acting device marked',
    (i) => {
      const step = at(i);
      const { container } = render(<HopFrameView step={step} />);
      expect(container.querySelectorAll('svg rect')).toHaveLength(4);
      expect(container.querySelectorAll('svg rect.deviceFocus')).toHaveLength(
        1,
      );
      expect(container.querySelectorAll('svg line')).toHaveLength(3);
      expect(container.querySelectorAll('svg line.cableActive')).toHaveLength(
        step.link === null ? 0 : 1,
      );
      expect(container.querySelectorAll('svg circle')).toHaveLength(
        step.link === null ? 0 : 1,
      );
    },
  );

  it('spells out the frame in words under the picture: MAC pair, IP pair, TTL', () => {
    render(<HopFrameView step={at(5)} />);
    const facts = screen.getByRole('group', { name: 'The frame on the cable' });
    expect(facts).toHaveTextContent('00:00:5e:00:53:12 to 00:00:5e:00:53:21');
    expect(facts).toHaveTextContent('192.168.1.10 to 192.168.2.10');
    expect(facts).toHaveTextContent('63');
  });

  it('says so when there is no frame on a cable', () => {
    render(<HopFrameView step={at(0)} />);
    expect(
      screen.getByText('No frame is on a cable in this step.'),
    ).toBeInTheDocument();
  });

  it('names the picture and the device that acts', () => {
    render(<HopFrameView step={at(3)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: PC1, R1, R2 and PC2 joined by three cables. R1 is the device acting now.',
    );
  });

  it('wide drawing and phone drawing have their own view boxes', () => {
    const wide = render(<HopFrameView step={at(2)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 100',
    );
    wide.unmount();
    const phone = render(<HopFrameView step={at(2)} compact />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it.each([0, 5, 9])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<HopFrameView step={at(i)} compact />);
      const texts = Array.from(container.querySelectorAll('svg text'));
      expect(texts.length).toBe(4);
      for (const t of texts) {
        expect(
          Number(t.getAttribute('font-size')),
          t.textContent,
        ).toBeGreaterThanOrEqual(min);
      }
    },
  );

  it.each([0, 5, 9])('step %i has no axe violations', async (i) => {
    const { container } = render(<HopFrameView step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('HopSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<HopSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 100',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<HopSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it('starts at the PC1 caption and steps to the last of 11', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<HopSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^PC1 will send 192\.168\.2\.10/,
    );
    for (let i = 0; i < 10; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 11 of 11')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'reached PC1 with TTL 62',
    );
  });
});
