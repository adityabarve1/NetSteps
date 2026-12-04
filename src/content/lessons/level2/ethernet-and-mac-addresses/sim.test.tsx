import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { deliverySteps } from './logic';
import {
  FRAME_DELIVERY_SIM_ID,
  FrameDeliveryDiagram,
  FrameDeliverySim,
} from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = deliverySteps();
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

describe('FrameDeliveryDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(FRAME_DELIVERY_SIM_ID).toBe('sim-l2-frame-delivery');
  });

  it('names the picture and says what each adapter does', () => {
    render(<FrameDeliveryDiagram step={at(2)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /four computers on one shared cable\. Frame from PC1 to 00-00-5E-00-53-03, the address of PC3\. PC1 sends, PC2 ignores, PC3 accepts, PC4 ignores\./,
    );
  });

  it('says in words under the picture who sent what to whom', () => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(5)} reducedMotion />,
    );
    expect(container.querySelector('p')?.textContent).toBe(
      'Frame from PC3 to 01-00-5E-00-00-FB, a multicast address, which names a group.',
    );
    const first = render(<FrameDeliveryDiagram step={at(0)} reducedMotion />);
    expect(first.container.querySelector('p')?.textContent).toBe(
      'No frame is on the cable.',
    );
  });

  it('marks the unicast decisions: one accepts, two ignore, one sends', () => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(2)} reducedMotion />,
    );
    expect(container.querySelectorAll('.sender')).toHaveLength(1);
    expect(container.querySelectorAll('.accept')).toHaveLength(1);
    expect(container.querySelectorAll('.ignore')).toHaveLength(2);
    const words = Array.from(container.querySelectorAll('svg text')).map(
      (t) => t.textContent,
    );
    expect(words).toContain('accepts');
    expect(words.filter((w) => w === 'ignores')).toHaveLength(2);
  });

  it('on the broadcast every other adapter accepts', () => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(4)} reducedMotion />,
    );
    expect(container.querySelectorAll('.accept')).toHaveLength(3);
    expect(container.querySelectorAll('.ignore')).toHaveLength(0);
  });

  it('while the frame is on the cable the others only hear it', () => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(1)} reducedMotion />,
    );
    const words = Array.from(container.querySelectorAll('svg text')).map(
      (t) => t.textContent,
    );
    expect(words.filter((w) => w === 'hears it')).toHaveLength(3);
    expect(container.querySelectorAll('.accept, .ignore')).toHaveLength(0);
  });

  it('stops the moving dashes for reduced motion', () => {
    const moving = render(
      <FrameDeliveryDiagram step={at(1)} reducedMotion={false} />,
    );
    expect(moving.container.querySelectorAll('.flow')).toHaveLength(1);
    moving.unmount();
    const still = render(<FrameDeliveryDiagram step={at(1)} reducedMotion />);
    expect(still.container.querySelectorAll('.flow')).toHaveLength(0);
    expect(still.container.querySelectorAll('.sender')).toHaveLength(1);
  });

  it('draws no moving dashes when no frame is on the cable', () => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(7)} reducedMotion={false} />,
    );
    expect(container.querySelectorAll('.flow')).toHaveLength(0);
  });

  it('wide drawing shows the frame label; the phone drawing is vertical and has none', () => {
    const wide = render(<FrameDeliveryDiagram step={at(1)} reducedMotion />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 176',
    );
    expect(wide.container.textContent).toContain('Frame from PC1');
    wide.unmount();
    const { container } = render(
      <FrameDeliveryDiagram step={at(1)} reducedMotion compact />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 216',
    );
    const svgText = Array.from(container.querySelectorAll('svg text')).map(
      (t) => t.textContent,
    );
    expect(svgText).not.toContain('Frame from PC1');
    expect(svgText).toContain('PC4');
  });

  it.each(Array.from({ length: 8 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 200px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 220, 200);
      const { container } = render(
        <FrameDeliveryDiagram step={at(i)} reducedMotion compact />,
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

  it.each([0, 2, 4, 6, 7])('step %i has no axe violations', async (i) => {
    const { container } = render(
      <FrameDeliveryDiagram step={at(i)} reducedMotion />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('FrameDeliverySim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<FrameDeliverySim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 176',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<FrameDeliverySim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 216',
    );
  });

  it('starts at the shared-cable caption and steps to the last of 8', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<FrameDeliverySim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Four computers share one cable/,
    );
    for (let i = 0; i < 7; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 8 of 8')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^Summary:/);
  });
});
