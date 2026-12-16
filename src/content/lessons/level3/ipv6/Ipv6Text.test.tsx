import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Ipv6Text } from './Ipv6Text';

describe('Ipv6Text', () => {
  it('keeps the plain text and allows a break after every colon', () => {
    const text = '2001:0db8:0000:0000:0008:0800:200c:417a';
    const { container } = render(<Ipv6Text text={text} />);
    expect(container.textContent).toBe(text);
    expect(container.querySelectorAll('wbr')).toHaveLength(7);
  });

  it('marks only the highlighted characters', () => {
    const { container } = render(
      <Ipv6Text text="2001:db8:0:0:8:800:200c:417a" highlight={[9, 12]} />,
    );
    expect(container.textContent).toBe('2001:db8:0:0:8:800:200c:417a');
    expect(container.querySelector('mark')?.textContent).toBe('0:0');
  });

  it('shows no mark for an empty or missing highlight', () => {
    for (const highlight of [null, undefined, [3, 3] as [number, number]]) {
      const { container } = render(
        <Ipv6Text text="::1" highlight={highlight} />,
      );
      expect(container.querySelector('mark')).toBeNull();
      expect(container.textContent).toBe('::1');
    }
  });

  it('copes with text that has no colon and with the empty text', () => {
    expect(render(<Ipv6Text text="" />).container.textContent).toBe('');
    expect(render(<Ipv6Text text="abc" />).container.textContent).toBe('abc');
  });
});
