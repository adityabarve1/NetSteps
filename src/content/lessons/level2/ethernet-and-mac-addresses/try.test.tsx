import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { MacInspector } from './try';

const field = () => screen.getByLabelText('MAC address');
const status = () => screen.getByRole('status');

async function typeMac(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.clear(field());
  if (text !== '') await user.type(field(), text);
}

describe('MacInspector (try-it)', () => {
  it('starts with a documentation unicast address', () => {
    render(<MacInspector />);
    expect(field()).toHaveValue('00-00-5E-00-53-01');
    expect(status()).toHaveTextContent(/^Unicast, set by the maker/);
    expect(status()).toHaveTextContent('00:00:5e');
    expect(status()).toHaveTextContent('Organisation block (OUI');
    expect(status()).toHaveTextContent('00000000');
    expect(status()).toHaveTextContent('Windows 00-00-5E-00-53-01');
    expect(status()).toHaveTextContent('macOS 0:0:5e:0:53:1');
    expect(status()).toHaveTextContent('Cisco 0000.5e00.5301');
  });

  it('each example changes the verdict', async () => {
    const user = userEvent.setup();
    render(<MacInspector />);
    await user.click(screen.getByRole('button', { name: 'Broadcast' }));
    expect(field()).toHaveValue('FF-FF-FF-FF-FF-FF');
    expect(status()).toHaveTextContent(/^Broadcast:/);
    expect(status()).toHaveTextContent('broadcast is all ones');
    expect(status()).toHaveTextContent('First three octets');
    expect(status()).not.toHaveTextContent('Organisation block');

    await user.click(screen.getByRole('button', { name: 'Multicast' }));
    expect(status()).toHaveTextContent(/^Multicast:/);
    expect(status()).toHaveTextContent('Last bit (I/G) is 1: a group address.');
    expect(status()).not.toHaveTextContent('Organisation block');

    await user.click(screen.getByRole('button', { name: 'Random-looking' }));
    expect(status()).toHaveTextContent(/^Unicast, set by software/);
    expect(status()).toHaveTextContent(
      'Second-to-last bit (U/L) is 1: locally administered',
    );
    expect(status()).toHaveTextContent('11011010');
    expect(status()).toHaveTextContent('First three octets');
    expect(status()).not.toHaveTextContent('Organisation block');

    await user.click(
      screen.getByRole('button', { name: 'Documentation unicast' }),
    );
    expect(status()).toHaveTextContent(/^Unicast, set by the maker/);
    expect(status()).toHaveTextContent(
      'Last bit (I/G) is 0: an individual address.',
    );
  });

  it('reads an address typed in another style', async () => {
    const user = userEvent.setup();
    render(<MacInspector />);
    await typeMac(user, '0:0:5e:0:53:2');
    expect(status()).toHaveTextContent('Windows 00-00-5E-00-53-02');
  });

  it('a bad or empty address gets a friendly message and no facts', async () => {
    const user = userEvent.setup();
    render(<MacInspector />);
    await typeMac(user, '00-00-5E-00-53');
    expect(status()).toHaveTextContent('six pairs of hex digits');
    expect(status().querySelectorAll('li')).toHaveLength(0);
    await typeMac(user, '');
    expect(status()).toHaveTextContent(/^Type a MAC address/);
  });

  it('has no axe violations', async () => {
    const { container } = render(<MacInspector />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
