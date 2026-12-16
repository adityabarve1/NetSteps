import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

const about = () => screen.getByRole('status', { name: 'About this address' });
const eui = () => screen.getByRole('status', { name: 'EUI-64 result' });

describe('TryIt address panel', () => {
  it('starts with the full-form example and shows its facts', () => {
    render(<TryIt />);
    expect(about()).toHaveTextContent(
      'Valid: A documentation address: reserved for examples in books and courses, never for real use.',
    );
    expect(about()).toHaveTextContent('2001:db8::8:800:200c:417a');
    expect(about()).toHaveTextContent(
      '2001:0db8:0000:0000:0008:0800:200c:417a',
    );
    expect(about()).toHaveTextContent('2001:db8::/32');
    expect(about()).toHaveTextContent('2001:db8::/64');
    expect(about()).toHaveTextContent('::8:800:200c:417a');
  });

  it('the example buttons fill the box', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const box = screen.getByLabelText('IPv6 address');
    await user.click(screen.getByRole('button', { name: 'Loopback' }));
    expect(box).toHaveValue('::1');
    expect(about()).toHaveTextContent('Valid: The loopback address');
    await user.click(screen.getByRole('button', { name: 'Link-local' }));
    expect(about()).toHaveTextContent('Valid: A link-local address');
    await user.click(screen.getByRole('button', { name: 'Invalid: two ::' }));
    expect(about()).toHaveTextContent(
      'Not valid: More than one :: is not allowed.',
    );
  });

  it('a zone id, brackets and an empty box get friendly messages', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const box = screen.getByLabelText('IPv6 address');
    await user.clear(box);
    expect(about()).toHaveTextContent('Not valid: Type an IPv6 address');
    await user.type(box, 'fe80::1%eth0');
    expect(about()).toHaveTextContent(
      'Not valid: Zone IDs such as %eth0 are not accepted here.',
    );
    await user.clear(box);
    await user.type(box, '[[::1]');
    expect(about()).toHaveTextContent(
      'Not valid: Leave out the square brackets.',
    );
  });
});

describe('TryIt EUI-64 panel', () => {
  it('starts with the documentation MAC and ends at the link-local address', () => {
    render(<TryIt />);
    expect(eui()).toHaveTextContent(
      'Valid: the link-local address is fe80::200:5eff:fe00:5301',
    );
    const steps = screen.getByRole('list', { name: 'EUI-64 steps' });
    expect(steps.querySelectorAll('li')).toHaveLength(6);
  });

  it('another MAC changes the result and a bad MAC says why', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    const box = screen.getByLabelText('MAC address');
    await user.clear(box);
    await user.type(box, '02-00-5E-00-53-01');
    expect(eui()).toHaveTextContent('fe80::5eff:fe00:5301');
    await user.clear(box);
    await user.type(box, '00:00:5e');
    expect(eui()).toHaveTextContent('Not valid: type six pairs of hex digits');
    expect(screen.queryByRole('list', { name: 'EUI-64 steps' })).toBeNull();
  });
});

describe('TryIt', () => {
  it('has no axe violations', async () => {
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
