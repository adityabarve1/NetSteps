import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TerminalLab } from '@/labs/TerminalLab';
import { emptyLanState } from '@/netcore/lan';
import { labNet } from '@/netcore/terminal.fixtures';

const box = () => screen.getByLabelText('Command line');
const log = () => screen.getByRole('log', { name: 'Terminal output' });

async function submit(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(box());
  await user.paste(text);
  await user.keyboard('{Enter}');
}

describe('TerminalLab LAN state', () => {
  it('keeps its own LAN state when uncontrolled: arp -a sees an earlier ping', async () => {
    const user = userEvent.setup();
    render(<TerminalLab net={labNet()} hostId="pc1" os="windows" />);
    await submit(user, 'arp -a');
    expect(log()).toHaveTextContent('No ARP Entries Found.');
    await submit(user, 'ping 192.168.1.20');
    await submit(user, 'arp -a');
    expect(log().textContent).toMatch(/Internet Address[\s\S]*192\.168\.1\.20/);
  });

  it('calls onLanChange once per ping and not for arp -a, in controlled mode', async () => {
    const user = userEvent.setup();
    const onLanChange = vi.fn();
    render(
      <TerminalLab
        net={labNet()}
        hostId="pc1"
        os="windows"
        lan={emptyLanState()}
        onLanChange={onLanChange}
      />,
    );
    await submit(user, 'ping 192.168.1.20');
    expect(onLanChange).toHaveBeenCalledTimes(1);
    await submit(user, 'arp -a');
    expect(onLanChange).toHaveBeenCalledTimes(1);
    expect(onLanChange.mock.calls[0]?.[0]).toMatchObject({ now: 4 });
  });

  it('uses the lan it is given, not its own', async () => {
    const user = userEvent.setup();
    render(
      <TerminalLab
        net={labNet()}
        hostId="pc1"
        os="windows"
        lan={emptyLanState()}
        onLanChange={() => undefined}
      />,
    );
    await submit(user, 'ping 192.168.1.20');
    await submit(user, 'arp -a');
    expect(log()).toHaveTextContent('No ARP Entries Found.');
  });
});
