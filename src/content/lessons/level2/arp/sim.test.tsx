import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { minSvgFontSize } from '@/sim/svgScale';
import { arpSteps } from './logic';
import { ArpCacheView } from './ArpCacheView';
import { ARP_SIM_ID, ArpDiagram, ArpSim } from './sim';
import { frameText } from './simText';

// Tests use non-scoped CSS module names (vite.config.ts), so the class names
// are the plain names from sim.module.css.
const steps = arpSteps();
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

const svgWords = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('svg text')).map((t) => t.textContent);

describe('ArpDiagram', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(ARP_SIM_ID).toBe('sim-l2-arp');
  });

  it('names the broadcast: PC1 sends, PC2 and PC3 hear it', () => {
    const { container } = render(<ArpDiagram step={at(1)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /Switch1 with three computers on ports 1 to 3\. ARP request from PC1 to everyone \(broadcast\)\. PC1 sends, PC2 hears it, PC3 hears it\./,
    );
    expect(container.querySelectorAll('.sender')).toHaveLength(1);
    expect(container.querySelectorAll('.receiver')).toHaveLength(2);
  });

  it('names the reply: it goes to PC1 only, PC3 hears nothing', () => {
    const { container } = render(<ArpDiagram step={at(3)} reducedMotion />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /ARP reply from PC2 to PC1\. PC1 gets it, PC2 sends, PC3 hears nothing\./,
    );
    expect(container.querySelectorAll('.quiet')).toHaveLength(1);
  });

  it('with no frame every computer shows its port number', () => {
    const { container } = render(<ArpDiagram step={at(0)} reducedMotion />);
    expect(svgWords(container)).toEqual(
      expect.arrayContaining(['port 1', 'port 2', 'port 3']),
    );
    expect(
      container.querySelectorAll('.sender, .receiver, .quiet'),
    ).toHaveLength(0);
    expect(container.querySelector('p')?.textContent).toBe(
      'No frame is being sent. Time: 0 s.',
    );
  });

  it('says what Switch1 has learned', () => {
    render(<ArpDiagram step={at(3)} reducedMotion />);
    expect(
      screen.getByText('Switch1 has learned PC1 on port 1 and PC2 on port 2.'),
    ).toBeInTheDocument();
    expect(frameText(null)).toBe('No frame is being sent.');
  });

  it('shows all three caches, and PC3 stays empty', () => {
    render(<ArpDiagram step={at(6)} reducedMotion />);
    expect(
      screen.getByRole('table', { name: /PC1.s ARP cache/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: /PC2.s ARP cache/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/PC3.s ARP cache is empty/)).toBeInTheDocument();
  });

  it('stops the moving dashes for reduced motion', () => {
    const moving = render(<ArpDiagram step={at(1)} reducedMotion={false} />);
    expect(moving.container.querySelectorAll('.flow')).toHaveLength(3);
    moving.unmount();
    const still = render(<ArpDiagram step={at(1)} reducedMotion />);
    expect(still.container.querySelectorAll('.flow')).toHaveLength(0);
    expect(still.container.querySelectorAll('.active')).toHaveLength(3);
  });

  it('draws no moving dashes when no frame is on a cable', () => {
    const { container } = render(
      <ArpDiagram step={at(8)} reducedMotion={false} />,
    );
    expect(container.querySelectorAll('.flow')).toHaveLength(0);
  });

  it('wide drawing is the star; the phone drawing is vertical', () => {
    const wide = render(<ArpDiagram step={at(1)} reducedMotion />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 320 230',
    );
    wide.unmount();
    const { container } = render(
      <ArpDiagram step={at(1)} reducedMotion compact />,
    );
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 216',
    );
    expect(svgWords(container)).toEqual(
      expect.arrayContaining(['Switch1', 'PC3', 'sends', 'hears it']),
    );
  });

  it.each(Array.from({ length: 9 }, (_, i) => i))(
    'every SVG text in the compact layout is at least 12 CSS px at 200px wide (step %i)',
    (i) => {
      const min = minSvgFontSize(12, 220, 200);
      const { container } = render(
        <ArpDiagram step={at(i)} reducedMotion compact />,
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

  it.each([0, 1, 2, 3, 4, 6, 7, 8])(
    'step %i has no axe violations',
    async (i) => {
      const { container } = render(<ArpDiagram step={at(i)} reducedMotion />);
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});

describe('ArpCacheView', () => {
  it('says so when the cache is empty', () => {
    render(<ArpCacheView name="PC3" cache={[]} now={0} />);
    expect(screen.getByText(/PC3.s ARP cache is empty/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists IP, MAC and age of each entry', () => {
    const s = at(7);
    render(<ArpCacheView name="PC1" cache={s.caches.pc1} now={s.now} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      '192.168.1.2000-00-5E-00-53-022',
    ]);
  });
});

describe('ArpSim', () => {
  it('draws the wide layout on a wide screen and the compact one on a phone', () => {
    matchCompact(false);
    const wide = render(<ArpSim />);
    expect(wide.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 320 230',
    );
    wide.unmount();
    matchCompact(true);
    const phone = render(<ArpSim />);
    expect(phone.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 220 216',
    );
  });

  it('starts at the empty-cache caption and steps to the last of 9', async () => {
    matchCompact(false);
    const user = userEvent.setup();
    render(<ArpSim />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^PC1 wants to ping 192\.168\.1\.20/,
    );
    for (let i = 0; i < 8; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(screen.getByText('Step 9 of 9')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^Summary:/);
  });
});
