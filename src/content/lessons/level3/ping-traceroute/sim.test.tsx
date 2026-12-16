import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { traceSimSteps } from './logic';
import { TRACE_SIM_ID, TraceSim, TraceView } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = traceSimSteps();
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

describe('TraceView', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(TRACE_SIM_ID).toBe('sim-l3-traceroute');
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7])(
    'step %i: four devices, three cables, one device marked',
    (i) => {
      const step = at(i);
      const { container } = render(<TraceView step={step} />);
      expect(container.querySelectorAll('svg rect')).toHaveLength(4);
      expect(container.querySelectorAll('svg rect.deviceFocus')).toHaveLength(
        1,
      );
      expect(container.querySelectorAll('svg line')).toHaveLength(3);
      const moving = step.diedAt === null || step.diedAt === 'pc1' ? 0 : 1;
      expect(container.querySelectorAll('svg circle')).toHaveLength(moving);
    },
  );

  it('a probe is a filled circle and an answer is a ring', () => {
    const out = render(<TraceView step={at(1)} />);
    expect(out.container.querySelectorAll('circle.marker')).toHaveLength(1);
    out.unmount();
    const back = render(<TraceView step={at(2)} />);
    expect(back.container.querySelectorAll('circle.markerBack')).toHaveLength(
      1,
    );
  });

  it('shows the TTL of the probe and the rows so far in a table', () => {
    render(<TraceView step={at(4)} />);
    expect(screen.getByText('2', { selector: 'strong' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      '1192.168.1.11 ms',
      '210.0.0.22 ms',
    ]);
  });

  it('says so when the table has no rows', () => {
    render(<TraceView step={at(0)} />);
    expect(screen.getByText(/has no rows yet/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('names the picture and the device that acts', () => {
    render(<TraceView step={at(3)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: PC1, R1, R2 and PC2 joined by three cables. A probe is on cable 2. R2 is the device acting now.',
    );
  });

  it('wide drawing and phone drawing have their own view boxes', () => {
    const wide = render(<TraceView step={at(2)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 100',
    );
    wide.unmount();
    const phone = render(<TraceView step={at(2)} compact />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it.each([0, 3, 6])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<TraceView step={at(i)} compact />);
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

  it.each([0, 3, 7])('step %i has no axe violations', async (i) => {
    const { container } = render(<TraceView step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('TraceSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<TraceSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 100',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<TraceSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 330',
    );
  });

  it('starts at the intro caption and steps to the last of 8', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<TraceSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Traceroute sends probes to 192\.168\.2\.10/,
    );
    for (let i = 0; i < 7; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 8 of 8')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'The table is complete: 3 rows',
    );
  });
});
