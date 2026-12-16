// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { natInbound, natOutbound, NAT_TIMEOUT_SECONDS } from '@/netcore/nat';
import { natSteps } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '198.51.100.7:49152',
    wrong: {
      0: 'before the router changed it',
      2: 'but this router also changed the port',
      3: 'is the server itself',
    },
  },
  {
    right:
      'It gives each connection its own outside port and keeps a row that says which inside device owns it',
    wrong: {
      0: 'both computers can send together',
      1: 'not secret public ones',
      2: 'never sees the private addresses',
    },
  },
  {
    right:
      'It drops the packet, because no row says which inside computer it is for',
    wrong: {
      1: 'It does not flood',
      2: 'made no judgement about the sender',
      3: 'cannot guess PC1',
    },
  },
  {
    right:
      'It is empty, because an idle ping row is removed after 60 seconds in this simulation',
    wrong: {
      0: 'Rows do not last until a restart',
      1: 'the reply uses that same row',
      3: 'has already timed out',
    },
  },
  {
    right:
      'A fixed row that sends packets for one outside port to 192.168.1.10 port 80, even with no earlier outgoing packet',
    wrong: {
      0: 'Translation is not switched off',
      2: 'has no second public address',
      3: 'a firewall’s job',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.6 quiz', () => {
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
    expect(positions).toEqual([1, 3, 0, 2, 1]);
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
    expect(quiz[0]?.prompt).toContain('51000');
    expect(quiz[2]?.prompt).toContain('49200');
    expect(quiz[3]?.prompt).toContain('5 minutes');
  });

  it('q1: the engine turns 192.168.1.10:51000 into 198.51.100.7:49152, and the server sees the destination 203.0.113.50:443 unchanged', () => {
    const out = natSteps()[2]?.packet;
    expect(`${String(out?.srcIp)}:${String(out?.srcPort)}`).toBe(
      quiz[0]?.options[1],
    );
    expect(`${String(out?.dstIp)}:${String(out?.dstPort)}`).toBe(
      quiz[0]?.options[3],
    );
    expect(quiz[0]?.options[0]).toBe('192.168.1.10:51000');
    expect(quiz[0]?.prompt).toContain('49152');
  });

  it('q2: two inside computers with the same inside port get different outside ports from one outside address', () => {
    const rows = natSteps()[4]?.table ?? [];
    expect(new Set(rows.map((r) => r.outsideIp))).toEqual(
      new Set(['198.51.100.7']),
    );
    expect(new Set(rows.map((r) => r.outsidePort)).size).toBe(2);
    expect(rows.map((r) => r.insideIp)).toEqual([
      '192.168.1.10',
      '192.168.1.20',
    ]);
  });

  it('q3: the engine finds no mapping for port 49200 and drops it', () => {
    const rows = natSteps()[6]?.table ?? [];
    const r = natInbound(
      rows,
      {
        proto: 'tcp',
        srcIp: '203.0.113.50',
        srcPort: 443,
        dstIp: '198.51.100.7',
        dstPort: 49200,
      },
      6,
    );
    expect(r).toEqual({ ok: false, reason: 'no-mapping' });
  });

  it('q4: an echo row is removed after 60 seconds, so 300 seconds empties it', () => {
    expect(NAT_TIMEOUT_SECONDS.icmp).toBe(60);
    const made = natOutbound(
      [],
      {
        proto: 'icmp',
        srcIp: '192.168.1.10',
        srcPort: 1,
        dstIp: '203.0.113.50',
        dstPort: 0,
      },
      '198.51.100.7',
      0,
    );
    expect(made.ok).toBe(true);
    // a second packet 300 seconds later starts again at the first port
    const later = natOutbound(
      made.ok ? made.table : [],
      {
        proto: 'icmp',
        srcIp: '192.168.1.10',
        srcPort: 1,
        dstIp: '203.0.113.50',
        dstPort: 0,
      },
      '198.51.100.7',
      300,
    );
    expect(later.ok && later.created).toBe(true);
    expect(later.ok && later.table).toHaveLength(1);
  });
});
