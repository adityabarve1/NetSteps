import { describe, expect, it } from 'vitest';
import { arpKnows, evaluateLab, switchLearned } from '@/labs/labTasks';
import { advanceClock, emptyLanState, lanPing } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';

function pc(n: number, ip: string): Device {
  return {
    id: `p${String(n)}`,
    kind: 'pc',
    name: `PC${String(n)}`,
    ip,
    mask: '255.255.255.0',
    mac: `00:00:5e:00:53:0${String(n)}`,
    x: 0,
    y: 0,
  };
}

function lab(): Network {
  return {
    devices: [
      { id: 's1', kind: 'switch', name: 'Switch1', x: 0, y: 0 },
      { id: 's2', kind: 'switch', name: 'Switch2', x: 0, y: 0 },
      pc(1, '192.168.1.1'),
      pc(2, '192.168.1.2'),
      pc(3, '192.168.1.3'),
    ],
    links: [
      { id: 'l1', a: 'p1', b: 's1', bPort: 1 },
      { id: 'l2', a: 'p2', b: 's1', bPort: 2 },
      { id: 'l3', a: 'p3', b: 's1', bPort: 3 },
    ],
  };
}

function withDevice(
  net: Network,
  id: string,
  change: Partial<Device>,
): Network {
  return {
    ...net,
    devices: net.devices.map((d) => (d.id === id ? { ...d, ...change } : d)),
  };
}

const pinged = (net: Network, to = '192.168.1.2') =>
  lanPing(net, emptyLanState(), 'p1', to).state;

describe('evaluateLab with a LAN', () => {
  it('passes the LAN state to check, defaulting to an empty one', () => {
    const seen: number[] = [];
    const tasks = [
      {
        id: 'a',
        description: 'a',
        check: (_n: Network, l: { now: number }) => {
          seen.push(l.now);
          return true;
        },
      },
    ];
    evaluateLab(tasks, lab());
    evaluateLab(tasks, lab(), advanceClock(emptyLanState(), 7));
    expect(seen).toEqual([0, 7]);
  });

  it('still accepts one-argument checks', () => {
    const tasks = [{ id: 'a', description: 'a', check: () => true }];
    expect(evaluateLab(tasks, lab())[0]?.done).toBe(true);
  });
});

describe('switchLearned', () => {
  it('is false at mount and true after the ping', () => {
    expect(switchLearned(lab(), emptyLanState(), 'Switch1', 'PC2')).toBe(false);
    const lan = pinged(lab());
    expect(switchLearned(lab(), lan, 'Switch1', 'PC2')).toBe(true);
    expect(switchLearned(lab(), lan, 'switch1', 'pc1')).toBe(true);
  });

  it('is false after waiting 300 seconds', () => {
    const lan = advanceClock(pinged(lab()), 300);
    expect(switchLearned(lab(), lan, 'Switch1', 'PC2')).toBe(false);
  });

  it('is false when the device is cabled to another switch', () => {
    const lan = pinged(lab());
    const moved = lab();
    moved.links[1] = { id: 'l2', a: 'p2', b: 's2', bPort: 1 };
    expect(switchLearned(moved, lan, 'Switch1', 'PC2')).toBe(false);
    expect(switchLearned(moved, lan, 'Switch2', 'PC2')).toBe(false);
  });

  it('is false when the row is on a different port than the cable', () => {
    const lan = pinged(lab());
    const other = lab();
    other.links[1] = { id: 'l2', a: 'p2', b: 's1', bPort: 5 };
    expect(switchLearned(other, lan, 'Switch1', 'PC2')).toBe(false);
  });

  it('is false for unknown names or wrong kinds', () => {
    const lan = pinged(lab());
    expect(switchLearned(lab(), lan, 'Switch9', 'PC2')).toBe(false);
    expect(switchLearned(lab(), lan, 'Switch1', 'PC9')).toBe(false);
    expect(switchLearned(lab(), lan, 'PC1', 'PC2')).toBe(false);
    expect(switchLearned(lab(), lan, 'Switch1', 'Switch2')).toBe(false);
  });

  it('checks MAC and port, never IP: PC2 now shares the IP of PC3, which alone answered', () => {
    const lan = pinged(lab(), '192.168.1.3');
    const net = withDevice(lab(), 'p2', { ip: '192.168.1.3' });
    expect(switchLearned(net, lan, 'Switch1', 'PC3')).toBe(true);
    expect(switchLearned(net, lan, 'Switch1', 'PC2')).toBe(false);
  });
});

describe('arpKnows', () => {
  it('is false at mount and true after the ping', () => {
    expect(arpKnows(lab(), emptyLanState(), 'PC1', 'PC2')).toBe(false);
    const lan = pinged(lab());
    expect(arpKnows(lab(), lan, 'PC1', 'PC2')).toBe(true);
    expect(arpKnows(lab(), lan, 'pc1', 'pc3')).toBe(false);
  });

  it('is false once the cache expires', () => {
    const lan = advanceClock(pinged(lab()), 60);
    expect(arpKnows(lab(), lan, 'PC1', 'PC2')).toBe(false);
  });

  it('is false after PC2 gets a new IP', () => {
    const lan = pinged(lab());
    expect(
      arpKnows(
        withDevice(lab(), 'p2', { ip: '192.168.1.9' }),
        lan,
        'PC1',
        'PC2',
      ),
    ).toBe(false);
  });

  it('is false when the cached MAC belongs to a different device holding that IP', () => {
    const lan = pinged(lab());
    const swapped = withDevice(
      withDevice(lab(), 'p2', { ip: '192.168.1.20' }),
      'p3',
      { ip: '192.168.1.2' },
    );
    expect(arpKnows(swapped, lan, 'PC1', 'PC2')).toBe(false);
    expect(arpKnows(swapped, lan, 'PC1', 'PC3')).toBe(false);
  });

  it('is false for unknown names, switches and no IP', () => {
    const lan = pinged(lab());
    expect(arpKnows(lab(), lan, 'PC1', 'PC9')).toBe(false);
    expect(arpKnows(lab(), lan, 'Switch1', 'PC2')).toBe(false);
    expect(
      arpKnows(withDevice(lab(), 'p2', { ip: undefined }), lan, 'PC1', 'PC2'),
    ).toBe(false);
  });
});
