import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TryIt } from './try';

const status = () => screen.getByRole('status');
const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Send' }));

describe('TryIt ping with a chosen TTL', () => {
  it('starts with nothing sent', () => {
    render(<TryIt />);
    expect(status()).toHaveTextContent('Nothing sent yet. Press Send.');
  });

  it('TTL 1 is answered by R1, TTL 2 by R2 and TTL 3 by PC2', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await send(user);
    expect(status()).toHaveTextContent(/^A router answered\./);
    expect(status()).toHaveTextContent(
      'Reply from 192.168.1.1: TTL expired in transit.',
    );
    await user.click(screen.getByRole('radio', { name: 'TTL 2' }));
    await send(user);
    expect(status()).toHaveTextContent(
      'Reply from 10.0.0.2: TTL expired in transit.',
    );
    await user.click(screen.getByRole('radio', { name: 'TTL 3' }));
    await send(user);
    expect(status()).toHaveTextContent(/^The target answered\./);
    expect(status()).toHaveTextContent(
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=1',
    );
  });

  it('does not change the answer until Send is pressed again', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await send(user);
    await user.click(screen.getByRole('radio', { name: 'TTL 3' }));
    expect(status()).toHaveTextContent('TTL expired in transit');
    expect(status()).not.toHaveTextContent('The target answered');
  });

  it('a silent R2 gives no answer at TTL 2, and the reason says so', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.click(screen.getByRole('radio', { name: 'TTL 2' }));
    await user.click(screen.getByRole('checkbox', { name: /Make R2 silent/ }));
    await send(user);
    expect(status()).toHaveTextContent(/^No answer\./);
    expect(status()).toHaveTextContent('Request timed out.');
    expect(status()).toHaveTextContent('send no ICMP messages');
  });

  it('with no way back, TTL 3 reaches PC2 but gets no answer', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.click(screen.getByRole('radio', { name: 'TTL 3' }));
    await user.click(
      screen.getByRole('checkbox', { name: /Break R2.s way back/ }),
    );
    await send(user);
    expect(status()).toHaveTextContent(/^No answer\./);
    expect(status()).toHaveTextContent('no row for the way back');
  });

  it('Linux style uses the -t flag words and prints no line for a lost ping', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    await user.click(screen.getByRole('radio', { name: /Linux/ }));
    await send(user);
    expect(status()).toHaveTextContent(
      'From 192.168.1.1 icmp_seq=1 Time to live exceeded',
    );
    await user.click(screen.getByRole('radio', { name: 'TTL 2' }));
    await user.click(screen.getByRole('checkbox', { name: /Make R2 silent/ }));
    await send(user);
    expect(status()).toHaveTextContent('Linux prints nothing');
  });

  it('is keyboard operable: the TTL radio group moves with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<TryIt />);
    screen.getByRole('radio', { name: 'TTL 1' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'TTL 2' })).toBeChecked();
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<TryIt />);
    expect(await axe(container)).toHaveNoViolations();
    await send(user);
    expect(await axe(container)).toHaveNoViolations();
  });
});
