// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import { emptyLanState } from '@/netcore/lan';
import { parseIPv4 } from '@/netcore/ipv4';
import { lookupRoute } from '@/netcore/routing';
import { HOP_NET, LOOKUP_NET } from './labNet';
import {
  HOP_DESTINATION,
  LOOKUP_DESTINATIONS,
  hopSteps,
  lookupSteps,
  lookupTable,
  routeText,
} from './logic';

const steps = hopSteps();
const frames = steps.flatMap((s) => (s.frame === null ? [] : [s.frame]));

describe('hopSteps (built from ipPing on the lesson network)', () => {
  it('has 11 steps and ends on a summary', () => {
    expect(steps).toHaveLength(11);
    expect(steps.at(-1)?.caption).toMatch(/^Summary/);
  });

  it('shows the three request frames with the MACs, IPs and TTLs of the engine', () => {
    const req = frames.slice(0, 3);
    expect(req.map((f) => [f.srcMac, f.dstMac, f.ttl])).toEqual([
      ['00:00:5e:00:53:01', '00:00:5e:00:53:11', 64],
      ['00:00:5e:00:53:12', '00:00:5e:00:53:21', 63],
      ['00:00:5e:00:53:22', '00:00:5e:00:53:02', 62],
    ]);
    for (const f of req) {
      expect([f.srcIp, f.dstIp]).toEqual(['192.168.1.10', '192.168.2.10']);
    }
  });

  it('shows the reply with the IPs swapped and TTL starting again at 64', () => {
    const reply = frames[3];
    expect(reply).toEqual({
      srcMac: '00:00:5e:00:53:02',
      dstMac: '00:00:5e:00:53:22',
      srcIp: '192.168.2.10',
      dstIp: '192.168.1.10',
      ttl: 64,
    });
    expect(frames).toHaveLength(4);
  });

  it('agrees with ipPing: frame TTLs, hop count and the reply TTL', () => {
    const r = ipPing(HOP_NET, emptyLanState(), 'pc1', HOP_DESTINATION);
    expect(r.outcome).toBe('ok');
    const echoes = r.traces.flatMap((t) =>
      t.frame.payload.kind === 'icmp-echo' ? [t.frame] : [],
    );
    expect(echoes.map((f) => f.src)).toEqual([
      ...frames.slice(0, 3).map((f) => f.srcMac),
      frames[3]?.srcMac,
      '00:00:5e:00:53:21',
      '00:00:5e:00:53:11',
    ]);
    expect(r.replyTtl).toBe(62);
    expect(steps.at(-1)?.caption).toContain('TTL 62');
  });

  it('adds the engine hops one at a time and focuses the device that acts', () => {
    expect(steps.map((s) => s.focus)).toEqual([
      'pc1',
      'pc1',
      'pc1',
      'r1',
      'r1',
      'r1',
      'r2',
      'r2',
      'r2',
      'pc2',
      'pc1',
    ]);
    expect(steps.map((s) => s.hops.length)).toEqual([
      0, 0, 1, 2, 2, 2, 3, 3, 3, 4, 4,
    ]);
  });

  it('the lookup steps name the longest matching row of each router', () => {
    expect(steps[3]?.caption).toContain('192.168.2.0/24 via 10.0.0.2');
    expect(steps[3]?.caption).toContain('TTL from 64 to 63');
    expect(steps[6]?.caption).toContain('192.168.2.0/24');
    expect(steps[6]?.caption).toContain('directly connected');
    expect(steps[6]?.caption).toContain('TTL from 63 to 62');
  });

  it('puts each frame on its cable: 0, 1, 2 for the request, 2 for the reply', () => {
    expect(steps.map((s) => s.link)).toEqual([
      null,
      null,
      0,
      null,
      null,
      1,
      null,
      null,
      2,
      2,
      null,
    ]);
    expect(steps.every((s) => (s.link === null) === (s.frame === null))).toBe(
      true,
    );
  });

  it('the first step explains why PC1 uses its gateway', () => {
    expect(steps[0]?.caption).toContain('192.168.1.0/24');
    expect(steps[0]?.caption).toContain('192.168.1.1');
  });

  it('every ARP step names the address asked and the MAC that answered', () => {
    expect(steps[1]?.caption).toContain('192.168.1.1');
    expect(steps[1]?.caption).toContain('00:00:5e:00:53:11');
    expect(steps[4]?.caption).toContain('10.0.0.2');
    expect(steps[4]?.caption).toContain('00:00:5e:00:53:21');
    expect(steps[7]?.caption).toContain('192.168.2.10');
    expect(steps[7]?.caption).toContain('00:00:5e:00:53:02');
  });

  it('gives the same steps every time (deterministic)', () => {
    expect(hopSteps()).toEqual(steps);
  });
});

describe('lookupTable', () => {
  it('lists the rows in the printed order, longest prefix first', () => {
    expect(lookupTable(true).map(routeText)).toEqual([
      '10.1.2.0/24 via 192.168.1.4',
      '192.168.1.0/24 connected',
      '192.168.2.0/24 connected',
      '10.1.0.0/16 via 192.168.1.3',
      '10.0.0.0/8 via 192.168.1.2',
      '0.0.0.0/0 via 192.168.1.254',
    ]);
  });

  it('can leave the default route out', () => {
    expect(lookupTable(false)).toHaveLength(5);
    expect(lookupTable(false).map(routeText)).not.toContain(
      '0.0.0.0/0 via 192.168.1.254',
    );
  });

  it('is built from the engine, so a cable that is gone removes its connected row', () => {
    expect(LOOKUP_NET.links).toHaveLength(2);
  });
});

describe('lookupSteps', () => {
  const table = lookupTable(true);

  it('for 10.1.2.77 marks /24, /16, /8 and /0 as matching and the /24 as the winner', () => {
    const out = lookupSteps(table, '10.1.2.77');
    expect(out).toHaveLength(2);
    const first = out?.[0];
    const matching = first?.considered
      .filter((c) => c.matches)
      .map((c) => c.route);
    expect(matching).toEqual([
      '10.1.2.0/24 via 192.168.1.4',
      '10.1.0.0/16 via 192.168.1.3',
      '10.0.0.0/8 via 192.168.1.2',
      '0.0.0.0/0 via 192.168.1.254',
    ]);
    expect(first?.winner).toBeNull();
    expect(out?.[1]?.winner).toBe('10.1.2.0/24 via 192.168.1.4');
  });

  it('for a destination only the default matches, the default wins', () => {
    const out = lookupSteps(table, '203.0.113.9');
    expect(out?.[1]?.winner).toBe('0.0.0.0/0 via 192.168.1.254');
    expect(out?.[0]?.considered.filter((c) => c.matches)).toHaveLength(1);
  });

  it('without a default route that destination has no winner and the caption says it is dropped', () => {
    const out = lookupSteps(lookupTable(false), '203.0.113.9');
    expect(out?.[1]?.winner).toBeNull();
    expect(out?.[1]?.caption).toContain('network unreachable');
    expect(out?.[0]?.considered.every((c) => !c.matches)).toBe(true);
  });

  it('a connected network wins over the default', () => {
    const out = lookupSteps(table, '192.168.2.10');
    expect(out?.[1]?.winner).toBe('192.168.2.0/24 connected');
  });

  it('returns null for text that is not an address', () => {
    for (const bad of ['', 'abc', '10.1.2', '256.1.1.1', '10.1.2.3.4', ' ']) {
      expect(lookupSteps(table, bad), bad).toBeNull();
    }
    expect(lookupSteps(table, 'x'.repeat(10000))).toBeNull();
  });

  it('an empty table gives no winner and does not crash', () => {
    const out = lookupSteps([], '10.1.2.77');
    expect(out?.[1]?.winner).toBeNull();
    expect(out?.[0]?.considered).toEqual([]);
  });

  it('every listed destination is a valid address', () => {
    for (const d of LOOKUP_DESTINATIONS) {
      expect(parseIPv4(d.address), d.address).not.toBeNull();
    }
  });

  it('the fixed list has a more specific route, a connected one, a default-only one', () => {
    const win = (a: string) => lookupSteps(table, a)?.[1]?.winner;
    expect(LOOKUP_DESTINATIONS.map((d) => win(d.address))).toEqual([
      '10.1.2.0/24 via 192.168.1.4',
      '10.1.0.0/16 via 192.168.1.3',
      '10.0.0.0/8 via 192.168.1.2',
      '192.168.2.0/24 connected',
      '0.0.0.0/0 via 192.168.1.254',
    ]);
  });

  it('the labels count the specific rows the table really matches (the default makes one more)', () => {
    const words = ['one', 'two', 'three'];
    for (const d of LOOKUP_DESTINATIONS.slice(0, 3)) {
      const ip = parseIPv4(d.address) ?? 0;
      const specific = table.filter(
        (r) => r.prefix > 0 && lookupRoute([r], ip) !== null,
      ).length;
      expect(d.label, d.address).toContain(
        `inside ${words[specific - 1] ?? '?'} specific row`,
      );
      expect(d.label).toContain('plus the default');
      expect(table.filter((r) => lookupRoute([r], ip) !== null)).toHaveLength(
        specific + 1,
      );
    }
  });
});
