import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { bitsSteps, writtenSoFar } from './logic';
import { BitsDiagram, BitsSim, IPV4_BITS_SIM_ID } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = bitsSteps();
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

describe('BitsDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(IPV4_BITS_SIM_ID).toBe('sim-l3-ipv4-bits');
  });

  it('draws 32 cells with the bits of 192.168.1.10, in order', () => {
    const { container } = render(<BitsDiagram step={at(0)} />);
    expect(container.querySelectorAll('svg rect.cell')).toHaveLength(32);
    const digits = Array.from(container.querySelectorAll('svg text.bit'))
      .map((t) => t.textContent)
      .join('');
    expect(digits).toBe('11000000101010000000000100001010');
    expect(container.querySelectorAll('svg rect.one')).toHaveLength(8);
  });

  it('names the picture with the groups and what is written so far', () => {
    render(<BitsDiagram step={at(3)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: the 32 bits of 192.168.1.10 in four groups of 8: 11000000 10101000 00000001 00001010. Written so far: 192.168.',
    );
  });

  it('writes the four numbers one octet at a time, and highlights the octet being worked on', () => {
    const wide = (i: number) => render(<BitsDiagram step={at(i)} />);
    const none = wide(1);
    expect(none.container.querySelectorAll('svg text.dec')).toHaveLength(0);
    expect(none.container.querySelectorAll('svg rect.win')).toHaveLength(0);
    none.unmount();
    const two = wide(3);
    expect(
      Array.from(two.container.querySelectorAll('svg text.dec')).map(
        (t) => t.textContent,
      ),
    ).toEqual(['192', '168']);
    expect(two.container.querySelectorAll('svg rect.win')).toHaveLength(8);
    two.unmount();
    const done = wide(6);
    expect(
      Array.from(done.container.querySelectorAll('svg text.dec')).map(
        (t) => t.textContent,
      ),
    ).toEqual(['192', '168', '1', '10']);
    expect(done.container.querySelectorAll('svg text.dot')).toHaveLength(3);
  });

  it('says what is written under the picture', () => {
    expect(writtenSoFar(at(0))).toBe('Nothing is written in decimal yet.');
    expect(writtenSoFar(at(2))).toBe('Written so far: 192.');
    expect(writtenSoFar(at(6))).toBe('Written so far: 192.168.1.10');
    const { container } = render(<BitsDiagram step={at(6)} />);
    expect(container.querySelector('p')?.textContent).toBe(
      'Written so far: 192.168.1.10',
    );
  });

  it('wide drawing is 380 units wide; the phone drawing is 240 and four rows', () => {
    const wide = render(<BitsDiagram step={at(0)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 86',
    );
    wide.unmount();
    const { container } = render(<BitsDiagram step={at(0)} compact />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 148',
    );
    const ys = new Set(
      Array.from(container.querySelectorAll('svg rect.cell')).map((r) =>
        r.getAttribute('y'),
      ),
    );
    expect(ys.size).toBe(4);
    expect(container.querySelectorAll('svg rect.cell')).toHaveLength(32);
  });

  it.each(Array.from({ length: 8 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<BitsDiagram step={at(i)} compact />);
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

  it.each([0, 1, 3, 6, 7])('step %i has no axe violations', async (i) => {
    const { container } = render(<BitsDiagram step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('BitsSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<BitsSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 86',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<BitsSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 148',
    );
  });

  it('starts at the first caption and steps to the last of 8', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<BitsSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Here is the address 192\.168\.1\.10/,
    );
    for (let i = 0; i < 7; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 8 of 8')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Private (RFC 1918)');
  });
});
