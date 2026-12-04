import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { chunkAt, layerJourney, type ModelKind } from './logic';
import { LAYERS_SIM_ID, LayersDiagram, LayersSim } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const at = (m: ModelKind, i: number) => {
  const s = layerJourney(m)[i];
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

describe('LayersDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(LAYERS_SIM_ID).toBe('sim-l2-layers');
  });

  it('names the picture with the model, the computer and the layer', () => {
    render(<LayersDiagram model="osi" step={at('osi', 0)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: two computers, PC1 and PC2, each with a stack of 7 layers, joined by a cable. The message is at PC1, layer 7, Application.',
    );
  });

  it('draws seven rows per computer for OSI and four for TCP/IP, with no numbers for TCP/IP', () => {
    const osi = render(
      <LayersDiagram model="osi" step={at('osi', 3)} reducedMotion />,
    );
    expect(osi.container.querySelectorAll('.row, .rowOn')).toHaveLength(14);
    expect(osi.container.textContent).toContain('4. Transport');
    osi.unmount();
    const tcp = render(
      <LayersDiagram model="tcpip" step={at('tcpip', 1)} reducedMotion />,
    );
    expect(tcp.container.querySelectorAll('.row, .rowOn')).toHaveLength(8);
    expect(tcp.container.textContent).not.toMatch(/\d\. /);
    expect(tcp.container.textContent).toContain('Transport');
  });

  it('fills exactly one row on a sender or receiver step, and none on the wire', () => {
    const sender = render(
      <LayersDiagram model="osi" step={at('osi', 2)} reducedMotion />,
    );
    expect(sender.container.querySelectorAll('.rowOn')).toHaveLength(1);
    expect(
      sender.container.querySelector('.rowOn')?.nextElementSibling?.textContent,
    ).toBe('5. Session');
    sender.unmount();
    const wire = render(
      <LayersDiagram model="osi" step={at('osi', 7)} reducedMotion />,
    );
    expect(wire.container.querySelectorAll('.rowOn')).toHaveLength(0);
    expect(wire.container.querySelectorAll('.cableOn')).toHaveLength(1);
    wire.unmount();
    const receiver = render(
      <LayersDiagram model="osi" step={at('osi', 14)} reducedMotion />,
    );
    expect(receiver.container.querySelectorAll('.rowOn')).toHaveLength(1);
    expect(screen.getByRole('img')).toHaveAccessibleName(/at PC2, layer 7/);
  });

  it('shows the word Hi on the working layer only', () => {
    const { container } = render(
      <LayersDiagram model="osi" step={at('osi', 5)} reducedMotion />,
    );
    expect(container.querySelectorAll('.hi')).toHaveLength(1);
  });

  it('stops the moving dashes for reduced motion', () => {
    const moving = render(
      <LayersDiagram model="osi" step={at('osi', 7)} reducedMotion={false} />,
    );
    expect(moving.container.querySelectorAll('.flow')).toHaveLength(1);
    moving.unmount();
    const still = render(
      <LayersDiagram model="osi" step={at('osi', 7)} reducedMotion />,
    );
    expect(still.container.querySelectorAll('.flow')).toHaveLength(0);
    expect(still.container.querySelectorAll('.cableOn')).toHaveLength(1);
  });

  it('names the chunk of data at each step', () => {
    expect(chunkAt('osi', at('osi', 0))).toBe('data');
    expect(chunkAt('osi', at('osi', 3))).toBe('segment or datagram');
    expect(chunkAt('osi', at('osi', 4))).toBe('packet');
    expect(chunkAt('osi', at('osi', 5))).toBe('frame');
    expect(chunkAt('osi', at('osi', 6))).toBe('bits');
    expect(chunkAt('osi', at('osi', 7))).toBe('bits');
    expect(chunkAt('tcpip', at('tcpip', 3))).toBe('frame');
    render(<LayersDiagram model="osi" step={at('osi', 4)} reducedMotion />);
    expect(screen.getByText('packet')).toBeInTheDocument();
  });

  it('uses a taller drawing in the compact layout and keeps the same words', () => {
    const { container } = render(
      <LayersDiagram model="osi" step={at('osi', 4)} reducedMotion compact />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 424',
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /at PC1, layer 3, Network/,
    );
    expect(container.textContent).toContain('3. Network');
  });

  it.each(['osi', 'tcpip'] as const)(
    'every SVG text in the compact layout is at least 12 CSS px when the drawing is 200px wide (%s)',
    (model) => {
      const min = minSvgFontSize(12, 220, 200);
      layerJourney(model).forEach((step) => {
        const { container, unmount } = render(
          <LayersDiagram model={model} step={step} reducedMotion compact />,
        );
        const texts = Array.from(container.querySelectorAll('svg text'));
        expect(texts.length).toBeGreaterThan(0);
        for (const t of texts) {
          const size = Number(t.getAttribute('font-size'));
          expect(size, t.textContent).toBeGreaterThanOrEqual(min);
        }
        unmount();
      });
    },
  );

  it('uses the wide drawing size by default', () => {
    const { container } = render(
      <LayersDiagram model="osi" step={at('osi', 1)} reducedMotion />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 270',
    );
  });

  it.each([0, 3, 6, 7, 8, 14])(
    'OSI step %i has no axe violations',
    async (i) => {
      const { container } = render(
        <LayersDiagram model="osi" step={at('osi', i)} reducedMotion />,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});

describe('LayersSim', () => {
  it('draws the wide layout when the screen is wide', () => {
    matchCompact(false);
    const { container } = render(<LayersSim />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 270',
    );
  });

  it('draws the compact layout on a phone', () => {
    matchCompact(true);
    const { container } = render(<LayersSim />);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 424',
    );
  });

  it('starts with OSI selected and shows the first caption', () => {
    matchCompact(false);
    render(<LayersSim />);
    expect(screen.getByRole('radio', { name: 'OSI, 7 layers' })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Layer 7, Application:/,
    );
  });

  it('steps to the last of 15 OSI steps', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<LayersSim />);
    for (let i = 0; i < 14; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 15 of 15')).toBeInTheDocument();
  });
});
