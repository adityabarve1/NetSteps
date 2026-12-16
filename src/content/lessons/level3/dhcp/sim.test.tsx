import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { doraSteps } from './logic';
import { DORA_SIM_ID, DoraSim, DoraStepView } from './sim';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = doraSteps();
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

describe('DoraStepView', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(DORA_SIM_ID).toBe('sim-l3-dora');
  });

  it.each([0, 1, 2, 3, 4, 5])(
    'step %i: three devices, two cables, at most one device marked, a marker only with a message',
    (i) => {
      const { container } = render(<DoraStepView step={at(i)} />);
      expect(container.querySelectorAll('svg rect')).toHaveLength(3);
      expect(container.querySelectorAll('svg line')).toHaveLength(2);
      expect(container.querySelectorAll('svg rect.deviceFocus').length).toBe(
        i === 0 ? 0 : 1,
      );
      expect(container.querySelectorAll('svg circle')).toHaveLength(
        at(i).frame === null ? 0 : 1,
      );
    },
  );

  it('the Discover step spells out the broadcast frame, the packet and the ports', () => {
    render(<DoraStepView step={at(1)} />);
    const facts = screen.getByRole('group', {
      name: 'The message in this step',
    });
    expect(facts).toHaveTextContent('DHCPDISCOVER');
    expect(facts).toHaveTextContent(
      '00:00:5e:00:53:01 to ff:ff:ff:ff:ff:ff (broadcast)',
    );
    expect(facts).toHaveTextContent(
      '0.0.0.0 to 255.255.255.255, UDP port 68 to 67',
    );
  });

  it('the Offer step shows a unicast frame, the offered address and the lease time', () => {
    render(<DoraStepView step={at(2)} />);
    const facts = screen.getByRole('group', {
      name: 'The message in this step',
    });
    expect(facts).toHaveTextContent('(unicast)');
    expect(facts).toHaveTextContent('UDP port 67 to 68');
    expect(facts).toHaveTextContent('Your address (yiaddr)192.168.1.100');
    expect(facts).toHaveTextContent('Lease time600 seconds');
  });

  it('shows the state of PC1 and the lease table of R1', () => {
    const { unmount } = render(<DoraStepView step={at(3)} />);
    expect(screen.getByText('R1’s lease table')).toBeInTheDocument();
    expect(screen.getByText('empty')).toBeInTheDocument();
    unmount();
    render(<DoraStepView step={at(4)} />);
    expect(
      screen.getByText('192.168.1.100 for 00:00:5e:00:53:01'),
    ).toBeInTheDocument();
  });

  it('says so when no message is shown', () => {
    render(<DoraStepView step={at(0)} />);
    expect(
      screen.getByText('No message is shown in this step.'),
    ).toBeInTheDocument();
  });

  it('names the picture and the device that acts', () => {
    render(<DoraStepView step={at(2)} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Diagram: PC1 and R1 joined through Switch1. R1 is the device acting now.',
    );
  });

  it('wide drawing and phone drawing have their own view boxes', () => {
    const wide = render(<DoraStepView step={at(1)} />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 110',
    );
    wide.unmount();
    const phone = render(<DoraStepView step={at(1)} compact />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 300',
    );
  });

  it.each([0, 2, 5])(
    'every SVG text in the compact layout is at least 12 CSS px at 288px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 240);
      const { container } = render(<DoraStepView step={at(i)} compact />);
      const texts = Array.from(container.querySelectorAll('svg text'));
      expect(texts.length).toBe(3);
      for (const t of texts) {
        expect(
          Number(t.getAttribute('font-size')),
          t.textContent,
        ).toBeGreaterThanOrEqual(min);
      }
    },
  );

  it.each([0, 1, 2, 4, 5])('step %i has no axe violations', async (i) => {
    const { container } = render(<DoraStepView step={at(i)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('DoraSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<DoraSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 380 110',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<DoraSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 240 300',
    );
  });

  it('starts at the first caption and steps to the last of 6', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<DoraSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^PC1 has been plugged into Switch1 for the first time/,
    );
    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^PC1 can now use/);
  });
});
