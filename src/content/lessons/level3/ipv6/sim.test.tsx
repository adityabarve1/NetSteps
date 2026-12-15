import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { FULL_EXAMPLE, shortenSteps } from './logic';
import { IPV6_SHORTEN_SIM_ID, ShortenFrame } from './sim';

const steps = shortenSteps(FULL_EXAMPLE) ?? [];

describe('ShortenFrame', () => {
  it('has the id the lesson page uses for the primary simulation', () => {
    expect(IPV6_SHORTEN_SIM_ID).toBe('sim-l3-ipv6-shorten');
  });

  it.each([0, 1, 2, 3, 4])('step %i shows its text and its length', (i) => {
    const step = steps[i];
    if (step === undefined) throw new Error('no step');
    const { container } = render(<ShortenFrame step={step} />);
    expect(container.textContent).toContain(step.text);
    expect(
      screen.getByText(`${String(step.text.length)} characters`),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('mark')).toHaveLength(
      step.highlight === null ? 0 : 1,
    );
  });

  it('the length goes from 39 to 25 characters', () => {
    expect(steps.map((s) => s.text.length)).toEqual([39, 28, 28, 25, 25]);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <ShortenFrame
        step={steps[2] ?? { caption: '', text: '', highlight: null }}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
