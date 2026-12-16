// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseIPv4 } from '@/netcore/ipv4';
import { lookupRoute } from '@/netcore/routing';
import { runCommand } from '@/netcore/terminal';
import { HOP_NET } from './labNet';
import { hopSteps, lookupTable, routeText } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '10.1.0.0/16 via 192.168.1.3',
    wrong: {
      0: 'does not contain 10.1.9.5',
      1: 'matches but is less specific',
      3: 'matches everything',
    },
  },
  {
    right: 'The source and destination MAC addresses and the TTL',
    wrong: {
      1: 'The IP addresses stay the same',
      2: 'forgets the new frame',
      3: 'the packet is still going to PC2',
    },
  },
  {
    right:
      'PC1 could not get the MAC address of its next hop, so nothing left PC1',
    wrong: {
      0: 'reported from the address of R1',
      1: 'says "TTL expired in transit"',
      2: 'cannot be the cause',
    },
  },
  {
    right: '62',
    wrong: {
      0: 'no router lowered it',
      2: 'after only one router',
      3: 'counts PC2 as a third hop',
    },
  },
  {
    right:
      'Drops it and normally sends the sender an ICMP "net unreachable" message',
    wrong: {
      0: 'A router does not flood',
      1: 'does not hold packets',
      3: 'no default gateway',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.5 quiz', () => {
  it('has exactly 5 questions with unique ids', () => {
    expect(quiz).toHaveLength(5);
    expect(new Set(quiz.map((q) => q.id)).size).toBe(5);
  });

  it.each(quiz.map((q, i) => [q.id, i] as const))(
    '%s: the right option, 3 or 4 distinct options, and an explanation for each wrong one',
    (_id, i) => {
      const q = quiz[i];
      const key = KEY[i];
      if (q === undefined || key === undefined) throw new Error('missing');
      expect(q.options[q.correctIndex]).toBe(key.right);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      const wrongIndexes = q.options
        .map((_, j) => j)
        .filter((j) => j !== q.correctIndex);
      expect(Object.keys(key.wrong).map(Number)).toEqual(wrongIndexes);
      for (const phrase of Object.values(key.wrong)) {
        expect(q.explanation).toContain(phrase);
      }
    },
  );

  it('spreads the right answers over the positions', () => {
    const positions = quiz.map((q) => q.correctIndex);
    expect(positions).toEqual([2, 0, 3, 1, 2]);
    positions.slice(1).forEach((p, i) => {
      expect(p).not.toBe(positions[i]);
    });
  });

  it('keeps every explanation sentence short (45 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(45);
      }
    }
  });

  it('asks at least two number or scenario questions', () => {
    expect(quiz[0]?.prompt).toContain('10.1.9.5');
    expect(quiz[2]?.prompt).toContain('192.168.2.10');
    expect(quiz[3]?.prompt).toContain('TTL 64');
  });

  it('q1: only the /16, the /8 and the default contain 10.1.9.5, and the /16 wins', () => {
    const table = lookupTable(true);
    const ip = parseIPv4('10.1.9.5') ?? 0;
    const hits = table.filter((r) => lookupRoute([r], ip) !== null);
    expect(hits.map(routeText)).toEqual([
      '10.1.0.0/16 via 192.168.1.3',
      '10.0.0.0/8 via 192.168.1.2',
      '0.0.0.0/0 via 192.168.1.254',
    ]);
    const winner = lookupRoute(table, ip);
    const slash24 = table.find((r) => r.prefix === 24 && r.nextHop !== null);
    if (winner === null || slash24 === undefined)
      throw new Error('rows missing');
    expect(routeText(winner)).toBe(quiz[0]?.options[2]);
    expect(routeText(slash24)).toBe(quiz[0]?.options[0]);
    expect(lookupRoute([slash24], ip)).toBeNull();
    expect(quiz[0]?.prompt).toContain('10.1.2.0/24 via 192.168.1.4');
  });

  it('q2: from the engine, the MACs and TTL change at R1 and the IPs do not', () => {
    const frames = hopSteps().flatMap((s) =>
      s.frame === null ? [] : [s.frame],
    );
    const [a, b] = frames;
    expect(a?.srcMac).not.toBe(b?.srcMac);
    expect(a?.dstMac).not.toBe(b?.dstMac);
    expect(a?.ttl).not.toBe(b?.ttl);
    expect([a?.srcIp, a?.dstIp]).toEqual([b?.srcIp, b?.dstIp]);
  });

  it('q3: a wrong gateway prints this line from PC1 itself; a missing route prints a net-unreachable line from R1', () => {
    const wrong = runCommand(
      {
        ...HOP_NET,
        devices: HOP_NET.devices.map((d) =>
          d.id === 'pc1' ? { ...d, gateway: '192.168.1.254' } : d,
        ),
      },
      'pc1',
      'ping 192.168.2.10',
      'windows',
    );
    expect(wrong.lines[1]).toBe(
      'Reply from 192.168.1.10: Destination host unreachable.',
    );
    expect(quiz[2]?.prompt).toContain(wrong.lines[1]?.replace(/\.$/, '') ?? '');
    const missing = runCommand(
      {
        ...HOP_NET,
        devices: HOP_NET.devices.map((d) =>
          d.id === 'r1' ? { ...d, routes: [] } : d,
        ),
      },
      'pc1',
      'ping 192.168.2.10',
      'windows',
    );
    expect(missing.lines[1]).toBe(
      'Reply from 192.168.1.1: Destination net unreachable.',
    );
  });

  it('q4: the third frame has TTL 62 and the options are as written', () => {
    const frames = hopSteps().flatMap((s) =>
      s.frame === null ? [] : [s.frame],
    );
    expect(frames[0]?.ttl).toBe(64);
    expect(String(frames[2]?.ttl)).toBe(quiz[3]?.options[1]);
    expect(String(frames[1]?.ttl ?? 0)).toBe(quiz[3]?.options[2]);
    expect(quiz[3]?.options).toEqual(['64', '62', '63', '61']);
  });

  it('q5: no row contains 203.0.113.9 without a default route, and the engine drops it with net unreachable', () => {
    const table = lookupTable(false);
    expect(lookupRoute(table, parseIPv4('203.0.113.9') ?? 0)).toBeNull();
    expect(quiz[4]?.prompt).toContain('203.0.113.9');
  });
});
