import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { builderReducer } from '@/labs/builderReducer';
import { RouterPanel } from '@/labs/RouterPanel';
import { cabled, connect, router1 } from '@/labs/routerTestKit';
import { run } from '@/labs/builderTestKit';
import type { Network } from '@/netcore/network';
import { ifacesOf } from '@/netcore/network';

let latest: Network = { devices: [], links: [] };

/** The panel on its own, wired to the real reducer like the builder does. */
function Harness({ start, id = 'router1' }: { start: Network; id?: string }) {
  const [net, setNet] = useState(start);
  const router = net.devices.find((d) => d.id === id);
  return router === undefined ? null : (
    <RouterPanel
      net={net}
      router={router}
      onChange={(action) => {
        setNet((before) => {
          latest = builderReducer(before, action);
          return latest;
        });
      }}
    />
  );
}

describe('RouterPanel', () => {
  it('lists one fieldset for each interface that has a cable or a setting', () => {
    render(<Harness start={cabled()} />);
    expect(
      screen
        .getAllByRole('group', { name: /^eth\d/ })
        .map((g) => g.textContent),
    ).toHaveLength(2);
    expect(
      screen.getByRole('group', { name: 'eth0, cabled to PC1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('group', { name: 'eth1, cabled to PC2' }),
    ).toBeVisible();
  });

  it('explains a router with no cables and shows no interface boxes', () => {
    const lonely = run(
      { devices: [], links: [] },
      { type: 'addDevice', kind: 'router', x: 10, y: 10 },
    );
    render(<Harness start={lonely} />);
    expect(screen.getByText(/has no interfaces yet/)).toBeVisible();
    expect(screen.queryAllByRole('group', { name: /^eth/ })).toHaveLength(0);
  });

  it('keeps an unplugged interface that still has a setting', () => {
    const start = run(
      cabled(),
      {
        type: 'setInterface',
        deviceId: 'router1',
        port: 1,
        settings: { ip: '192.168.1.1', mask: '/24' },
      },
      { type: 'disconnect', linkId: cabled().links[0]?.id ?? '' },
    );
    render(<Harness start={start} />);
    expect(
      screen.getByRole('group', { name: 'eth0, not cabled' }),
    ).toBeVisible();
    const face = within(
      screen.getByRole('group', { name: 'eth0, not cabled' }),
    );
    expect(face.getByLabelText('IP address')).toHaveValue('192.168.1.1');
  });

  it('writes what is typed through the reducer, clearing a box clears the setting', async () => {
    const user = userEvent.setup();
    render(<Harness start={cabled()} />);
    const face = within(screen.getByRole('group', { name: /^eth1/ }));
    await user.click(face.getByLabelText('IP address'));
    await user.paste('10.0.0.1');
    await user.click(face.getByLabelText('Subnet mask'));
    await user.paste('255.255.255.252');
    const stored = (port: number) =>
      router1(latest)?.interfaces?.find((i) => i.port === port);
    expect(stored(2)).toMatchObject({
      ip: '10.0.0.1',
      mask: '255.255.255.252',
    });
    await user.clear(face.getByLabelText('IP address'));
    expect(stored(2)?.ip).toBeUndefined();
    expect(
      ifacesOf(latest, 'router1').find((i) => i.port === 2)?.ip,
    ).toBeUndefined();
  });

  it('shows a hostile paste as an error and keeps the box small', async () => {
    const user = userEvent.setup();
    render(<Harness start={cabled()} />);
    const face = within(screen.getByRole('group', { name: /^eth0/ }));
    const box = face.getByLabelText('IP address');
    await user.click(box);
    await user.paste('9'.repeat(10000));
    expect((box as HTMLInputElement).value.length).toBeLessThanOrEqual(64);
    expect(box).toHaveAttribute('aria-invalid', 'true');
  });

  it('survives a router that lost its interfaces', () => {
    const broken: Network = {
      devices: [{ id: 'router1', kind: 'router', name: 'Router1', x: 0, y: 0 }],
      links: [],
    };
    render(<Harness start={broken} />);
    expect(screen.getByText(/has no interfaces yet/)).toBeVisible();
    expect(screen.getByText('No static routes yet.')).toBeVisible();
  });

  it('lists a route that is installed and one that is not, each with its reason', () => {
    const start = run(
      cabled(),
      {
        type: 'setInterface',
        deviceId: 'router1',
        port: 1,
        settings: { ip: '192.168.1.1', mask: '/24' },
      },
      {
        type: 'addRoute',
        deviceId: 'router1',
        route: { dest: '10.1.0.0', mask: '/16', nextHop: '192.168.1.254' },
      },
      {
        type: 'addRoute',
        deviceId: 'router1',
        route: { dest: '10.2.0.0', mask: '/16', nextHop: '172.16.0.9' },
      },
    );
    render(<Harness start={start} />);
    const table = within(
      screen.getByRole('table', { name: 'Static routes on Router1' }),
    );
    expect(table.getByText('Installed')).toBeVisible();
    expect(
      table.getByText(
        /^Not installed\. Next hop 172\.16\.0\.9 is not on a network/,
      ),
    ).toBeVisible();
    // The remove button is described by the status of its own row.
    const remove = table.getByRole('button', {
      name: 'Remove route to 10.2.0.0 /16',
    });
    const status = document.getElementById(
      remove.getAttribute('aria-describedby') ?? '',
    );
    expect(status?.textContent).toMatch(/^Not installed/);
  });

  it('puts the data label on every cell so the table can stack into cards', () => {
    const start = run(cabled(), {
      type: 'addRoute',
      deviceId: 'router1',
      route: { dest: '10.1.0.0', mask: '/16', nextHop: '192.168.1.254' },
    });
    render(<Harness start={start} />);
    const cells = screen
      .getByRole('table', { name: 'Static routes on Router1' })
      .querySelectorAll('tbody td');
    expect(Array.from(cells).map((c) => c.getAttribute('data-label'))).toEqual([
      'Destination',
      'Mask',
      'Next hop',
      'Metric',
      'Status',
      'Remove',
    ]);
  });

  it('has no axe violations', async () => {
    render(<Harness start={cabled()} />);
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('keeps a fifth cable out (the reducer refuses it)', () => {
    const full = run(
      cabled(),
      { type: 'addDevice', kind: 'pc', x: 1, y: 1 },
      { type: 'addDevice', kind: 'pc', x: 2, y: 2 },
      { type: 'addDevice', kind: 'pc', x: 3, y: 3 },
      connect('pc3', 'router1'),
      connect('pc4', 'router1'),
      connect('pc5', 'router1'),
    );
    render(<Harness start={full} />);
    expect(screen.getAllByRole('group', { name: /^eth\d/ })).toHaveLength(4);
  });
});
