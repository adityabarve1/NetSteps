import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { crcSteps, stepSummary } from './logic';
import { CRC_SIM_ID, CrcDiagram, CrcSim } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = crcSteps();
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

describe('CrcDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(CRC_SIM_ID).toBe('sim-l2-crc-flip');
  });

  it('names the picture with the bits and what the step does', () => {
    render(<CrcDiagram step={at(1)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: the working bits are 01100011101100000. Generator 1011 lined up at position 0, then XOR.',
    );
  });

  it('draws one cell per bit, with the 3 check bits shaded', () => {
    const { container } = render(<CrcDiagram step={at(0)} />);
    expect(container.querySelectorAll('svg rect.cell')).toHaveLength(17);
    expect(container.querySelectorAll('svg rect.check')).toHaveLength(3);
    const digits = Array.from(container.querySelectorAll('svg text'))
      .map((t) => t.textContent)
      .join('');
    expect(digits).toBe('11010011101100000');
  });

  it('marks the four bits of the XOR window and draws the generator under them (wide)', () => {
    const { container } = render(<CrcDiagram step={at(5)} />);
    expect(container.querySelectorAll('svg rect.win')).toHaveLength(4);
    expect(container.querySelectorAll('svg rect.gen')).toHaveLength(4);
    const texts = Array.from(container.querySelectorAll('svg text')).map(
      (t) => t.textContent,
    );
    expect(texts.slice(-4).join('')).toBe('1011');
  });

  it('the phone drawing has no generator row but still marks the window', () => {
    const { container } = render(<CrcDiagram step={at(5)} compact />);
    expect(container.querySelectorAll('svg rect.win')).toHaveLength(4);
    expect(container.querySelectorAll('svg rect.gen')).toHaveLength(0);
  });

  it('marks the flipped bits of a damaged step, and none on the good one', () => {
    const good = render(<CrcDiagram step={at(12)} />);
    expect(good.container.querySelectorAll('svg rect.flip')).toHaveLength(0);
    good.unmount();
    const one = render(<CrcDiagram step={at(13)} />);
    expect(one.container.querySelectorAll('svg rect.flip')).toHaveLength(1);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /Flipped by noise: position 3\./,
    );
    one.unmount();
    const two = render(<CrcDiagram step={at(14)} />);
    expect(two.container.querySelectorAll('svg rect.flip')).toHaveLength(2);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /Flipped by noise: position 0 and 7\./,
    );
  });

  it('says in words under the picture what the step shows', () => {
    expect(stepSummary(at(0))).toBe('Data with 3 zeros added.');
    expect(stepSummary(at(1))).toBe(
      'Generator 1011 lined up at position 0, then XOR.',
    );
    expect(stepSummary(at(10))).toBe('Remainder: 100.');
    expect(stepSummary(at(12))).toBe(
      "Receiver's remainder: 000. No error found.",
    );
    expect(stepSummary(at(13))).toBe("Receiver's remainder: 101. Error found.");
    const { container } = render(<CrcDiagram step={at(13)} />);
    expect(container.querySelector('p')?.textContent).toBe(stepSummary(at(13)));
  });

  it('wide drawing is 380 units wide; the phone drawing is 220 and two rows', () => {
    const wide = render(<CrcDiagram step={at(0)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 72',
    );
    wide.unmount();
    const { container } = render(<CrcDiagram step={at(0)} compact />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 72',
    );
    const ys = new Set(
      Array.from(container.querySelectorAll('svg rect.cell')).map((r) =>
        r.getAttribute('y'),
      ),
    );
    expect(ys.size).toBe(2);
  });

  it.each(Array.from({ length: 15 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 200px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 220, 200);
      const { container } = render(<CrcDiagram step={at(i)} compact />);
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

  it.each([0, 3, 10, 12, 13, 14])(
    'step %i has no axe violations',
    async (i) => {
      const { container } = render(<CrcDiagram step={at(i)} />);
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});

describe('CrcSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<CrcSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 72',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<CrcSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 72',
    );
  });

  it('starts at the first caption and steps to the last of 15', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<CrcSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^The sender wants to send 11010011101100/,
    );
    for (let i = 0; i < 14; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 15 of 15')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /does not notice anything wrong/,
    );
  });
});
