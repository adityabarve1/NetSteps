import { describe, expect, it } from 'vitest';
import { portsOf } from './network';
import { link, net, pc, sw } from './network.fixtures';

const ports = (n: ReturnType<typeof net>, id: string) =>
  portsOf(n, id).map((p) => [p.port, p.linkId]);

describe('portsOf', () => {
  it('numbers cables in link order and keeps an explicit port', () => {
    const n = net(
      [sw('sw1'), pc('pc1'), pc('pc2'), pc('pc3')],
      [
        link('pc1', 'sw1', 'L1'),
        link('pc2', 'sw1', 'L2', { bPort: 3 }),
        link('sw1', 'pc3', 'L3'),
      ],
    );
    expect(ports(n, 'sw1')).toEqual([
      [1, 'L1'],
      [2, 'L3'],
      [3, 'L2'],
    ]);
    expect(portsOf(n, 'sw1')[2]).toEqual({
      port: 3,
      linkId: 'L2',
      neighborId: 'pc2',
    });
  });

  it('reads aPort when the switch is end a and bPort when it is end b', () => {
    const n = net(
      [sw('sw1'), pc('pc1'), pc('pc2')],
      [
        link('sw1', 'pc1', 'L1', { aPort: 5, bPort: 7 }),
        link('pc2', 'sw1', 'L2', { aPort: 6, bPort: 4 }),
      ],
    );
    expect(ports(n, 'sw1')).toEqual([
      [4, 'L2'],
      [5, 'L1'],
    ]);
  });

  it('gives a duplicate claim to the first cable and the next free port to the second', () => {
    const n = net(
      [sw('sw1'), pc('pc1'), pc('pc2')],
      [
        link('pc1', 'sw1', 'L1', { bPort: 2 }),
        link('pc2', 'sw1', 'L2', { bPort: 2 }),
      ],
    );
    expect(ports(n, 'sw1')).toEqual([
      [1, 'L2'],
      [2, 'L1'],
    ]);
  });

  it.each([0, 9.5, -1, Number.NaN, Infinity])(
    'treats port %s as missing',
    (bad) => {
      const n = net(
        [sw('sw1'), pc('pc1'), pc('pc2')],
        [
          link('pc1', 'sw1', 'L1', { bPort: bad }),
          link('pc2', 'sw1', 'L2', { bPort: 1 }),
        ],
      );
      // L2 keeps its explicit 1; L1 takes the lowest free number, 2.
      expect(ports(n, 'sw1')).toEqual([
        [1, 'L2'],
        [2, 'L1'],
      ]);
    },
  );

  it('treats a string port (runtime junk) as missing', () => {
    const l = { ...link('pc1', 'sw1', 'L1'), bPort: '3' as unknown as number };
    expect(ports(net([sw('sw1'), pc('pc1')], [l]), 'sw1')).toEqual([[1, 'L1']]);
  });

  it('gives a switch-to-switch cable a port on each switch', () => {
    const n = net(
      [sw('sw1'), sw('sw2'), pc('pc1')],
      [
        link('pc1', 'sw2', 'L0'),
        link('sw1', 'sw2', 'L1', { aPort: 4, bPort: 2 }),
      ],
    );
    expect(portsOf(n, 'sw1')).toEqual([
      { port: 4, linkId: 'L1', neighborId: 'sw2' },
    ]);
    expect(portsOf(n, 'sw2')).toEqual([
      { port: 1, linkId: 'L0', neighborId: 'pc1' },
      { port: 2, linkId: 'L1', neighborId: 'sw1' },
    ]);
  });

  it('skips self-links and links to unknown devices', () => {
    const n = net(
      [sw('sw1'), pc('pc1')],
      [
        link('sw1', 'sw1', 'self'),
        link('sw1', 'ghost', 'g1'),
        link('ghost', 'sw1', 'g2'),
        link('pc1', 'sw1', 'L1'),
      ],
    );
    expect(ports(n, 'sw1')).toEqual([[1, 'L1']]);
  });

  it('returns [] for an unknown id, a pc, and a switch with no cables', () => {
    const n = net([sw('sw1'), pc('pc1'), sw('sw2')], [link('pc1', 'sw1')]);
    expect(portsOf(n, 'nope')).toEqual([]);
    expect(portsOf(n, 'pc1')).toEqual([]);
    expect(portsOf(n, 'sw2')).toEqual([]);
    expect(portsOf(net([], []), '')).toEqual([]);
  });

  it('does not mutate its input', () => {
    const n = net([sw('sw1'), pc('pc1')], [link('pc1', 'sw1', 'L1')]);
    const before = JSON.stringify(n);
    portsOf(n, 'sw1');
    expect(JSON.stringify(n)).toBe(before);
  });
});
