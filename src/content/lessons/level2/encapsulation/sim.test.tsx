import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { encapsulate } from '@/netcore/encapsulation';
import { cellsOf } from './cells';
import { encapsulationSteps } from './logic';
import {
  ENCAPSULATION_SIM_ID,
  EncapsulationDiagram,
  EncapsulationSim,
} from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = encapsulationSteps(100, 'tcp');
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

describe('cellsOf', () => {
  const layers = encapsulate(100, 'tcp');

  it('builds the row for each layer: headers outermost first, data, trailer', () => {
    expect(cellsOf(layers, 0).map((c) => c.key)).toEqual(['data']);
    expect(cellsOf(layers, 1).map((c) => c.key)).toEqual(['transport', 'data']);
    expect(cellsOf(layers, 2).map((c) => c.key)).toEqual([
      'ip',
      'transport',
      'data',
    ]);
    expect(cellsOf(layers, 3).map((c) => [c.key, c.bytes])).toEqual([
      ['eth', 14],
      ['ip', 20],
      ['transport', 20],
      ['data', 100],
      ['fcs', 4],
    ]);
  });

  it('each row adds up to that layer’s total, padding included', () => {
    for (const [bytes, transport] of [
      [100, 'tcp'],
      [1, 'udp'],
      [0, 'tcp'],
      [1472, 'udp'],
    ] as const) {
      const l = encapsulate(bytes, transport);
      for (let i = 0; i < 4; i += 1) {
        const sum = cellsOf(l, i).reduce((n, c) => n + c.bytes, 0);
        expect(sum, `${String(bytes)} ${transport} ${String(i)}`).toBe(
          l[i]?.totalBytes,
        );
      }
    }
  });

  it('shows padding only on the link row and only when there is some', () => {
    expect(cellsOf(encapsulate(1, 'udp'), 3).map((c) => c.key)).toContain(
      'pad',
    );
    expect(cellsOf(encapsulate(100, 'tcp'), 3).map((c) => c.key)).not.toContain(
      'pad',
    );
    expect(cellsOf(encapsulate(1, 'udp'), 2).map((c) => c.key)).not.toContain(
      'pad',
    );
  });

  it('names UDP for a datagram and gives nothing for a bad index', () => {
    expect(cellsOf(encapsulate(5, 'udp'), 1)[0]?.name).toBe('UDP header');
    expect(cellsOf(layers, 4)).toEqual([]);
    expect(cellsOf(layers, -1)).toEqual([]);
    expect(cellsOf(layers, 1.5)).toEqual([]);
    expect(cellsOf([], 0)).toEqual([]);
  });
});

describe('EncapsulationDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(ENCAPSULATION_SIM_ID).toBe('sim-l2-encapsulation');
  });

  it('names the picture and says what the message is now', () => {
    render(<EncapsulationDiagram step={at(3)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /four rows.*At PC1 the message is now a frame of 158 bytes\./,
    );
  });

  it('shows the sum of the current row in words', () => {
    const { container } = render(
      <EncapsulationDiagram step={at(3)} reducedMotion />,
    );
    expect(container.textContent).toContain(
      'Ethernet header 14 + IPv4 header 20 + TCP header 20 + data 100 + check value (FCS) 4 = 158 bytes',
    );
  });

  it('grows the picture on the way down and shrinks it on the way up', () => {
    const counts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const { container, unmount } = render(
        <EncapsulationDiagram step={at(i)} reducedMotion />,
      );
      const n = container.querySelectorAll('.cell, .cellOn').length;
      unmount();
      return n;
    });
    // Boxes drawn on each step: rows of 1, 2, 3 and 5 boxes fill in, then empty.
    expect(counts).toEqual([1, 3, 6, 11, 11, 6, 3, 1, 1]);
  });

  it('draws ghost rows for layers not added yet, then removed ones', () => {
    const down = render(<EncapsulationDiagram step={at(1)} reducedMotion />);
    expect(down.container.querySelectorAll('.ghost')).toHaveLength(2);
    expect(down.container.textContent).toContain('Link: not added yet');
    down.unmount();
    const up = render(<EncapsulationDiagram step={at(7)} reducedMotion />);
    expect(up.container.querySelectorAll('.ghost')).toHaveLength(3);
    expect(up.container.textContent).toContain('Link: removed');
    expect(up.container.textContent).toContain('Internet: removed');
  });

  it('puts a heavy outline on the row being worked on only', () => {
    const { container } = render(
      <EncapsulationDiagram step={at(2)} reducedMotion />,
    );
    // Internet row: IPv4, TCP and data boxes.
    expect(container.querySelectorAll('.cellOn')).toHaveLength(3);
  });

  it('stops the moving dashes for reduced motion', () => {
    const moving = render(
      <EncapsulationDiagram step={at(4)} reducedMotion={false} />,
    );
    expect(moving.container.querySelectorAll('.flow').length).toBeGreaterThan(
      0,
    );
    moving.unmount();
    const still = render(<EncapsulationDiagram step={at(4)} reducedMotion />);
    expect(still.container.querySelectorAll('.flow')).toHaveLength(0);
    expect(still.container.querySelectorAll('.cellOn').length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(/crossing the cable/);
  });

  it('wide drawing shows byte counts in the boxes; the phone drawing does not', () => {
    const wide = render(<EncapsulationDiagram step={at(3)} reducedMotion />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 264',
    );
    expect(wide.container.textContent).toContain('Eth 14');
    wide.unmount();
    const { container } = render(
      <EncapsulationDiagram step={at(3)} reducedMotion compact />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 264',
    );
    const svgText = Array.from(container.querySelectorAll('svg text')).map(
      (t) => t.textContent,
    );
    expect(svgText).toContain('Eth');
    expect(svgText).not.toContain('Eth 14');
  });

  it.each(Array.from({ length: 9 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 200px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 220, 200);
      const { container } = render(
        <EncapsulationDiagram step={at(i)} reducedMotion compact />,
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

  it.each([0, 3, 4, 8])('step %i has no axe violations', async (i) => {
    const { container } = render(
      <EncapsulationDiagram step={at(i)} reducedMotion />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('EncapsulationSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<EncapsulationSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 264',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<EncapsulationSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 264',
    );
  });

  it('starts at the application caption and steps to the last of 9', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<EncapsulationSim />);
    expect(screen.getByRole('status')).toHaveTextContent(/^Application:/);
    for (let i = 0; i < 8; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 9 of 9')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Application, on PC2:/,
    );
  });
});
