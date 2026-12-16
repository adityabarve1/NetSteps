// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { advanceLan, dhcpAcquire } from '@/netcore/dhcpEngine';
import { hostConfig } from '@/netcore/hostConfig';
import { emptyLanState } from '@/netcore/lan';
import { leaseNetwork } from './labNet';
import { doraSteps, leaseTimeline } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'Discover, Offer, Request, Acknowledge',
    wrong: {
      0: 'has nothing to request',
      1: 'cannot come before one',
      3: 'the Request comes before the Offer',
    },
  },
  {
    right:
      'The client has no address yet and does not know any server, so it asks everyone on the link',
    wrong: {
      1: 'a broadcast is not faster',
      2: 'Routers do not set this rule',
      3: 'cannot reach every server on the internet',
    },
  },
  {
    right: '4 hours',
    wrong: {
      0: 'not a default of the standard',
      1: 'that is T2',
      2: 'Waiting for the end is too late',
    },
  },
  {
    right:
      'A link-local address starting 169.254, because R1 has no address left to offer',
    wrong: {
      0: 'cannot take 192.168.1.100',
      2: 'so it is not left with none',
      3: 'only moves frames',
    },
  },
  {
    right:
      'It keeps using 192.168.1.100 until the lease ends at 600 seconds, then uses a link-local address',
    wrong: {
      0: 'Unplugging the server does not take the address away',
      1: 'does not end the lease either',
      3: 'Leases do end',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.7 quiz', () => {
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
    expect(quiz[2]?.prompt).toContain('28,800');
    expect(quiz[3]?.prompt).toContain('192.168.1.101');
    expect(quiz[4]?.prompt).toContain('600-second');
  });

  it('q1: the engine sends the messages in the order of the right option', () => {
    const order = doraSteps()
      .map((s) => s.message)
      .filter((m) => m !== null)
      .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
      .map((m) => (m === 'Ack' ? 'Acknowledge' : m))
      .join(', ');
    expect(order).toBe(quiz[0]?.options[quiz[0].correctIndex]);
  });

  it('q2: the Discover frame is a broadcast from 0.0.0.0 to 255.255.255.255', () => {
    expect(doraSteps()[1]?.frame).toMatchObject({
      srcIp: '0.0.0.0',
      dstIp: '255.255.255.255',
      dstMac: 'ff:ff:ff:ff:ff:ff',
    });
  });

  it('q3: T1 of 28800 seconds is 4 hours and T2 is 7 hours', () => {
    const t = leaseTimeline(28800);
    expect(t.t1 / 3600).toBe(4);
    expect(t.t2 / 3600).toBe(7);
  });

  it('q4: with a pool of two, the third computer gets no offer and a 169.254 address', () => {
    const net = leaseNetwork({ clients: 3, poolSize: 2 });
    let lan = emptyLanState();
    for (const id of ['pc1', 'pc2']) {
      const r = dhcpAcquire(net, lan, id);
      expect(r.outcome).toBe('bound');
      lan = r.state;
    }
    const third = dhcpAcquire(net, lan, 'pc3');
    expect(third.outcome).toBe('no-offer');
    const pc3 = net.devices.find((d) => d.id === 'pc3');
    expect(
      pc3 === undefined ? null : hostConfig(net, third.state, pc3)?.ip,
    ).toMatch(/^169\.254\./);
    expect(lan.dhcpClients.pc1?.ip).toBe('192.168.1.100');
    expect(lan.dhcpClients.pc2?.ip).toBe('192.168.1.101');
  });

  it('q5: with R1 unplugged the lease still holds at 599 seconds and ends at 600', () => {
    const up = leaseNetwork({ clients: 1, poolSize: 2 });
    const bound = dhcpAcquire(up, emptyLanState(), 'pc1');
    expect(bound.state.dhcpClients.pc1?.ip).toBe('192.168.1.100');
    const down = leaseNetwork({ clients: 1, poolSize: 2, serverUp: false });
    const pc1 = down.devices.find((d) => d.id === 'pc1');
    if (pc1 === undefined) throw new Error('no pc1');
    const at = (seconds: number) =>
      hostConfig(down, advanceLan(down, bound.state, seconds), pc1);
    expect(at(100)?.ip).toBe('192.168.1.100');
    expect(at(300)?.ip).toBe('192.168.1.100');
    expect(at(599)?.ip).toBe('192.168.1.100');
    expect(at(600)?.source).toBe('link-local');
  });
});
