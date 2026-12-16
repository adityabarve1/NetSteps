import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { sliderSteps } from './logic';
import { PREFIX_SLIDER_SIM_ID, PrefixDiagram, PrefixSliderSim } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = sliderSteps();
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

describe('PrefixDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(PREFIX_SLIDER_SIM_ID).toBe('sim-l3-prefix-slider');
  });

  it.each([0, 1, 2, 3, 4, 5])(
    'step %i: 32 cells, the first N are network (solid) and the rest host (dashed)',
    (i) => {
      const prefix = at(i).state.prefix;
      const { container } = render(<PrefixDiagram step={at(i)} />);
      expect(container.querySelectorAll('svg rect')).toHaveLength(32);
      expect(container.querySelectorAll('svg rect.net')).toHaveLength(prefix);
      expect(container.querySelectorAll('svg rect.host')).toHaveLength(
        32 - prefix,
      );
      const rects = Array.from(container.querySelectorAll('svg rect'));
      rects.forEach((r, k) => {
        expect(r.classList.contains(k < prefix ? 'net' : 'host')).toBe(true);
      });
    },
  );

  it('writes the bits of 192.168.1.0 in the cells', () => {
    const { container } = render(<PrefixDiagram step={at(2)} />);
    const digits = Array.from(container.querySelectorAll('svg text.bit'))
      .map((t) => t.textContent)
      .join('');
    expect(digits).toBe('11000000101010000000000100000000');
  });

  it('names the picture with the prefix, the mask and the hosts', () => {
    render(<PrefixDiagram step={at(2)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: the 32 bits of 192.168.1.0. The first 26 are the network part and the last 6 are the host part. Mask 255.255.255.192, 62 usable hosts.',
    );
  });

  it('says network and host in words under and over the picture', () => {
    const { container } = render(<PrefixDiagram step={at(2)} />);
    const labels = Array.from(container.querySelectorAll('svg text.label')).map(
      (t) => t.textContent,
    );
    expect(labels).toEqual([
      'network part',
      'host',
      '/26  mask 255.255.255.192',
    ]);
    expect(container.querySelector('p')?.textContent).toBe(
      'Network part: the first 26 bits. Host part: the last 6 bits.',
    );
  });

  it('has no host label at /32 and no network label at /0', () => {
    const edge = (prefix: number) => ({
      ...at(0),
      state: { ...at(0).state, prefix },
    });
    const a = render(<PrefixDiagram step={edge(32)} />);
    expect(a.container.querySelectorAll('svg text.label')).toHaveLength(2);
    a.unmount();
    const b = render(<PrefixDiagram step={edge(0)} />);
    expect(b.container.querySelectorAll('svg text.label')).toHaveLength(2);
  });

  it('wide drawing is 380 units wide; the phone drawing is 240 and four rows', () => {
    const wide = render(<PrefixDiagram step={at(0)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 78',
    );
    wide.unmount();
    const { container } = render(<PrefixDiagram step={at(0)} compact />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 140',
    );
    const ys = new Set(
      Array.from(container.querySelectorAll('svg rect')).map((r) =>
        r.getAttribute('y'),
      ),
    );
    expect(ys.size).toBe(4);
    expect(container.querySelector('p')?.textContent).toContain(
      '/24, mask 255.255.255.0.',
    );
  });

  it.each([0, 1, 2, 3, 4, 5])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<PrefixDiagram step={at(i)} compact />);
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

  it.each([0, 2, 4, 5])('step %i has no axe violations', async (i) => {
    const { container } = render(<PrefixDiagram step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('PrefixSliderSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<PrefixSliderSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 78',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<PrefixSliderSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 140',
    );
  });

  it('starts at the /24 caption and steps to the last of 6', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<PrefixSliderSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^\/24: 24 network bits/,
    );
    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('65,536 networks');
  });
});
