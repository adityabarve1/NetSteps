// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { emptyLanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import { runCommand } from '@/netcore/terminal';
import { chainNet, TARGET, TRACE_NET } from './labNet';
import { ICMP_TYPES, readTrace, traceSteps } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right:
      'It is lowered by one by each router, and the packet is dropped when it reaches zero',
    wrong: {
      0: 'The time in milliseconds is the round-trip time',
      1: 'A switch forwards frames and never changes the TTL',
      3: 'The size in bytes is the bytes number',
    },
  },
  {
    right: 'The router that dropped the probe with TTL 2 and reported it',
    wrong: {
      1: 'The destination appears only on the last row',
      2: 'is the source',
      3: 'The next router never saw the probe',
    },
  },
  {
    right:
      'The router at row 4 sent no answer, but it still forwarded the probes',
    wrong: {
      0: 'A router that was down would stop every later row',
      2: 'The destination answered, so it is reachable',
      3: 'that is not what the stars show',
    },
  },
  {
    right: 'Type 11, code 0',
    wrong: {
      0: 'Type 8, code 0 is the echo request',
      1: 'Type 0, code 0 is the echo reply',
      2: 'Type 3, code 1 is destination host unreachable',
    },
  },
  {
    right:
      'The router at 10.0.0.2 has a route to the network, but nobody there answered for that address',
    wrong: {
      1: 'A missing row is reported as "net unreachable"',
      2: 'reported from PC1’s own address',
      3: 'says "TTL expired in transit"',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.8 quiz', () => {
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
    expect(positions).toEqual([2, 0, 1, 3, 0]);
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

  it('asks at least two scenario or number questions', () => {
    expect(quiz[2]?.prompt).toContain('row 4');
    expect(quiz[4]?.prompt).toContain('192.168.2.77');
    expect(quiz[1]?.prompt).toContain('10.0.0.2');
  });

  it('q1: a ping with TTL 64 reaches PC2 with the TTL lowered once per router', () => {
    const r = ipPing(TRACE_NET, emptyLanState(), 'pc1', TARGET, { ttl: 64 });
    expect(r.replyTtl).toBe(62);
  });

  it('q2: the probe with TTL 2 is reported from 10.0.0.2, the router R2', () => {
    const step = traceSteps().find((s) => s.ttl === 2);
    expect(step?.answer.from).toBe('10.0.0.2');
    expect(step?.diedAt).toBe('r2');
    expect(quiz[1]?.prompt).toContain(step?.answer.from ?? 'missing');
  });

  it('q3: with R4 silent in a chain of four routers, row 4 is stars and row 5 is the destination', () => {
    const lines = runCommand(
      chainNet(4, { silent: 4 }),
      'pc1',
      `tracert ${TARGET}`,
      'windows',
    ).lines;
    expect(readTrace(lines)).toEqual({
      hops: 5,
      firstSilent: 4,
      stoppedAt: null,
      reached: true,
    });
  });

  it('q4: time exceeded is type 11 code 0, and the options are the lesson messages', () => {
    const expired = ICMP_TYPES.find((t) => t.name.startsWith('time to live'));
    expect([expired?.type, expired?.code]).toEqual([11, 0]);
    expect(traceSteps()[0]?.answer.icmp).toMatchObject({ type: 11, code: 0 });
    const texts = ICMP_TYPES.map(
      (t) => `Type ${String(t.type)}, code ${String(t.code)}`,
    );
    for (const o of quiz[3]?.options ?? []) expect(texts).toContain(o);
    expect(ICMP_TYPES.find((t) => t.type === 8)?.name).toBe('echo request');
    expect(ICMP_TYPES.find((t) => t.type === 0)?.name).toBe('echo reply');
    expect(ICMP_TYPES.find((t) => t.type === 3 && t.code === 1)?.name).toBe(
      'destination host unreachable',
    );
  });

  it('q5: the engine prints exactly the quoted line, from R2, and a missing row prints "net unreachable"', () => {
    const lines = runCommand(
      TRACE_NET,
      'pc1',
      'ping 192.168.2.77',
      'windows',
    ).lines;
    expect(lines[1]).toBe('Reply from 10.0.0.2: Destination host unreachable.');
    expect(quiz[4]?.prompt).toContain(
      lines[1]?.replace(/\.$/, '') ?? 'missing',
    );
    const missing = runCommand(TRACE_NET, 'pc1', 'ping 172.16.0.9', 'windows');
    expect(missing.lines[1]).toBe(
      'Reply from 192.168.1.1: Destination net unreachable.',
    );
    expect(
      runCommand(TRACE_NET, 'pc1', 'ping -i 1 192.168.2.77', 'windows')
        .lines[1],
    ).toBe('Reply from 192.168.1.1: TTL expired in transit.');
  });
});
